// ---------------------------------------------------------------------------
// Standalone Cohesive Operational Mock Store (VITE_USE_MOCK=true / static Vercel demo)
//
// Mirrors the real PostgreSQL lifecycle end-to-end:
// Suppliers -> Materials -> PRs -> POs -> Partial/Full Goods Receipts -> Stock Ledger ->
// Production Orders -> BOM Availability & Reservations -> Floor Output -> QC & Genealogy.
// State persists cleanly in localStorage (mfg_operational_demo_v4).
// ---------------------------------------------------------------------------

export interface MockMaterial {
  id: string;
  sku: string;
  name: string;
  unit: string;
  min_stock_threshold: number;
  is_active: boolean;
  hs_code: string | null;
}

export interface MockInventoryItem {
  material_id: string;
  sku: string;
  name: string;
  unit: string;
  hs_code: string | null;
  min_stock_threshold: number;
  available_stock: number;
  reserved_stock: number;
  status: "Normal" | "Low Stock";
}

export interface MockSupplier {
  id: string;
  name: string;
  contact_info: string;
  is_active: boolean;
}

export interface MockProduct {
  id: string;
  sku: string;
  name: string;
  unit: string;
}

export interface MockPRItem {
  id: string;
  material_id: string;
  quantity: number;
  material_name?: string;
  material_sku?: string;
  unit?: string;
}

export interface MockPR {
  id: string;
  user_id: string;
  requester_name: string;
  request_date: string;
  status: "Pending" | "Approved" | "Rejected" | "Fulfilled";
  items: MockPRItem[];
}

export interface MockPOItem {
  id: string;
  po_item_id: string;
  po_id: string;
  material_id: string;
  quantity: number;
  received_quantity: number;
  remaining_quantity: number;
  unit_price: number;
  material_name?: string;
  material_sku?: string;
  unit?: string;
}

export interface MockPO {
  id: string;
  pr_id?: string | null;
  supplier_id: string;
  supplier_name?: string;
  user_id: string;
  issue_date: string;
  status: "Issued" | "Partially_Received" | "Completed";
  items: MockPOItem[];
}

export interface MockGoodsReceipt {
  id: string;
  po_id: string;
  supplier_name: string;
  user_id: string;
  receipt_date: string;
  items: Array<{
    po_item_id: string;
    material_id: string;
    material_sku: string;
    material_name: string;
    unit: string;
    received_quantity: number;
  }>;
}

export interface MockBomItem {
  id: string;
  material_id: string;
  material_sku: string;
  material_name: string;
  required_quantity: number;
  reserved_remaining?: number;
  unit: string;
}

export interface MockProductBomItem {
  id: string;
  product_id: string;
  material_id: string;
  material_sku: string;
  material_name: string;
  unit: string;
  quantity_per_unit: number;
  is_active: boolean;
}

export interface MockProductionOrder {
  id: string;
  product_id: string;
  product_name: string;
  product_sku: string;
  planned_quantity: number;
  actual_quantity?: number | null;
  batch_count?: number;
  order_type?: "Standard" | "Rework";
  parent_prodo_id?: string | null;
  status: "Planned" | "Ready" | "In_Progress" | "Completed" | "Cancelled";
  materials: MockBomItem[];
}

export interface MockProductionRecord {
  id: string;
  prodo_id: string;
  product_id: string;
  product_sku: string;
  product_name: string;
  actual_quantity_produced: number;
  completion_date: string;
  shift_label?: string | null;
  status: "Completed";
}

export interface MockQCInspection {
  id: string;
  production_record_id: string;
  prodo_id: string;
  product_id: string;
  product_sku: string;
  product_name: string;
  inspector_id: string;
  inspector_name: string;
  pass_quantity: number;
  fail_quantity: number;
  inspection_date: string;
  fail_disposition?: "Pending" | "Rework" | "Scrap" | null;
  disposition_notes?: string | null;
  rework_prodo_id?: string | null;
  disposition_at?: string | null;
  defects: { id: string; defect_reason: string; quantity: number }[];
  finished_goods: { id: string; product_id: string; quantity: number } | null;
}

export interface MockInventoryTransaction {
  id: string;
  material_id: string;
  material_sku: string;
  material_name: string;
  unit: string;
  transaction_type: "Receipt" | "Reservation" | "Consumption" | "Release" | "Adjustment";
  quantity_change: number;
  reference_id: string | null;
  created_at: string;
}

export interface MockAuditLog {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_role: string;
  action_type: string;
  entity_name: string;
  entity_id: string;
  description: string;
  created_at: string;
}

export interface MockUserAccount {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  role_id: string;
  role_name: string;
}

export interface MockIntegration {
  id: string;
  name: string;
  category: string;
  description: string;
  auth_type: string;
  status: "connected" | "attention" | "available";
  endpoint_url: string | null;
  secret_env_var: string | null;
  env_configured: boolean;
  requires_endpoint: boolean;
  config: Record<string, string | number | boolean | string[]>;
  meta: string;
  last_sync_at: string | null;
  last_error: string | null;
  updated_at: string | null;
}

export interface MockIntegrationEvent {
  id: string;
  integration_id: string;
  direction: "outbound" | "test" | "inbound";
  event_type: string;
  status: "success" | "failed" | "skipped";
  http_status: number | null;
  latency_ms: number | null;
  target_url: string | null;
  payload_summary: Record<string, unknown>;
  error_message: string | null;
  created_at: string;
}

interface MockState {
  materials: MockMaterial[];
  inventory: MockInventoryItem[];
  suppliers: MockSupplier[];
  products: MockProduct[];
  productBoms: Record<string, MockProductBomItem[]>;
  prs: MockPR[];
  pos: MockPO[];
  goodsReceipts: MockGoodsReceipt[];
  productionOrders: MockProductionOrder[];
  productionRecords: MockProductionRecord[];
  qcInspections: MockQCInspection[];
  transactions: MockInventoryTransaction[];
  auditLogs: MockAuditLog[];
  users: MockUserAccount[];
  integrations: MockIntegration[];
  integrationEvents: MockIntegrationEvent[];
  currentUser: { id: string; name: string; email: string; role: string };
}

