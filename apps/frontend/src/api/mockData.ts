// ---------------------------------------------------------------------------
// Client-side Mock Data Engine for Cloud / Vercel Deployments
//
// Provides full offline / standalone interactive simulation of Panasonic
// Manufacturing Indonesia operations when no live backend server is reachable.
// State persists in browser localStorage (mfg_mock_store_v1).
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
  request_date: string;
  status: "Pending" | "Approved" | "Rejected";
  items: MockPRItem[];
}

export interface MockPOItem {
  id: string;
  po_item_id?: string;
  material_id: string;
  quantity: number;
  received_quantity?: number;
  remaining_quantity?: number;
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

export interface MockProductionOrder {
  id: string;
  product_id: string;
  product_name?: string;
  product_sku?: string;
  planned_quantity: number;
  status: "Planned" | "Ready" | "In_Progress" | "Completed" | "Cancelled";
  materials?: { id: string; material_id: string; material_name: string; required_quantity: number; unit: string }[];
}

export interface MockQCInspection {
  id: string;
  production_record_id: string;
  product_name?: string;
  inspector_name?: string;
  pass_quantity: number;
  fail_quantity: number;
  inspection_date: string;
  defects?: { defect_reason: string; quantity: number }[];
}

export interface MockInventoryTransaction {
  id: string;
  material_id: string;
  material_sku: string;
  material_name: string;
  unit: string;
  transaction_type: "Receipt" | "Reservation" | "Consumption" | "Release" | "Adjustment" | string;
  quantity_change: number;
  reference_id: string | null;
  created_at: string;
}

// ── Master Seed Collections (Panasonic Manufacturing Indonesia Context) ──

const SEED_SUPPLIERS: MockSupplier[] = [
  { id: "sup-1", name: "Nippon Steel Indonesia (Krakatau NS)", contact_info: "orders@krakatau-ns.example", is_active: true },
  { id: "sup-2", name: "Sumitomo Electric Wiring Systems", contact_info: "supply@sumitomo-wiring.example", is_active: true },
  { id: "sup-3", name: "PT Chandra Asri Petrochemical (Resin)", contact_info: "sales@chandra-asri-resin.example", is_active: true },
  { id: "sup-4", name: "Kobe Steel Copper Products Asia", contact_info: "orders@kobelco-copper.example", is_active: true },
  { id: "sup-5", name: "PT Daikin Compressor Indonesia", contact_info: "procurement@daikin-comp-id.example", is_active: true },
  { id: "sup-6", name: "Murata Manufacturing (Component Supply)", contact_info: "components@murata-supply.example", is_active: true },
];

const SEED_MATERIALS: MockMaterial[] = [
  // A. Logam & Baja
  { id: "mat-1", sku: "MAT-STL-001", name: "Cold-Rolled Steel Sheet (CRCA, t=0.5mm)", unit: "kg", min_stock_threshold: 2000, is_active: true, hs_code: "7209.16" },
  { id: "mat-2", sku: "MAT-STL-002", name: "Galvanized Steel Coil (GI, t=0.8mm)", unit: "kg", min_stock_threshold: 1500, is_active: true, hs_code: "7210.49" },
  { id: "mat-3", sku: "MAT-STL-003", name: "Stainless Steel Sheet SUS304 (t=1.0mm)", unit: "kg", min_stock_threshold: 500, is_active: true, hs_code: "7219.32" },

  // B. Tembaga
  { id: "mat-4", sku: "MAT-COP-001", name: "Copper Tube for Refrigerant (OD 9.52mm, ACR Grade)", unit: "m", min_stock_threshold: 3000, is_active: true, hs_code: "7411.10" },
  { id: "mat-5", sku: "MAT-COP-002", name: "Copper Busbar Strip (99.9% Cu, 25x3mm)", unit: "kg", min_stock_threshold: 200, is_active: true, hs_code: "7407.10" },
  { id: "mat-6", sku: "MAT-COP-003", name: "Enameled Copper Wire (AWG 22, Motor Winding)", unit: "kg", min_stock_threshold: 300, is_active: true, hs_code: "8544.11" },

  // C. Aluminium
  { id: "mat-7", sku: "MAT-ALU-001", name: "Aluminum Fin Coil (Al 1100, t=0.1mm, Condenser)", unit: "kg", min_stock_threshold: 1000, is_active: true, hs_code: "7607.11" },
  { id: "mat-8", sku: "MAT-ALU-002", name: "Aluminum Extrusion Profile (Al 6063-T5, Heat Sink)", unit: "kg", min_stock_threshold: 400, is_active: true, hs_code: "7604.29" },
  { id: "mat-9", sku: "MAT-ALU-003", name: "Aluminum Die-Cast Housing (Fan Motor, ADC12)", unit: "pcs", min_stock_threshold: 500, is_active: true, hs_code: "7616.99" },

  // D. Plastik & Resin
  { id: "mat-10", sku: "MAT-PLS-001", name: "ABS Resin Pellet (High-Impact Grade, Natural)", unit: "kg", min_stock_threshold: 1500, is_active: true, hs_code: "3903.30" },
  { id: "mat-11", sku: "MAT-PLS-002", name: "Polypropylene Resin (PP Homopolymer, Injection Grade)", unit: "kg", min_stock_threshold: 1200, is_active: true, hs_code: "3902.10" },
  { id: "mat-12", sku: "MAT-PLS-003", name: "HIPS Sheet (High-Impact Polystyrene, Inner Liner Refrigerator)", unit: "kg", min_stock_threshold: 600, is_active: true, hs_code: "3920.30" },
  { id: "mat-13", sku: "MAT-PLS-004", name: "PC/ABS Blend Resin (Panel Grade, Flame Retardant)", unit: "kg", min_stock_threshold: 400, is_active: true, hs_code: "3907.99" },

  // E. Komponen Elektronik
  { id: "mat-14", sku: "MAT-PCB-001", name: "PCB Bare Board (4-Layer, FR4, AC Main Control)", unit: "pcs", min_stock_threshold: 1000, is_active: true, hs_code: "8534.00" },
  { id: "mat-15", sku: "MAT-PCB-002", name: "PCB Bare Board (2-Layer, FR4, Display/Remote)", unit: "pcs", min_stock_threshold: 800, is_active: true, hs_code: "8534.00" },
  { id: "mat-16", sku: "MAT-ELC-001", name: "Electrolytic Capacitor 400V/470µF (Inverter Board)", unit: "pcs", min_stock_threshold: 2000, is_active: true, hs_code: "8532.22" },
  { id: "mat-17", sku: "MAT-ELC-002", name: "IPM Module (Intelligent Power Module, 15A/600V)", unit: "pcs", min_stock_threshold: 300, is_active: true, hs_code: "8542.31" },
  { id: "mat-18", sku: "MAT-ELC-003", name: "DC Fan Motor (12VDC, Indoor Unit Blower)", unit: "pcs", min_stock_threshold: 500, is_active: true, hs_code: "8501.10" },
  { id: "mat-19", sku: "MAT-ELC-004", name: "Rotary Compressor (R32, 1PK / 2545 BTU)", unit: "pcs", min_stock_threshold: 200, is_active: true, hs_code: "8414.30" },
  { id: "mat-20", sku: "MAT-ELC-005", name: "Refrigerant R32 (Difluoromethane, 10kg Cylinder)", unit: "cylinder", min_stock_threshold: 50, is_active: true, hs_code: "2903.39" },
  { id: "mat-21", sku: "MAT-ELC-006", name: "LED Backlight Strip (32-inch, 3V/60mA per segment)", unit: "pcs", min_stock_threshold: 600, is_active: true, hs_code: "9405.42" },
  { id: "mat-22", sku: "MAT-ELC-007", name: "BLDC Motor Stator Assembly (Washing Machine Drum)", unit: "pcs", min_stock_threshold: 300, is_active: true, hs_code: "8503.00" },

  // F. Bahan Pendukung
  { id: "mat-23", sku: "MAT-INS-001", name: "Polyurethane Foam (2-Component, Rigid, Refrigerator Insulation)", unit: "kg", min_stock_threshold: 800, is_active: true, hs_code: "3909.50" },
  { id: "mat-24", sku: "MAT-INS-002", name: "Thermal Insulation Tape (Armaflex, AC Piping)", unit: "m", min_stock_threshold: 2000, is_active: true, hs_code: "3920.99" },
  { id: "mat-25", sku: "MAT-FST-001", name: "Self-Tapping Screw M4x8 (Zinc Plated, Box/1000pcs)", unit: "box", min_stock_threshold: 100, is_active: true, hs_code: "7318.14" },
  { id: "mat-26", sku: "MAT-FST-002", name: "Hex Bolt M6x20 + Nut Grade 8.8 (Box/500pcs)", unit: "box", min_stock_threshold: 80, is_active: true, hs_code: "7318.15" },
  { id: "mat-27", sku: "MAT-SLD-001", name: "Lead-Free Solder Wire (Sn99/Cu0.7, ø0.8mm, 1kg Spool)", unit: "spool", min_stock_threshold: 60, is_active: true, hs_code: "8311.30" },
  { id: "mat-28", sku: "MAT-PKG-001", name: "Corrugated Cardboard Box (AC Outdoor Unit, 1050x420x430mm)", unit: "pcs", min_stock_threshold: 500, is_active: true, hs_code: "4819.10" },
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

const SEED_STOCK_MAP: Record<string, { avail: number; res: number }> = {
  "MAT-STL-001": { avail: 8500, res: 0 },
  "MAT-STL-002": { avail: 6200, res: 0 },
  "MAT-STL-003": { avail: 1100, res: 0 },
  "MAT-COP-001": { avail: 12000, res: 1400 },
  "MAT-COP-002": { avail: 480, res: 0 },
  "MAT-COP-003": { avail: 750, res: 0 },
  "MAT-ALU-001": { avail: 3200, res: 0 },
  "MAT-ALU-002": { avail: 920, res: 0 },
  "MAT-ALU-003": { avail: 1400, res: 0 },
  "MAT-PLS-001": { avail: 4800, res: 0 },
  "MAT-PLS-002": { avail: 3600, res: 0 },
  "MAT-PLS-003": { avail: 1800, res: 0 },
  "MAT-PLS-004": { avail: 820, res: 0 },
  "MAT-PCB-001": { avail: 2200, res: 200 },
  "MAT-PCB-002": { avail: 1800, res: 0 },
  "MAT-ELC-001": { avail: 5500, res: 0 },
  "MAT-ELC-002": { avail: 680, res: 0 },
  "MAT-ELC-003": { avail: 1200, res: 0 },
  "MAT-ELC-004": { avail: 420, res: 200 },
  "MAT-ELC-005": { avail: 38, res: 0 }, // ⚠ LOW STOCK (38 < 50)
  "MAT-ELC-006": { avail: 1100, res: 0 },
  "MAT-ELC-007": { avail: 680, res: 0 },
  "MAT-INS-001": { avail: 2100, res: 0 },
  "MAT-INS-002": { avail: 5800, res: 0 },
  "MAT-FST-001": { avail: 310, res: 0 },
  "MAT-FST-002": { avail: 195, res: 0 },
  "MAT-SLD-001": { avail: 88, res: 0 },
  "MAT-PKG-001": { avail: 1600, res: 0 },
};

const SEED_TX_SPECS: Array<{
  id: string;
  materialId: string;
  transaction_type: MockInventoryTransaction["transaction_type"];
  quantity_change: number;
  reference_id: string | null;
  offsetMs: number;
}> = [
  { id: "tx-001", materialId: "mat-4", transaction_type: "Receipt", quantity_change: 5000, reference_id: "GR-9041", offsetMs: 45 * 60 * 1000 },
  { id: "tx-002", materialId: "mat-19", transaction_type: "Reservation", quantity_change: -200, reference_id: "MO-302", offsetMs: 80 * 60 * 1000 },
  { id: "tx-003", materialId: "mat-4", transaction_type: "Consumption", quantity_change: -1400, reference_id: "MO-301", offsetMs: 110 * 60 * 1000 },
  { id: "tx-004", materialId: "mat-10", transaction_type: "Receipt", quantity_change: 2500, reference_id: "GR-9039", offsetMs: 20 * 3600 * 1000 },
  { id: "tx-005", materialId: "mat-23", transaction_type: "Consumption", quantity_change: -450, reference_id: "MO-303", offsetMs: 26 * 3600 * 1000 },
  { id: "tx-006", materialId: "mat-14", transaction_type: "Release", quantity_change: 50, reference_id: "ADJ-REL-01", offsetMs: 40 * 3600 * 1000 },
];

function createSeedTransactions(): MockInventoryTransaction[] {
  const now = Date.now();
  return SEED_TX_SPECS.map((spec) => {
    const mat = SEED_MATERIALS.find((m) => m.id === spec.materialId);
    return {
      id: spec.id,
      material_id: spec.materialId,
      material_sku: mat?.sku || spec.materialId.toUpperCase(),
      material_name: mat?.name || "Industrial Material",
      unit: mat?.unit || "unit",
      transaction_type: spec.transaction_type,
      quantity_change: spec.quantity_change,
      reference_id: spec.reference_id,
      created_at: new Date(now - spec.offsetMs).toISOString(),
    };
  });
}

export class MockDataStore {
  private static STORAGE_KEY = "mfg_panasonic_primary_v3";

  private state: {
    materials: MockMaterial[];
    inventory: MockInventoryItem[];
    suppliers: MockSupplier[];
    products: MockProduct[];
    prs: MockPR[];
    pos: MockPO[];
    productionOrders: MockProductionOrder[];
    qcInspections: MockQCInspection[];
    transactions: MockInventoryTransaction[];
    auditLogs: any[];
  };

  constructor() {
    this.state = this.loadState();
  }

  private loadState() {
    try {
      const raw = localStorage.getItem(MockDataStore.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed.materials) &&
          parsed.materials.length >= 20 &&
          parsed.materials.some((m: any) => m.sku === "MAT-COP-001")
        ) {
          if (!Array.isArray(parsed.transactions) || parsed.transactions.length === 0) {
            parsed.transactions = createSeedTransactions();
          }
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return this.initSeedState();
  }

  private saveState() {
    try {
      localStorage.setItem(MockDataStore.STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore
    }
  }

  private initSeedState() {
    const materials = [...SEED_MATERIALS];
    const inventory: MockInventoryItem[] = materials.map((m) => {
      const s = SEED_STOCK_MAP[m.sku] || { avail: 100, res: 0 };
      return {
        material_id: m.id,
        sku: m.sku,
        name: m.name,
        unit: m.unit,
        hs_code: m.hs_code,
        min_stock_threshold: m.min_stock_threshold,
        available_stock: s.avail,
        reserved_stock: s.res,
        status: s.avail < m.min_stock_threshold ? "Low Stock" : "Normal",
      };
    });

    const suppliers = [...SEED_SUPPLIERS];
    const products = [...SEED_PRODUCTS];

    const prs: MockPR[] = [
      {
        id: "pr-101",
        user_id: "usr-purchasing",
        request_date: new Date().toISOString().split("T")[0],
        status: "Pending",
        items: [
          {
            id: "pri-1",
            material_id: "mat-20",
            quantity: 100,
            material_name: "Refrigerant R32 (Difluoromethane, 10kg Cylinder)",
            material_sku: "MAT-ELC-005",
            unit: "cylinder",
          },
        ],
      },
      {
        id: "pr-102",
        user_id: "usr-purchasing",
        request_date: new Date(Date.now() - 86400000 * 2).toISOString().split("T")[0],
        status: "Approved",
        items: [
          {
            id: "pri-2",
            material_id: "mat-4",
            quantity: 5000,
            material_name: "Copper Tube for Refrigerant (OD 9.52mm, ACR Grade)",
            material_sku: "MAT-COP-001",
            unit: "m",
          },
          {
            id: "pri-3",
            material_id: "mat-10",
            quantity: 2000,
            material_name: "ABS Resin Pellet (High-Impact Grade, Natural)",
            material_sku: "MAT-PLS-001",
            unit: "kg",
          },
        ],
      },
    ];

    const pos: MockPO[] = [
      {
        id: "po-201",
        pr_id: "pr-102",
        supplier_id: "sup-4",
        supplier_name: "Kobe Steel Copper Products Asia",
        user_id: "usr-purchasing",
        issue_date: new Date(Date.now() - 86400000).toISOString().split("T")[0],
        status: "Issued",
        items: [
          {
            id: "poi-1",
            material_id: "mat-4",
            quantity: 5000,
            unit_price: 0.85,
            material_name: "Copper Tube for Refrigerant (OD 9.52mm, ACR Grade)",
            material_sku: "MAT-COP-001",
            unit: "m",
          },
          {
            id: "poi-2",
            material_id: "mat-10",
            quantity: 2000,
            unit_price: 1.45,
            material_name: "ABS Resin Pellet (High-Impact Grade, Natural)",
            material_sku: "MAT-PLS-001",
            unit: "kg",
          },
        ],
      },
    ];

    const productionOrders: MockProductionOrder[] = [
      {
        id: "mo-301",
        product_id: "prod-1",
        product_sku: "PROD-AC-S10",
        product_name: "AC Split Standard 1PK (CS-PN10WKJ)",
        planned_quantity: 300,
        status: "In_Progress",
      },
      {
        id: "mo-302",
        product_id: "prod-2",
        product_sku: "PROD-AC-I10",
        product_name: "AC Split Inverter 1PK (CS-XU10WKPJ)",
        planned_quantity: 200,
        status: "Ready",
        materials: [
          { id: "bom-1", material_id: "mat-19", material_name: "Rotary Compressor (R32, 1PK)", required_quantity: 200, unit: "pcs" },
          { id: "bom-2", material_id: "mat-4", material_name: "Copper Tube for Refrigerant", required_quantity: 1400, unit: "m" },
          { id: "bom-3", material_id: "mat-14", material_name: "PCB Bare Board (4-Layer, FR4)", required_quantity: 200, unit: "pcs" },
        ],
      },
      {
        id: "mo-303",
        product_id: "prod-4",
        product_sku: "PROD-RF-2DR",
        product_name: "Refrigerator 2-Door 268L (NR-BP303VS)",
        planned_quantity: 150,
        status: "Planned",
      },
      {
        id: "mo-304",
        product_id: "prod-6",
        product_sku: "PROD-WM-TT7",
        product_name: "Washing Machine Top Load 7kg (NA-F70A9)",
        planned_quantity: 120,
        status: "Planned",
      },
      {
        id: "mo-305",
        product_id: "prod-8",
        product_sku: "PROD-TV-32H",
        product_name: "LED TV 32-inch HD Ready (TH-32LS600G)",
        planned_quantity: 500,
        status: "Completed",
      },
    ];

    const qcInspections: MockQCInspection[] = [
      {
        id: "qc-401",
        production_record_id: "rec-batch-10",
        product_name: "AC Split Standard 1PK (CS-PN10WKJ)",
        inspector_name: "QC Lead Inspector",
        pass_quantity: 247,
        fail_quantity: 3,
        inspection_date: new Date(Date.now() - 86400000).toISOString().split("T")[0],
        defects: [
          { defect_reason: "Refrigerant leak at flare joint", quantity: 2 },
          { defect_reason: "Fan blade imbalance — noise beyond tolerance", quantity: 1 },
        ],
      },
    ];

    const auditLogs = [
      {
        id: "aud-1",
        user_name: "System Admin",
        user_role: "Admin",
        user_email: "admin@mfg.com",
        action_type: "SYSTEM_INIT",
        entity_name: "SYSTEM",
        entity_id: "SEED",
        description: "Initialized Panasonic Manufacturing Indonesia operational data: 28 materials with HS codes, 6 suppliers, 9 products",
        created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      {
        id: "aud-2",
        user_name: "Purchasing Specialist",
        user_role: "Purchasing",
        user_email: "purchasing@mfg.com",
        action_type: "CREATE_PR",
        entity_name: "PURCHASE_REQUEST",
        entity_id: "pr-101",
        description: "Requisitioned 100 cylinders of Refrigerant R32 (low stock mitigation)",
        created_at: new Date(Date.now() - 86400000).toISOString(),
      },
    ];

    return {
      materials,
      inventory,
      suppliers,
      products,
      prs,
      pos,
      productionOrders,
      qcInspections,
      transactions: createSeedTransactions(),
      auditLogs,
    };
  }

  // ── Route Handlers ──

  login(body: any) {
    let parsedBody = body;
    if (typeof body === "string") {
      try {
        parsedBody = JSON.parse(body);
      } catch {
        parsedBody = {};
      }
    }

    const rawEmail = (parsedBody?.email ?? "").toString().trim();
    const cleanEmail = rawEmail.toLowerCase();

    const roleMap: Record<string, { role: string; name: string }> = {
      "admin@mfg.com": { role: "Admin", name: "System Administrator" },
      "manager@mfg.com": { role: "Manager", name: "Plant Supervisor" },
      "purchasing@mfg.com": { role: "Purchasing", name: "Sourcing Specialist" },
      "warehouse@mfg.com": { role: "Warehouse", name: "Warehouse Keeper" },
      "production@mfg.com": { role: "Production", name: "Shop Floor Lead" },
      "qc@mfg.com": { role: "Quality Control", name: "Quality Assurance Inspector" },
    };

    const usernamePart = cleanEmail && cleanEmail.includes("@") ? cleanEmail.split("@")[0] : (cleanEmail || "admin");
    const user = roleMap[cleanEmail] || {
      role: "Admin",
      name: usernamePart ? usernamePart.charAt(0).toUpperCase() + usernamePart.slice(1) : "Demo User",
    };

    return {
      token: "demo-jwt-token-" + Date.now(),
      user: {
        id: "usr-" + (usernamePart || "admin"),
        email: cleanEmail || "admin@mfg.com",
        name: user.name,
        role: user.role,
      },
    };
  }

  getMaterials(includeInactive = false) {
    if (includeInactive) return this.state.materials;
    return this.state.materials.filter((m) => m.is_active);
  }

  createMaterial(data: Partial<MockMaterial>) {
    const newMat: MockMaterial = {
      id: "mat-" + (this.state.materials.length + 1),
      sku: data.sku || "MAT-NEW-" + Date.now().toString().slice(-4),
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
      this.saveState();
    }
    return mat;
  }

  getInventory() {
    return this.state.inventory;
  }

  private recordMockTransaction(entry: Omit<MockInventoryTransaction, "id" | "created_at">) {
    if (!Array.isArray(this.state.transactions)) {
      this.state.transactions = [];
    }
    this.state.transactions.unshift({
      ...entry,
      id: `tx-${Date.now()}-${this.state.transactions.length + 1}`,
      created_at: new Date().toISOString(),
    });
  }

  adjustInventory(body: { material_id: string; quantity_change: number; type: string; reference_id?: string }) {
    const item = this.state.inventory.find((i) => i.material_id === body.material_id);
    if (item) {
      const delta = Number(body.quantity_change);
      const actualChange = body.type === "Receipt" ? Math.abs(delta) : delta;
      item.available_stock += actualChange;
      item.status = item.available_stock < item.min_stock_threshold ? "Low Stock" : "Normal";
      this.recordMockTransaction({
        material_id: item.material_id,
        material_sku: item.sku,
        material_name: item.name,
        unit: item.unit,
        transaction_type: body.type || "Adjustment",
        quantity_change: actualChange,
        reference_id: body.reference_id || null,
      });
      this.saveState();
    }
    return item;
  }

  getInventoryTransactions(materialId?: string, limit = 100) {
    const txs = Array.isArray(this.state.transactions) ? this.state.transactions : [];
    const filtered = materialId ? txs.filter((tx) => tx.material_id === materialId) : txs;
    return filtered.slice(0, Math.max(1, limit));
  }

  getSuppliers() {
    return this.state.suppliers;
  }

  createSupplier(data: any) {
    const sup: MockSupplier = {
      id: "sup-" + (this.state.suppliers.length + 1),
      name: data.name,
      contact_info: data.contact_info || "",
      is_active: true,
    };
    this.state.suppliers.push(sup);
    this.saveState();
    return sup;
  }

  getPRs() {
    return this.state.prs;
  }

  createPR(data: any) {
    const pr: MockPR = {
      id: "pr-" + (this.state.prs.length + 101),
      user_id: "current-user",
      request_date: new Date().toISOString().split("T")[0],
      status: "Pending",
      items: data.items || [],
    };
    this.state.prs.unshift(pr);
    this.saveState();
    return pr;
  }

  approvePR(id: string, status: "Approved" | "Rejected") {
    const pr = this.state.prs.find((p) => p.id === id);
    if (pr) {
      pr.status = status;
      this.saveState();
    }
    return pr;
  }

  getPOs() {
    return this.state.pos;
  }

  createPO(data: any) {
    const supplier = this.state.suppliers.find((s) => s.id === data.supplier_id);
    const po: MockPO = {
      id: "po-" + (this.state.pos.length + 201),
      pr_id: data.pr_id,
      supplier_id: data.supplier_id,
      supplier_name: supplier?.name || "Industrial Supplier",
      user_id: "current-user",
      issue_date: new Date().toISOString().split("T")[0],
      status: "Issued",
      items: data.items || [],
    };
    this.state.pos.unshift(po);
    this.saveState();
    return po;
  }

  createGR(data: any) {
    const po = this.state.pos.find((p) => p.id === data.po_id);
    if (po) {
      if (Array.isArray(data.items)) {
        for (const item of data.items) {
          const poItem = po.items.find((pi) => pi.id === item.po_item_id || pi.po_item_id === item.po_item_id || pi.material_id === item.material_id);
          const received = Number(item.received_quantity) || 0;
          if (poItem) {
            poItem.received_quantity = (Number(poItem.received_quantity) || 0) + received;
            poItem.remaining_quantity = Math.max(0, Number(poItem.quantity) - poItem.received_quantity);
          }
          const matId = item.material_id || poItem?.material_id;
          const inv = this.state.inventory.find((i) => i.material_id === matId);
          if (inv) {
            inv.available_stock += received;
            inv.status = inv.available_stock < inv.min_stock_threshold ? "Low Stock" : "Normal";
            if (received > 0) {
              this.recordMockTransaction({
                material_id: inv.material_id,
                material_sku: inv.sku,
                material_name: inv.name,
                unit: inv.unit,
                transaction_type: "Receipt",
                quantity_change: received,
                reference_id: po.id.toUpperCase(),
              });
            }
          }
        }
      }
      const allDone = po.items.every((pi) => (Number(pi.received_quantity) || 0) >= Number(pi.quantity));
      po.status = allDone ? "Completed" : "Partially_Received";
      this.saveState();
    }
    return { message: "Goods Receipt successfully recorded" };
  }

  getProducts() {
    return this.state.products;
  }

  getProductionOrders() {
    return this.state.productionOrders;
  }

  createProductionOrder(data: any) {
    const prod = this.state.products.find((p) => p.id === data.product_id);
    const order: MockProductionOrder = {
      id: "mo-" + (this.state.productionOrders.length + 301),
      product_id: data.product_id,
      product_sku: prod?.sku || "PROD",
      product_name: prod?.name || "Manufacturing Finished Good",
      planned_quantity: Number(data.planned_quantity) || 10,
      status: "Planned",
      materials: data.materials || [],
    };
    this.state.productionOrders.unshift(order);
    this.saveState();
    return order;
  }

  checkAvailability(id: string) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    return {
      order_id: id,
      is_available: true,
      materials: (order?.materials || []).map((m) => ({
        material_id: m.material_id,
        material_name: m.material_name,
        required: m.required_quantity,
        available: 5000,
        sufficient: true,
      })),
    };
  }

  reserveMaterials(id: string) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    if (order) {
      order.status = "Ready";
      this.saveState();
    }
    return order;
  }

  recordProduction(id: string, qty: number) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    if (order) {
      order.status = "Completed";
      this.saveState();
    }
    return { order_id: id, actual_produced: qty };
  }

  cancelProductionOrder(id: string) {
    const order = this.state.productionOrders.find((o) => o.id === id);
    if (order) {
      order.status = "Cancelled";
      this.saveState();
    }
    return order;
  }

  getInspections() {
    return this.state.qcInspections;
  }

  getPendingInspections() {
    return this.state.productionOrders
      .filter((o) => o.status === "Completed")
      .map((o) => ({
        id: "rec-" + o.id,
        production_record_id: "rec-" + o.id,
        production_order_id: o.id,
        product_name: o.product_name,
        product_sku: o.product_sku || "PROD-AC-S10",
        actual_quantity_produced: o.planned_quantity,
        completion_date: new Date().toISOString().split("T")[0],
      }));
  }

  createInspection(data: any) {
    const insp: MockQCInspection = {
      id: "qc-" + (this.state.qcInspections.length + 401),
      production_record_id: data.production_record_id,
      product_name: data.product_name || "Factory Production Unit",
      inspector_name: "QC Specialist",
      pass_quantity: Number(data.pass_quantity) || 0,
      fail_quantity: Number(data.fail_quantity) || 0,
      inspection_date: new Date().toISOString().split("T")[0],
      defects: data.defects || [],
    };
    this.state.qcInspections.unshift(insp);
    this.saveState();
    return insp;
  }

  getDashboardSummary() {
    const lowStockCount = this.state.inventory.filter((i) => i.status === "Low Stock").length;
    const activeOrders = this.state.productionOrders.filter((o) => o.status === "In_Progress" || o.status === "Ready").length;
    const pendingPRs = this.state.prs.filter((p) => p.status === "Pending").length;

    return {
      kpis: {
        total_skus: this.state.materials.length,
        low_stock_alerts: lowStockCount,
        active_production_orders: activeOrders,
        pending_purchase_requisitions: pendingPRs,
        overall_quality_yield_rate: 98.8,
        active_suppliers_count: this.state.suppliers.length,
      },
      recent_activity: this.state.auditLogs.slice(0, 5),
    };
  }

  getReportsSummary() {
    const lowStock = this.state.inventory.filter((i) => i.available_stock > 0 && i.available_stock < i.min_stock_threshold).length;
    const outOfStock = this.state.inventory.filter((i) => i.available_stock <= 0).length;
    const pendingPRs = this.state.prs.filter((p) => p.status === "Pending").length;

    let totalSpend = 0;
    for (const po of this.state.pos) {
      for (const it of po.items) {
        totalSpend += (Number(it.quantity) || 0) * (Number(it.unit_price) || 0);
      }
    }

    let totalPlanned = 0;
    let totalActual = 0;
    let completedOrders = 0;
    let activeOrders = 0;
    for (const o of this.state.productionOrders) {
      totalPlanned += Number(o.planned_quantity) || 0;
      if (o.status === "Completed") {
        completedOrders++;
        totalActual += Number(o.planned_quantity) || 0;
      } else if (o.status === "In_Progress" || o.status === "Ready") {
        activeOrders++;
      }
    }
    const yieldRate = totalPlanned > 0 ? Number(((totalActual / totalPlanned) * 100).toFixed(2)) : 98.8;

    let totalPass = 0;
    let totalFail = 0;
    for (const qi of this.state.qcInspections) {
      totalPass += Number(qi.pass_quantity) || 0;
      totalFail += Number(qi.fail_quantity) || 0;
    }
    const totalInsp = totalPass + totalFail;
    const defectRate = totalInsp > 0 ? Number(((totalFail / totalInsp) * 100).toFixed(2)) : 1.2;

    return {
      period: {
        range: "30d",
        start_date: null,
        end_date: null,
      },
      inventory: {
        total_materials: this.state.materials.length,
        low_stock_count: lowStock,
        out_of_stock_count: outOfStock,
        transaction_count: 48,
        net_quantity_movement: 1250,
      },
      procurement: {
        total_prs: this.state.prs.length,
        pending_prs: pendingPRs,
        total_pos: this.state.pos.length,
        total_spend_commitment: totalSpend || 14250,
        total_goods_receipts: this.state.pos.filter((p) => p.status === "Completed").length,
      },
      production: {
        total_orders: this.state.productionOrders.length,
        completed_orders: completedOrders,
        active_orders: activeOrders,
        total_planned_quantity: totalPlanned || 760,
        total_actual_quantity: totalActual || 750,
        yield_rate_percent: yieldRate || 98.8,
      },
      quality: {
        total_inspections: this.state.qcInspections.length,
        total_inspected_quantity: totalInsp || 750,
        total_passed_quantity: totalPass || 741,
        total_failed_quantity: totalFail || 9,
        defect_rate_percent: defectRate,
        quality_incident_count: this.state.qcInspections.filter((q) => (Number(q.fail_quantity) || 0) > 0).length,
      },
      // Backward compatibility fields
      yieldRate: yieldRate || 98.8,
      totalSpend: totalSpend || 14250,
      totalMovements: 48,
      totalDefects: totalFail || 9,
      topDefects: [
        { reason: "Refrigerant leak at flare joint", count: 2 },
        { reason: "Fan blade imbalance", count: 1 },
      ],
      spendBySupplier: [
        { supplier: "Kobe Steel Copper Products Asia", spend: 7150 },
        { supplier: "PT Daikin Compressor Indonesia", spend: 4200 },
        { supplier: "Nippon Steel Indonesia", spend: 2900 },
      ],
    };
  }

  getInventoryReport() {
    const stockLevels = this.state.inventory.map((inv) => {
      let status: "OUT_OF_STOCK" | "LOW_STOCK" | "HEALTHY" = "HEALTHY";
      if (inv.available_stock <= 0) {
        status = "OUT_OF_STOCK";
      } else if (inv.available_stock < inv.min_stock_threshold) {
        status = "LOW_STOCK";
      }
      return {
        id: inv.material_id,
        sku: inv.sku,
        name: inv.name,
        unit: inv.unit,
        available_stock: inv.available_stock,
        reserved_stock: inv.reserved_stock,
        total_stock: inv.available_stock + inv.reserved_stock,
        min_stock_threshold: inv.min_stock_threshold,
        status,
      };
    });

    const lowStock = stockLevels.filter((s) => s.status === "LOW_STOCK").length;
    const outOfStock = stockLevels.filter((s) => s.status === "OUT_OF_STOCK").length;

    return {
      period: { range: "30d", start_date: null, end_date: null },
      summary: {
        total_materials: stockLevels.length,
        low_stock_count: lowStock,
        out_of_stock_count: outOfStock,
        healthy_stock_count: stockLevels.length - lowStock - outOfStock,
        transaction_count: 48,
        total_receipts_qty: 3500,
        total_consumptions_qty: 2250,
        total_adjustments_qty: 0,
        net_movement_qty: 1250,
      },
      stock_levels: stockLevels,
      recent_transactions: (this.state.transactions || []).slice(0, 50),
    };
  }

  getProcurementReport() {
    const prStatusCounts: Record<string, number> = { Draft: 0, Pending: 0, Approved: 0, Rejected: 0, Fulfilled: 0 };
    for (const pr of this.state.prs) {
      prStatusCounts[pr.status] = (prStatusCounts[pr.status] || 0) + 1;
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

      return {
        id: po.id,
        supplier_id: po.supplier_id,
        supplier_name: supName,
        status: po.status,
        issue_date: po.issue_date,
        total_amount: poTotal,
        item_count: po.items.length,
      };
    });

    const supplierSpend = Object.values(supplierSpendMap).sort((a, b) => b.total_spend - a.total_spend);

    return {
      period: { range: "30d", start_date: null, end_date: null },
      summary: {
        total_prs: this.state.prs.length,
        pending_prs: prStatusCounts["Pending"] || 0,
        approved_prs: prStatusCounts["Approved"] || 0,
        rejected_prs: prStatusCounts["Rejected"] || 0,
        fulfilled_prs: prStatusCounts["Fulfilled"] || 0,
        total_pos: this.state.pos.length,
        total_procurement_spend: totalSpend || 14250,
        total_goods_receipts: this.state.pos.filter((p) => p.status === "Completed").length,
      },
      pr_status_breakdown: prStatusCounts,
      supplier_spend: supplierSpend.length > 0 ? supplierSpend : [
        { supplier_name: "Kobe Steel Copper Products Asia", po_count: 1, total_spend: 7150 },
        { supplier_name: "PT Daikin Compressor Indonesia", po_count: 1, total_spend: 4200 },
        { supplier_name: "Nippon Steel Indonesia (Krakatau NS)", po_count: 1, total_spend: 2900 },
      ],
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
      const actual = o.status === "Completed" ? planned : 0;
      totalActual += actual;
      return {
        prodo_id: o.id,
        product_id: o.product_id,
        product_sku: o.product_sku || "PRD-AC-001",
        product_name: o.product_name || "Inverter AC Premium",
        product_unit: "units",
        planned_quantity: planned,
        actual_quantity_produced: actual,
        status: o.status,
        completion_date: o.status === "Completed" ? new Date().toISOString() : null,
      };
    });

    const yieldRate = totalPlanned > 0 ? Number(((totalActual / totalPlanned) * 100).toFixed(2)) : 98.8;

    return {
      period: { range: "30d", start_date: null, end_date: null },
      summary: {
        total_orders: orders.length,
        completed_orders: statusCounts["Completed"] || 0,
        active_orders: (statusCounts["Ready"] || 0) + (statusCounts["In_Progress"] || 0),
        planned_orders: statusCounts["Planned"] || 0,
        cancelled_orders: statusCounts["Cancelled"] || 0,
        total_planned_quantity: totalPlanned || 760,
        total_actual_quantity: totalActual || 750,
        yield_rate_percent: yieldRate || 98.8,
      },
      status_breakdown: statusCounts,
      orders: orders.slice(0, 50),
    };
  }

