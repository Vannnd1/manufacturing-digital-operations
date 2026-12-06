import request from "supertest";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import app from "./app";
import { IntegrationService } from "./services/integration.service";
import { ReportsService } from "./services/reports.service";

const ADMIN_USER_ID = crypto.randomUUID();
const MANAGER_USER_ID = crypto.randomUUID();
const WAREHOUSE_USER_ID = crypto.randomUUID();
const MAT_ID = crypto.randomUUID();
const PRODO_ID = crypto.randomUUID();

const createState = () => ({
  integrations: [
    {
      id: "alert-webhooks",
      name: "Plant Notification Webhooks",
      category: "Messaging",
      description: "Dispatches critical machine stoppage and low-stock alerts.",
      auth_type: "webhook",
      status: "available",
      endpoint_url: null as string | null,
      secret_env_var: "TEST_WEBHOOK_SECRET" as string | null,
      config: JSON.stringify({ events: ["low_stock", "qc_fail"], timeout_ms: 5000 }),
      meta: "Not connected · Webhook target URL required",
      last_sync_at: null as Date | null,
      last_error: null as string | null,
      updated_by: null as string | null,
      updated_at: new Date(),
    },
    {
      id: "bi-data-lake",
      name: "PowerBI / Live Data Lake",
      category: "Reporting & BI",
      description: "Exposes real-time OEE and defect yield rates.",
      auth_type: "api_key",
      status: "available",
      endpoint_url: null as string | null,
      secret_env_var: "BI_FEED_API_KEY" as string | null,
      config: JSON.stringify({ format: "json" }),
      meta: "Not connected · REST API feed ready to enable",
      last_sync_at: null as Date | null,
      last_error: null as string | null,
      updated_by: null as string | null,
      updated_at: new Date(),
    },
    {
      id: "opc-ua",
      name: "OPC-UA / MQTT Telemetry",
      category: "Industrial IoT",
      description: "Streams live PLC sensor counts.",
      auth_type: "mqtt",
      status: "available",
      endpoint_url: null as string | null,
      secret_env_var: "OPCUA_MQTT_TOKEN" as string | null,
      config: JSON.stringify({ topic_prefix: "plant/#" }),
      meta: "Not connected",
      last_sync_at: null as Date | null,
      last_error: null as string | null,
      updated_by: null as string | null,
      updated_at: new Date(),
    },
    {
      id: "barcode-rfid",
      name: "Shop-Floor Barcode Scanners",
      category: "Hardware Terminals",
      description: "Direct socket feed from handhelds.",
      auth_type: "api_key",
      status: "available",
      endpoint_url: null as string | null,
      secret_env_var: "BARCODE_TERMINAL_API_KEY" as string | null,
      config: JSON.stringify({ scan_mode: "goods_receipt_and_lot" }),
      meta: "Not connected",
      last_sync_at: null as Date | null,
      last_error: null as string | null,
      updated_by: null as string | null,
      updated_at: new Date(),
    },
  ],
  materials: [
    {
      id: MAT_ID,
      sku: "MAT-COP-001",
      name: "Copper Tube",
      unit: "m",
      min_stock_threshold: 100,
      is_active: true,
    },
  ],
  inventory: [
    {
      material_id: MAT_ID,
      available_stock: 200,
      reserved_stock: 10,
    },
  ],
  inventory_transactions: [] as any[],
  production_orders: [
    {
      id: PRODO_ID,
      product_id: crypto.randomUUID(),
      planned_quantity: 50,
      status: "Ready",
    },
  ],
  material_reservations: [
    {
      id: crypto.randomUUID(),
      prodo_id: PRODO_ID,
      material_id: MAT_ID,
      reserved_quantity: 10,
    },
  ],
  production_records: [] as any[],
  integration_events: [] as any[],
  audit_logs: [] as any[],
});

let dbState = createState();

