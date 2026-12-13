import db from "../db";
import { lockForUpdate } from "../utils/dbLock";
import { IntegrationService } from "./integration.service";

export class QualityService {
  static async createInspection(userId: string, data: { production_record_id: string; pass_quantity: number; fail_quantity: number; defects?: { defect_reason: string; quantity: number }[] }) {
    const created = await db.transaction(async (trx) => {
      const prodRecord = await trx("production_records")
        .join("production_orders", "production_records.prodo_id", "production_orders.id")
        .where("production_records.id", data.production_record_id)
        .select("production_records.*", "production_orders.product_id")
        .first();

      if (!prodRecord) throw new Error("PRODUCTION_RECORD_NOT_FOUND");

      const existingInspection = await trx("quality_inspections").where({ production_record_id: data.production_record_id }).first();
      if (existingInspection) throw new Error("INSPECTION_EXISTS");

      const totalInspected = data.pass_quantity + data.fail_quantity;
      if (Number(prodRecord.actual_quantity_produced) !== totalInspected) {
        throw new Error("QUANTITY_MISMATCH");
      }

      if (data.fail_quantity > 0) {
        const defectsTotal = data.defects?.reduce((sum, d) => sum + d.quantity, 0) || 0;
        if (defectsTotal !== data.fail_quantity) {
          throw new Error("DEFECT_QUANTITY_MISMATCH");
        }
      }

      const [inspection] = await trx("quality_inspections").insert({
        production_record_id: data.production_record_id,
        inspector_id: userId,
        pass_quantity: data.pass_quantity,
        fail_quantity: data.fail_quantity,
        inspection_date: new Date(),
        fail_disposition: data.fail_quantity > 0 ? "Pending" : null,
      }).returning("*");

      if (data.defects && data.defects.length > 0) {
        const defectInserts = data.defects.map(d => ({
          inspection_id: inspection.id,
          defect_reason: d.defect_reason,
          quantity: d.quantity,
        }));
        await trx("defect_records").insert(defectInserts);
      }

      // Record finished goods if pass_quantity > 0
      // Note: As per ERD, we insert into finished_goods_records. We do not have a finished_goods_inventory table.
      if (data.pass_quantity > 0) {
        await trx("finished_goods_records").insert({
          product_id: prodRecord.product_id,
          inspection_id: inspection.id,
          quantity: data.pass_quantity,
        });
      }

      await trx("audit_logs").insert({
        user_id: userId, action_type: "RECORD_INSPECTION", entity_name: "QUALITY_INSPECTION", entity_id: inspection.id,
        description: `Recorded inspection for production record ${data.production_record_id}. Pass: ${data.pass_quantity}, Fail: ${data.fail_quantity}`,
      });

      return { inspection, productId: prodRecord.product_id };
    });

    if (data.fail_quantity > 0) {
      void IntegrationService.emitOperationalEvent("qc_fail", {
        inspection_id: created.inspection.id,
        production_record_id: data.production_record_id,
        product_id: created.productId,
        pass_quantity: data.pass_quantity,
        fail_quantity: data.fail_quantity,
        defects: data.defects || [],
      });
    }

    return created.inspection;
  }

  static async getInspections() {
    return await db("quality_inspections")
      .join("production_records", "quality_inspections.production_record_id", "production_records.id")
      .join("users", "quality_inspections.inspector_id", "users.id")
      .select(
        "quality_inspections.*",
        "production_records.prodo_id",
        "users.name as inspector_name"
      )
      .orderBy("quality_inspections.inspection_date", "desc");
  }

  static async getInspectionDetails(id: string) {
    const inspection = await db("quality_inspections")
      .join("production_records", "quality_inspections.production_record_id", "production_records.id")
      .join("users", "quality_inspections.inspector_id", "users.id")
      .where("quality_inspections.id", id)
      .select(
        "quality_inspections.*",
        "production_records.prodo_id",
        "users.name as inspector_name"
      )
      .first();

    if (!inspection) throw new Error("NOT_FOUND");

    const defects = await db("defect_records").where({ inspection_id: id });
    const finishedGoods = await db("finished_goods_records").where({ inspection_id: id }).first();

    return { ...inspection, defects, finished_goods: finishedGoods || null };
  }