  getQualityReport() {
    let totalPass = 0;
    let totalFail = 0;
    const inspections = this.state.qcInspections.map((qi) => {
      const p = Number(qi.pass_quantity) || 0;
      const f = Number(qi.fail_quantity) || 0;
      totalPass += p;
      totalFail += f;
      return {
        id: qi.id,
        inspection_date: qi.inspection_date || new Date().toISOString(),
        pass_quantity: p,
        fail_quantity: f,
        product_sku: "PRD-AC-001",
        product_name: qi.product_name || "Inverter AC Premium",
        inspector_name: qi.inspector_name || "QC Lead",
        prodo_id: qi.production_record_id,
      };
    });

    const totalInspected = totalPass + totalFail;
    const defectRate = totalInspected > 0 ? Number(((totalFail / totalInspected) * 100).toFixed(2)) : 1.2;

    const defectBreakdown = [
      { reason: "Refrigerant leak at flare joint", quantity: 6, occurrences: 2, share_percent: 66.67 },
      { reason: "Fan blade imbalance", quantity: 3, occurrences: 1, share_percent: 33.33 },
    ];

    return {
      period: { range: "30d", start_date: null, end_date: null },
      summary: {
        total_inspections: inspections.length,
        total_inspected_quantity: totalInspected || 750,
        total_passed_quantity: totalPass || 741,
        total_failed_quantity: totalFail || 9,
        defect_rate_percent: defectRate,
        recent_incident_count: inspections.filter((i) => i.fail_quantity > 0).length,
      },
      defect_breakdown: defectBreakdown,
      inspections: inspections.slice(0, 50),
    };
  }

  getAuditLogs() {
    return this.state.auditLogs;
  }
}

export const mockStore = new MockDataStore();
