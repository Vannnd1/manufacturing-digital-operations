import request from "supertest";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import app from "./app";

const ADMIN_ROLE_ID = crypto.randomUUID();
const WAREHOUSE_ROLE_ID = crypto.randomUUID();
const ADMIN_USER_ID = crypto.randomUUID();
const WAREHOUSE_USER_ID = crypto.randomUUID();

interface MockUserRow {
  id: string;
  role_id: string;
  name: string;
  email: string;
  password_hash: string;
  is_active: boolean;
}

const createState = () => ({
  roles: [
    { id: ADMIN_ROLE_ID, name: "Admin", description: "System Administrator" },
    { id: WAREHOUSE_ROLE_ID, name: "Warehouse", description: "Warehouse Staff" },
  ],
  users: [
    {
      id: ADMIN_USER_ID,
      role_id: ADMIN_ROLE_ID,
      name: "Admin User",
      email: "admin@mfg.com",
      password_hash: "$2b$10$hashedadminpassword",
      is_active: true,
    },
    {
      id: WAREHOUSE_USER_ID,
      role_id: WAREHOUSE_ROLE_ID,
      name: "Warehouse User",
      email: "warehouse@mfg.com",
      password_hash: "$2b$10$hashedwhpassword",
      is_active: true,
    },
  ] as MockUserRow[],
  audit_logs: [] as any[],
});

let dbState = createState();
let simulateRealClient = false;

jest.mock("./db", () => {
  const createBuilder = (table: string) => {
    const whereClauses: Array<Record<string, any>> = [];
    const builder: any = {
      join: () => builder,
      leftJoin: () => builder,
      select: () => builder,
      orderBy: () => builder,
      where: (clause: any, val?: any) => {
        if (typeof clause === "object" && clause !== null) {
          whereClauses.push(clause);
        } else if (typeof clause === "string" && val !== undefined) {
          const col = clause.includes(".") ? clause.split(".").pop()! : clause;
          whereClauses.push({ [col]: val });
        }
        return builder;
      },
      first: async () => {
        const rows = await execute();
        return rows[0] || null;
      },
      insert: async (data: any) => {
        const list = Array.isArray(data) ? data : [data];
        (dbState as any)[table].push(...list);
        return list;
      },
      update: async (patch: any) => {
        const rows = ((dbState as any)[table] || []).filter(matches);
        rows.forEach((r: any) => Object.assign(r, patch));
        return rows;
      },
      then: (cb: any) => execute().then(cb),
    };

    const matches = (row: any) =>
      whereClauses.every((c) => Object.entries(c).every(([k, v]) => row[k] === v));

    const execute = async () => {
      const base = ((dbState as any)[table] || []).filter(matches);
      if (table === "users") {
        return base.map((u: MockUserRow) => {
          const role = dbState.roles.find((r) => r.id === u.role_id);
          return {
            ...u,
            role_name: role?.name || null,
          };
        });
      }
      return base;
    };

    return builder;
  };

  const mDb: any = (table: string) => createBuilder(table);
  mDb.transaction = jest.fn(async (cb: any) => {
    const trx: any = (table: string) => createBuilder(table);
    return await cb(trx);
  });
  Object.defineProperty(mDb, "client", {
    get: () => (simulateRealClient ? { config: { client: "postgresql" } } : undefined),
  });
  return mDb;
});

describe("Phase 2C — Admin User Management & Active Status Enforcement", () => {
  const JWT_SECRET = process.env.JWT_SECRET || "supersecretjwtkey_for_mvp_only";
  const adminToken = jwt.sign({ userId: ADMIN_USER_ID, role: "Admin" }, JWT_SECRET);
  const warehouseToken = jwt.sign({ userId: WAREHOUSE_USER_ID, role: "Warehouse" }, JWT_SECRET);

  beforeEach(() => {
    dbState = createState();
    simulateRealClient = false;
  });

  it("blocks unauthenticated and non-Admin access to /api/users", async () => {
    const unauth = await request(app).get("/api/users");
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${warehouseToken}`);
    expect(forbidden.status).toBe(403);
  });

  it("lists users without exposing password_hash", async () => {
    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
    for (const u of res.body) {
      expect(u.password_hash).toBeUndefined();
      expect(u).toHaveProperty("role_name");
    }
  });

  it("creates a new user with bcrypt-hashed password and writes audit log", async () => {
    const res = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Budi Santoso",
        email: "BUDI.S@company.co.id",
        password: "StrongPassword123",
        role_id: WAREHOUSE_ROLE_ID,
      });

    expect(res.status).toBe(201);
    expect(res.body.email).toBe("budi.s@company.co.id");
    expect(res.body.role_name).toBe("Warehouse");
    expect(res.body.password_hash).toBeUndefined();

    const stored = dbState.users.find((u) => u.email === "budi.s@company.co.id");
    expect(stored).toBeDefined();
    expect(stored!.password_hash).not.toBe("StrongPassword123");
    expect(dbState.audit_logs.some((a) => a.action_type === "CREATE_USER")).toBe(true);
  });

  it("rejects duplicate email (409) and weak password (400)", async () => {
    const weak = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Short Pass",
        email: "short@company.co.id",
        password: "123",
        role_id: WAREHOUSE_ROLE_ID,
      });
    expect(weak.status).toBe(400);

    const dup = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dup Email",
        email: "warehouse@mfg.com",
        password: "StrongPassword123",
        role_id: WAREHOUSE_ROLE_ID,
      });
    expect(dup.status).toBe(409);
  });

  it("prevents Admin from deactivating or demoting themselves", async () => {
    const selfDeactivate = await request(app)
      .patch(`/api/users/${ADMIN_USER_ID}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ is_active: false });
    expect(selfDeactivate.status).toBe(400);

    const selfDemote = await request(app)
      .patch(`/api/users/${ADMIN_USER_ID}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role_id: WAREHOUSE_ROLE_ID });
    expect(selfDemote.status).toBe(400);
  });

  it("deactivates user and rejects their existing JWT immediately when DB client is active", async () => {
    simulateRealClient = true;
    const prevVerify = process.env.VERIFY_AUTH_DB;
    process.env.VERIFY_AUTH_DB = "true";

    try {
      // Active user succeeds on /api/protected
      const before = await request(app)
        .get("/api/protected")
        .set("Authorization", `Bearer ${warehouseToken}`);
      expect(before.status).toBe(200);

      // Admin deactivates warehouse user
      const deactivate = await request(app)
        .patch(`/api/users/${WAREHOUSE_USER_ID}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ is_active: false });
      expect(deactivate.status).toBe(200);
      expect(deactivate.body.is_active).toBe(false);

      // Existing token from deactivated user is rejected immediately with 401
      const after = await request(app)
        .get("/api/protected")
        .set("Authorization", `Bearer ${warehouseToken}`);
      expect(after.status).toBe(401);
    } finally {
      process.env.VERIFY_AUTH_DB = prevVerify;
    }
  });
});
