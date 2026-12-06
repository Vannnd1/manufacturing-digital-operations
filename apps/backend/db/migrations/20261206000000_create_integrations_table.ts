import type { Knex } from "knex";

const DEFAULT_INTEGRATIONS = [
  {
    id: "opc-ua",
    name: "OPC-UA / MQTT Telemetry",
    category: "Industrial IoT",
    description:
      "Streams live PLC sensor counts, machine vibration, and cycle telemetry directly from shop-floor edge nodes.",
    auth_type: "mqtt",
    status: "available",
    endpoint_url: null,
    secret_env_var: "OPCUA_MQTT_TOKEN",
    config: JSON.stringify({ topic_prefix: "plant/telemetry/#", polling_interval_sec: 15 }),
    meta: "Not connected · Ready for OPC-UA/MQTT edge URI",
  },
  {
    id: "sap-gateway",
    name: "SAP & ERP Master Gateway",
    category: "Enterprise Connector",
    description:
      "Synchronizes official Purchase Orders, vendor master data, and general ledger journal postings.",
    auth_type: "oauth2",
    status: "available",
    endpoint_url: null,
    secret_env_var: "SAP_OAUTH_CLIENT_SECRET",
    config: JSON.stringify({ sync_mode: "bidirectional", company_code: "1000" }),
    meta: "Not connected · Configure OData/REST gateway URL",
  },
  {
    id: "barcode-rfid",
    name: "Shop-Floor Barcode Scanners",
    category: "Hardware Terminals",
    description:
      "Direct socket feed from Honeywell & Zebra handhelds for instant goods receipt and batch scans.",
    auth_type: "api_key",
    status: "available",
    endpoint_url: null,
    secret_env_var: "BARCODE_TERMINAL_API_KEY",
    config: JSON.stringify({ scan_mode: "goods_receipt_and_lot", auto_submit: true }),
    meta: "Not connected · Ready for terminal bridge registration",
  },
  {
    id: "pallet-carrier",
    name: "Logistics Freight Dispatch",
    category: "Carrier Services",
    description:
      "Automates pallet bill of lading, generates shipping labels, and retrieves inbound tracking numbers.",
    auth_type: "api_key",
    status: "available",
    endpoint_url: null,
    secret_env_var: "FREIGHT_CARRIER_API_KEY",
    config: JSON.stringify({ label_format: "ZPL", auto_bol: false }),
    meta: "Not connected · Configure carrier dispatch API",
  },
  {
    id: "alert-webhooks",
    name: "Plant Notification Webhooks",
    category: "Messaging",
    description:
      "Dispatches critical machine stoppage and low-stock alerts to designated Slack / Teams operational channels.",
    auth_type: "webhook",
    status: "available",
    endpoint_url: null,
    secret_env_var: "ALERT_WEBHOOK_SECRET",
    config: JSON.stringify({ events: ["low_stock", "qc_fail", "po_issued"], timeout_ms: 5000 }),
    meta: "Not connected · Webhook target URL required",
  },
  {
    id: "weigh-scale",
    name: "Digital Inline Weighing Scales",
    category: "Hardware",
    description:
      "Captures weight verification for raw metal ingots and finished goods packaging batches via RS232 bridge.",
    auth_type: "serial_bridge",
    status: "available",
    endpoint_url: null,
    secret_env_var: "WEIGH_SCALE_BRIDGE_KEY",
    config: JSON.stringify({ unit: "KG", baud_rate: 9600 }),
    meta: "Not connected · Configure RS232 HTTP bridge URL",
  },
  {
    id: "bi-data-lake",
    name: "PowerBI / Live Data Lake",
    category: "Reporting & BI",
    description:
      "Exposes real-time OEE, defect yield rates, and inventory valuation to external corporate analytics.",
    auth_type: "api_key",
    status: "available",
    endpoint_url: null,
    secret_env_var: "BI_FEED_API_KEY",
    config: JSON.stringify({ format: "json", include_audit_summary: false }),
    meta: "Not connected · REST API feed ready to enable",
  },
  {
    id: "cmms-maintenance",
    name: "CMMS Preventative Maintenance",
    category: "Equipment",
    description:
      "Triggers automated maintenance work orders when machine operating hours exceed calibration limits.",
    auth_type: "webhook",
    status: "available",
    endpoint_url: null,
    secret_env_var: "CMMS_WEBHOOK_SECRET",
    config: JSON.stringify({ trigger_on_defect_spike: true, timeout_ms: 5000 }),
    meta: "Not connected · Webhook sync ready",
  },
];

export async function up(knex: Knex): Promise<void> {
  const hasTable = await knex.schema.hasTable("integrations");
  if (!hasTable) {
    await knex.schema.createTable("integrations", (table) => {
      table.string("id", 64).primary();
      table.string("name", 120).notNullable();
      table.string("category", 64).notNullable();
      table.text("description").notNullable();
      table.string("auth_type", 32).notNullable();
      table.string("status", 24).notNullable().defaultTo("available");
      table.string("endpoint_url", 500).nullable();
      table.string("secret_env_var", 64).nullable();
      table.jsonb("config").notNullable().defaultTo("{}");
      table.string("meta", 255).notNullable().defaultTo("Not connected");
      table.timestamp("last_sync_at", { useTz: true }).nullable();
      table.string("last_error", 500).nullable();
      table.uuid("updated_by").nullable().references("id").inTable("users").onDelete("SET NULL");
      table.timestamp("updated_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    });
  }

  for (const row of DEFAULT_INTEGRATIONS) {
    await knex("integrations").insert(row).onConflict("id").ignore();
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("integrations");
}
