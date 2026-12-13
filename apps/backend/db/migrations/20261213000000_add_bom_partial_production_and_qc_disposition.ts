import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("product_bom_items", (table) => {
    table.uuid("id").primary().defaultTo(knex.fn.uuid());
    table.uuid("product_id").notNullable().references("id").inTable("products").onDelete("CASCADE");
    table.uuid("material_id").notNullable().references("id").inTable("materials").onDelete("RESTRICT");
    table.decimal("quantity_per_unit", 10, 4).notNullable();
    table.unique(["product_id", "material_id"]);
  });

  await knex.schema.alterTable("production_orders", (table) => {
    table.string("order_type").notNullable().defaultTo("Standard");
    table.uuid("parent_prodo_id").nullable().references("id").inTable("production_orders").onDelete("SET NULL");
  });

  await knex.schema.alterTable("production_records", (table) => {
    table.string("shift_label").nullable();
  });

  await knex.schema.alterTable("quality_inspections", (table) => {
    table.string("fail_disposition").nullable();
    table.text("disposition_notes").nullable();
    table.uuid("rework_prodo_id").nullable().references("id").inTable("production_orders").onDelete("SET NULL");
    table.uuid("disposition_by").nullable().references("id").inTable("users").onDelete("SET NULL");
    table.timestamp("disposition_at").nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("quality_inspections", (table) => {
    table.dropColumn("disposition_at");
    table.dropColumn("disposition_by");
    table.dropColumn("rework_prodo_id");
    table.dropColumn("disposition_notes");
    table.dropColumn("fail_disposition");
  });

  await knex.schema.alterTable("production_records", (table) => {
    table.dropColumn("shift_label");
  });

  await knex.schema.alterTable("production_orders", (table) => {
    table.dropColumn("parent_prodo_id");
    table.dropColumn("order_type");
  });

  await knex.schema.dropTableIfExists("product_bom_items");
}
