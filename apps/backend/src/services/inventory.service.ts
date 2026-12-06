import db from "../db";
import { lockForUpdate } from "../utils/dbLock";
import { IntegrationService } from "./integration.service";

export class InventoryService {
  static async getInventory() {
    // Join with materials to get names, SKU and min_stock
    const rows = await db("inventory")
      .join("materials", "inventory.material_id", "=", "materials.id")
      .select(
        "materials.id as material_id",
        "materials.sku",
        "materials.name",
        "materials.unit",
        "materials.hs_code",
        "materials.min_stock_threshold",
        "inventory.available_stock",
        "inventory.reserved_stock"
      )
      .where("materials.is_active", true)
      .orderBy("materials.name", "asc");

    return rows.map((row) => ({
      ...row,
      available_stock: Number(row.available_stock),
      reserved_stock: Number(row.reserved_stock),
      min_stock_threshold: Number(row.min_stock_threshold),
      status: Number(row.available_stock) < Number(row.min_stock_threshold) ? "Low Stock" : "Normal",
    }));
  }

  static async recordTransaction(
    materialId: string,
    quantityChange: number,
    type: "Receipt" | "Adjustment" | "Reservation" | "Release" | "Consumption",
    userId: string | null,
    referenceId?: string,
    providedTrx?: any
  ) {
    if (type !== "Adjustment" && quantityChange <= 0) {
      throw new Error("INVALID_QUANTITY"); 
    }
    if (type === "Adjustment" && (quantityChange === 0 || isNaN(quantityChange))) {
      throw new Error("INVALID_QUANTITY");
    }

    const executeLogic = async (trx: any) => {
      const material = await trx("materials").where({ id: materialId, is_active: true }).first();
      if (!material) {
        throw new Error("MATERIAL_NOT_FOUND");
      }

      let inv = await lockForUpdate(trx("inventory").where({ material_id: materialId })).first();
      if (!inv) {
        if (type === "Receipt" || type === "Adjustment") {
          const [newInv] = await trx("inventory")
            .insert({
              material_id: materialId,
              available_stock: 0,
              reserved_stock: 0,
            })
            .returning("*");
          inv = newInv;
        } else {
          throw new Error("INVENTORY_NOT_FOUND");
        }
      }

      let newAvailable = Number(inv.available_stock);
      let newReserved = Number(inv.reserved_stock);
      let actualChange = quantityChange;

      if (type === "Receipt") {
        newAvailable += quantityChange;
        actualChange = quantityChange;
      } else if (type === "Adjustment") {
        newAvailable += quantityChange;
        actualChange = quantityChange;
      } else if (type === "Reservation") {
        newAvailable -= quantityChange;
        newReserved += quantityChange;
        actualChange = -quantityChange; // For log perspective
      } else if (type === "Release") {
        newAvailable += quantityChange;
        newReserved -= quantityChange;
        actualChange = quantityChange;
      } else if (type === "Consumption") {
        newReserved -= quantityChange;
        actualChange = -quantityChange;
      }

      if (newAvailable < 0) throw new Error("NEGATIVE_STOCK");
      if (newReserved < 0) throw new Error("NEGATIVE_RESERVED_STOCK");

      await trx("inventory")
        .where({ material_id: materialId })
        .update({ 
          available_stock: newAvailable,
          reserved_stock: newReserved
        });

      const [tx] = await trx("inventory_transactions")
        .insert({
          material_id: materialId,
          transaction_type: type,
          quantity_change: actualChange,
          reference_id: referenceId,
        })
        .returning("*");

      await trx("audit_logs").insert({
        user_id: userId,
        action_type: `INVENTORY_${type.toUpperCase()}`,
        entity_name: "INVENTORY",
        entity_id: materialId,
        description: `Inventory changed by ${actualChange} via ${type}`,
      });

      return { tx, material, newAvailable, actualChange };
    };

    const result = providedTrx
      ? await executeLogic(providedTrx)
      : await db.transaction(executeLogic);

    const threshold = Number(result.material.min_stock_threshold ?? 0);
    if (result.actualChange < 0 && result.newAvailable < threshold) {
      void IntegrationService.emitOperationalEvent("low_stock", {
        material_id: materialId,
        sku: result.material.sku,
        name: result.material.name,
        unit: result.material.unit,
        available_stock: result.newAvailable,
        min_stock_threshold: threshold,
        reference_id: referenceId || null,
      });
    }

    return result.tx;
  }

  static async getTransactions(materialId?: string, limit: number = 100) {
    let query = db("inventory_transactions")
      .join("materials", "inventory_transactions.material_id", "=", "materials.id")
      .select(
        "inventory_transactions.id",
        "inventory_transactions.material_id",
        "materials.sku as material_sku",
        "materials.name as material_name",
        "materials.unit",
        "inventory_transactions.transaction_type",
        "inventory_transactions.quantity_change",
        "inventory_transactions.reference_id",
        "inventory_transactions.created_at"
      )
      .orderBy("inventory_transactions.created_at", "desc")
      .limit(Math.min(limit, 500));

    if (materialId) {
      query = query.where("inventory_transactions.material_id", materialId);
    }

    const rows = await query;
    return rows.map((r: any) => ({
      ...r,
      quantity_change: Number(r.quantity_change),
    }));
  }
}