function daysAgoIso(days: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function dateOnlyDaysAgo(days: number): string {
  return daysAgoIso(days, 12).split("T")[0];
}

function roundQty(val: number): number {
  return Math.round(val * 10000) / 10000;
}

const SEED_ROLES = [
  { id: "role-superuser", name: "Superuser", description: "Platform Owner (Break-Glass Full Access)" },
  { id: "role-admin", name: "Admin", description: "IT & User Administrator" },
  { id: "role-manager", name: "Manager", description: "Operations Manager" },
  { id: "role-purchasing", name: "Purchasing", description: "Purchasing Staff" },
  { id: "role-warehouse", name: "Warehouse", description: "Warehouse Staff" },
  { id: "role-production", name: "Production", description: "Production Staff" },
  { id: "role-qc", name: "QC", description: "Quality Control" },
];

const SEED_USERS: MockUserAccount[] = [
  { id: "usr-superuser", name: "Superuser Owner", email: "superuser@mfg.com", is_active: true, role_id: "role-superuser", role_name: "Superuser" },
  { id: "usr-admin", name: "Admin User", email: "admin@mfg.com", is_active: true, role_id: "role-admin", role_name: "Admin" },
  { id: "usr-manager", name: "Manager User", email: "manager@mfg.com", is_active: true, role_id: "role-manager", role_name: "Manager" },
  { id: "usr-purchasing", name: "Purchasing User", email: "purchasing@mfg.com", is_active: true, role_id: "role-purchasing", role_name: "Purchasing" },
  { id: "usr-warehouse", name: "Warehouse User", email: "warehouse@mfg.com", is_active: true, role_id: "role-warehouse", role_name: "Warehouse" },
  { id: "usr-production", name: "Production User", email: "production@mfg.com", is_active: true, role_id: "role-production", role_name: "Production" },
  { id: "usr-qc", name: "QC User", email: "qc@mfg.com", is_active: true, role_id: "role-qc", role_name: "QC" },
];

const SEED_SUPPLIERS: MockSupplier[] = [
  { id: "sup-1", name: "Nippon Steel Indonesia (Krakatau NS)", contact_info: "orders@krakatau-ns.example", is_active: true },
  { id: "sup-2", name: "Sumitomo Electric Wiring Systems", contact_info: "supply@sumitomo-wiring.example", is_active: true },
  { id: "sup-3", name: "PT Chandra Asri Petrochemical (Resin)", contact_info: "sales@chandra-asri-resin.example", is_active: true },
  { id: "sup-4", name: "Kobe Steel Copper Products Asia", contact_info: "orders@kobelco-copper.example", is_active: true },
  { id: "sup-5", name: "PT Daikin Compressor Indonesia", contact_info: "procurement@daikin-comp-id.example", is_active: true },
  { id: "sup-6", name: "Murata Manufacturing (Component Supply)", contact_info: "components@murata-supply.example", is_active: true },
];

const SEED_MATERIAL_DEFS: Array<MockMaterial & { initStock: number }> = [
  { id: "mat-1", sku: "MAT-STL-001", name: "Cold-Rolled Steel Sheet (CRCA, t=0.5mm)", unit: "kg", min_stock_threshold: 2000, is_active: true, hs_code: "7209.16", initStock: 8500 },
  { id: "mat-2", sku: "MAT-STL-002", name: "Galvanized Steel Coil (GI, t=0.8mm)", unit: "kg", min_stock_threshold: 1500, is_active: true, hs_code: "7210.49", initStock: 6200 },
  { id: "mat-3", sku: "MAT-STL-003", name: "Stainless Steel Sheet SUS304 (t=1.0mm)", unit: "kg", min_stock_threshold: 500, is_active: true, hs_code: "7219.32", initStock: 1400 },
  { id: "mat-4", sku: "MAT-COP-001", name: "Copper Tube for Refrigerant (OD 9.52mm, ACR Grade)", unit: "m", min_stock_threshold: 3000, is_active: true, hs_code: "7411.10", initStock: 10000 },
  { id: "mat-5", sku: "MAT-COP-002", name: "Copper Busbar Strip (99.9% Cu, 25x3mm)", unit: "kg", min_stock_threshold: 200, is_active: true, hs_code: "7407.10", initStock: 480 },
  { id: "mat-6", sku: "MAT-COP-003", name: "Enameled Copper Wire (AWG 22, Motor Winding)", unit: "kg", min_stock_threshold: 300, is_active: true, hs_code: "8544.11", initStock: 750 },
  { id: "mat-7", sku: "MAT-ALU-001", name: "Aluminum Fin Coil (Al 1100, t=0.1mm, Condenser)", unit: "kg", min_stock_threshold: 1000, is_active: true, hs_code: "7607.11", initStock: 760 },
  { id: "mat-8", sku: "MAT-ALU-002", name: "Aluminum Extrusion Profile (Al 6063-T5, Heat Sink)", unit: "kg", min_stock_threshold: 400, is_active: true, hs_code: "7604.29", initStock: 920 },
  { id: "mat-9", sku: "MAT-ALU-003", name: "Aluminum Die-Cast Housing (Fan Motor, ADC12)", unit: "pcs", min_stock_threshold: 500, is_active: true, hs_code: "7616.99", initStock: 1400 },
  { id: "mat-10", sku: "MAT-PLS-001", name: "ABS Resin Pellet (High-Impact Grade, Natural)", unit: "kg", min_stock_threshold: 1500, is_active: true, hs_code: "3903.30", initStock: 3600 },
  { id: "mat-11", sku: "MAT-PLS-002", name: "Polypropylene Resin (PP Homopolymer, Injection Grade)", unit: "kg", min_stock_threshold: 1200, is_active: true, hs_code: "3902.10", initStock: 3600 },
  { id: "mat-12", sku: "MAT-PLS-003", name: "HIPS Sheet (High-Impact Polystyrene, Inner Liner Refrigerator)", unit: "kg", min_stock_threshold: 600, is_active: true, hs_code: "3920.30", initStock: 1800 },
  { id: "mat-13", sku: "MAT-PLS-004", name: "PC/ABS Blend Resin (Panel Grade, Flame Retardant)", unit: "kg", min_stock_threshold: 400, is_active: true, hs_code: "3907.99", initStock: 820 },
  { id: "mat-14", sku: "MAT-PCB-001", name: "PCB Bare Board (4-Layer, FR4, AC Main Control)", unit: "pcs", min_stock_threshold: 1000, is_active: true, hs_code: "8534.00", initStock: 1900 },
  { id: "mat-15", sku: "MAT-PCB-002", name: "PCB Bare Board (2-Layer, FR4, Display/Remote)", unit: "pcs", min_stock_threshold: 800, is_active: true, hs_code: "8534.00", initStock: 1800 },
  { id: "mat-16", sku: "MAT-ELC-001", name: "Electrolytic Capacitor 400V/470µF (Inverter Board)", unit: "pcs", min_stock_threshold: 2000, is_active: true, hs_code: "8532.22", initStock: 5500 },
  { id: "mat-17", sku: "MAT-ELC-002", name: "IPM Module (Intelligent Power Module, 15A/600V)", unit: "pcs", min_stock_threshold: 300, is_active: true, hs_code: "8542.31", initStock: 680 },
  { id: "mat-18", sku: "MAT-ELC-003", name: "DC Fan Motor (12VDC, Indoor Unit Blower)", unit: "pcs", min_stock_threshold: 500, is_active: true, hs_code: "8501.10", initStock: 1200 },
  { id: "mat-19", sku: "MAT-ELC-004", name: "Rotary Compressor (R32, 1PK / 2545 BTU)", unit: "pcs", min_stock_threshold: 200, is_active: true, hs_code: "8414.30", initStock: 720 },
  { id: "mat-20", sku: "MAT-ELC-005", name: "Refrigerant R32 (Difluoromethane, 10kg Cylinder)", unit: "cylinder", min_stock_threshold: 50, is_active: true, hs_code: "2903.39", initStock: 43 },
  { id: "mat-21", sku: "MAT-ELC-006", name: "LED Backlight Strip (32-inch, 3V/60mA per segment)", unit: "pcs", min_stock_threshold: 600, is_active: true, hs_code: "9405.42", initStock: 1600 },
  { id: "mat-22", sku: "MAT-ELC-007", name: "BLDC Motor Stator Assembly (Washing Machine Drum)", unit: "pcs", min_stock_threshold: 300, is_active: true, hs_code: "8503.00", initStock: 680 },
  { id: "mat-23", sku: "MAT-INS-001", name: "Polyurethane Foam (2-Component, Rigid, Refrigerator Insulation)", unit: "kg", min_stock_threshold: 800, is_active: true, hs_code: "3909.50", initStock: 2100 },
  { id: "mat-24", sku: "MAT-INS-002", name: "Thermal Insulation Tape (Armaflex, AC Piping)", unit: "m", min_stock_threshold: 2000, is_active: true, hs_code: "3920.99", initStock: 5800 },
  { id: "mat-25", sku: "MAT-FST-001", name: "Self-Tapping Screw M4x8 (Zinc Plated, Box/1000pcs)", unit: "box", min_stock_threshold: 100, is_active: true, hs_code: "7318.14", initStock: 310 },
  { id: "mat-26", sku: "MAT-FST-002", name: "Hex Bolt M6x20 + Nut Grade 8.8 (Box/500pcs)", unit: "box", min_stock_threshold: 80, is_active: true, hs_code: "7318.15", initStock: 195 },
  { id: "mat-27", sku: "MAT-SLD-001", name: "Lead-Free Solder Wire (Sn99/Cu0.7, ø0.8mm, 1kg Spool)", unit: "spool", min_stock_threshold: 60, is_active: true, hs_code: "8311.30", initStock: 38 },
  { id: "mat-28", sku: "MAT-PKG-001", name: "Corrugated Cardboard Box (AC Outdoor Unit, 1050x420x430mm)", unit: "pcs", min_stock_threshold: 500, is_active: true, hs_code: "4819.10", initStock: 1600 },
];

const SEED_INTEGRATIONS: MockIntegration[] = [
  {
    id: "opc-ua",
    name: "OPC-UA / MQTT Telemetry",
    category: "Industrial IoT",
    description: "Streams live PLC sensor counts, machine vibration, and cycle telemetry directly from shop-floor edge nodes.",
    auth_type: "mqtt",
    status: "available",
    endpoint_url: null,
    secret_env_var: "OPCUA_MQTT_TOKEN",
    env_configured: false,
    requires_endpoint: true,
    config: { topic_prefix: "plant/telemetry/#", polling_interval_sec: 15 },
    meta: "Not connected · Ready for OPC-UA/MQTT edge URI",
    last_sync_at: null,
    last_error: null,
    updated_at: null,
  },
  {
    id: "sap-gateway",
    name: "SAP & ERP Master Gateway",
    category: "Enterprise Connector",
    description: "Synchronizes official Purchase Orders, vendor master data, and general ledger journal postings.",
    auth_type: "oauth2",
    status: "available",
    endpoint_url: null,
    secret_env_var: "SAP_OAUTH_CLIENT_SECRET",
    env_configured: false,
    requires_endpoint: true,
    config: { sync_mode: "bidirectional", company_code: "1000" },
    meta: "Not connected · Configure OData/REST gateway URL",
    last_sync_at: null,
    last_error: null,
    updated_at: null,
  },
  {
    id: "barcode-rfid",
    name: "Shop-Floor Barcode Scanners",
    category: "Hardware Terminals",
    description: "Direct socket feed from Honeywell & Zebra handhelds for instant goods receipt and batch scans.",
    auth_type: "api_key",
    status: "available",
    endpoint_url: null,
    secret_env_var: "BARCODE_TERMINAL_API_KEY",
    env_configured: false,
    requires_endpoint: false,
    config: { scan_mode: "goods_receipt_and_lot", auto_submit: true },
    meta: "Not connected · Ready for terminal bridge registration",
    last_sync_at: null,
    last_error: null,
    updated_at: null,
  },
  {
    id: "pallet-carrier",
    name: "Logistics Freight Dispatch",
    category: "Carrier Services",
    description: "Automates pallet bill of lading, generates shipping labels, and retrieves inbound tracking numbers.",
    auth_type: "api_key",
    status: "available",
    endpoint_url: null,
    secret_env_var: "FREIGHT_CARRIER_API_KEY",
    env_configured: false,
    requires_endpoint: true,
    config: { label_format: "ZPL", auto_bol: false },
    meta: "Not connected · Configure carrier dispatch API",
    last_sync_at: null,
    last_error: null,
    updated_at: null,
  },
  {
    id: "alert-webhooks",
    name: "Plant Notification Webhooks",
    category: "Messaging",
    description: "Dispatches critical machine stoppage and low-stock alerts to designated Slack / Teams operational channels.",
    auth_type: "webhook",
    status: "available",
    endpoint_url: null,
    secret_env_var: "ALERT_WEBHOOK_SECRET",
    env_configured: false,
    requires_endpoint: true,
    config: { events: ["low_stock", "qc_fail", "po_issued"], timeout_ms: 5000 },
    meta: "Not connected · Webhook target URL required",
    last_sync_at: null,
    last_error: null,
    updated_at: null,
  },
  {
    id: "weigh-scale",
    name: "Digital Inline Weighing Scales",
    category: "Hardware",
    description: "Captures weight verification for raw metal ingots and finished goods packaging batches via RS232 bridge.",
    auth_type: "serial_bridge",
    status: "available",
    endpoint_url: null,
    secret_env_var: "WEIGH_SCALE_BRIDGE_KEY",
    env_configured: false,
    requires_endpoint: true,
    config: { unit: "KG", baud_rate: 9600 },
    meta: "Not connected · Configure RS232 HTTP bridge URL",
    last_sync_at: null,
    last_error: null,
    updated_at: null,
  },
  {
    id: "bi-data-lake",
    name: "PowerBI / Live Data Lake",
    category: "Reporting & BI",
    description: "Exposes real-time OEE, defect yield rates, and inventory valuation to external corporate analytics.",
    auth_type: "api_key",
    status: "available",
    endpoint_url: null,
    secret_env_var: "BI_FEED_API_KEY",
    env_configured: false,
    requires_endpoint: false,
    config: { format: "json", include_audit_summary: false },
    meta: "Not connected · REST API feed ready to enable",
    last_sync_at: null,
    last_error: null,
    updated_at: null,
  },
  {
    id: "cmms-maintenance",
    name: "CMMS Preventative Maintenance",
    category: "Equipment",
    description: "Triggers automated maintenance work orders when machine operating hours exceed calibration limits.",
    auth_type: "webhook",
    status: "available",
    endpoint_url: null,
    secret_env_var: "CMMS_WEBHOOK_SECRET",
    env_configured: false,
    requires_endpoint: true,
    config: { trigger_on_defect_spike: true, timeout_ms: 5000 },
    meta: "Not connected · Webhook sync ready",
    last_sync_at: null,
    last_error: null,
    updated_at: null,
  },
];

const SEED_PRODUCTS: MockProduct[] = [
  { id: "prod-1", sku: "PROD-AC-S10", name: "AC Split Standard 1PK (CS-PN10WKJ)", unit: "unit" },
  { id: "prod-2", sku: "PROD-AC-I10", name: "AC Split Inverter 1PK (CS-XU10WKPJ)", unit: "unit" },
  { id: "prod-3", sku: "PROD-AC-I15", name: "AC Split Inverter 1.5PK (CS-XU13WKPJ)", unit: "unit" },
  { id: "prod-4", sku: "PROD-RF-2DR", name: "Refrigerator 2-Door 268L (NR-BP303VS)", unit: "unit" },
  { id: "prod-5", sku: "PROD-RF-1DR", name: "Refrigerator 1-Door 100L (NR-AP188VS)", unit: "unit" },
  { id: "prod-6", sku: "PROD-WM-TT7", name: "Washing Machine Top Load 7kg (NA-F70A9)", unit: "unit" },
  { id: "prod-7", sku: "PROD-WM-FL8", name: "Washing Machine Front Load 8kg (NA-V80FG3)", unit: "unit" },
  { id: "prod-8", sku: "PROD-TV-32H", name: "LED TV 32-inch HD Ready (TH-32LS600G)", unit: "unit" },
  { id: "prod-9", sku: "PROD-TV-43F", name: "LED TV 43-inch Full HD (TH-43LX800G)", unit: "unit" },
];

const SEED_PRODUCT_BOM_DEFS: Record<string, Array<{ sku: string; perUnit: number }>> = {
  "PROD-AC-S10": [
    { sku: "MAT-ELC-004", perUnit: 1 },
    { sku: "MAT-COP-001", perUnit: 7 },
    { sku: "MAT-PCB-001", perUnit: 1 },
    { sku: "MAT-ELC-005", perUnit: 0.1 },
    { sku: "MAT-PLS-001", perUnit: 2 },
  ],
  "PROD-AC-I10": [
    { sku: "MAT-ELC-004", perUnit: 1 },
    { sku: "MAT-ELC-002", perUnit: 1 },
    { sku: "MAT-COP-001", perUnit: 7 },
    { sku: "MAT-PCB-001", perUnit: 1 },
  ],
  "PROD-AC-I15": [
    { sku: "MAT-ELC-004", perUnit: 1 },
    { sku: "MAT-ELC-005", perUnit: 0.2 },
    { sku: "MAT-ALU-001", perUnit: 5 },
  ],
  "PROD-RF-2DR": [
    { sku: "MAT-STL-001", perUnit: 5 },
    { sku: "MAT-PLS-003", perUnit: 2.5 },
    { sku: "MAT-INS-001", perUnit: 3 },
  ],
  "PROD-WM-TT7": [
    { sku: "MAT-ELC-007", perUnit: 1 },
    { sku: "MAT-STL-003", perUnit: 2 },
    { sku: "MAT-PLS-002", perUnit: 3 },
  ],
  "PROD-TV-32H": [
    { sku: "MAT-ELC-006", perUnit: 1 },
    { sku: "MAT-PCB-002", perUnit: 1 },
    { sku: "MAT-PLS-001", perUnit: 0.8 },
  ],
  "PROD-TV-43F": [
    { sku: "MAT-ELC-006", perUnit: 2 },
    { sku: "MAT-PCB-002", perUnit: 1 },
    { sku: "MAT-PLS-004", perUnit: 1.2 },
  ],
};

function buildDefaultProductBoms(products: MockProduct[], materials: MockMaterial[]): Record<string, MockProductBomItem[]> {
  const bySku = Object.fromEntries(materials.map((m) => [m.sku, m]));
  const map: Record<string, MockProductBomItem[]> = {};
  for (const prod of products) {
    const defs = SEED_PRODUCT_BOM_DEFS[prod.sku];
    if (!defs) continue;
    map[prod.id] = defs
      .filter((d) => Boolean(bySku[d.sku]))
      .map((d, idx) => {
        const mat = bySku[d.sku];
        return {
          id: `pbom-${prod.id}-${idx + 1}`,
          product_id: prod.id,
          material_id: mat.id,
          material_sku: mat.sku,
          material_name: mat.name,
          unit: mat.unit,
          quantity_per_unit: d.perUnit,
          is_active: mat.is_active,
        };
      });
  }
  return map;
}

export class MockDataStore {
  private static STORAGE_KEY = "mfg_operational_demo_v4";
  private state: MockState;

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): MockState {
    try {
      const raw = localStorage.getItem(MockDataStore.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed.materials) &&
          parsed.materials.length >= 20 &&
          Array.isArray(parsed.goodsReceipts) &&
          Array.isArray(parsed.productionRecords)
        ) {
          if (!Array.isArray(parsed.integrations)) {
            parsed.integrations = SEED_INTEGRATIONS.map((i) => ({ ...i, config: { ...i.config } }));
          }
          if (!Array.isArray(parsed.integrationEvents)) {
            parsed.integrationEvents = [];
          }
          if (!parsed.productBoms || typeof parsed.productBoms !== "object") {
            parsed.productBoms = buildDefaultProductBoms(parsed.products || SEED_PRODUCTS, parsed.materials);
          }
          return parsed;
        }
      }
    } catch {
      // ignore corrupted storage
    }
    const fresh = this.initSeedState();
    this.state = fresh;
    this.saveState();
    return fresh;
  }

  private saveState() {
    try {
      localStorage.setItem(MockDataStore.STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore storage quota errors
    }
  }

  private initSeedState(): MockState {
    const materials: MockMaterial[] = SEED_MATERIAL_DEFS.map(({ initStock: _s, ...mat }) => ({ ...mat }));
    const bySku = Object.fromEntries(materials.map((m) => [m.sku, m]));
    const byProd = Object.fromEntries(SEED_PRODUCTS.map((p) => [p.sku, p]));
    const bySup = Object.fromEntries(SEED_SUPPLIERS.map((s) => [s.name, s]));
    const byEmail = Object.fromEntries(SEED_USERS.map((u) => [u.email, u]));

    const inventory: MockInventoryItem[] = SEED_MATERIAL_DEFS.map((m) => ({
      material_id: m.id,
      sku: m.sku,
      name: m.name,
      unit: m.unit,
      hs_code: m.hs_code,
      min_stock_threshold: m.min_stock_threshold,
      available_stock: m.initStock,
      reserved_stock: 0,
      status: m.initStock < m.min_stock_threshold ? "Low Stock" : "Normal",
    }));
    const invById = Object.fromEntries(inventory.map((i) => [i.material_id, i]));

    const transactions: MockInventoryTransaction[] = [];
    const auditLogs: MockAuditLog[] = [];
    let txSeq = 1;
    let audSeq = 1;

    const addAudit = (
      email: string,
      action_type: string,
      entity_name: string,
      entity_id: string,
      description: string,
      created_at: string
    ) => {
      const u = byEmail[email] || SEED_USERS[0];
      auditLogs.push({
        id: `aud-${String(audSeq++).padStart(3, "0")}`,
        user_id: u.id,
        user_name: u.name,
        user_email: u.email,
        user_role: u.role_name,
        action_type,
        entity_name,
        entity_id,
        description,
        created_at,
      });
    };

    const applyTx = (
      materialId: string,
      qty: number,
      type: MockInventoryTransaction["transaction_type"],
      actorEmail: string,
      referenceId: string,
      createdAt: string,
      skipAudit = false
    ) => {
      const inv = invById[materialId];
      let change = qty;
      if (type === "Receipt" || type === "Adjustment" || type === "Release") {
        inv.available_stock = roundQty(inv.available_stock + qty);
        if (type === "Release") inv.reserved_stock = roundQty(inv.reserved_stock - qty);
      } else if (type === "Reservation") {
        inv.available_stock = roundQty(inv.available_stock - qty);
        inv.reserved_stock = roundQty(inv.reserved_stock + qty);
        change = -qty;
      } else if (type === "Consumption") {
        inv.reserved_stock = roundQty(inv.reserved_stock - qty);
        change = -qty;
      }
      inv.status = inv.available_stock < inv.min_stock_threshold ? "Low Stock" : "Normal";
      transactions.push({
        id: `tx-${String(txSeq++).padStart(3, "0")}`,
        material_id: inv.material_id,
        material_sku: inv.sku,
        material_name: inv.name,
        unit: inv.unit,
        transaction_type: type,
        quantity_change: change,
        reference_id: referenceId,
        created_at: createdAt,
      });
      if (!skipAudit) {
        addAudit(actorEmail, `INVENTORY_${type.toUpperCase()}`, "INVENTORY", inv.material_id, `Inventory changed by ${change} via ${type}`, createdAt);
      }
    };

    const initTime = daysAgoIso(14, 8);
    for (const inv of inventory) {
      transactions.push({
        id: `tx-${String(txSeq++).padStart(3, "0")}`,
        material_id: inv.material_id,
        material_sku: inv.sku,
        material_name: inv.name,
        unit: inv.unit,
        transaction_type: "Receipt",
        quantity_change: inv.available_stock,
        reference_id: "OPENING-BALANCE",
        created_at: initTime,
      });
    }
    addAudit("admin@mfg.com", "SYSTEM_INIT", "SYSTEM", "SEED", "Initialized connected operational catalog: 28 materials, 6 suppliers, 9 finished products.", initTime);

    const prs: MockPR[] = [];
    const pos: MockPO[] = [];
    const goodsReceipts: MockGoodsReceipt[] = [];

    const addPr = (
      id: string,
      status: MockPR["status"],
      createdDaysAgo: number,
      items: Array<{ sku: string; qty: number }>,
      decisionDaysAgo?: number
    ) => {
      prs.push({
        id,
        user_id: "usr-purchasing",
        requester_name: "Purchasing User",
        request_date: dateOnlyDaysAgo(createdDaysAgo),
        status,
        items: items.map((it, idx) => {
          const mat = bySku[it.sku];
          return {
            id: `${id}-item-${idx + 1}`,
            material_id: mat.id,
            quantity: it.qty,
            material_name: mat.name,
            material_sku: mat.sku,
            unit: mat.unit,
          };
        }),
      });
      addAudit("purchasing@mfg.com", "CREATE_PR", "PURCHASE_REQUEST", id, `Created PR ${id.toUpperCase()} with ${items.length} line items`, daysAgoIso(createdDaysAgo, 9));
      if (status !== "Pending" && decisionDaysAgo !== undefined) {
        const decision = status === "Rejected" ? "Rejected" : "Approved";
        addAudit("manager@mfg.com", "APPROVE_PR", "PURCHASE_REQUEST", id, `PR ${id.toUpperCase()} ${decision} by Operations Manager`, daysAgoIso(decisionDaysAgo, 11));
      }
    };

    const addPoAndGr = (opts: {
      poId: string;
      prId: string;
      supplierName: string;
      issueDaysAgo: number;
      status: MockPO["status"];
      items: Array<{ sku: string; qty: number; unitPrice: number; recvQty?: number }>;
      grId?: string;
      grDaysAgo?: number;
    }) => {
      const sup = bySup[opts.supplierName];
      const poItems: MockPOItem[] = opts.items.map((it, idx) => {
        const mat = bySku[it.sku];
        const recv = opts.status === "Issued" ? 0 : (it.recvQty ?? it.qty);
        const itemId = `${opts.poId}-item-${idx + 1}`;
        return {
          id: itemId,
          po_item_id: itemId,
          po_id: opts.poId,
          material_id: mat.id,
          quantity: it.qty,
          received_quantity: recv,
          remaining_quantity: roundQty(it.qty - recv),
          unit_price: it.unitPrice,
          material_name: mat.name,
          material_sku: mat.sku,
          unit: mat.unit,
        };
      });
      pos.push({
        id: opts.poId,
        pr_id: opts.prId,
        supplier_id: sup.id,
        supplier_name: sup.name,
        user_id: "usr-purchasing",
        issue_date: dateOnlyDaysAgo(opts.issueDaysAgo),
        status: opts.status,
        items: poItems,
      });
      addAudit("purchasing@mfg.com", "CREATE_PO", "PURCHASE_ORDER", opts.poId, `Issued PO ${opts.poId.toUpperCase()} to ${sup.name}`, daysAgoIso(opts.issueDaysAgo, 14));

      if (opts.status !== "Issued" && opts.grId && opts.grDaysAgo !== undefined) {
        const grTime = daysAgoIso(opts.grDaysAgo, 10);
        const grItems = poItems
          .filter((it) => it.received_quantity > 0)
          .map((it) => {
            applyTx(it.material_id, it.received_quantity, "Receipt", "warehouse@mfg.com", opts.grId!, grTime);
            return {
              po_item_id: it.po_item_id,
              material_id: it.material_id,
              material_sku: it.material_sku || "",
              material_name: it.material_name || "",
              unit: it.unit || "",
              received_quantity: it.received_quantity,
            };
          });
        goodsReceipts.push({
          id: opts.grId,
          po_id: opts.poId,
          supplier_name: sup.name,
          user_id: "usr-warehouse",
          receipt_date: dateOnlyDaysAgo(opts.grDaysAgo),
          items: grItems,
        });
        addAudit("warehouse@mfg.com", "CREATE_GR", "GOODS_RECEIPT", opts.grId, `Recorded GR ${opts.grId.toUpperCase()} for ${opts.poId.toUpperCase()} (${opts.status})`, grTime);
      }
    };

    // PR-104 -> PO-201 (Completed via GR-901)
    addPr("pr-104", "Fulfilled", 12, [{ sku: "MAT-COP-001", qty: 5000 }, { sku: "MAT-PLS-001", qty: 2000 }], 11);
    addPoAndGr({
      poId: "po-201",
      prId: "pr-104",
      supplierName: "Kobe Steel Copper Products Asia",
      issueDaysAgo: 10,
      status: "Completed",
      grId: "gr-901",
      grDaysAgo: 9,
      items: [
        { sku: "MAT-COP-001", qty: 5000, unitPrice: 0.85, recvQty: 5000 },
        { sku: "MAT-PLS-001", qty: 2000, unitPrice: 1.45, recvQty: 2000 },
      ],
    });

    // PR-105 -> PO-202 (Partially_Received via GR-902)
    addPr("pr-105", "Fulfilled", 8, [{ sku: "MAT-PCB-001", qty: 1000 }, { sku: "MAT-ELC-003", qty: 1000 }], 7);
    addPoAndGr({
      poId: "po-202",
      prId: "pr-105",
      supplierName: "Murata Manufacturing (Component Supply)",
      issueDaysAgo: 6,
      status: "Partially_Received",
      grId: "gr-902",
      grDaysAgo: 4,
      items: [
        { sku: "MAT-PCB-001", qty: 1000, unitPrice: 4.2, recvQty: 600 },
        { sku: "MAT-ELC-003", qty: 1000, unitPrice: 14.5, recvQty: 400 },
      ],
    });

    // PR-106 -> PO-203 (Issued, awaiting inbound receiving)
    addPr("pr-106", "Fulfilled", 3, [{ sku: "MAT-ELC-005", qty: 120 }, { sku: "MAT-ELC-004", qty: 150 }], 2);
    addPoAndGr({
      poId: "po-203",
      prId: "pr-106",
      supplierName: "PT Daikin Compressor Indonesia",
      issueDaysAgo: 1,
      status: "Issued",
      items: [
        { sku: "MAT-ELC-005", qty: 120, unitPrice: 88.0 },
        { sku: "MAT-ELC-004", qty: 150, unitPrice: 42.0 },
      ],
    });

    // Active / Historical PRs
    addPr("pr-102", "Approved", 2, [{ sku: "MAT-ALU-001", qty: 800 }, { sku: "MAT-STL-002", qty: 1500 }], 1);
    addPr("pr-101", "Pending", 0, [{ sku: "MAT-ELC-005", qty: 100 }, { sku: "MAT-SLD-001", qty: 50 }]);
    addPr("pr-103", "Rejected", 5, [{ sku: "MAT-PKG-001", qty: 2000 }], 4);

    // Warehouse Cycle Count Adjustments
    applyTx(bySku["MAT-STL-001"].id, -15, "Adjustment", "warehouse@mfg.com", "CYCLE-COUNT-SCRAP", daysAgoIso(4, 15));
    applyTx(bySku["MAT-FST-001"].id, 12, "Adjustment", "warehouse@mfg.com", "CYCLE-COUNT-BIN-B2", daysAgoIso(3, 16));

    // Production Orders -> Reservations -> Consumptions -> Output -> QC
    const productionOrders: MockProductionOrder[] = [];
    const productionRecords: MockProductionRecord[] = [];
    const qcInspections: MockQCInspection[] = [];

    const addWorkOrder = (opts: {
      id: string;
      prodSku: string;
      plannedQty: number;
      status: MockProductionOrder["status"];
      createdDaysAgo: number;
      bom: Array<{ sku: string; qty: number }>;
      reserveDaysAgo?: number;
      completeDaysAgo?: number;
      actualQty?: number;
      qc?: { id: string; daysAgo: number; passQty: number; failQty: number; defects?: Array<{ reason: string; qty: number }> };
    }) => {
      const prod = byProd[opts.prodSku];
      const bomItems: MockBomItem[] = opts.bom.map((b, idx) => {
        const mat = bySku[b.sku];
        return {
          id: `${opts.id}-bom-${idx + 1}`,
          material_id: mat.id,
          material_sku: mat.sku,
          material_name: mat.name,
          required_quantity: b.qty,
          unit: mat.unit,
        };
      });
      productionOrders.push({
        id: opts.id,
        product_id: prod.id,
        product_sku: prod.sku,
        product_name: prod.name,
        planned_quantity: opts.plannedQty,
        actual_quantity: opts.status === "Completed" ? (opts.actualQty ?? opts.plannedQty) : null,
        status: opts.status,
        materials: bomItems,
      });
      addAudit("production@mfg.com", "CREATE_PRODO", "PRODUCTION_ORDER", opts.id, `Created Work Order ${opts.id.toUpperCase()} for ${opts.plannedQty} unit ${prod.sku}`, daysAgoIso(opts.createdDaysAgo, 8));

      if (opts.status !== "Planned" && opts.reserveDaysAgo !== undefined) {
        const resTime = daysAgoIso(opts.reserveDaysAgo, 10);
        for (const b of bomItems) {
          applyTx(b.material_id, b.required_quantity, "Reservation", "production@mfg.com", opts.id, resTime);
        }
        addAudit("production@mfg.com", "RESERVE_PRODO_MATERIALS", "PRODUCTION_ORDER", opts.id, `Reserved BOM materials for ${opts.id.toUpperCase()} (${prod.sku})`, resTime);
      }

      if (opts.status === "Completed" && opts.completeDaysAgo !== undefined) {
        const compTime = daysAgoIso(opts.completeDaysAgo, 16);
        for (const b of bomItems) {
          applyTx(b.material_id, b.required_quantity, "Consumption", "production@mfg.com", opts.id, compTime);
        }
        const actual = opts.actualQty ?? opts.plannedQty;
        const recId = `rec-${opts.id}`;
        productionRecords.push({
          id: recId,
          prodo_id: opts.id,
          product_id: prod.id,
          product_sku: prod.sku,
          product_name: prod.name,
          actual_quantity_produced: actual,
          completion_date: dateOnlyDaysAgo(opts.completeDaysAgo),
          status: "Completed",
        });
        addAudit("production@mfg.com", "RECORD_PRODUCTION", "PRODUCTION_ORDER", opts.id, `Recorded ${actual} completed units for ${opts.id.toUpperCase()} (${prod.sku})`, compTime);

        if (opts.qc) {
          const qcTime = daysAgoIso(opts.qc.daysAgo, 11);
          qcInspections.push({
            id: opts.qc.id,
            production_record_id: recId,
            prodo_id: opts.id,
            product_id: prod.id,
            product_sku: prod.sku,
            product_name: prod.name,
            inspector_id: "usr-qc",
            inspector_name: "QC User",
            pass_quantity: opts.qc.passQty,
            fail_quantity: opts.qc.failQty,
            inspection_date: dateOnlyDaysAgo(opts.qc.daysAgo),
            fail_disposition: opts.qc.failQty > 0 ? "Pending" : null,
            disposition_notes: null,
            rework_prodo_id: null,
            disposition_at: null,
            defects: (opts.qc.defects || []).map((d, idx) => ({
              id: `${opts.qc!.id}-def-${idx + 1}`,
              defect_reason: d.reason,
              quantity: d.qty,
            })),
            finished_goods:
              opts.qc.passQty > 0
                ? { id: `fg-${opts.qc.id}`, product_id: prod.id, quantity: opts.qc.passQty }
                : null,
          });
          addAudit("qc@mfg.com", "RECORD_INSPECTION", "QUALITY_INSPECTION", opts.qc.id, `Inspected ${opts.id.toUpperCase()}: ${opts.qc.passQty} passed, ${opts.qc.failQty} failed`, qcTime);
        }
      }
    };

    addWorkOrder({
      id: "mo-301",
      prodSku: "PROD-AC-S10",
      plannedQty: 250,
      status: "Completed",
      createdDaysAgo: 7,
      reserveDaysAgo: 6,
      completeDaysAgo: 4,
      actualQty: 250,
      bom: [
        { sku: "MAT-ELC-004", qty: 250 },
        { sku: "MAT-COP-001", qty: 1750 },
        { sku: "MAT-PCB-001", qty: 250 },
        { sku: "MAT-ELC-005", qty: 25 },
        { sku: "MAT-PLS-001", qty: 500 },
      ],
      qc: {
        id: "qc-401",
        daysAgo: 3,
        passQty: 246,
        failQty: 4,
        defects: [
          { reason: "Refrigerant leak at flare joint", qty: 3 },
          { reason: "Blower fan vibration beyond tolerance", qty: 1 },
        ],
      },
    });

    addWorkOrder({
      id: "mo-302",
      prodSku: "PROD-RF-2DR",
      plannedQty: 180,
      status: "Completed",
      createdDaysAgo: 8,
      reserveDaysAgo: 7,
      completeDaysAgo: 6,
      actualQty: 180,
      bom: [
        { sku: "MAT-STL-001", qty: 900 },
        { sku: "MAT-PLS-003", qty: 450 },
        { sku: "MAT-INS-001", qty: 540 },
      ],
      qc: { id: "qc-402", daysAgo: 5, passQty: 180, failQty: 0 },
    });

    addWorkOrder({
      id: "mo-303",
      prodSku: "PROD-TV-32H",
      plannedQty: 400,
      status: "Completed",
      createdDaysAgo: 4,
      reserveDaysAgo: 3,
      completeDaysAgo: 1,
      actualQty: 396,
      bom: [
        { sku: "MAT-ELC-006", qty: 400 },
        { sku: "MAT-PCB-002", qty: 400 },
        { sku: "MAT-PLS-001", qty: 320 },
      ],
    });

    addWorkOrder({
      id: "mo-304",
      prodSku: "PROD-AC-I10",
      plannedQty: 200,
      status: "In_Progress",
      createdDaysAgo: 3,
      reserveDaysAgo: 2,
      bom: [
        { sku: "MAT-ELC-004", qty: 200 },
        { sku: "MAT-ELC-002", qty: 200 },
        { sku: "MAT-COP-001", qty: 1400 },
        { sku: "MAT-PCB-001", qty: 200 },
      ],
    });

    addWorkOrder({
      id: "mo-305",
      prodSku: "PROD-WM-TT7",
      plannedQty: 150,
      status: "Ready",
      createdDaysAgo: 2,
      reserveDaysAgo: 1,
      bom: [
        { sku: "MAT-ELC-007", qty: 150 },
        { sku: "MAT-STL-003", qty: 300 },
        { sku: "MAT-PLS-002", qty: 450 },
      ],
    });

    addWorkOrder({
      id: "mo-306",
      prodSku: "PROD-TV-43F",
      plannedQty: 100,
      status: "Planned",
      createdDaysAgo: 1,
      bom: [
        { sku: "MAT-ELC-006", qty: 200 },
        { sku: "MAT-PCB-002", qty: 100 },
        { sku: "MAT-PLS-004", qty: 120 },
      ],
    });

    addWorkOrder({
      id: "mo-307",
      prodSku: "PROD-AC-I15",
      plannedQty: 120,
      status: "Planned",
      createdDaysAgo: 0,
      bom: [
        { sku: "MAT-ELC-004", qty: 120 },
        { sku: "MAT-ELC-005", qty: 24 }, // 18 available < 24 required -> highlights shortage
        { sku: "MAT-ALU-001", qty: 600 },
      ],
    });

    // Sort newest first for chronological feeds
    prs.sort((a, b) => b.request_date.localeCompare(a.request_date));
    pos.sort((a, b) => b.issue_date.localeCompare(a.issue_date));
    productionOrders.sort((a, b) => b.id.localeCompare(a.id));
    qcInspections.sort((a, b) => b.inspection_date.localeCompare(a.inspection_date));
    transactions.sort((a, b) => b.created_at.localeCompare(a.created_at));
    auditLogs.sort((a, b) => b.created_at.localeCompare(a.created_at));

    return {
      materials,
      inventory,
      suppliers: [...SEED_SUPPLIERS],
      products: [...SEED_PRODUCTS],
      productBoms: buildDefaultProductBoms(SEED_PRODUCTS, materials),
      prs,
      pos,
      goodsReceipts,
      productionOrders,
      productionRecords,
      qcInspections,
      transactions,
      auditLogs,
      users: SEED_USERS.map((u) => ({ ...u })),
      integrations: SEED_INTEGRATIONS.map((i) => ({ ...i, config: { ...i.config } })),
      integrationEvents: [],
      currentUser: { id: "usr-admin", name: "Admin User", email: "admin@mfg.com", role: "Admin" },
    };
  }

  private appendAudit(action_type: string, entity_name: string, entity_id: string, description: string) {
    const actor = this.state.currentUser || { id: "usr-admin", name: "Admin User", email: "admin@mfg.com", role: "Admin" };
    this.state.auditLogs.unshift({
      id: `aud-${Date.now()}-${this.state.auditLogs.length + 1}`,
      user_id: actor.id,
      user_name: actor.name,
      user_email: actor.email,
      user_role: actor.role,
      action_type,
      entity_name,
      entity_id,
      description,
      created_at: new Date().toISOString(),
    });
  }

  private recordTransaction(
    inv: MockInventoryItem,
    type: MockInventoryTransaction["transaction_type"],
    quantity_change: number,
    reference_id: string | null
  ) {
    this.state.transactions.unshift({
      id: `tx-${Date.now()}-${this.state.transactions.length + 1}`,
      material_id: inv.material_id,
      material_sku: inv.sku,
      material_name: inv.name,
      unit: inv.unit,
      transaction_type: type,
      quantity_change,
      reference_id,
      created_at: new Date().toISOString(),
    });
    this.appendAudit(`INVENTORY_${type.toUpperCase()}`, "INVENTORY", inv.material_id, `Inventory changed by ${quantity_change} via ${type}`);
  }

  login(body: any) {
    let parsedBody = body;
    if (typeof body === "string") {
      try {
        parsedBody = JSON.parse(body);
      } catch {
        parsedBody = {};
      }
    }

    const cleanEmail = (parsedBody?.email ?? "").toString().trim().toLowerCase() || "admin@mfg.com";
    const matched = this.state.users.find((u) => u.email.toLowerCase() === cleanEmail);

    const userPayload = matched
      ? { id: matched.id, email: matched.email, name: matched.name, role: matched.role_name }
      : { id: "usr-admin", email: cleanEmail, name: "Operations User", role: "Admin" };

    this.state.currentUser = userPayload;
    this.appendAudit("USER_LOGIN", "USER", userPayload.id, `User ${userPayload.email} signed in`);
    this.saveState();

    return { token: `demo-jwt-token-${Date.now()}`, user: userPayload };
  }

  getMaterials(includeInactive = false) {
    return includeInactive ? this.state.materials : this.state.materials.filter((m) => m.is_active);
  }

  createMaterial(data: Partial<MockMaterial>) {
    const newMat: MockMaterial = {
      id: `mat-${this.state.materials.length + 1}`,
      sku: data.sku || `MAT-NEW-${Date.now().toString().slice(-4)}`,
      name: data.name || "New Industrial Material",
      unit: data.unit || "kg",
      min_stock_threshold: Number(data.min_stock_threshold) || 0,
      is_active: data.is_active !== false,
      hs_code: data.hs_code || null,
    };
    this.state.materials.unshift(newMat);
    this.state.inventory.unshift({
      material_id: newMat.id,
      sku: newMat.sku,
      name: newMat.name,
      unit: newMat.unit,
      hs_code: newMat.hs_code,
      min_stock_threshold: newMat.min_stock_threshold,
      available_stock: 0,
      reserved_stock: 0,
      status: "Low Stock",
    });
    this.appendAudit("CREATE_MATERIAL", "MATERIAL", newMat.id, `Added material ${newMat.sku} (${newMat.name})`);
    this.saveState();
    return newMat;
  }

  updateMaterial(id: string, data: Partial<MockMaterial>) {
    const mat = this.state.materials.find((m) => m.id === id);
    if (mat) {
      Object.assign(mat, data);
      const inv = this.state.inventory.find((i) => i.material_id === id);
      if (inv) {
        if (data.name) inv.name = data.name;
        if (data.unit) inv.unit = data.unit;
        if (data.hs_code !== undefined) inv.hs_code = data.hs_code;
        if (data.min_stock_threshold !== undefined) {
          inv.min_stock_threshold = Number(data.min_stock_threshold);
          inv.status = inv.available_stock < inv.min_stock_threshold ? "Low Stock" : "Normal";
        }
      }
      this.appendAudit("UPDATE_MATERIAL", "MATERIAL", id, `Updated material ${mat.sku}`);
      this.saveState();
    }
    return mat;
  }

  getInventory() {
    return this.state.inventory.filter((inv) => {
      const mat = this.state.materials.find((m) => m.id === inv.material_id);
      return !mat || mat.is_active;
    });
  }

  adjustInventory(body: { material_id: string; quantity_change: number; type: string; reference_id?: string }) {
    const item = this.state.inventory.find((i) => i.material_id === body.material_id);
    if (item) {
      const delta = Number(body.quantity_change);
      const txType = (body.type || "Adjustment") as MockInventoryTransaction["transaction_type"];
      const actualChange = txType === "Receipt" ? Math.abs(delta) : delta;
      item.available_stock = Math.max(0, roundQty(item.available_stock + actualChange));
      item.status = item.available_stock < item.min_stock_threshold ? "Low Stock" : "Normal";
      this.recordTransaction(item, txType, actualChange, body.reference_id || null);
      this.saveState();
    }
    return item;
  }

  getInventoryTransactions(materialId?: string, limit = 100) {
    const txs = materialId ? this.state.transactions.filter((tx) => tx.material_id === materialId) : this.state.transactions;
    return txs.slice(0, Math.max(1, limit));
  }

  private createMockHttpError(status: number, message: string, code: string) {
    const err = new Error(message) as Error & {
      response?: { status: number; data: { error: string; code: string } };
    };
    err.response = { status, data: { error: message, code } };
    return err;
  }

  getSuppliers(includeInactive = false) {
    const list = includeInactive
      ? this.state.suppliers
      : this.state.suppliers.filter((s) => s.is_active);
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }

  getSupplierById(id: string) {
    const sup = this.state.suppliers.find((s) => s.id === id);
    if (!sup) {
      throw this.createMockHttpError(404, "Supplier not found", "NOT_FOUND");
    }
    return sup;
  }

  createSupplier(data: Partial<MockSupplier>) {
    const cleanName = (data.name ?? "").trim();
    if (!cleanName) {
      throw this.createMockHttpError(400, "Supplier name is required", "VALIDATION_ERROR");
    }
    const dup = this.state.suppliers.find((s) => s.name.toLowerCase() === cleanName.toLowerCase());
    if (dup) {
      throw this.createMockHttpError(409, "Supplier already exists", "CONFLICT");
    }

    const sup: MockSupplier = {
      id: `sup-${Date.now()}-${this.state.suppliers.length + 1}`,
      name: cleanName,
      contact_info: (data.contact_info ?? "").trim(),
      is_active: data.is_active !== false,
    };
    this.state.suppliers.push(sup);
    this.appendAudit("CREATE_SUPPLIER", "SUPPLIER", sup.id, `Registered supplier ${sup.name}`);
    this.saveState();
    return sup;
  }

  updateSupplier(id: string, data: Partial<MockSupplier>) {
    const sup = this.state.suppliers.find((s) => s.id === id);
    if (!sup) {
      throw this.createMockHttpError(404, "Supplier not found", "NOT_FOUND");
    }

    if (data.name !== undefined) {
      const cleanName = data.name.trim();
      if (!cleanName) {
        throw this.createMockHttpError(400, "Supplier name cannot be empty", "VALIDATION_ERROR");
      }
      const dup = this.state.suppliers.find(
        (s) => s.id !== id && s.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (dup) {
        throw this.createMockHttpError(409, "Supplier already exists", "CONFLICT");
      }
      sup.name = cleanName;
      for (const po of this.state.pos) {
        if (po.supplier_id === id) {
          po.supplier_name = cleanName;
        }
      }
    }

    if (data.contact_info !== undefined) {
      sup.contact_info = data.contact_info.trim();
    }
    if (data.is_active !== undefined) {
      sup.is_active = Boolean(data.is_active);
    }

    this.appendAudit("UPDATE_SUPPLIER", "SUPPLIER", sup.id, `Updated supplier ${sup.name}`);
    this.saveState();
    return sup;
  }

  getPRs() {
    return this.state.prs;
  }

  createPR(data: any) {
    const id = `pr-${this.state.prs.length + 101}`;
    const items: MockPRItem[] = (data.items || []).map((it: any, idx: number) => {
      const mat = this.state.materials.find((m) => m.id === it.material_id);
      return {
        id: `${id}-item-${idx + 1}`,
        material_id: it.material_id,
        quantity: Number(it.quantity) || 0,
        material_name: mat?.name || it.material_name || "Material",
        material_sku: mat?.sku || "",
        unit: mat?.unit || "unit",
      };
    });
    const pr: MockPR = {
      id,
      user_id: this.state.currentUser.id,
      requester_name: this.state.currentUser.name,
      request_date: new Date().toISOString().split("T")[0],
      status: "Pending",
      items,
    };
    this.state.prs.unshift(pr);
    this.appendAudit("CREATE_PR", "PURCHASE_REQUEST", pr.id, `Created PR ${pr.id.toUpperCase()} with ${items.length} items`);
    this.saveState();
    return pr;
  }

  approvePR(id: string, status: "Approved" | "Rejected") {
    const pr = this.state.prs.find((p) => p.id === id);
    if (pr) {
      pr.status = status;
      this.appendAudit("APPROVE_PR", "PURCHASE_REQUEST", id, `PR ${id.toUpperCase()} ${status}`);
      this.saveState();
    }
    return pr;
  }

  getPOs() {
    return this.state.pos;
  }

  createPO(data: any) {
    const supplier = this.state.suppliers.find((s) => s.id === data.supplier_id);
    const poId = `po-${this.state.pos.length + 201}`;
    const items: MockPOItem[] = (data.items || []).map((it: any, idx: number) => {
      const mat = this.state.materials.find((m) => m.id === it.material_id);
      const itemId = `${poId}-item-${idx + 1}`;
      const qty = Number(it.quantity) || 0;
      return {
        id: itemId,
        po_item_id: itemId,
        po_id: poId,
        material_id: it.material_id,
        quantity: qty,
        received_quantity: 0,
        remaining_quantity: qty,
        unit_price: Number(it.unit_price) || 0,
        material_name: mat?.name || it.material_name || "Material",
        material_sku: mat?.sku || "",
        unit: mat?.unit || "unit",
      };
    });
    const po: MockPO = {
      id: poId,
      pr_id: data.pr_id,
      supplier_id: data.supplier_id,
      supplier_name: supplier?.name || "Industrial Supplier",
      user_id: this.state.currentUser.id,
      issue_date: new Date().toISOString().split("T")[0],
      status: "Issued",
      items,
    };
    this.state.pos.unshift(po);

    if (data.pr_id) {
      const sourcePr = this.state.prs.find((p) => p.id === data.pr_id);
      if (sourcePr) sourcePr.status = "Fulfilled";
    }
    this.appendAudit("CREATE_PO", "PURCHASE_ORDER", po.id, `Issued PO ${po.id.toUpperCase()} for PR ${data.pr_id || "—"}`);
    this.saveState();
    return po;
  }

  createGR(data: any) {
    const po = this.state.pos.find((p) => p.id === data.po_id);
    if (!po) return { message: "PO not found" };

    const grId = `gr-${this.state.goodsReceipts.length + 901}`;
    const grItems: MockGoodsReceipt["items"] = [];

    if (Array.isArray(data.items)) {
      for (const item of data.items) {
        const poItem = po.items.find(
          (pi) => pi.po_item_id === item.po_item_id || pi.id === item.po_item_id || pi.material_id === item.material_id
        );
        const received = Number(item.received_quantity) || 0;
        if (poItem) {
          poItem.received_quantity = roundQty((Number(poItem.received_quantity) || 0) + received);
          poItem.remaining_quantity = Math.max(0, roundQty(Number(poItem.quantity) - poItem.received_quantity));
        }
        const matId = item.material_id || poItem?.material_id;
        const inv = this.state.inventory.find((i) => i.material_id === matId);
        if (inv && received > 0) {
          inv.available_stock = roundQty(inv.available_stock + received);
          inv.status = inv.available_stock < inv.min_stock_threshold ? "Low Stock" : "Normal";
          this.recordTransaction(inv, "Receipt", received, grId);
          grItems.push({
            po_item_id: poItem?.po_item_id || "",
            material_id: inv.material_id,
            material_sku: inv.sku,
            material_name: inv.name,
            unit: inv.unit,
            received_quantity: received,
          });
        }
      }
    }

    const allDone = po.items.every((pi) => roundQty(pi.received_quantity) >= roundQty(pi.quantity) - 1e-6);
    po.status = allDone ? "Completed" : "Partially_Received";

    this.state.goodsReceipts.unshift({
      id: grId,
      po_id: po.id,
      supplier_name: po.supplier_name || "Supplier",
      user_id: this.state.currentUser.id,
      receipt_date: new Date().toISOString().split("T")[0],
      items: grItems,
    });
    this.appendAudit("CREATE_GR", "GOODS_RECEIPT", grId, `Recorded GR ${grId.toUpperCase()} for ${po.id.toUpperCase()} (${po.status})`);
    this.saveState();
    return { id: grId, po_status: po.status, message: "Goods Receipt successfully recorded" };
  }

  getProducts() {
    return this.state.products;
  }

  getProductBom(productId: string) {
    return this.state.productBoms[productId] || [];
  }

  updateProductBom(productId: string, items: Array<{ material_id: string; quantity_per_unit: number }>) {
    const prod = this.state.products.find((p) => p.id === productId);
    if (!prod) throw this.createMockHttpError(404, "Product not found", "NOT_FOUND");
    const mapped: MockProductBomItem[] = (items || []).map((it, idx) => {
      const mat = this.state.materials.find((m) => m.id === it.material_id);
      return {
        id: `pbom-${productId}-${idx + 1}`,
        product_id: productId,
        material_id: it.material_id,
        material_sku: mat?.sku || "",
        material_name: mat?.name || "Material",
        unit: mat?.unit || "unit",
        quantity_per_unit: Number(it.quantity_per_unit) || 1,
        is_active: mat?.is_active !== false,
      };
    });
    this.state.productBoms[productId] = mapped;
    this.appendAudit("UPDATE_PRODUCT_BOM", "PRODUCT", productId, `Updated Master BOM for ${prod.sku} (${mapped.length} materials)`);
    this.saveState();
    return mapped;
  }

  getProductionOrders() {
    return this.state.productionOrders;
  }

  getOrderDetails(id: string) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    if (!order) return null;
    return {
      ...order,
      product_unit: "unit",
      materials: order.materials.map((m) => {
        const inv = this.state.inventory.find((i) => i.material_id === m.material_id);
        return { ...m, sku: m.material_sku, name: m.material_name, available_stock: inv?.available_stock ?? 0 };
      }),
    };
  }

  createProductionOrder(data: any) {
    const prod = this.state.products.find((p) => p.id === data.product_id);
    const id = `mo-${this.state.productionOrders.length + 301}`;
    const plannedQty = Number(data.planned_quantity) || 10;
    const rawMaterials =
      Array.isArray(data.materials) && data.materials.length > 0
        ? data.materials
        : (this.state.productBoms[data.product_id] || []).map((b) => ({
            material_id: b.material_id,
            required_quantity: Math.round(b.quantity_per_unit * plannedQty * 100) / 100,
          }));
    const materials: MockBomItem[] = rawMaterials.map((m: any, idx: number) => {
      const mat = this.state.materials.find((item) => item.id === m.material_id);
      const reqQty = Number(m.required_quantity) || 0;
      return {
        id: `${id}-bom-${idx + 1}`,
        material_id: m.material_id,
        material_sku: mat?.sku || "",
        material_name: mat?.name || "Material",
        required_quantity: reqQty,
        reserved_remaining: reqQty,
        unit: mat?.unit || "unit",
      };
    });
    const order: MockProductionOrder = {
      id,
      product_id: data.product_id,
      product_sku: prod?.sku || "PROD",
      product_name: prod?.name || "Manufacturing Finished Good",
      planned_quantity: plannedQty,
      actual_quantity: null,
      batch_count: 0,
      order_type: data.order_type || "Standard",
      parent_prodo_id: data.parent_prodo_id || null,
      status: "Planned",
      materials,
    };
    this.state.productionOrders.unshift(order);
    this.appendAudit("CREATE_PRODO", "PRODUCTION_ORDER", order.id, `Created Work Order ${order.id.toUpperCase()} (${order.product_sku})`);
    this.saveState();
    return order;
  }

  checkAvailability(id: string) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    let allAvailable = true;
    const mapped = (order?.materials || []).map((m) => {
      const inv = this.state.inventory.find((i) => i.material_id === m.material_id);
      const avail = inv?.available_stock ?? 0;
      const req = Number(m.required_quantity) || 0;
      const ok = avail >= req;
      if (!ok) allAvailable = false;
      return {
        material_id: m.material_id,
        material_name: m.material_name,
        material_sku: m.material_sku,
        unit: m.unit,
        required: req,
        required_quantity: req,
        available: avail,
        available_quantity: avail,
        is_sufficient: ok,
        is_available: ok,
      };
    });
    return { order_id: id, all_available: allAvailable, is_available: allAvailable, materials: mapped, items: mapped };
  }

  reserveMaterials(id: string) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    if (!order || order.status !== "Planned") return order;

    for (const m of order.materials) {
      const inv = this.state.inventory.find((i) => i.material_id === m.material_id);
      if (!inv || inv.available_stock < m.required_quantity) {
        return order;
      }
    }
    for (const m of order.materials) {
      const inv = this.state.inventory.find((i) => i.material_id === m.material_id)!;
      inv.available_stock = roundQty(inv.available_stock - m.required_quantity);
      inv.reserved_stock = roundQty(inv.reserved_stock + m.required_quantity);
      inv.status = inv.available_stock < inv.min_stock_threshold ? "Low Stock" : "Normal";
      this.recordTransaction(inv, "Reservation", -m.required_quantity, order.id);
    }
    order.status = "Ready";
    this.appendAudit("RESERVE_PRODO_MATERIALS", "PRODUCTION_ORDER", order.id, `Reserved BOM materials for ${order.id.toUpperCase()}`);
    this.saveState();
    return order;
  }

  recordProduction(
    id: string,
    qty: number,
    options?: { is_final?: boolean; shift_label?: string; release_unused_materials?: boolean }
  ) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    if (order && (order.status === "Ready" || order.status === "In_Progress")) {
      const isFinal = options?.is_final !== false;
      const releaseUnused = Boolean(options?.release_unused_materials);
      const shiftLabel = options?.shift_label?.trim() || null;
      const plannedQty = Math.max(Number(order.planned_quantity) || 1, 0.0001);
      const batchRatio = qty / plannedQty;

      for (const m of order.materials) {
        const inv = this.state.inventory.find((i) => i.material_id === m.material_id);
        if (!inv) continue;
        const reservedRem = m.reserved_remaining !== undefined ? m.reserved_remaining : m.required_quantity;
        const proportional = Math.min(reservedRem, roundQty(m.required_quantity * batchRatio));

        if (!isFinal) {
          const consumeQty = Math.min(inv.reserved_stock, proportional);
          if (consumeQty > 0) {
            inv.reserved_stock = roundQty(inv.reserved_stock - consumeQty);
            this.recordTransaction(inv, "Consumption", -consumeQty, order.id);
          }
          m.reserved_remaining = Math.max(0, roundQty(reservedRem - consumeQty));
        } else if (releaseUnused) {
          const consumeQty = Math.min(inv.reserved_stock, proportional);
          if (consumeQty > 0) {
            inv.reserved_stock = roundQty(inv.reserved_stock - consumeQty);
            this.recordTransaction(inv, "Consumption", -consumeQty, order.id);
          }
          const unusedQty = Math.min(inv.reserved_stock, Math.max(0, roundQty(reservedRem - consumeQty)));
          if (unusedQty > 0) {
            inv.reserved_stock = roundQty(inv.reserved_stock - unusedQty);
            inv.available_stock = roundQty(inv.available_stock + unusedQty);
            inv.status = inv.available_stock < inv.min_stock_threshold ? "Low Stock" : "Normal";
            this.recordTransaction(inv, "Release", unusedQty, order.id);
          }
          m.reserved_remaining = 0;
        } else {
          const consumeQty = Math.min(inv.reserved_stock, reservedRem);
          if (consumeQty > 0) {
            inv.reserved_stock = roundQty(inv.reserved_stock - consumeQty);
            this.recordTransaction(inv, "Consumption", -consumeQty, order.id);
          }
          m.reserved_remaining = 0;
        }
      }

      const nextStatus = isFinal ? "Completed" : "In_Progress";
      order.status = nextStatus;
      order.actual_quantity = Number(order.actual_quantity || 0) + qty;
      order.batch_count = (order.batch_count || 0) + 1;

      const rec: MockProductionRecord = {
        id: `rec-${order.id}-b${order.batch_count}`,
        prodo_id: order.id,
        product_id: order.product_id,
        product_sku: order.product_sku,
        product_name: order.product_name,
        actual_quantity_produced: qty,
        completion_date: new Date().toISOString().split("T")[0],
        shift_label: shiftLabel,
        status: "Completed",
      };
      this.state.productionRecords.unshift(rec);
      const shiftNote = shiftLabel ? ` [${shiftLabel}]` : "";
      this.appendAudit(
        "RECORD_PRODUCTION",
        "PRODUCTION_ORDER",
        order.id,
        `Recorded ${isFinal ? "final" : "partial"} batch${shiftNote} of ${qty} units for ${order.id.toUpperCase()}`
      );
      this.saveState();
      return { ...rec, order_status: nextStatus };
    }
    return { order_id: id, actual_quantity_produced: qty };
  }

  cancelProductionOrder(id: string) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    if (order && order.status !== "Completed" && order.status !== "Cancelled") {
      if (order.status === "Ready" || order.status === "In_Progress") {
        for (const m of order.materials) {
          const inv = this.state.inventory.find((i) => i.material_id === m.material_id);
          if (inv) {
            const releaseQty = Math.min(inv.reserved_stock, m.required_quantity);
            if (releaseQty > 0) {
              inv.reserved_stock = roundQty(inv.reserved_stock - releaseQty);
              inv.available_stock = roundQty(inv.available_stock + releaseQty);
              inv.status = inv.available_stock < inv.min_stock_threshold ? "Low Stock" : "Normal";
              this.recordTransaction(inv, "Release", releaseQty, order.id);
            }
          }
        }
      }
      order.status = "Cancelled";
      this.appendAudit("CANCEL_PRODO", "PRODUCTION_ORDER", order.id, `Cancelled Work Order ${order.id.toUpperCase()}`);
      this.saveState();
    }
    return order;
  }

  getInspections() {
    return this.state.qcInspections;
  }

  getPendingInspections() {
    const inspectedRecIds = new Set(this.state.qcInspections.map((q) => q.production_record_id));
    return this.state.productionRecords.filter((r) => !inspectedRecIds.has(r.id));
  }

  getInspectionDetails(id: string) {
    return this.state.qcInspections.find((q) => q.id === id) || null;
  }

  createInspection(data: any) {
    const rec = this.state.productionRecords.find((r) => r.id === data.production_record_id);
    const passQty = Number(data.pass_quantity) || 0;
    const failQty = Number(data.fail_quantity) || 0;
    const inspId = `qc-${this.state.qcInspections.length + 401}`;

    const insp: MockQCInspection = {
      id: inspId,
      production_record_id: data.production_record_id,
      prodo_id: rec?.prodo_id || "MO-CUSTOM",
      product_id: rec?.product_id || "prod-1",
      product_sku: rec?.product_sku || "PROD-AC-S10",
      product_name: rec?.product_name || data.product_name || "Factory Production Unit",
      inspector_id: this.state.currentUser.id,
      inspector_name: this.state.currentUser.name,
      pass_quantity: passQty,
      fail_quantity: failQty,
      inspection_date: new Date().toISOString().split("T")[0],
      fail_disposition: failQty > 0 ? "Pending" : null,
      disposition_notes: null,
      rework_prodo_id: null,
      disposition_at: null,
      defects: (data.defects || []).map((d: any, idx: number) => ({
        id: `${inspId}-def-${idx + 1}`,
        defect_reason: d.defect_reason,
        quantity: Number(d.quantity) || 0,
      })),
      finished_goods: passQty > 0 ? { id: `fg-${inspId}`, product_id: rec?.product_id || "prod-1", quantity: passQty } : null,
    };
    this.state.qcInspections.unshift(insp);
    this.appendAudit("RECORD_INSPECTION", "QUALITY_INSPECTION", insp.id, `Inspected ${insp.prodo_id.toUpperCase()}: ${passQty} passed, ${failQty} failed`);
    this.saveState();
    return insp;
  }

  disposeFailure(
    inspectionId: string,
    data: { disposition: "Rework" | "Scrap"; notes?: string; create_rework_order?: boolean }
  ) {
    const insp = this.state.qcInspections.find((q) => q.id === inspectionId);
    if (!insp) throw this.createMockHttpError(404, "Inspection not found", "NOT_FOUND");
    const failQty = Number(insp.fail_quantity) || 0;
    if (failQty <= 0) throw this.createMockHttpError(400, "No defective units to dispose", "BAD_REQUEST");
    if (insp.fail_disposition && insp.fail_disposition !== "Pending") {
      throw this.createMockHttpError(409, "Defective units already disposed", "CONFLICT");
    }

    let reworkOrder: MockProductionOrder | null = null;
    if (data.disposition === "Rework" && data.create_rework_order !== false) {
      const masterBom = this.state.productBoms[insp.product_id] || [];
      const origOrder = this.state.productionOrders.find((o) => o.id === insp.prodo_id);
      const reworkMaterials =
        masterBom.length > 0
          ? masterBom.map((b) => ({
              material_id: b.material_id,
              required_quantity: Math.max(0.01, roundQty(b.quantity_per_unit * failQty)),
            }))
          : (origOrder?.materials || []).map((m) => ({
              material_id: m.material_id,
              required_quantity: Math.max(
                0.01,
                roundQty((m.required_quantity / Math.max(origOrder?.planned_quantity || 1, 1)) * failQty)
              ),
            }));
      if (reworkMaterials.length > 0) {
        reworkOrder = this.createProductionOrder({
          product_id: insp.product_id,
          planned_quantity: failQty,
          materials: reworkMaterials,
          order_type: "Rework",
          parent_prodo_id: insp.prodo_id,
        });
      }
    }

    insp.fail_disposition = data.disposition;
    insp.disposition_notes = data.notes || null;
    insp.rework_prodo_id = reworkOrder?.id || null;
    insp.disposition_at = new Date().toISOString();
    this.appendAudit(
      data.disposition === "Rework" ? "DISPOSE_QC_REWORK" : "DISPOSE_QC_SCRAP",
      "QUALITY_INSPECTION",
      insp.id,
      data.disposition === "Rework"
        ? `Disposed ${failQty} defective units for Rework${reworkOrder ? ` (${reworkOrder.id.toUpperCase()})` : ""}`
        : `Written off ${failQty} defective units as Scrap`
    );
    this.saveState();
    return { ...insp, rework_order: reworkOrder };
  }

  getDashboardSummary() {
    const lowStockItems = this.getInventory()
      .filter((i) => i.available_stock < i.min_stock_threshold)
      .slice(0, 10)
      .map((i) => ({
        id: i.material_id,
        sku: i.sku,
        name: i.name,
        unit: i.unit,
        available_stock: i.available_stock,
        min_stock_threshold: i.min_stock_threshold,
      }));

    const prStatusCounts: Record<string, number> = {};
    for (const pr of this.state.prs) {
      prStatusCounts[pr.status] = (prStatusCounts[pr.status] || 0) + 1;
    }

    const poStatusCounts: Record<string, number> = {};
    for (const po of this.state.pos) {
      poStatusCounts[po.status] = (poStatusCounts[po.status] || 0) + 1;
    }

    const orderStatusCounts: Record<string, number> = {};
    for (const o of this.state.productionOrders) {
      orderStatusCounts[o.status] = (orderStatusCounts[o.status] || 0) + 1;
    }

    const recentFailedInspections = this.state.qcInspections
      .filter((q) => Number(q.fail_quantity) > 0)
      .slice(0, 5)
      .map((q) => ({
        id: q.id,
        inspection_date: q.inspection_date,
        fail_quantity: q.fail_quantity,
        product_name: q.product_name,
        product_sku: q.product_sku,
      }));

    return {
      inventory: { low_stock_items: lowStockItems },
      procurement: { pr_status_counts: prStatusCounts, po_status_counts: poStatusCounts },
      production: { order_status_counts: orderStatusCounts },
      quality: {
        pending_inspections_count: this.getPendingInspections().length,
        recent_failed_inspections: recentFailedInspections,
      },
    };
  }

  getReportsSummary() {
    const invReport = this.getInventoryReport();
    const procReport = this.getProcurementReport();
    const prodReport = this.getProductionReport();
    const qualReport = this.getQualityReport();

    return {
      period: { range: "30d", start_date: dateOnlyDaysAgo(30), end_date: dateOnlyDaysAgo(0) },
      inventory: {
        total_materials: invReport.summary.total_materials,
        low_stock_count: invReport.summary.low_stock_count,
        out_of_stock_count: invReport.summary.out_of_stock_count,
        transaction_count: invReport.summary.transaction_count,
        net_quantity_movement: invReport.summary.net_movement_qty,
      },
      procurement: {
        total_prs: procReport.summary.total_prs,
        pending_prs: procReport.summary.pending_prs,
        total_pos: procReport.summary.total_pos,
        total_spend_commitment: procReport.summary.total_procurement_spend,
        total_goods_receipts: procReport.summary.total_goods_receipts,
      },
      production: {
        total_orders: prodReport.summary.total_orders,
        completed_orders: prodReport.summary.completed_orders,
        active_orders: prodReport.summary.active_orders,
        total_planned_quantity: prodReport.summary.total_planned_quantity,
        total_actual_quantity: prodReport.summary.total_actual_quantity,
        yield_rate_percent: prodReport.summary.yield_rate_percent,
      },
      quality: {
        total_inspections: qualReport.summary.total_inspections,
        total_inspected_quantity: qualReport.summary.total_inspected_quantity,
        total_passed_quantity: qualReport.summary.total_passed_quantity,
        total_failed_quantity: qualReport.summary.total_failed_quantity,
        total_defects_recorded: qualReport.summary.total_defects_recorded,
        defect_rate_percent: qualReport.summary.defect_rate_percent,
        first_pass_yield_percent: qualReport.summary.first_pass_yield_percent,
        quality_incident_count: qualReport.summary.recent_incident_count,
      },
    };
  }

  getInventoryReport() {
    const stockLevels = this.getInventory().map((inv) => {
      let status: "OUT_OF_STOCK" | "LOW_STOCK" | "HEALTHY" = "HEALTHY";
      if (inv.available_stock <= 0) status = "OUT_OF_STOCK";
      else if (inv.available_stock < inv.min_stock_threshold) status = "LOW_STOCK";
      return {
        id: inv.material_id,
        sku: inv.sku,
        name: inv.name,
        unit: inv.unit,
        available_stock: inv.available_stock,
        reserved_stock: inv.reserved_stock,
        total_stock: roundQty(inv.available_stock + inv.reserved_stock),
        min_stock_threshold: inv.min_stock_threshold,
        status,
      };
    });

    let receipts = 0;
    let consumptions = 0;
    let adjustments = 0;
    let netMovement = 0;
    for (const tx of this.state.transactions) {
      const qty = Number(tx.quantity_change) || 0;
      netMovement += qty;
      if (tx.transaction_type === "Receipt") receipts += qty;
      else if (tx.transaction_type === "Consumption") consumptions += Math.abs(qty);
      else if (tx.transaction_type === "Adjustment") adjustments += qty;
    }

    const lowStock = stockLevels.filter((s) => s.status === "LOW_STOCK").length;
    const outOfStock = stockLevels.filter((s) => s.status === "OUT_OF_STOCK").length;

    return {
      period: { range: "30d", start_date: dateOnlyDaysAgo(30), end_date: dateOnlyDaysAgo(0) },
      summary: {
        total_materials: stockLevels.length,
        low_stock_count: lowStock,
        out_of_stock_count: outOfStock,
        healthy_stock_count: stockLevels.length - lowStock - outOfStock,
        transaction_count: this.state.transactions.length,
        total_receipts_qty: receipts,
        total_consumptions_qty: consumptions,
        total_adjustments_qty: adjustments,
        net_movement_qty: netMovement,
      },
      stock_levels: stockLevels,
      recent_transactions: this.state.transactions.slice(0, 50),
    };
  }

  getProcurementReport() {
    const prStatusBreakdown: Record<string, number> = { Draft: 0, Pending: 0, Approved: 0, Rejected: 0, Fulfilled: 0 };
    for (const pr of this.state.prs) {
      prStatusBreakdown[pr.status] = (prStatusBreakdown[pr.status] || 0) + 1;
    }

    const supplierSpendMap: Record<string, { supplier_name: string; po_count: number; total_spend: number }> = {};
    let totalSpend = 0;

    const posWithDetails = this.state.pos.map((po) => {
      const poTotal = po.items.reduce((acc, it) => acc + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0), 0);
      totalSpend += poTotal;
      const supName = po.supplier_name || "Supplier";
      if (!supplierSpendMap[po.supplier_id]) {
        supplierSpendMap[po.supplier_id] = { supplier_name: supName, po_count: 0, total_spend: 0 };
      }
      supplierSpendMap[po.supplier_id].po_count += 1;
      supplierSpendMap[po.supplier_id].total_spend += poTotal;
      return { id: po.id, supplier_id: po.supplier_id, supplier_name: supName, status: po.status, issue_date: po.issue_date, total_amount: poTotal, item_count: po.items.length };
    });

    const supplierSpend = Object.values(supplierSpendMap).sort((a, b) => b.total_spend - a.total_spend);

    return {
      period: { range: "30d", start_date: dateOnlyDaysAgo(30), end_date: dateOnlyDaysAgo(0) },
      summary: {
        total_prs: this.state.prs.length,
        pending_prs: prStatusBreakdown["Pending"] || 0,
        approved_prs: prStatusBreakdown["Approved"] || 0,
        rejected_prs: prStatusBreakdown["Rejected"] || 0,
        fulfilled_prs: prStatusBreakdown["Fulfilled"] || 0,
        total_pos: this.state.pos.length,
        total_procurement_spend: totalSpend,
        total_goods_receipts: this.state.goodsReceipts.length,
      },
      pr_status_breakdown: prStatusBreakdown,
      supplier_spend: supplierSpend,
      purchase_orders: posWithDetails.slice(0, 50),
    };
  }

  getProductionReport() {
    let totalPlanned = 0;
    let totalActual = 0;
    const statusCounts: Record<string, number> = { Planned: 0, Ready: 0, In_Progress: 0, Completed: 0, Cancelled: 0 };

    const orders = this.state.productionOrders.map((o) => {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
      const planned = Number(o.planned_quantity) || 0;
      totalPlanned += planned;
      const orderRecs = this.state.productionRecords.filter((r) => r.prodo_id === o.id);
      const actual =
        orderRecs.length > 0
          ? orderRecs.reduce((s, r) => s + Number(r.actual_quantity_produced), 0)
          : o.actual_quantity ?? null;
      const rec = orderRecs[orderRecs.length - 1];
      if (actual !== null) totalActual += Number(actual);
      return {
        prodo_id: o.id,
        product_id: o.product_id,
        product_sku: o.product_sku,
        product_name: o.product_name,
        product_unit: "unit",
        planned_quantity: planned,
        actual_quantity_produced: actual,
        status: o.status,
        completion_date: rec?.completion_date || null,
      };
    });

    const yieldRate = totalPlanned > 0 ? Number(((totalActual / totalPlanned) * 100).toFixed(2)) : 0;

    return {
      period: { range: "30d", start_date: dateOnlyDaysAgo(30), end_date: dateOnlyDaysAgo(0) },
      summary: {
        total_orders: orders.length,
        completed_orders: statusCounts["Completed"] || 0,
        active_orders: (statusCounts["Ready"] || 0) + (statusCounts["In_Progress"] || 0),
        planned_orders: statusCounts["Planned"] || 0,
        cancelled_orders: statusCounts["Cancelled"] || 0,
        total_planned_quantity: totalPlanned,
        total_actual_quantity: totalActual,
        yield_rate_percent: yieldRate,
      },
      status_breakdown: statusCounts,
      orders: orders.slice(0, 50),
    };
  }

  getQualityReport() {
    let totalPass = 0;
    let totalFail = 0;
    let pendingUnits = 0;
    let reworkUnits = 0;
    let scrapUnits = 0;
    const defectTotals: Record<string, { quantity: number; occurrences: number }> = {};

    const inspections = this.state.qcInspections.map((qi) => {
      const p = Number(qi.pass_quantity) || 0;
      const f = Number(qi.fail_quantity) || 0;
      totalPass += p;
      totalFail += f;
      if (f > 0) {
        if (qi.fail_disposition === "Rework") reworkUnits += f;
        else if (qi.fail_disposition === "Scrap") scrapUnits += f;
        else pendingUnits += f;
      }
      for (const d of qi.defects || []) {
        if (!defectTotals[d.defect_reason]) defectTotals[d.defect_reason] = { quantity: 0, occurrences: 0 };
        defectTotals[d.defect_reason].quantity += Number(d.quantity) || 0;
        defectTotals[d.defect_reason].occurrences += 1;
      }
      return {
        id: qi.id,
        inspection_date: qi.inspection_date,
        pass_quantity: p,
        fail_quantity: f,
        fail_disposition: qi.fail_disposition || null,
        product_sku: qi.product_sku,
        product_name: qi.product_name,
        inspector_name: qi.inspector_name,
        prodo_id: qi.prodo_id,
      };
    });

    const totalInspected = totalPass + totalFail;
    const defectRate = totalInspected > 0 ? Number(((totalFail / totalInspected) * 100).toFixed(2)) : 0;
    const firstPassYield = totalInspected > 0 ? Number(((totalPass / totalInspected) * 100).toFixed(2)) : 0;
    const totalDefectsRecorded = Object.values(defectTotals).reduce((sum, item) => sum + item.quantity, 0);

    const defectBreakdown = Object.entries(defectTotals)
      .map(([reason, vals]) => ({
        reason,
        quantity: vals.quantity,
        occurrences: vals.occurrences,
        share_percent: totalFail > 0 ? Number(((vals.quantity / totalFail) * 100).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.quantity - a.quantity);

    return {
      period: { range: "30d", start_date: dateOnlyDaysAgo(30), end_date: dateOnlyDaysAgo(0) },
      summary: {
        total_inspections: inspections.length,
        total_inspected_quantity: totalInspected,
        total_passed_quantity: totalPass,
        total_failed_quantity: totalFail,
        total_defects_recorded: totalDefectsRecorded,
        defect_rate_percent: defectRate,
        first_pass_yield_percent: firstPassYield,
        recent_incident_count: inspections.filter((i) => i.fail_quantity > 0).length,
      },
      disposition_summary: {
        pending_units: pendingUnits,
        rework_units: reworkUnits,
        scrap_units: scrapUnits,
      },
      defect_breakdown: defectBreakdown,
      inspections: inspections.slice(0, 50),
    };
  }

  exportReportCsv(type: string): string {
    if (type === "procurement") {
      const lines = this.state.pos.map((po) => {
        const spend = po.items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
        return `${po.issue_date},${po.id.toUpperCase()},"${po.supplier_name}",${po.status},${spend.toFixed(2)}`;
      });
      return ["Date,PO ID,Supplier,Status,Total USD", ...lines].join("\n");
    }
    if (type === "production") {
      const lines = this.state.productionOrders.map((o) => `${o.id.toUpperCase()},${o.product_sku},"${o.product_name}",${o.planned_quantity},${o.actual_quantity ?? 0},${o.status}`);
      return ["Order ID,SKU,Product,Planned Qty,Actual Qty,Status", ...lines].join("\n");
    }
    if (type === "quality") {
      const lines = this.state.qcInspections.map((q) => `${q.inspection_date},${q.id.toUpperCase()},${q.product_sku},${q.pass_quantity},${q.fail_quantity}`);
      return ["Date,Inspection ID,SKU,Passed,Failed", ...lines].join("\n");
    }
    const lines = this.state.inventory.slice(0, 50).map((i) => `${i.sku},"${i.name}",${i.hs_code || ""},${i.available_stock},${i.reserved_stock},${i.status}`);
    return ["SKU,Material,HS Code,Available,Reserved,Status", ...lines].join("\n");
  }

  getAuditLogs() {
    return this.state.auditLogs;
  }

  getProductionOrderTrace(prodoId: string) {
    const order = this.state.productionOrders.find((o) => o.id === prodoId);
    if (!order) return null;

    const auditTimeline = this.state.auditLogs
      .filter((a) => a.entity_id === prodoId)
      .map((a) => ({ id: a.id, action_type: a.action_type, description: a.description, created_at: a.created_at, actor_name: a.user_name, actor_role: a.user_role }))
      .reverse();

    const stockMovements = this.state.transactions
      .filter((tx) => tx.reference_id === prodoId)
      .reverse();

    const prodRecords = this.state.productionRecords.filter((r) => r.prodo_id === prodoId);
    const prodRecord =
      prodRecords.length > 0
        ? {
            ...prodRecords[prodRecords.length - 1],
            actual_quantity_produced: prodRecords.reduce((sum, r) => sum + Number(r.actual_quantity_produced), 0),
          }
        : null;
    const matchedInspections = prodRecords
      .map((r) => this.state.qcInspections.find((q) => q.production_record_id === r.id))
      .filter((q): q is MockQCInspection => Boolean(q));
    const inspection = matchedInspections[0] || null;

    const matIds = new Set(order.materials.map((m) => m.material_id));
    const upstreamProcurement: any[] = [];
    for (const gr of this.state.goodsReceipts) {
      for (const item of gr.items) {
        if (matIds.has(item.material_id)) {
          upstreamProcurement.push({
            material_id: item.material_id,
            material_sku: item.material_sku,
            material_name: item.material_name,
            supplier_name: gr.supplier_name,
            po_id: gr.po_id,
            receipt_id: gr.id,
            receipt_date: gr.receipt_date,
            received_quantity: item.received_quantity,
            unit: item.unit,
          });
        }
      }
    }

    return {
      order: {
        id: order.id,
        product_id: order.product_id,
        product_sku: order.product_sku,
        product_name: order.product_name,
        product_unit: "unit",
        planned_quantity: order.planned_quantity,
        status: order.status,
      },
      audit_timeline: auditTimeline,
      bom_requirements: order.materials,
      stock_movements: stockMovements,
      production_record: prodRecord,
      quality_inspection: inspection
        ? { id: inspection.id, inspector_id: inspection.inspector_id, inspector_name: inspection.inspector_name, pass_quantity: inspection.pass_quantity, fail_quantity: inspection.fail_quantity, inspection_date: inspection.inspection_date }
        : null,
      defects: inspection?.defects || [],
      finished_goods: inspection?.finished_goods || null,
      upstream_procurement: upstreamProcurement,
    };
  }

  getMaterialTrace(materialId: string) {
    const inv = this.state.inventory.find((i) => i.material_id === materialId);
    if (!inv) return null;
    const stockLedger = this.state.transactions.filter((tx) => tx.material_id === materialId);
    const logs = this.state.auditLogs
      .filter((a) => (a.entity_name === "MATERIAL" || a.entity_name === "INVENTORY") && a.entity_id === materialId)
      .map((a) => ({ id: a.id, action_type: a.action_type, description: a.description, created_at: a.created_at, actor_name: a.user_name }));
    return {
      material: {
        id: inv.material_id,
        sku: inv.sku,
        name: inv.name,
        unit: inv.unit,
        min_stock_threshold: inv.min_stock_threshold,
        is_active: true,
        available_stock: inv.available_stock,
        reserved_stock: inv.reserved_stock,
      },
      stock_ledger: stockLedger,
      audit_logs: logs,
    };
  }

  getRoles() {
    return SEED_ROLES;
  }

  getUsers() {
    return this.state.users;
  }

  createUser(data: { name: string; email: string; role_id: string }) {
    const role = SEED_ROLES.find((r) => r.id === data.role_id) || SEED_ROLES[0];
    const user: MockUserAccount = {
      id: `usr-${Date.now()}`,
      name: data.name,
      email: (data.email || "").toLowerCase(),
      is_active: true,
      role_id: role.id,
      role_name: role.name,
    };
    this.state.users.unshift(user);
    this.appendAudit("CREATE_USER", "USER", user.id, `Created system user ${user.email} (${user.role_name})`);
    this.saveState();
    return user;
  }

  updateUser(id: string, data: { name?: string; role_id?: string; is_active?: boolean }) {
    const user = this.state.users.find((u) => u.id === id);
    if (user) {
      if (data.name !== undefined) user.name = data.name;
      if (data.is_active !== undefined) user.is_active = data.is_active;
      if (data.role_id) {
        const role = SEED_ROLES.find((r) => r.id === data.role_id);
        if (role) {
          user.role_id = role.id;
          user.role_name = role.name;
        }
      }
      this.appendAudit("UPDATE_USER", "USER", user.id, `Updated user ${user.email}`);
      this.saveState();
    }
    return user;
  }

  getIntegrations() {
    return [...this.state.integrations].sort((a, b) => a.name.localeCompare(b.name));
  }

  updateIntegration(
    id: string,
    data: {
      status?: "connected" | "attention" | "available";
      endpoint_url?: string | null;
      secret_env_var?: string | null;
      config?: Record<string, string | number | boolean | string[]>;
      meta?: string;
    }
  ) {
    const item = this.state.integrations.find((i) => i.id === id);
    if (!item) {
      throw Object.assign(new Error("Integration connector not found"), { status: 404 });
    }

    const nextEndpoint = data.endpoint_url !== undefined ? data.endpoint_url : item.endpoint_url;
    const nextStatus = data.status || item.status;

    if (nextStatus === "connected" && item.requires_endpoint && !nextEndpoint) {
      throw Object.assign(new Error("Endpoint URL is required before enabling this integration"), {
        status: 400,
      });
    }

    item.status = nextStatus;
    item.endpoint_url = nextEndpoint;
    if (data.secret_env_var !== undefined) {
      item.secret_env_var = data.secret_env_var;
    }
    if (data.config !== undefined) {
      item.config = { ...item.config, ...data.config };
    }
    if (data.meta) {
      item.meta = data.meta;
    } else if (nextStatus === "connected") {
      item.meta = nextEndpoint ? `Configured · ${nextEndpoint}` : "Enabled · Ready for external requests";
      item.last_error = null;
    } else if (nextStatus === "available") {
      item.meta = nextEndpoint ? "Disconnected · Endpoint saved" : "Not connected";
    }
    item.updated_at = new Date().toISOString();

    this.appendAudit("UPDATE_INTEGRATION", "INTEGRATION", item.id, `Updated integration ${item.name} (${item.id}) status to ${item.status}`);
    this.saveState();
    return { ...item };
  }

  getIntegrationEvents(id: string, limit = 20) {
    const item = this.state.integrations.find((i) => i.id === id);
    if (!item) {
      throw Object.assign(new Error("Integration connector not found"), { status: 404 });
    }
    return this.state.integrationEvents
      .filter((e) => e.integration_id === id)
      .slice(0, Math.min(Math.max(1, limit), 50));
  }

  testIntegration(id: string) {
    const item = this.state.integrations.find((i) => i.id === id);
    if (!item) {
      throw Object.assign(new Error("Integration connector not found"), { status: 404 });
    }
    if (item.requires_endpoint && !item.endpoint_url) {
      throw Object.assign(new Error("Endpoint URL is required before testing this integration"), {
        status: 400,
      });
    }

    const now = new Date().toISOString();
    const isHttp = item.endpoint_url ? /^https?:\/\//i.test(item.endpoint_url) : false;
    const mode = !item.endpoint_url
      ? "inbound_readiness"
      : isHttp
      ? item.auth_type === "webhook"
        ? "webhook_post"
        : "http_get"
      : "protocol_readiness";
    const latency = isHttp ? 38 : 0;
    const httpStatus = isHttp ? 200 : null;
    const message = isHttp
      ? `Simulated probe passed (HTTP 200 in ${latency}ms · static mock mode)`
      : !item.endpoint_url
      ? "Inbound endpoint readiness verified (mock mode)."
      : `Protocol URI readiness verified (${item.endpoint_url.split(":")[0].toUpperCase()}).`;

    item.last_sync_at = now;
    item.last_error = null;
    item.meta = isHttp ? `Test passed (200) · ${latency}ms` : `URI verified · mock mode`;
    item.updated_at = now;

    this.state.integrationEvents.unshift({
      id: `ievt-${Date.now()}-${this.state.integrationEvents.length + 1}`,
      integration_id: id,
      direction: "test",
      event_type: "connection_test",
      status: "success",
      http_status: httpStatus,
      latency_ms: latency,
      target_url: item.endpoint_url,
      payload_summary: { mode },
      error_message: null,
      created_at: now,
    });

    this.appendAudit("TEST_INTEGRATION", "INTEGRATION", id, `Tested integration ${item.name} (${mode})`);
    this.saveState();

    return {
      ok: true,
      mode,
      http_status: httpStatus,
      latency_ms: latency,
      message,
      integration: { ...item },
    };
  }

  getBiFeed(dataset: "summary" | "inventory" | "production" | "quality" = "summary", range = "30d") {
    const data =
      dataset === "inventory"
        ? this.getInventoryReport()
        : dataset === "production"
        ? this.getProductionReport()
        : dataset === "quality"
        ? this.getQualityReport()
        : this.getReportsSummary();

    return {
      source: "mfgops",
      dataset,
      range,
      generated_at: new Date().toISOString(),
      data,
    };
  }
}

export const mockStore = new MockDataStore();