  static async getPendingProductionRecords() {
    // Get production records that don't have an associated quality inspection
    return await db("production_records")
      .leftJoin("quality_inspections", "production_records.id", "quality_inspections.production_record_id")
      .join("production_orders", "production_records.prodo_id", "production_orders.id")
      .join("products", "production_orders.product_id", "products.id")
      .whereNull("quality_inspections.id")
      .select(
        "production_records.*",
        "production_orders.status",
        "products.name as product_name",
        "products.sku as product_sku"
      )
      .orderBy("production_records.completion_date", "asc");
  }

  static async disposeFailure(
    userId: string,
    inspectionId: string,
    data: { disposition: "Rework" | "Scrap"; notes?: string; create_rework_order?: boolean }
  ) {
    return await db.transaction(async (trx) => {
      const inspection = await lockForUpdate(
        trx("quality_inspections").where({ id: inspectionId })
      ).first();
      if (!inspection) throw new Error("NOT_FOUND");

      const failQty = Number(inspection.fail_quantity) || 0;
      if (failQty <= 0) throw new Error("NO_DEFECTS_TO_DISPOSE");
      if (inspection.fail_disposition && inspection.fail_disposition !== "Pending") {
        throw new Error("ALREADY_DISPOSED");
      }

      let reworkOrder: any = null;
      if (data.disposition === "Rework" && data.create_rework_order !== false) {
        const prodRecord = await trx("production_records")
          .join("production_orders", "production_records.prodo_id", "production_orders.id")
          .where("production_records.id", inspection.production_record_id)
          .select(
            "production_orders.id as prodo_id",
            "production_orders.product_id",
            "production_orders.planned_quantity"
          )
          .first();

        if (prodRecord) {
          const masterBom = await trx("product_bom_items").where({ product_id: prodRecord.product_id });
          let reworkBom: Array<{ material_id: string; required_quantity: number }> = [];
          if (masterBom.length > 0) {
            reworkBom = masterBom.map((item: any) => ({
              material_id: item.material_id,
              required_quantity: Math.max(0.01, Math.round(Number(item.quantity_per_unit) * failQty * 100) / 100),
            }));
          } else {
            const origBom = await trx("production_order_materials").where({ prodo_id: prodRecord.prodo_id });
            const origPlanned = Math.max(Number(prodRecord.planned_quantity) || 1, 1);
            reworkBom = origBom.map((item: any) => ({
              material_id: item.material_id,
              required_quantity: Math.max(0.01, Math.round((Number(item.required_quantity) / origPlanned) * failQty * 100) / 100),
            }));
          }

          if (reworkBom.length > 0) {
            const [createdOrder] = await trx("production_orders")
              .insert({
                product_id: prodRecord.product_id,
                planned_quantity: failQty,
                status: "Planned",
                order_type: "Rework",
                parent_prodo_id: prodRecord.prodo_id,
              })
              .returning("*");

            await trx("production_order_materials").insert(
              reworkBom.map((b) => ({
                prodo_id: createdOrder.id,
                material_id: b.material_id,
                required_quantity: b.required_quantity,
              }))
            );
            reworkOrder = createdOrder;
          }
        }
      }

      const [updated] = await trx("quality_inspections")
        .where({ id: inspectionId })
        .update({
          fail_disposition: data.disposition,
          disposition_notes: data.notes || null,
          rework_prodo_id: reworkOrder?.id || null,
          disposition_by: userId,
          disposition_at: new Date(),
        })
        .returning("*");

      await trx("audit_logs").insert({
        user_id: userId,
        action_type: data.disposition === "Rework" ? "DISPOSE_QC_REWORK" : "DISPOSE_QC_SCRAP",
        entity_name: "QUALITY_INSPECTION",
        entity_id: inspectionId,
        description:
          data.disposition === "Rework"
            ? `Disposed ${failQty} defective units for Rework${reworkOrder ? ` (Work Order ${reworkOrder.id})` : ""}`
            : `Written off ${failQty} defective units as Scrap${data.notes ? `: ${data.notes}` : ""}`,
      });

      return { ...updated, rework_order: reworkOrder };
    });
  }
}
