import db from "../db";
import { lockForUpdate } from "../utils/dbLock";
import { InventoryService } from "./inventory.service";
import { IntegrationService } from "./integration.service";

export class ProcurementService {
  // PR
  static async createPR(userId: string, items: { material_id: string; quantity: number }[]) {
    return await db.transaction(async (trx) => {
      if (!items || items.length === 0) {
        throw new Error("EMPTY_ITEMS");
      }

      const matIds = items.map(item => item.material_id);
      if (new Set(matIds).size !== matIds.length) {
        throw new Error("DUPLICATE_MATERIAL");
      }

      for (const item of items) {
        const mat = await trx("materials").where({ id: item.material_id, is_active: true }).first();
        if (!mat) {
          throw new Error("INACTIVE_OR_INVALID_MATERIAL");
        }
      }

      const [pr] = await trx("purchase_requests").insert({
        user_id: userId,
        request_date: new Date(),
        status: "Pending", // Direct to pending for approval
      }).returning("*");

      const prItems = items.map(item => ({
        pr_id: pr.id,
        material_id: item.material_id,
        quantity: item.quantity,
      }));
      await trx("purchase_request_items").insert(prItems);

      await trx("audit_logs").insert({
        user_id: userId, action_type: "CREATE_PR", entity_name: "PURCHASE_REQUEST", entity_id: pr.id,
        description: `Created PR with ${items.length} items`,
      });

      return pr;
    });
  }

  static async getPRs() {
    const prs = await db("purchase_requests")
      .join("users", "purchase_requests.user_id", "users.id")
      .select("purchase_requests.*", "users.name as requester_name")
      .orderBy("request_date", "desc");

    if (prs.length === 0) return prs;

    const prIds = prs.map(pr => pr.id);
    const items = await db("purchase_request_items")
      .join("materials", "purchase_request_items.material_id", "materials.id")
      .whereIn("pr_id", prIds)
      .select(
        "purchase_request_items.id",
        "purchase_request_items.pr_id",
        "purchase_request_items.material_id",
        "purchase_request_items.quantity", 
        "materials.name as material_name", 
        "materials.sku as material_sku",
        "materials.unit"
      );

    return prs.map(pr => ({
      ...pr,
      items: items.filter(i => i.pr_id === pr.id)
    }));
  }

  static async approvePR(prId: string, status: "Approved" | "Rejected", userId: string) {
    return await db.transaction(async (trx) => {
      const pr = await trx("purchase_requests").where({ id: prId }).first();
      if (!pr) throw new Error("NOT_FOUND");
      if (pr.status !== "Pending") throw new Error("INVALID_TRANSITION");

      // Segregation of Duties: requesters cannot approve their own PR
      if (pr.user_id && pr.user_id === userId) {
        throw new Error("SELF_APPROVAL_FORBIDDEN");
      }

      const [updated] = await trx("purchase_requests").where({ id: prId }).update({ status }).returning("*");

      await trx("audit_logs").insert({
        user_id: userId, action_type: `APPROVE_PR`, entity_name: "PURCHASE_REQUEST", entity_id: prId,
        description: `PR ${status} by user`,
      });

      return updated;
    });
  }

