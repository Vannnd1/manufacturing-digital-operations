import request from "supertest";
import app from "./app";
import jwt from "jsonwebtoken";
import crypto from "crypto";

jest.mock("./db", () => {
  const mDb: any = jest.fn(() => ({
    where: jest.fn().mockReturnThis(),
    whereIn: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    first: jest.fn().mockResolvedValue(null),
    select: jest.fn().mockReturnThis(),
    join: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    then: jest.fn((cb: any) => Promise.resolve(cb([]))),
  }));
  mDb.transaction = jest.fn(async (cb: any) => cb(mDb));
  return mDb;
});

describe("RBAC Read Isolation Enforcement (GET routes)", () => {
  const JWT_SECRET = process.env.JWT_SECRET || "supersecretjwtkey_for_mvp_only";
  const sign = (role: string) =>
    jwt.sign({ userId: crypto.randomUUID(), role }, JWT_SECRET);

  const superuserToken = sign("Superuser");
  const adminToken = sign("Admin");
  const purchasingToken = sign("Purchasing");
  const warehouseToken = sign("Warehouse");
  const productionToken = sign("Production");
  const qcToken = sign("QC");

  it("allows Superuser and IT Admin read access across operational GET views", async () => {
    for (const token of [superuserToken, adminToken]) {
      const prRes = await request(app).get("/api/procurement/pr").set("Authorization", `Bearer ${token}`);
      expect(prRes.status).toBe(200);
      const poRes = await request(app).get("/api/production").set("Authorization", `Bearer ${token}`);
      expect(poRes.status).toBe(200);
      const qcRes = await request(app).get("/api/quality").set("Authorization", `Bearer ${token}`);
      expect(qcRes.status).toBe(200);
    }
  });

  it("forbids Production and QC from reading Procurement PRs/POs or Suppliers", async () => {
    for (const token of [productionToken, qcToken]) {
      const prRes = await request(app)
        .get("/api/procurement/pr")
        .set("Authorization", `Bearer ${token}`);
      expect(prRes.status).toBe(403);
      expect(prRes.body.code).toBe("FORBIDDEN");

      const poRes = await request(app)
        .get("/api/procurement/po")
        .set("Authorization", `Bearer ${token}`);
      expect(poRes.status).toBe(403);
      expect(poRes.body.code).toBe("FORBIDDEN");

      const supRes = await request(app)
        .get("/api/suppliers")
        .set("Authorization", `Bearer ${token}`);
      expect(supRes.status).toBe(403);
      expect(supRes.body.code).toBe("FORBIDDEN");
    }
  });

  it("allows Warehouse to read POs/Suppliers to plan Goods Receipts", async () => {
    const poRes = await request(app)
      .get("/api/procurement/po")
      .set("Authorization", `Bearer ${warehouseToken}`);
    expect(poRes.status).toBe(200);

    const supRes = await request(app)
      .get("/api/suppliers")
      .set("Authorization", `Bearer ${warehouseToken}`);
    expect(supRes.status).toBe(200);
  });

  it("forbids Purchasing from reading Production Orders", async () => {
    const res = await request(app)
      .get("/api/production")
      .set("Authorization", `Bearer ${purchasingToken}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("FORBIDDEN");
  });

  it("forbids Purchasing and Warehouse from reading Quality Control inspections", async () => {
    for (const token of [purchasingToken, warehouseToken]) {
      const listRes = await request(app)
        .get("/api/quality")
        .set("Authorization", `Bearer ${token}`);
      expect(listRes.status).toBe(403);
      expect(listRes.body.code).toBe("FORBIDDEN");

      const pendingRes = await request(app)
        .get("/api/quality/pending")
        .set("Authorization", `Bearer ${token}`);
      expect(pendingRes.status).toBe(403);
      expect(pendingRes.body.code).toBe("FORBIDDEN");
    }
  });

  it("allows Production to inspect Quality Control records in read-only scope", async () => {
    const res = await request(app)
      .get("/api/quality")
      .set("Authorization", `Bearer ${productionToken}`);
    expect(res.status).toBe(200);
  });
});
