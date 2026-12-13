import db from "../db";
import { lockForUpdate } from "../utils/dbLock";
import { InventoryService } from "./inventory.service";

export class ProductionService {
  static async createProductionOrder(
    userId: string,
    data: { product_id: string; planned_quantity: number; materials?: { material_id: string; required_quantity: number }[] }
  ) {
    return await db.transaction(async (trx) => {
      const product = await trx("products").where({ id: data.product_id }).first();
      if (!product) throw new Error("PRODUCT_NOT_FOUND");

      let resolvedMaterials = data.materials;
      if (resolvedMaterials === undefined) {
        const masterBom = await trx("product_bom_items").where({ product_id: data.product_id });
        resolvedMaterials = masterBom.map((item: any) => ({
          material_id: item.material_id,
          required_quantity: Math.round(Number(item.quantity_per_unit) * Number(data.planned_quantity) * 100) / 100,
        }));
      }

      if (!resolvedMaterials || resolvedMaterials.length === 0) {
        throw new Error("EMPTY_BOM");
      }

      const matIds = resolvedMaterials.map(m => m.material_id);
      if (new Set(matIds).size !== matIds.length) {
        throw new Error("DUPLICATE_MATERIAL");
      }

      for (const m of resolvedMaterials) {
        const mat = await trx("materials").where({ id: m.material_id, is_active: true }).first();
        if (!mat) {
          throw new Error("INACTIVE_OR_INVALID_MATERIAL");
        }
      }

      const [prodo] = await trx("production_orders").insert({
        product_id: data.product_id,
        planned_quantity: data.planned_quantity,
        status: "Planned",
      }).returning("*");

      const prodoMaterials = resolvedMaterials.map(m => ({
        prodo_id: prodo.id,
        material_id: m.material_id,
        required_quantity: m.required_quantity,
      }));

      await trx("production_order_materials").insert(prodoMaterials);

      await trx("audit_logs").insert({
        user_id: userId, action_type: "CREATE_PRODO", entity_name: "PRODUCTION_ORDER", entity_id: prodo.id,
        description: `Created Production Order for ${data.planned_quantity} of product ${product.sku}`,
      });

      return prodo;
    });
  }

  static async getProductionOrders() {
    const rows = await db("production_orders")
      .join("products", "production_orders.product_id", "products.id")
      .leftJoin("production_records", "production_orders.id", "production_records.prodo_id")
      .select(
        "production_orders.*",
        "products.name as product_name",
        "products.sku as product_sku",
        "production_records.actual_quantity_produced as actual_quantity"
      )
      .orderBy("production_orders.id", "desc");

    const aggregated = new Map<string, any>();
    for (const row of rows) {
      const qty =
        row.actual_quantity !== null && row.actual_quantity !== undefined
          ? Number(row.actual_quantity)
          : null;
      const existing = aggregated.get(row.id);
      if (!existing) {
        aggregated.set(row.id, {
          ...row,
          actual_quantity: qty,
          batch_count: qty !== null ? 1 : 0,
        });
      } else if (qty !== null) {
        existing.actual_quantity = Number(existing.actual_quantity || 0) + qty;
        existing.batch_count = (existing.batch_count || 0) + 1;
      }
    }

    return Array.from(aggregated.values());
  }

  static async getOrderDetails(prodoId: string) {
    const prodo = await db("production_orders")
      .join("products", "production_orders.product_id", "products.id")
      .leftJoin("production_records", "production_orders.id", "production_records.prodo_id")
      .where("production_orders.id", prodoId)
      .select(
        "production_orders.*",
        "products.name as product_name",
        "products.sku as product_sku",
        "products.unit as product_unit",
        "production_records.actual_quantity_produced as actual_quantity"
      )
      .first();

    if (!prodo) throw new Error("NOT_FOUND");

    const normalizedProdo = {
      ...prodo,
      actual_quantity:
        prodo.actual_quantity !== null && prodo.actual_quantity !== undefined
          ? Number(prodo.actual_quantity)
          : null,
    };

    const materials = await db("production_order_materials")
      .join("materials", "production_order_materials.material_id", "materials.id")
      .leftJoin("inventory", "materials.id", "inventory.material_id")
      .where("production_order_materials.prodo_id", prodoId)
      .select(
        "materials.id as material_id", 
        "materials.sku", 
        "materials.name", 
        "materials.unit", 
        "production_order_materials.required_quantity",
        "inventory.available_stock"
      );

    return { ...normalizedProdo, materials };
  }