  // PO
  static async createPO(userId: string, prId: string, supplierId: string, items: { material_id: string; quantity: number, unit_price: number }[]) {
    const created = await db.transaction(async (trx) => {
      const pr = await trx("purchase_requests").where({ id: prId }).first();
      if (!pr) throw new Error("PR_NOT_FOUND");
      if (pr.status !== "Approved") throw new Error("PR_NOT_APPROVED");

      const supplier = await trx("suppliers").where({ id: supplierId, is_active: true }).first();
      if (!supplier) throw new Error("INACTIVE_OR_INVALID_SUPPLIER");

      const matIds = items.map(item => item.material_id);
      if (new Set(matIds).size !== matIds.length) {
        throw new Error("DUPLICATE_MATERIAL");
      }

      const [po] = await trx("purchase_orders").insert({
        pr_id: prId,
        supplier_id: supplierId,
        user_id: userId,
        issue_date: new Date(),
        status: "Issued",
      }).returning("*");


      const poItems = items.map(item => ({
        po_id: po.id,
        material_id: item.material_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      }));
      await trx("purchase_order_items").insert(poItems);

      // Mark PR as Fulfilled (or partially fulfilled, MVP simplifies to Fulfilled)
      await trx("purchase_requests").where({ id: prId }).update({ status: "Fulfilled" });

      await trx("audit_logs").insert({
        user_id: userId, action_type: "CREATE_PO", entity_name: "PURCHASE_ORDER", entity_id: po.id,
        description: `Created PO for PR ${prId}`,
      });

      return { po, supplierName: supplier.name };
    });

    void IntegrationService.emitOperationalEvent("po_issued", {
      po_id: created.po.id,
      pr_id: prId,
      supplier_id: supplierId,
      supplier_name: created.supplierName,
      item_count: items.length,
    });

    return created.po;
  }

  private static roundQty(value: number): number {
    return Math.round(value * 10000) / 10000;
  }

  private static async getReceivedQuantityMap(queryClient: any, poItemIds: string[]): Promise<Map<string, number>> {
    const receivedMap = new Map<string, number>();
    if (poItemIds.length === 0) return receivedMap;

    const rows = await queryClient("goods_receipt_items")
      .whereIn("po_item_id", poItemIds)
      .select("po_item_id", "received_quantity");

    if (!Array.isArray(rows)) return receivedMap;
    for (const row of rows) {
      const prev = receivedMap.get(row.po_item_id) || 0;
      receivedMap.set(row.po_item_id, this.roundQty(prev + Number(row.received_quantity || 0)));
    }
    return receivedMap;
  }

  static async getPOs() {
    const pos = await db("purchase_orders")
      .join("suppliers", "purchase_orders.supplier_id", "suppliers.id")
      .select("purchase_orders.*", "suppliers.name as supplier_name")
      .orderBy("issue_date", "desc");

    if (pos.length === 0) return pos;

    const poIds = pos.map((po: any) => po.id);
    const items = await db("purchase_order_items")
      .join("materials", "purchase_order_items.material_id", "materials.id")
      .whereIn("po_id", poIds)
      .select(
        "purchase_order_items.id as po_item_id",
        "purchase_order_items.po_id",
        "purchase_order_items.material_id",
        "purchase_order_items.quantity",
        "purchase_order_items.unit_price",
        "materials.name as material_name",
        "materials.sku as material_sku",
        "materials.unit"
      );

    const poItemIds = items.map((i: any) => i.po_item_id).filter(Boolean);
    const receivedMap = await this.getReceivedQuantityMap(db, poItemIds);

    return pos.map((po: any) => ({
      ...po,
      items: items
        .filter((i: any) => i.po_id === po.id)
        .map((i: any) => {
          const receivedQty = receivedMap.get(i.po_item_id) || 0;
          const remainingQty = Math.max(0, this.roundQty(Number(i.quantity) - receivedQty));
          return {
            ...i,
            received_quantity: receivedQty,
            remaining_quantity: remainingQty,
          };
        }),
    }));
  }

