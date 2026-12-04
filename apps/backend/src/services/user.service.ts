import bcrypt from "bcrypt";
import crypto from "crypto";
import db from "../db";

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role_id: string;
}

export interface UpdateUserInput {
  name?: string;
  role_id?: string;
  is_active?: boolean;
  password?: string;
}

export class UserService {
  static async listRoles() {
    return await db("roles").select("id", "name", "description").orderBy("name", "asc");
  }

  static async listUsers() {
    const rows = await db("users")
      .join("roles", "users.role_id", "roles.id")
      .select(
        "users.id",
        "users.name",
        "users.email",
        "users.is_active",
        "users.role_id",
        "roles.name as role_name"
      )
      .orderBy("users.name", "asc");

    return rows.map((u: any) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      is_active: Boolean(u.is_active),
      role_id: u.role_id,
      role_name: u.role_name,
    }));
  }

  static async createUser(actorUserId: string, input: CreateUserInput) {
    return await db.transaction(async (trx) => {
      const role = await trx("roles").where({ id: input.role_id }).first();
      if (!role) {
        throw new Error("INVALID_ROLE");
      }

      const existing = await trx("users").where({ email: input.email }).first();
      if (existing) {
        throw new Error("EMAIL_EXISTS");
      }

      const passwordHash = await bcrypt.hash(input.password, 10);
      const userId = crypto.randomUUID();

      await trx("users").insert({
        id: userId,
        role_id: input.role_id,
        name: input.name,
        email: input.email,
        password_hash: passwordHash,
        is_active: true,
      });

      await trx("audit_logs").insert({
        user_id: actorUserId,
        action_type: "CREATE_USER",
        entity_name: "USER",
        entity_id: userId,
        description: `Created user account ${input.email} with role ${role.name}`,
      });

      return {
        id: userId,
        name: input.name,
        email: input.email,
        is_active: true,
        role_id: input.role_id,
        role_name: role.name,
      };
    });
  }

  static async updateUser(actorUserId: string, targetUserId: string, input: UpdateUserInput) {
    return await db.transaction(async (trx) => {
      const existing = await trx("users").where({ id: targetUserId }).first();
      if (!existing) {
        throw new Error("USER_NOT_FOUND");
      }

      if (actorUserId === targetUserId && input.is_active === false) {
        throw new Error("CANNOT_DEACTIVATE_SELF");
      }
      if (actorUserId === targetUserId && input.role_id && input.role_id !== existing.role_id) {
        throw new Error("CANNOT_CHANGE_OWN_ROLE");
      }

      let roleName: string | undefined;
      if (input.role_id) {
        const role = await trx("roles").where({ id: input.role_id }).first();
        if (!role) {
          throw new Error("INVALID_ROLE");
        }
        roleName = role.name;
      } else {
        const currentRole = await trx("roles").where({ id: existing.role_id }).first();
        roleName = currentRole?.name;
      }

      const updateFields: Record<string, any> = {};
      if (input.name !== undefined) updateFields.name = input.name;
      if (input.role_id !== undefined) updateFields.role_id = input.role_id;
      if (input.is_active !== undefined) updateFields.is_active = input.is_active;
      if (input.password !== undefined) {
        updateFields.password_hash = await bcrypt.hash(input.password, 10);
      }

      await trx("users").where({ id: targetUserId }).update(updateFields);

      const changedKeys = Object.keys(updateFields).map((k) => (k === "password_hash" ? "password" : k));
      await trx("audit_logs").insert({
        user_id: actorUserId,
        action_type: "UPDATE_USER",
        entity_name: "USER",
        entity_id: targetUserId,
        description: `Updated user ${existing.email} (${changedKeys.join(", ")})`,
      });

      return {
        id: existing.id,
        name: input.name !== undefined ? input.name : existing.name,
        email: existing.email,
        is_active: input.is_active !== undefined ? input.is_active : Boolean(existing.is_active),
        role_id: input.role_id !== undefined ? input.role_id : existing.role_id,
        role_name: roleName || "",
      };
    });
  }
}