  static async checkAvailability(prodoId: string) {
    const details = await this.getOrderDetails(prodoId);
    let allAvailable = true;
    const availability = details.materials.map((m: any) => {
      const isAvailable = Number(m.available_stock) >= Number(m.required_quantity);
      if (!isAvailable) allAvailable = false;
      return {
        material_id: m.material_id,
        material_name: m.name ?? null,
        material_sku: m.sku ?? null,
        unit: m.unit ?? null,
        required: Number(m.required_quantity),
        available: Number(m.available_stock),
        is_sufficient: isAvailable,
      };
    });

    return { all_available: allAvailable, materials: availability };
  }

  static async reserveMaterials(userId: string, prodoId: string) {
    return await db.transaction(async (trx) => {
      const prodo = await lockForUpdate(trx("production_orders").where({ id: prodoId })).first();
      if (!prodo) throw new Error("NOT_FOUND");
      if (prodo.status !== "Planned") throw new Error("INVALID_STATUS");

      const materials = [...(await trx("production_order_materials").where({ prodo_id: prodoId }))].sort(
        (a: any, b: any) => String(a.material_id).localeCompare(String(b.material_id))
      );

      for (const mat of materials) {
        // Reserve logic uses InventoryService which requires atomic operation
        await InventoryService.recordTransaction(
          mat.material_id,
          Number(mat.required_quantity),
          "Reservation",
          userId,
          prodoId, // reference_id
          trx
        );

        await trx("material_reservations").insert({
          prodo_id: prodoId,
          material_id: mat.material_id,
          reserved_quantity: mat.required_quantity,
        });
      }

      await trx("production_orders").where({ id: prodoId }).update({ status: "Ready" });

      await trx("audit_logs").insert({
        user_id: userId, action_type: "RESERVE_PRODO_MATERIALS", entity_name: "PRODUCTION_ORDER", entity_id: prodoId,
        description: `Reserved materials for PRODO ${prodoId}`,
      });

      return { success: true };
    });
  }