  static async getPOById(id: string) {
    const po = await db("purchase_orders")
      .join("suppliers", "purchase_orders.supplier_id", "suppliers.id")
      .where("purchase_orders.id", id)
      .select("purchase_orders.*", "suppliers.name as supplier_name")
      .first();

    if (!po) throw new Error("PO_NOT_FOUND");

    const items = await db("purchase_order_items")
      .join("materials", "purchase_order_items.material_id", "materials.id")
      .where("po_id", id)
      .select(
        "purchase_order_items.id as po_item_id",
        "purchase_order_items.po_id",
        "purchase_order_items.material_id",
        "purchase_order_items.quantity",
        "purchase_order_items.unit_price",
        "materials.name as material_name",
        "materials.sku as material_sku",
        "materials.unit"
      );

    const poItemIds = items.map((i: any) => i.po_item_id).filter(Boolean);
    const receivedMap = await this.getReceivedQuantityMap(db, poItemIds);

    return {
      ...po,
      items: items.map((i: any) => {
        const receivedQty = receivedMap.get(i.po_item_id) || 0;
        const remainingQty = Math.max(0, this.roundQty(Number(i.quantity) - receivedQty));
        return {
          ...i,
          received_quantity: receivedQty,
          remaining_quantity: remainingQty,
        };
      }),
    };
  }

  // Goods Receipt
  static async createGoodsReceipt(userId: string, poId: string, items: { po_item_id: string; received_quantity: number }[]) {
    return await db.transaction(async (trx) => {
      const po = await lockForUpdate(trx("purchase_orders").where({ id: poId })).first();
      if (!po) throw new Error("PO_NOT_FOUND");
      if (po.status !== "Issued" && po.status !== "Partially_Received") throw new Error("INVALID_PO_STATUS");

      const poItemIds = items.map(item => item.po_item_id);
      if (new Set(poItemIds).size !== poItemIds.length) {
        throw new Error("DUPLICATE_PO_ITEM");
      }

      const allPoItems = await trx("purchase_order_items")
        .where({ po_id: poId })
        .select("id", "po_id", "material_id", "quantity");

      const allPoItemIds = allPoItems.map((it: any) => it.id);
      const receivedMap = await this.getReceivedQuantityMap(trx, allPoItemIds);

      const resolvedItems: Array<{ poItem: any; received_quantity: number }> = [];
      for (const item of items) {
        const poItem = allPoItems.find((it: any) => it.id === item.po_item_id);
        if (!poItem) throw new Error("PO_ITEM_NOT_FOUND");

        const alreadyReceived = receivedMap.get(poItem.id) || 0;
        const remainingQty = this.roundQty(Number(poItem.quantity) - alreadyReceived);
        const incomingQty = Number(item.received_quantity);

        if (incomingQty > remainingQty + 1e-9) {
          throw new Error("OVER_RECEIPT");
        }

        receivedMap.set(poItem.id, this.roundQty(alreadyReceived + incomingQty));
        resolvedItems.push({ poItem, received_quantity: incomingQty });
      }

      const [gr] = await trx("goods_receipts").insert({
        po_id: poId,
        user_id: userId,
        receipt_date: new Date(),
      }).returning("*");

      // Acquire inventory locks in deterministic material_id order to avoid deadlocks.
      resolvedItems.sort((a, b) => String(a.poItem.material_id).localeCompare(String(b.poItem.material_id)));

      for (const { poItem, received_quantity } of resolvedItems) {
        await trx("goods_receipt_items").insert({
          receipt_id: gr.id,
          po_item_id: poItem.id,
          received_quantity,
        });

        // INTEGRATION WITH INVENTORY SERVICE
        await InventoryService.recordTransaction(
          poItem.material_id,
          received_quantity,
          "Receipt",
          userId,
          gr.id,
          trx
        );
      }

      const allFulfilled =
        allPoItems.length > 0 &&
        allPoItems.every((it: any) => (receivedMap.get(it.id) || 0) >= Number(it.quantity) - 1e-6);
      const nextStatus = allFulfilled ? "Completed" : "Partially_Received";

      await trx("purchase_orders").where({ id: poId }).update({ status: nextStatus });

      await trx("audit_logs").insert({
        user_id: userId,
        action_type: "CREATE_GR",
        entity_name: "GOODS_RECEIPT",
        entity_id: gr.id,
        description: `Created GR for PO ${poId} (status: ${nextStatus})`,
      });

      return { ...gr, po_status: nextStatus };
    });
  }
}
