import type { Knex } from "knex";
import bcrypt from "bcrypt";
import crypto from "crypto";

const CORE_ROLES = [
  { name: "Superuser", description: "Platform Owner (Break-Glass Full Access)" },
  { name: "Admin", description: "IT & User Administrator" },
  { name: "Manager", description: "Operations Manager" },
  { name: "Purchasing", description: "Purchasing Staff" },
  { name: "Warehouse", description: "Warehouse Staff" },
  { name: "Production", description: "Production Staff" },
  { name: "QC", description: "Quality Control" },
];

export async function seed(knex: Knex): Promise<void> {
  let adminRoleId: string | null = null;

  for (const roleDef of CORE_ROLES) {
    const existingRole = await knex("roles").where({ name: roleDef.name }).first();
    if (existingRole) {
      if (roleDef.name === "Admin") adminRoleId = existingRole.id;
    } else {
      const id = crypto.randomUUID();
      await knex("roles").insert({ id, ...roleDef });
      if (roleDef.name === "Admin") adminRoleId = id;
    }
  }

  if (adminRoleId) {
    const existingAdmin = await knex("users").where({ email: "admin@mfg.com" }).first();
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash("admin123", 10);
      await knex("users").insert({
        id: crypto.randomUUID(),
        role_id: adminRoleId,
        name: "Admin User",
        email: "admin@mfg.com",
        password_hash: passwordHash,
        is_active: true,
      });
    }
  }
}