  static async recordProduction(
    userId: string | null,
    prodoId: string,
    actualQuantity: number,
    options?: {
      is_final?: boolean;
      shift_label?: string;
      release_unused_materials?: boolean;
    }
  ) {
    const isFinal = options?.is_final !== false;
    const releaseUnused = Boolean(options?.release_unused_materials);
    const shiftLabel = options?.shift_label?.trim() || null;

    return await db.transaction(async (trx) => {
      const prodo = await lockForUpdate(trx("production_orders").where({ id: prodoId })).first();
      if (!prodo) throw new Error("NOT_FOUND");
      if (prodo.status !== "Ready" && prodo.status !== "In_Progress") throw new Error("INVALID_STATUS");

      const reservations = [...(await trx("material_reservations").where({ prodo_id: prodoId }))].sort(
        (a: any, b: any) => String(a.material_id).localeCompare(String(b.material_id))
      );

      if (!isFinal || releaseUnused) {
        const bomRows = await trx("production_order_materials").where({ prodo_id: prodoId });
        const reqMap = new Map<string, number>();
        for (const b of bomRows) {
          reqMap.set(b.material_id, Number(b.required_quantity));
        }

        const plannedQty = Math.max(Number(prodo.planned_quantity) || 1, 0.0001);
        const batchRatio = actualQuantity / plannedQty;

        for (const res of reservations) {
          const reservedQty = Number(res.reserved_quantity);
          const reqQty = reqMap.get(res.material_id) ?? reservedQty;
          const proportional = Math.min(
            reservedQty,
            Math.max(0, Math.round(reqQty * batchRatio * 100) / 100)
          );

          if (!isFinal) {
            if (proportional > 0) {
              await InventoryService.recordTransaction(
                res.material_id,
                proportional,
                "Consumption",
                userId,
                prodoId,
                trx
              );
            }
            const remaining = Math.round((reservedQty - proportional) * 100) / 100;
            if (remaining <= 0.0001) {
              await trx("material_reservations").where({ id: res.id }).delete();
            } else {
              await trx("material_reservations")
                .where({ id: res.id })
                .update({ reserved_quantity: remaining });
            }
          } else {
            if (proportional > 0) {
              await InventoryService.recordTransaction(
                res.material_id,
                proportional,
                "Consumption",
                userId,
                prodoId,
                trx
              );
            }
            const unused = Math.round((reservedQty - proportional) * 100) / 100;
            if (unused > 0.0001) {
              await InventoryService.recordTransaction(
                res.material_id,
                unused,
                "Release",
                userId,
                prodoId,
                trx
              );
            }
            await trx("material_reservations").where({ id: res.id }).delete();
          }
        }
      } else {
        for (const res of reservations) {
          await InventoryService.recordTransaction(
            res.material_id,
            Number(res.reserved_quantity),
            "Consumption",
            userId,
            prodoId,
            trx
          );
          await trx("material_reservations").where({ id: res.id }).delete();
        }
      }

      const recordPayload: Record<string, any> = {
        prodo_id: prodoId,
        actual_quantity_produced: actualQuantity,
        completion_date: new Date(),
      };
      if (shiftLabel) {
        recordPayload.shift_label = shiftLabel;
      }

      const [record] = await trx("production_records").insert(recordPayload).returning("*");

      const nextStatus = isFinal ? "Completed" : "In_Progress";
      await trx("production_orders").where({ id: prodoId }).update({ status: nextStatus });

      const shiftNote = shiftLabel ? ` [${shiftLabel}]` : "";
      const modeNote = isFinal ? "final batch" : "partial shift batch";
      await trx("audit_logs").insert({
        user_id: userId,
        action_type: "RECORD_PRODUCTION",
        entity_name: "PRODUCTION_ORDER",
        entity_id: prodoId,
        description: `Recorded ${modeNote}${shiftNote} of ${actualQuantity} for PRODO ${prodoId}`,
      });

      return { ...record, order_status: nextStatus };
    });
  }

  static async cancelOrder(userId: string, prodoId: string) {
    return await db.transaction(async (trx) => {
      const prodo = await lockForUpdate(trx("production_orders").where({ id: prodoId })).first();
      if (!prodo) throw new Error("NOT_FOUND");
      if (prodo.status === "Completed" || prodo.status === "Cancelled") {
        throw new Error("CANNOT_CANCEL");
      }

      // If status is Ready or In_Progress, release reserved materials back to available stock
      if (prodo.status === "Ready" || prodo.status === "In_Progress") {
        const reservations = [...(await trx("material_reservations").where({ prodo_id: prodoId }))].sort(
          (a: any, b: any) => String(a.material_id).localeCompare(String(b.material_id))
        );
        for (const res of reservations) {
          await InventoryService.recordTransaction(
            res.material_id,
            Number(res.reserved_quantity),
            "Release",
            userId,
            prodoId,
            trx
          );
          await trx("material_reservations").where({ id: res.id }).delete();
        }
      }

      await trx("production_orders").where({ id: prodoId }).update({ status: "Cancelled" });

      await trx("audit_logs").insert({
        user_id: userId,
        action_type: "CANCEL_PRODO",
        entity_name: "PRODUCTION_ORDER",
        entity_id: prodoId,
        description: `Cancelled production order ${prodoId}`,
      });

      return { success: true };
    });
  }
}
