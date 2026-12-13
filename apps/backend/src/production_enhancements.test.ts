import request from "supertest";
import jwt from "jsonwebtoken";
import app from "./app";
import db from "./db";

const prodId = "11111111-1111-1111-1111-111111111111";
const matId = "22222222-2222-2222-2222-222222222222";
const prodoId = "33333333-3333-3333-3333-333333333333";
const inspId = "44444444-4444-4444-4444-444444444444";

const secret = process.env.JWT_SECRET || "supersecretjwtkey_for_mvp_only";
const prodToken = jwt.sign({ userId: "user-p", role: "Production" }, secret);
const qcToken = jwt.sign({ userId: "user-q", role: "QC" }, secret);
const warehouseToken = jwt.sign({ userId: "user-w", role: "Warehouse" }, secret);

const txMock = {
  invUpdates: [] as any[],
  txInserts: [] as any[],
  resUpdates: [] as any[],
  resDeletes: [] as any[],
  prodoUpdates: [] as any[],
  prodoInserts: [] as any[],
  inspUpdates: [] as any[],
  inspectionRow: {
    id: inspId,
    production_record_id: "prec-1",
    fail_quantity: 4,
    fail_disposition: "Pending" as string | null,
  },
};

jest.mock("./db", () => {
  const mDb: any = jest.fn((table: string) => {
    if (table === "products") {
      return {
        where: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({ id: prodId, sku: "PROD-AC", name: "AC Unit", unit: "unit" }),
      };
    }
    if (table === "product_bom_items") {
      const chain: any = {
        join: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        then: jest.fn((cb: any) =>
          cb([
            {
              id: "bom-1",
              product_id: prodId,
              material_id: matId,
              quantity_per_unit: "2.5000",
              material_sku: "MAT-1",
              material_name: "Copper Coil",
              unit: "kg",
              is_active: true,
            },
          ])
        ),
      };
      return chain;
    }
    return {};
  });

  mDb.transaction = jest.fn(async (cb: any) => {
    const trx: any = jest.fn((table: string) => {
      if (table === "products") {
        return {
          where: jest.fn().mockReturnThis(),
          first: jest.fn().mockResolvedValue({ id: prodId, sku: "PROD-AC", name: "AC Unit", unit: "unit" }),
        };
      }
      if (table === "materials") {
        return {
          where: jest.fn().mockReturnThis(),
          first: jest.fn().mockResolvedValue({ id: matId, is_active: true }),
        };
      }
      if (table === "product_bom_items") {
        return {
          where: jest.fn().mockImplementation(() => ({
            delete: jest.fn().mockResolvedValue(1),
            then: (fn: any) => Promise.resolve(fn([{ id: "bom-1", material_id: matId, quantity_per_unit: 2 }])),
          })),
          insert: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([
              { id: "bom-1", product_id: prodId, material_id: matId, quantity_per_unit: "2.0000" },
            ]),
          }),
        };
      }
      if (table === "production_orders") {
        return {
          where: jest.fn().mockImplementation(() => ({
            first: jest.fn().mockResolvedValue({ id: prodoId, product_id: prodId, planned_quantity: 100, status: "Ready" }),
            update: jest.fn((u: any) => {
              txMock.prodoUpdates.push(u);
              return Promise.resolve(1);
            }),
          })),
          insert: jest.fn((payload: any) => {
            txMock.prodoInserts.push(payload);
            return {
              returning: jest.fn().mockResolvedValue([{ id: "rework-wo-1", ...payload }]),
            };
          }),
        };
      }
      if (table === "production_order_materials") {
        return {
          where: jest.fn().mockResolvedValue([{ material_id: matId, required_quantity: 200 }]),
          insert: jest.fn().mockResolvedValue([1]),
        };
      }
      if (table === "material_reservations") {
        return {
          where: jest.fn().mockImplementation(() => ({
            then: (fn: any) => Promise.resolve(fn([{ id: "res-1", material_id: matId, reserved_quantity: 200 }])),
            update: jest.fn((u: any) => {
              txMock.resUpdates.push(u);
              return Promise.resolve(1);
            }),
            delete: jest.fn(() => {
              txMock.resDeletes.push("res-1");
              return Promise.resolve(1);
            }),
          })),
        };
      }
      if (table === "inventory") {
        return {
          where: jest.fn().mockImplementation(() => ({
            first: jest.fn().mockResolvedValue({ available_stock: 50, reserved_stock: 200 }),
            update: jest.fn((u: any) => {
              txMock.invUpdates.push(u);
              return Promise.resolve(1);
            }),
          })),
        };
      }
      if (table === "inventory_transactions") {
        return {
          insert: jest.fn((row: any) => {
            txMock.txInserts.push(row);
            return { returning: jest.fn().mockResolvedValue([{ id: "tx-1", ...row }]) };
          }),
        };
      }
      if (table === "production_records") {
        return {
          join: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          select: jest.fn().mockReturnThis(),
          first: jest.fn().mockResolvedValue({ prodo_id: prodoId, product_id: prodId, planned_quantity: 100 }),
          insert: jest.fn((row: any) => ({
            returning: jest.fn().mockResolvedValue([{ id: "prec-batch-1", ...row }]),
          })),
        };
      }
      if (table === "quality_inspections") {
        return {
          where: jest.fn().mockImplementation(() => ({
            first: jest.fn().mockResolvedValue({ ...txMock.inspectionRow }),
            update: jest.fn((u: any) => {
              txMock.inspUpdates.push(u);
              return { returning: jest.fn().mockResolvedValue([{ ...txMock.inspectionRow, ...u }]) };
            }),
          })),
        };
      }
      if (table === "audit_logs") {
        return { insert: jest.fn().mockResolvedValue([1]) };
      }
      return {};
    });
    return await cb(trx);
  });

  return mDb;
});

