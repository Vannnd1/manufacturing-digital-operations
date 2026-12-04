import request from "supertest";
import app from "../app";
import db, { closeDatabaseConnection } from "../db";
import { seed as seedRolesAndAdmin } from "../../db/seeds/01_roles_and_admin";

describe("Real PostgreSQL End-to-End & Concurrency Proof", () => {
  const prevVerifyAuthDb = process.env.VERIFY_AUTH_DB;

  let adminToken = "";
  let managerToken = "";
  let purchasingToken = "";
  let warehouseToken = "";
  let productionToken = "";
  let qcToken = "";

  let rolesByName: Record<string, string> = {};

  beforeAll(async () => {
    process.env.VERIFY_AUTH_DB = "true";

    const dbCheck = await db.raw("SELECT current_database() AS db_name");
    const dbName = String(dbCheck.rows?.[0]?.db_name || "");
    if (!dbName.endsWith("_test")) {
      throw new Error(
        `Refusing to run destructive PostgreSQL integration tests against non-test database "${dbName}".`
      );
    }

    await db.migrate.rollback(undefined, true);
    await db.migrate.latest();
    await seedRolesAndAdmin(db);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@mfg.com", password: "admin123" });

    if (loginRes.status !== 200) {
      throw new Error(`Admin login failed during setup: ${JSON.stringify(loginRes.body)}`);
    }
    adminToken = loginRes.body.token;

    const rolesRes = await request(app)
      .get("/api/users/roles")
      .set("Authorization", `Bearer ${adminToken}`);
    if (rolesRes.status !== 200) {
      throw new Error(`Roles fetch failed during setup: ${JSON.stringify(rolesRes.body)}`);
    }
    for (const r of rolesRes.body) {
      rolesByName[r.name] = r.id;
    }
  });

  afterAll(async () => {
    process.env.VERIFY_AUTH_DB = prevVerifyAuthDb;
    await closeDatabaseConnection();
  });

  it("1. Fresh migrations produce clean schema without unsolicited demo master data", async () => {
    const [matCount, prodCount, supCount] = await Promise.all([
      db("materials").count("* as c").first(),
      db("products").count("* as c").first(),
      db("suppliers").count("* as c").first(),
    ]);

    expect(Number(matCount?.c || 0)).toBe(0);
    expect(Number(prodCount?.c || 0)).toBe(0);
    expect(Number(supCount?.c || 0)).toBe(0);
  });

  it("2. Admin creates real bcrypt-hashed staff accounts and deactivated JWT is rejected immediately", async () => {
    const staffSpecs = [
      { key: "superuser", name: "Break-Glass Owner", email: "superuser.pg@company.test", role: "Superuser" },
      { key: "manager", name: "Plant Manager", email: "manager.pg@company.test", role: "Manager" },
      { key: "purchasing", name: "Purchasing Staff", email: "purchasing.pg@company.test", role: "Purchasing" },
      { key: "warehouse", name: "Warehouse Staff", email: "warehouse.pg@company.test", role: "Warehouse" },
      { key: "production", name: "Production Lead", email: "production.pg@company.test", role: "Production" },
      { key: "qc", name: "QC Inspector", email: "qc.pg@company.test", role: "QC" },
    ];

    const tokens: Record<string, string> = {};
    for (const spec of staffSpecs) {
      const created = await request(app)
        .post("/api/users")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: spec.name,
          email: spec.email,
          password: "Password123!",
          role_id: rolesByName[spec.role],
        });
      expect(created.status).toBe(201);
      expect(created.body.password_hash).toBeUndefined();

      const login = await request(app)
        .post("/api/auth/login")
        .send({ email: spec.email, password: "Password123!" });
      expect(login.status).toBe(200);
      tokens[spec.key] = login.body.token;
    }

    managerToken = tokens.manager;
    purchasingToken = tokens.purchasing;
    warehouseToken = tokens.warehouse;
    productionToken = tokens.production;
    qcToken = tokens.qc;

    // Non-admin cannot create accounts
    const nonAdminAttempt = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${warehouseToken}`)
      .send({
        name: "Unauthorized",
        email: "unauth@company.test",
        password: "Password123!",
        role_id: rolesByName["Warehouse"],
      });
    expect(nonAdminAttempt.status).toBe(403);

    // Create temporary user, verify token works, then deactivate and confirm immediate 401
    const tempCreate = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Temp Operator",
        email: "temp.op@company.test",
        password: "Password123!",
        role_id: rolesByName["Warehouse"],
      });
    expect(tempCreate.status).toBe(201);

    const tempLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "temp.op@company.test", password: "Password123!" });
    expect(tempLogin.status).toBe(200);

    const activeCheck = await request(app)
      .get("/api/materials")
      .set("Authorization", `Bearer ${tempLogin.body.token}`);
    expect(activeCheck.status).toBe(200);

    const deactivate = await request(app)
      .patch(`/api/users/${tempCreate.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ is_active: false });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.is_active).toBe(false);

    const revokedCheck = await request(app)
      .get("/api/materials")
      .set("Authorization", `Bearer ${tempLogin.body.token}`);
    expect(revokedCheck.status).toBe(401);
  });

  it("3. Executes full manufacturing workflow on PostgreSQL: PR -> SoD -> PO -> Partial GR -> Production -> QC -> Traceability -> CSV", async () => {
    // 3.1 Master Data
    const supRes = await request(app)
      .post("/api/suppliers")
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({ name: "PT Baja Nusantara", contact_info: "sales@bajanusantara.test", is_active: true });
    expect(supRes.status).toBe(201);
    const supplierId = supRes.body.id;

    // Master Data Governance: Warehouse cannot alter Material Master; Purchasing creates it
    const whBlockedMat = await request(app)
      .post("/api/materials")
      .set("Authorization", `Bearer ${warehouseToken}`)
      .send({ sku: "RAW-BLOCK-PG", name: "Blocked", unit: "kg", min_stock_threshold: 10 });
    expect(whBlockedMat.status).toBe(403);

    const steelRes = await request(app)
      .post("/api/materials")
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({
        sku: "RAW-STL-PG01",
        name: "=SUM(1+1) Coated Steel Sheet",
        unit: "kg",
        min_stock_threshold: 25,
        hs_code: "7209.16",
        is_active: true,
      });
    expect(steelRes.status).toBe(201);
    const steelId = steelRes.body.id;

    // Duplicate SKU blocked cleanly with 409
    const dupSkuRes = await request(app)
      .post("/api/materials")
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({
        sku: "RAW-STL-PG01",
        name: "Duplicate",
        unit: "kg",
        min_stock_threshold: 10,
      });
    expect(dupSkuRes.status).toBe(409);

    // IT Admin cannot initiate commercial PRs (IT vs Business SoD)
    const adminBlockedPr = await request(app)
      .post("/api/procurement/pr")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ items: [{ material_id: steelId, quantity: 10 }] });
    expect(adminBlockedPr.status).toBe(403);

    const prodRes = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${productionToken}`)
      .send({ sku: "FG-CAB-PG01", name: "Industrial Control Cabinet", unit: "unit" });
    expect(prodRes.status).toBe(201);
    const productId = prodRes.body.id;

    // 3.2 Purchase Request + Segregation of Duties (SoD)
    const prRes = await request(app)
      .post("/api/procurement/pr")
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({ items: [{ material_id: steelId, quantity: 100 }] });
    expect(prRes.status).toBe(201);
    const prId = prRes.body.id;

    // Self-approval forbidden even if attempted
    const selfApprove = await request(app)
      .patch(`/api/procurement/pr/${prId}/approve`)
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({ status: "Approved" });
    expect(selfApprove.status).toBe(403);

    const managerApprove = await request(app)
      .patch(`/api/procurement/pr/${prId}/approve`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ status: "Approved" });
    expect(managerApprove.status).toBe(200);
    expect(managerApprove.body.status).toBe("Approved");

    // 3.3 Purchase Order
    const poRes = await request(app)
      .post("/api/procurement/po")
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({
        pr_id: prId,
        supplier_id: supplierId,
        items: [{ material_id: steelId, quantity: 100, unit_price: 15.5 }],
      });
    expect(poRes.status).toBe(201);
    const poId = poRes.body.id;

    const poDetailRes = await request(app)
      .get(`/api/procurement/po/${poId}`)
      .set("Authorization", `Bearer ${warehouseToken}`);
    expect(poDetailRes.status).toBe(200);
    const poItemId = poDetailRes.body.items[0].po_item_id;
    expect(poDetailRes.body.items[0].remaining_quantity).toBe(100);

    // 3.4 Partial Goods Receipt #1 (60 of 100 kg)
    const gr1 = await request(app)
      .post("/api/procurement/gr")
      .set("Authorization", `Bearer ${warehouseToken}`)
      .send({ po_id: poId, items: [{ po_item_id: poItemId, received_quantity: 60 }] });
    expect(gr1.status).toBe(201);
    expect(gr1.body.po_status).toBe("Partially_Received");

    // Over-receipt on remaining 40 kg rejected (45 > 40)
    const overGr = await request(app)
      .post("/api/procurement/gr")
      .set("Authorization", `Bearer ${warehouseToken}`)
      .send({ po_id: poId, items: [{ po_item_id: poItemId, received_quantity: 45 }] });
    expect(overGr.status).toBe(400);

    // Partial Goods Receipt #2 (remaining 40 kg -> Completed)
    const gr2 = await request(app)
      .post("/api/procurement/gr")
      .set("Authorization", `Bearer ${warehouseToken}`)
      .send({ po_id: poId, items: [{ po_item_id: poItemId, received_quantity: 40 }] });
    expect(gr2.status).toBe(201);
    expect(gr2.body.po_status).toBe("Completed");

    // Check PostgreSQL inventory balance
    const invRow = await db("inventory").where({ material_id: steelId }).first();
    expect(Number(invRow.available_stock)).toBe(100);
    expect(Number(invRow.reserved_stock)).toBe(0);

    // 3.5 Production Order -> Availability -> Reservation -> Record Production
    const prodoRes = await request(app)
      .post("/api/production")
      .set("Authorization", `Bearer ${productionToken}`)
      .send({
        product_id: productId,
        planned_quantity: 5,
        materials: [{ material_id: steelId, required_quantity: 80 }],
      });
    expect(prodoRes.status).toBe(201);
    const prodoId = prodoRes.body.id;

    const availRes = await request(app)
      .get(`/api/production/${prodoId}/availability`)
      .set("Authorization", `Bearer ${productionToken}`);
    expect(availRes.status).toBe(200);
    expect(availRes.body.all_available).toBe(true);

    const reserveRes = await request(app)
      .post(`/api/production/${prodoId}/reserve`)
      .set("Authorization", `Bearer ${productionToken}`);
    expect(reserveRes.status).toBe(200);

    const invAfterReserve = await db("inventory").where({ material_id: steelId }).first();
    expect(Number(invAfterReserve.available_stock)).toBe(20);
    expect(Number(invAfterReserve.reserved_stock)).toBe(80);

    const recordRes = await request(app)
      .post(`/api/production/${prodoId}/record`)
      .set("Authorization", `Bearer ${productionToken}`)
      .send({ actual_quantity_produced: 5 });
    expect(recordRes.status).toBe(201);
    const productionRecordId = recordRes.body.id;

    const listOrdersRes = await request(app)
      .get("/api/production")
      .set("Authorization", `Bearer ${productionToken}`);
    expect(listOrdersRes.status).toBe(200);
    const completedOrder = listOrdersRes.body.find((o: any) => o.id === prodoId);
    expect(completedOrder).toBeDefined();
    expect(completedOrder.status).toBe("Completed");
    expect(completedOrder.actual_quantity).toBe(5);

    const invAfterConsume = await db("inventory").where({ material_id: steelId }).first();
    expect(Number(invAfterConsume.available_stock)).toBe(20);
    expect(Number(invAfterConsume.reserved_stock)).toBe(0);

    // 3.6 Quality Inspection Gate (Production & Manager blocked for strict ISO 9001 SoD)
    const prodBlockedQc = await request(app)
      .post("/api/quality")
      .set("Authorization", `Bearer ${productionToken}`)
      .send({ production_record_id: productionRecordId, pass_quantity: 5, fail_quantity: 0 });
    expect(prodBlockedQc.status).toBe(403);

    const mgrBlockedQc = await request(app)
      .post("/api/quality")
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ production_record_id: productionRecordId, pass_quantity: 5, fail_quantity: 0 });
    expect(mgrBlockedQc.status).toBe(403);

    const badSumQc = await request(app)
      .post("/api/quality")
      .set("Authorization", `Bearer ${qcToken}`)
      .send({ production_record_id: productionRecordId, pass_quantity: 4, fail_quantity: 0 });
    expect(badSumQc.status).toBe(400);

    const qcRes = await request(app)
      .post("/api/quality")
      .set("Authorization", `Bearer ${qcToken}`)
      .send({
        production_record_id: productionRecordId,
        pass_quantity: 4,
        fail_quantity: 1,
        defects: [{ defect_reason: "Surface scratch on cabinet door", quantity: 1 }],
      });
    expect(qcRes.status).toBe(201);

    const fgRow = await db("finished_goods_records").where({ inspection_id: qcRes.body.id }).first();
    expect(Number(fgRow.quantity)).toBe(4);

    // 3.7 5-Stage Traceability & Audit Trail
    const traceRes = await request(app)
      .get(`/api/audit/traceability/prodo/${prodoId}`)
      .set("Authorization", `Bearer ${managerToken}`);
    expect(traceRes.status).toBe(200);
    expect(traceRes.body.order.status).toBe("Completed");
    expect(traceRes.body.bom_requirements.length).toBe(1);
    expect(traceRes.body.stock_movements.length).toBe(2); // Reservation + Consumption
    expect(traceRes.body.production_record.id).toBe(productionRecordId);
    expect(traceRes.body.quality_inspection.pass_quantity).toBe(4);
    expect(traceRes.body.defects.length).toBe(1);
    expect(traceRes.body.finished_goods.quantity).toBe(4);
    expect(traceRes.body.upstream_procurement.length).toBe(2); // 2 partial GRs from PT Baja Nusantara

    // 3.8 CSV Export with Formula Injection Protection
    const csvRes = await request(app)
      .get("/api/reports/export?type=inventory&range=all")
      .set("Authorization", `Bearer ${managerToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("RAW-STL-PG01");
    expect(csvRes.text).toContain("'=SUM(1+1) Coated Steel Sheet");
  });

  it("4. Enforces row-level locking under concurrent transactions (Promise.all) without overselling or negative stock", async () => {
    // Seed a dedicated material with exactly 10 units in stock
    const matRes = await request(app)
      .post("/api/materials")
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({
        sku: "RAW-LOCK-PG01",
        name: "Concurrent Lock Test Material",
        unit: "pcs",
        min_stock_threshold: 2,
      });
    expect(matRes.status).toBe(201);
    const matId = matRes.body.id;

    const adjRes = await request(app)
      .post("/api/inventory/transaction")
      .set("Authorization", `Bearer ${warehouseToken}`)
      .send({ material_id: matId, quantity_change: 10, type: "Receipt" });
    expect(adjRes.status).toBe(201);

    const prod = await db("products").first();
    const orderA = await request(app)
      .post("/api/production")
      .set("Authorization", `Bearer ${productionToken}`)
      .send({
        product_id: prod.id,
        planned_quantity: 1,
        materials: [{ material_id: matId, required_quantity: 8 }],
      });
    const orderB = await request(app)
      .post("/api/production")
      .set("Authorization", `Bearer ${productionToken}`)
      .send({
        product_id: prod.id,
        planned_quantity: 1,
        materials: [{ material_id: matId, required_quantity: 8 }],
      });
    expect(orderA.status).toBe(201);
    expect(orderB.status).toBe(201);

    // Concurrent reservation for 8 + 8 = 16 when only 10 available -> exactly 1 succeeds, 1 conflicts (409)
    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/production/${orderA.body.id}/reserve`)
        .set("Authorization", `Bearer ${productionToken}`),
      request(app)
        .post(`/api/production/${orderB.body.id}/reserve`)
        .set("Authorization", `Bearer ${productionToken}`),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const invAfterRace = await db("inventory").where({ material_id: matId }).first();
    expect(Number(invAfterRace.available_stock)).toBe(2);
    expect(Number(invAfterRace.reserved_stock)).toBe(8);

    // Concurrent Goods Receipt race on a single PO for 10 units: two parallel requests for 8 each
    const sup = await db("suppliers").first();
    const pr = await request(app)
      .post("/api/procurement/pr")
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({ items: [{ material_id: matId, quantity: 10 }] });
    await request(app)
      .patch(`/api/procurement/pr/${pr.body.id}/approve`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({ status: "Approved" });
    const po = await request(app)
      .post("/api/procurement/po")
      .set("Authorization", `Bearer ${purchasingToken}`)
      .send({
        pr_id: pr.body.id,
        supplier_id: sup.id,
        items: [{ material_id: matId, quantity: 10, unit_price: 20 }],
      });
    const poDetails = await request(app)
      .get(`/api/procurement/po/${po.body.id}`)
      .set("Authorization", `Bearer ${warehouseToken}`);
    const poItemId = poDetails.body.items[0].po_item_id;

    const [grRaceA, grRaceB] = await Promise.all([
      request(app)
        .post("/api/procurement/gr")
        .set("Authorization", `Bearer ${warehouseToken}`)
        .send({ po_id: po.body.id, items: [{ po_item_id: poItemId, received_quantity: 8 }] }),
      request(app)
        .post("/api/procurement/gr")
        .set("Authorization", `Bearer ${warehouseToken}`)
        .send({ po_id: po.body.id, items: [{ po_item_id: poItemId, received_quantity: 8 }] }),
    ]);

    const grStatuses = [grRaceA.status, grRaceB.status].sort((a, b) => a - b);
    expect(grStatuses).toEqual([201, 400]);

    const invAfterGrRace = await db("inventory").where({ material_id: matId }).first();
    expect(Number(invAfterGrRace.available_stock)).toBe(10); // 2 + 8 (never 2 + 16)
  });
});