jest.mock("./db", () => {
  const createBuilder = (table: string) => {
    const whereClauses: Array<Record<string, any>> = [];
    let limitCount: number | null = null;
    const builder: any = {
      select: () => builder,
      orderBy: () => builder,
      forUpdate: () => builder,
      limit: (n: number) => {
        limitCount = n;
        return builder;
      },
      where: (clause: any, val?: any) => {
        if (typeof clause === "object" && clause !== null) {
          whereClauses.push(clause);
        } else if (typeof clause === "string" && val !== undefined) {
          whereClauses.push({ [clause]: val });
        }
        return builder;
      },
      first: async () => {
        const rows = await execute();
        return rows[0] || null;
      },
      insert: (data: any) => {
        const list = Array.isArray(data) ? data : [data];
        const inserted = list.map((item) => ({
          id: item.id || crypto.randomUUID(),
          ...item,
        }));
        (dbState as any)[table].push(...inserted);
        return {
          returning: async () => inserted,
          then: (cb: any) => Promise.resolve(inserted).then(cb),
        };
      },
      update: async (patch: any) => {
        const rows = ((dbState as any)[table] || []).filter(matches);
        rows.forEach((r: any) => Object.assign(r, patch));
        return rows;
      },
      delete: async () => {
        const current = (dbState as any)[table] || [];
        (dbState as any)[table] = current.filter((r: any) => !matches(r));
        return 1;
      },
      then: (cb: any) => execute().then(cb),
    };

    const matches = (row: any) =>
      whereClauses.every((c) => Object.entries(c).every(([k, v]) => row[k] === v));

    const execute = async () => {
      const rows = ((dbState as any)[table] || []).filter(matches);
      return limitCount !== null ? rows.slice(0, limitCount) : rows;
    };

    return builder;
  };

  const mDb: any = (table: string) => createBuilder(table);
  mDb.transaction = jest.fn(async (cb: any) => {
    const trx: any = (table: string) => createBuilder(table);
    return await cb(trx);
  });
  return mDb;
});