describe("Master BOM, Partial Multi-Shift Production, and QC Disposition", () => {
  beforeEach(() => {
    txMock.invUpdates = [];
    txMock.txInserts = [];
    txMock.resUpdates = [];
    txMock.resDeletes = [];
    txMock.prodoUpdates = [];
    txMock.prodoInserts = [];
    txMock.inspUpdates = [];
    txMock.inspectionRow = {
      id: inspId,
      production_record_id: "prec-1",
      fail_quantity: 4,
      fail_disposition: "Pending",
    };
    void db;
  });

  it("GET /api/products/:id/bom returns normalized numeric quantity_per_unit", async () => {
    const res = await request(app)
      .get(`/api/products/${prodId}/bom`)
      .set("Authorization", `Bearer ${prodToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      expect.objectContaining({
        material_id: matId,
        quantity_per_unit: 2.5,
        material_sku: "MAT-1",
      }),
    ]);
  });

  it("PUT /api/products/:id/bom blocks Warehouse role and rejects duplicate materials", async () => {
    const forbidden = await request(app)
      .put(`/api/products/${prodId}/bom`)
      .set("Authorization", `Bearer ${warehouseToken}`)
      .send({ items: [{ material_id: matId, quantity_per_unit: 2 }] });
    expect(forbidden.status).toBe(403);

    const dup = await request(app)
      .put(`/api/products/${prodId}/bom`)
      .set("Authorization", `Bearer ${prodToken}`)
      .send({
        items: [
          { material_id: matId, quantity_per_unit: 2 },
          { material_id: matId, quantity_per_unit: 3 },
        ],
      });
    expect(dup.status).toBe(400);

    const ok = await request(app)
      .put(`/api/products/${prodId}/bom`)
      .set("Authorization", `Bearer ${prodToken}`)
      .send({ items: [{ material_id: matId, quantity_per_unit: 2 }] });
    expect(ok.status).toBe(200);
    expect(ok.body[0].quantity_per_unit).toBe(2);
  });

  it("POST /api/production/:id/record with is_final=false keeps order In_Progress and consumes proportionally", async () => {
    const res = await request(app)
      .post(`/api/production/${prodoId}/record`)
      .set("Authorization", `Bearer ${prodToken}`)
      .send({ actual_quantity_produced: 40, is_final: false, shift_label: "Shift 1 (Morning)" });

    expect(res.status).toBe(201);
    expect(res.body.order_status).toBe("In_Progress");
    expect(txMock.prodoUpdates).toContainEqual({ status: "In_Progress" });
    // 40/100 * 200 reserved = 80 consumed, 120 remaining reserved
    expect(txMock.txInserts).toContainEqual(
      expect.objectContaining({ transaction_type: "Consumption", quantity_change: -80 })
    );
    expect(txMock.resUpdates).toContainEqual({ reserved_quantity: 120 });
  });

  it("POST /api/production/:id/record with is_final=true and release_unused_materials=true releases unused stock", async () => {
    const res = await request(app)
      .post(`/api/production/${prodoId}/record`)
      .set("Authorization", `Bearer ${prodToken}`)
      .send({ actual_quantity_produced: 75, is_final: true, release_unused_materials: true });

    expect(res.status).toBe(201);
    expect(res.body.order_status).toBe("Completed");
    // 75/100 * 200 = 150 consumed, 50 released
    expect(txMock.txInserts).toContainEqual(
      expect.objectContaining({ transaction_type: "Consumption", quantity_change: -150 })
    );
    expect(txMock.txInserts).toContainEqual(
      expect.objectContaining({ transaction_type: "Release", quantity_change: 50 })
    );
    expect(txMock.resDeletes).toContain("res-1");
  });

  it("POST /api/quality/:id/disposition spawns a Rework order, blocks duplicate disposition, and enforces RBAC", async () => {
    const forbidden = await request(app)
      .post(`/api/quality/${inspId}/disposition`)
      .set("Authorization", `Bearer ${prodToken}`)
      .send({ disposition: "Rework" });
    expect(forbidden.status).toBe(403);

    const reworkRes = await request(app)
      .post(`/api/quality/${inspId}/disposition`)
      .set("Authorization", `Bearer ${qcToken}`)
      .send({ disposition: "Rework", notes: "Re-braze joints" });

    expect(reworkRes.status).toBe(200);
    expect(reworkRes.body.fail_disposition).toBe("Rework");
    expect(reworkRes.body.rework_prodo_id).toBe("rework-wo-1");
    expect(txMock.prodoInserts[0]).toEqual(
      expect.objectContaining({
        product_id: prodId,
        planned_quantity: 4,
        order_type: "Rework",
        parent_prodo_id: prodoId,
      })
    );

    // Already disposed -> 409 Conflict
    txMock.inspectionRow.fail_disposition = "Rework";
    const dupRes = await request(app)
      .post(`/api/quality/${inspId}/disposition`)
      .set("Authorization", `Bearer ${qcToken}`)
      .send({ disposition: "Scrap" });
    expect(dupRes.status).toBe(409);
  });
});
