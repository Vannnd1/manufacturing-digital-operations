import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const hasTable = await knex.schema.hasTable("integration_events");
  if (!hasTable) {
    await knex.schema.createTable("integration_events", (table) => {
      table.uuid("id").primary().defaultTo(knex.fn.uuid());
      table
        .string("integration_id", 64)
        .notNullable()
        .references("id")
        .inTable("integrations")
        .onDelete("CASCADE");
      table.string("direction", 16).notNullable().defaultTo("outbound");
      table.string("event_type", 64).notNullable();
      table.string("status", 24).notNullable();
      table.integer("http_status").nullable();
      table.integer("latency_ms").nullable();
      table.string("target_url", 500).nullable();
      table.jsonb("payload_summary").notNullable().defaultTo("{}");
      table.string("error_message", 500).nullable();
      table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());

      table.index(["integration_id", "created_at"], "idx_integration_events_lookup");
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("integration_events");
}