describe("Stage 1, 2 & 3 — Integration Registry, Webhooks, Inbound Gateway & BI Feed", () => {
  const JWT_SECRET = process.env.JWT_SECRET || "supersecretjwtkey_for_mvp_only";
  const adminToken = jwt.sign({ userId: ADMIN_USER_ID, role: "Admin" }, JWT_SECRET);
  const managerToken = jwt.sign({ userId: MANAGER_USER_ID, role: "Manager" }, JWT_SECRET);
  const warehouseToken = jwt.sign({ userId: WAREHOUSE_USER_ID, role: "Warehouse" }, JWT_SECRET);
  const originalFetch = global.fetch;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    dbState = createState();
    process.env.TEST_WEBHOOK_SECRET = "secret-value-must-never-leak";
    process.env.BARCODE_TERMINAL_API_KEY = "barcode-key-12345";
    process.env.OPCUA_MQTT_TOKEN = "opcua-key-67890";
    process.env.BI_FEED_API_KEY = "bi-key-abcde";
    process.env.NODE_ENV = originalNodeEnv;
  });

  afterEach(() => {
    delete process.env.TEST_WEBHOOK_SECRET;
    delete process.env.BARCODE_TERMINAL_API_KEY;
    delete process.env.OPCUA_MQTT_TOKEN;
    delete process.env.BI_FEED_API_KEY;
    global.fetch = originalFetch;
    process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  it("rejects unauthenticated access to GET /api/integrations", async () => {
    const res = await request(app).get("/api/integrations");
    expect(res.status).toBe(401);
  });

  it("redacts endpoint_url and config for non-admin operational roles", async () => {
    dbState.integrations[0].endpoint_url = "https://hooks.internal.example/plant";

    const res = await request(app)
      .get("/api/integrations")
      .set("Authorization", `Bearer ${warehouseToken}`);

    expect(res.status).toBe(200);
    const webhook = res.body.find((i: any) => i.id === "alert-webhooks");
    expect(webhook).toBeDefined();
    expect(webhook.endpoint_url).toBeNull();
    expect(webhook.secret_env_var).toBeNull();
    expect(webhook.config).toEqual({});
    expect(webhook.env_configured).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain("secret-value-must-never-leak");
  });

  it("returns full non-secret configuration and env status for Admin", async () => {
    dbState.integrations[0].endpoint_url = "https://hooks.internal.example/plant";

    const res = await request(app)
      .get("/api/integrations")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const webhook = res.body.find((i: any) => i.id === "alert-webhooks");
    expect(webhook.endpoint_url).toBe("https://hooks.internal.example/plant");
    expect(webhook.secret_env_var).toBe("TEST_WEBHOOK_SECRET");
    expect(webhook.env_configured).toBe(true);
    expect(webhook.config).toEqual({ events: ["low_stock", "qc_fail"], timeout_ms: 5000 });
    expect(JSON.stringify(res.body)).not.toContain("secret-value-must-never-leak");
  });

  it("blocks non-admin roles from modifying, testing, or viewing event logs (403)", async () => {
    const patchRes = await request(app)
      .patch("/api/integrations/bi-data-lake")
      .set("Authorization", `Bearer ${warehouseToken}`)
      .send({ status: "connected" });
    expect(patchRes.status).toBe(403);

    const testRes = await request(app)
      .post("/api/integrations/bi-data-lake/test")
      .set("Authorization", `Bearer ${warehouseToken}`);
    expect(testRes.status).toBe(403);

    const eventsRes = await request(app)
      .get("/api/integrations/bi-data-lake/events")
      .set("Authorization", `Bearer ${warehouseToken}`);
    expect(eventsRes.status).toBe(403);
  });

  it("requires an endpoint URL before connecting or testing outbound integrations", async () => {
    const connectRes = await request(app)
      .patch("/api/integrations/alert-webhooks")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "connected" });
    expect(connectRes.status).toBe(400);
    expect(connectRes.body.code).toBe("ENDPOINT_REQUIRED");

    const testRes = await request(app)
      .post("/api/integrations/alert-webhooks/test")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(testRes.status).toBe(400);
    expect(testRes.body.code).toBe("ENDPOINT_REQUIRED");
  });

  it("rejects invalid URI protocols and invalid secret env var names", async () => {
    const badUrl = await request(app)
      .patch("/api/integrations/alert-webhooks")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ endpoint_url: "javascript:alert(1)" });
    expect(badUrl.status).toBe(400);

    const badEnv = await request(app)
      .patch("/api/integrations/alert-webhooks")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ secret_env_var: "lowercase_not_allowed" });
    expect(badEnv.status).toBe(400);
  });

  it("persists configuration updates, merges config JSON, and records audit log", async () => {
    const res = await request(app)
      .patch("/api/integrations/alert-webhooks")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "connected",
        endpoint_url: "https://hooks.slack.com/services/T00/B00/XX",
        config: { timeout_ms: 3000 },
      });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("connected");
    expect(res.body.endpoint_url).toBe("https://hooks.slack.com/services/T00/B00/XX");
    expect(res.body.config).toEqual({ events: ["low_stock", "qc_fail"], timeout_ms: 3000 });
    expect(res.body.meta).toContain("hooks.slack.com");
    expect(dbState.audit_logs).toHaveLength(1);
  });

  it("allows enabling inbound-capable integrations without outbound endpoint_url", async () => {
    const res = await request(app)
      .patch("/api/integrations/bi-data-lake")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "connected" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("connected");
    expect(res.body.endpoint_url).toBeNull();
  });

  it("executes signed HTTP webhook test and logs delivery event", async () => {
    dbState.integrations[0].status = "connected";
    dbState.integrations[0].endpoint_url = "https://hooks.example.com/plant";

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
    });
    global.fetch = fetchMock as any;

    const res = await request(app)
      .post("/api/integrations/alert-webhooks/test")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.http_status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe("https://hooks.example.com/plant");
    expect(init.method).toBe("POST");
    expect(init.headers["X-MfgOps-Event"]).toBe("connection_test");
    const expectedSig = crypto
      .createHmac("sha256", "secret-value-must-never-leak")
      .update(init.body)
      .digest("hex");
    expect(init.headers["X-MfgOps-Signature"]).toBe(`sha256=${expectedSig}`);

    const eventsRes = await request(app)
      .get("/api/integrations/alert-webhooks/events")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body).toHaveLength(1);
    expect(eventsRes.body[0]).toMatchObject({
      integration_id: "alert-webhooks",
      direction: "test",
      event_type: "connection_test",
      status: "success",
      http_status: 200,
    });
  });

  it("marks connected integration as attention when HTTP test fails", async () => {
    dbState.integrations[0].status = "connected";
    dbState.integrations[0].endpoint_url = "https://hooks.example.com/plant";

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      statusText: "Bad Gateway",
    }) as any;

    const res = await request(app)
      .post("/api/integrations/alert-webhooks/test")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
    expect(res.body.http_status).toBe(502);
    expect(res.body.integration.status).toBe("attention");
    expect(dbState.integration_events[0].status).toBe("failed");
  });

  it("verifies non-HTTP protocol readiness without invoking HTTP fetch", async () => {
    dbState.integrations[2].endpoint_url = "opc.tcp://10.0.1.25:4840";
    const fetchMock = jest.fn();
    global.fetch = fetchMock as any;

    const res = await request(app)
      .post("/api/integrations/opc-ua/test")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.mode).toBe("protocol_readiness");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks private network test targets in production mode", async () => {
    const prevJwtSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = JWT_SECRET;
    dbState.integrations[0].endpoint_url = "http://127.0.0.1:8080/hook";

    try {
      const res = await request(app)
        .post("/api/integrations/alert-webhooks/test")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("PRIVATE_NETWORK_BLOCKED");
    } finally {
      if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevJwtSecret;
    }
  });

  it("dispatches outbound webhook only for subscribed operational events", async () => {
    dbState.integrations[0].status = "connected";
    dbState.integrations[0].endpoint_url = "https://hooks.example.com/plant";

    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 202, statusText: "Accepted" });
    global.fetch = fetchMock as any;

    await IntegrationService.emitOperationalEvent("po_issued", { po_id: "po-1" });
    expect(fetchMock).not.toHaveBeenCalled();

    await IntegrationService.emitOperationalEvent("low_stock", {
      sku: "MAT-COP-001",
      available_stock: 5,
      min_stock_threshold: 100,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(dbState.integration_events).toHaveLength(1);
    expect(dbState.integration_events[0]).toMatchObject({
      direction: "outbound",
      event_type: "low_stock",
      status: "success",
      http_status: 202,
    });
  });

  // ── Stage 3: Inbound Ingestion Gateway ────────────────────────────────────
  it("enforces connector enablement, server key presence, and X-API-Key on inbound ingest", async () => {
    // 1. Connector still "available" (disabled) -> 403
    const disabledRes = await request(app)
      .post("/api/integrations/ingest/barcode-rfid")
      .set("X-API-Key", "barcode-key-12345")
      .send({ action: "inventory_receipt", sku: "MAT-COP-001", quantity: 10 });
    expect(disabledRes.status).toBe(403);
    expect(disabledRes.body.code).toBe("INTEGRATION_DISABLED");

    // 2. Enable connector, but server env var missing -> 503
    dbState.integrations[3].status = "connected";
    delete process.env.BARCODE_TERMINAL_API_KEY;
    const missingEnvRes = await request(app)
      .post("/api/integrations/ingest/barcode-rfid")
      .set("X-API-Key", "barcode-key-12345")
      .send({ action: "inventory_receipt", sku: "MAT-COP-001", quantity: 10 });
    expect(missingEnvRes.status).toBe(503);

    // 3. Env var set, wrong API key -> 401
    process.env.BARCODE_TERMINAL_API_KEY = "barcode-key-12345";
    const badKeyRes = await request(app)
      .post("/api/integrations/ingest/barcode-rfid")
      .set("X-API-Key", "wrong-key")
      .send({ action: "inventory_receipt", sku: "MAT-COP-001", quantity: 10 });
    expect(badKeyRes.status).toBe(401);
  });

  it("ingests barcode/scale inventory receipt via SKU and updates stock + audit + event log", async () => {
    dbState.integrations[3].status = "connected";

    const res = await request(app)
      .post("/api/integrations/ingest/barcode-rfid")
      .set("X-API-Key", "barcode-key-12345")
      .send({
        action: "inventory_receipt",
        sku: "MAT-COP-001",
        quantity: 25,
        reference_id: "DOCK-2-SCAN",
      });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.action).toBe("inventory_receipt");
    expect(dbState.inventory[0].available_stock).toBe(225);
    expect(dbState.inventory_transactions).toHaveLength(1);
    expect(dbState.audit_logs[0]).toMatchObject({
      user_id: null,
      action_type: "INVENTORY_RECEIPT",
      entity_id: MAT_ID,
    });
    expect(dbState.integration_events[0]).toMatchObject({
      integration_id: "barcode-rfid",
      direction: "inbound",
      event_type: "inventory_receipt",
      status: "success",
      http_status: 201,
    });
  });

  it("ingests OPC-UA production output and completes Ready production order", async () => {
    dbState.integrations[2].status = "connected";

    const res = await request(app)
      .post("/api/integrations/ingest/opc-ua")
      .set("Authorization", "ApiKey opcua-key-67890")
      .send({
        action: "production_output",
        prodo_id: PRODO_ID,
        actual_quantity: 48,
        external_event_id: "PLC-CYCLE-991",
      });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(dbState.production_orders[0].status).toBe("Completed");
    expect(dbState.material_reservations).toHaveLength(0);
    expect(dbState.inventory[0].reserved_stock).toBe(0);
    expect(dbState.production_records).toHaveLength(1);
    expect(dbState.integration_events[0]).toMatchObject({
      integration_id: "opc-ua",
      direction: "inbound",
      event_type: "production_output",
      status: "success",
    });
  });

  // ── Stage 3: BI Read-Only Feed ────────────────────────────────────────────
  it("serves BI feed via Manager JWT and X-API-Key while blocking Warehouse JWT", async () => {
    const summarySpy = jest.spyOn(ReportsService, "getSummary").mockResolvedValue({
      period: { range: "30d", start_date: null, end_date: null },
      inventory: { total_materials: 28 },
      procurement: {},
      production: {},
      quality: {},
    } as any);

    const forbiddenRes = await request(app)
      .get("/api/integrations/bi/feed?dataset=summary&range=30d")
      .set("Authorization", `Bearer ${warehouseToken}`);
    expect(forbiddenRes.status).toBe(403);

    const managerRes = await request(app)
      .get("/api/integrations/bi/feed?dataset=summary&range=30d")
      .set("Authorization", `Bearer ${managerToken}`);
    expect(managerRes.status).toBe(200);
    expect(managerRes.body.source).toBe("mfgops");
    expect(managerRes.body.dataset).toBe("summary");

    // API Key pull requires bi-data-lake to be connected
    const apiKeyDisabled = await request(app)
      .get("/api/integrations/bi/feed?dataset=summary&range=30d")
      .set("X-API-Key", "bi-key-abcde");
    expect(apiKeyDisabled.status).toBe(403);

    dbState.integrations[1].status = "connected";
    const apiKeyRes = await request(app)
      .get("/api/integrations/bi/feed?dataset=summary&range=30d")
      .set("X-API-Key", "bi-key-abcde");
    expect(apiKeyRes.status).toBe(200);
    expect(summarySpy).toHaveBeenCalledTimes(2);
    expect(dbState.integration_events[0]).toMatchObject({
      integration_id: "bi-data-lake",
      direction: "inbound",
      event_type: "bi_feed_pull",
      status: "success",
    });
  });

  it("returns 404 when integration id does not exist", async () => {
    const res = await request(app)
      .patch("/api/integrations/unknown-connector")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "available" });

    expect(res.status).toBe(404);
  });
});
