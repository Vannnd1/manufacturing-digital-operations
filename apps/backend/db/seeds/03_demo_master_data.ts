import type { Knex } from "knex";
import crypto from "crypto";

// ---------------------------------------------------------------------------
// Seed: Connected End-to-End Operational Portfolio Data
//
// Builds a fully interconnected manufacturing dataset (Home Appliances context;
// simulation only — no proprietary external systems or internal data):
// Suppliers -> Materials -> PRs -> POs -> Goods Receipts -> Stock Ledger ->
// Production Orders -> BOM Reservations -> Production Output -> QC -> Finished Goods & Audit Trail.
// ---------------------------------------------------------------------------

function daysAgo(days: number, hour = 9): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function dateOnlyDaysAgo(days: number): string {
  return daysAgo(days).toISOString().split("T")[0];
}

export async function seed(knex: Knex): Promise<void> {
  const [poRow, prodoRow] = await Promise.all([
    knex("purchase_orders").count("id as count").first(),
    knex("production_orders").count("id as count").first(),
  ]);
  const hasOperationalData =
    Number(poRow?.count || 0) > 0 &&
    Number(prodoRow?.count || 0) > 0;
  if (hasOperationalData) {
    console.log("Operational workflow data already exists — skipping seed (use seed:reset for fresh state).");
    return;
  }

  console.log("Seeding fully connected end-to-end operational dataset...");

  await knex.transaction(async (trx) => {
    const adminUser = await trx("users").where({ email: "admin@mfg.com" }).first();
    const managerUser = await trx("users").where({ email: "manager@mfg.com" }).first();
    const purchasingUser = await trx("users").where({ email: "purchasing@mfg.com" }).first();
    const warehouseUser = await trx("users").where({ email: "warehouse@mfg.com" }).first();
    const productionUser = await trx("users").where({ email: "production@mfg.com" }).first();
    const qcUser = await trx("users").where({ email: "qc@mfg.com" }).first();

    const actor = (user: any) => user?.id ?? adminUser?.id ?? null;

    // ── 1. Suppliers (idempotent if catalog already migrated) ─────────────────
    const supplierDefs = [
      { name: "Nippon Steel Indonesia (Krakatau NS)", contact_info: "orders@krakatau-ns.example", is_active: true },
      { name: "Sumitomo Electric Wiring Systems", contact_info: "supply@sumitomo-wiring.example", is_active: true },
      { name: "PT Chandra Asri Petrochemical (Resin)", contact_info: "sales@chandra-asri-resin.example", is_active: true },
      { name: "Kobe Steel Copper Products Asia", contact_info: "orders@kobelco-copper.example", is_active: true },
      { name: "PT Daikin Compressor Indonesia", contact_info: "procurement@daikin-comp-id.example", is_active: true },
      { name: "Murata Manufacturing (Component Supply)", contact_info: "components@murata-supply.example", is_active: true },
    ];
    const suppliers: any[] = [];
    for (const def of supplierDefs) {
      const existingSup = await trx("suppliers").where({ name: def.name }).first();
      if (existingSup) {
        suppliers.push(existingSup);
      } else {
        const [inserted] = await trx("suppliers")
          .insert({ id: crypto.randomUUID(), ...def })
          .returning("*");
        suppliers.push(inserted);
      }
    }
    const bySup = Object.fromEntries(suppliers.map((s) => [s.name, s]));

    // ── 2. Materials (28 items with HS codes, idempotent by SKU) ────────────
    const materialDefs = [
      { sku: "MAT-STL-001", name: "Cold-Rolled Steel Sheet (CRCA, t=0.5mm)", unit: "kg", min_stock_threshold: 2000, hs_code: "7209.16", initStock: 8500 },
      { sku: "MAT-STL-002", name: "Galvanized Steel Coil (GI, t=0.8mm)", unit: "kg", min_stock_threshold: 1500, hs_code: "7210.49", initStock: 6200 },
      { sku: "MAT-STL-003", name: "Stainless Steel Sheet SUS304 (t=1.0mm)", unit: "kg", min_stock_threshold: 500, hs_code: "7219.32", initStock: 1400 },
      { sku: "MAT-COP-001", name: "Copper Tube for Refrigerant (OD 9.52mm, ACR Grade)", unit: "m", min_stock_threshold: 3000, hs_code: "7411.10", initStock: 10000 },
      { sku: "MAT-COP-002", name: "Copper Busbar Strip (99.9% Cu, 25x3mm)", unit: "kg", min_stock_threshold: 200, hs_code: "7407.10", initStock: 480 },
      { sku: "MAT-COP-003", name: "Enameled Copper Wire (AWG 22, Motor Winding)", unit: "kg", min_stock_threshold: 300, hs_code: "8544.11", initStock: 750 },
      { sku: "MAT-ALU-001", name: "Aluminum Fin Coil (Al 1100, t=0.1mm, Condenser)", unit: "kg", min_stock_threshold: 1000, hs_code: "7607.11", initStock: 760 }, // Low stock (< 1000)
      { sku: "MAT-ALU-002", name: "Aluminum Extrusion Profile (Al 6063-T5, Heat Sink)", unit: "kg", min_stock_threshold: 400, hs_code: "7604.29", initStock: 920 },
      { sku: "MAT-ALU-003", name: "Aluminum Die-Cast Housing (Fan Motor, ADC12)", unit: "pcs", min_stock_threshold: 500, hs_code: "7616.99", initStock: 1400 },
      { sku: "MAT-PLS-001", name: "ABS Resin Pellet (High-Impact Grade, Natural)", unit: "kg", min_stock_threshold: 1500, hs_code: "3903.30", initStock: 3600 },
      { sku: "MAT-PLS-002", name: "Polypropylene Resin (PP Homopolymer, Injection Grade)", unit: "kg", min_stock_threshold: 1200, hs_code: "3902.10", initStock: 3600 },
      { sku: "MAT-PLS-003", name: "HIPS Sheet (High-Impact Polystyrene, Inner Liner Refrigerator)", unit: "kg", min_stock_threshold: 600, hs_code: "3920.30", initStock: 1800 },
      { sku: "MAT-PLS-004", name: "PC/ABS Blend Resin (Panel Grade, Flame Retardant)", unit: "kg", min_stock_threshold: 400, hs_code: "3907.99", initStock: 820 },
      { sku: "MAT-PCB-001", name: "PCB Bare Board (4-Layer, FR4, AC Main Control)", unit: "pcs", min_stock_threshold: 1000, hs_code: "8534.00", initStock: 1900 },
      { sku: "MAT-PCB-002", name: "PCB Bare Board (2-Layer, FR4, Display/Remote)", unit: "pcs", min_stock_threshold: 800, hs_code: "8534.00", initStock: 1800 },
      { sku: "MAT-ELC-001", name: "Electrolytic Capacitor 400V/470µF (Inverter Board)", unit: "pcs", min_stock_threshold: 2000, hs_code: "8532.22", initStock: 5500 },
      { sku: "MAT-ELC-002", name: "IPM Module (Intelligent Power Module, 15A/600V)", unit: "pcs", min_stock_threshold: 300, hs_code: "8542.31", initStock: 680 },
      { sku: "MAT-ELC-003", name: "DC Fan Motor (12VDC, Indoor Unit Blower)", unit: "pcs", min_stock_threshold: 500, hs_code: "8501.10", initStock: 1200 },
      { sku: "MAT-ELC-004", name: "Rotary Compressor (R32, 1PK / 2545 BTU)", unit: "pcs", min_stock_threshold: 200, hs_code: "8414.30", initStock: 720 },
      { sku: "MAT-ELC-005", name: "Refrigerant R32 (Difluoromethane, 10kg Cylinder)", unit: "cylinder", min_stock_threshold: 50, hs_code: "2903.39", initStock: 43 }, // Low after WO-1 consumes 25 -> 18
      { sku: "MAT-ELC-006", name: "LED Backlight Strip (32-inch, 3V/60mA per segment)", unit: "pcs", min_stock_threshold: 600, hs_code: "9405.42", initStock: 1600 },
      { sku: "MAT-ELC-007", name: "BLDC Motor Stator Assembly (Washing Machine Drum)", unit: "pcs", min_stock_threshold: 300, hs_code: "8503.00", initStock: 680 },
      { sku: "MAT-INS-001", name: "Polyurethane Foam (2-Component, Rigid, Refrigerator Insulation)", unit: "kg", min_stock_threshold: 800, hs_code: "3909.50", initStock: 2100 },
      { sku: "MAT-INS-002", name: "Thermal Insulation Tape (Armaflex, AC Piping)", unit: "m", min_stock_threshold: 2000, hs_code: "3920.99", initStock: 5800 },
      { sku: "MAT-FST-001", name: "Self-Tapping Screw M4x8 (Zinc Plated, Box/1000pcs)", unit: "box", min_stock_threshold: 100, hs_code: "7318.14", initStock: 310 },
      { sku: "MAT-FST-002", name: "Hex Bolt M6x20 + Nut Grade 8.8 (Box/500pcs)", unit: "box", min_stock_threshold: 80, hs_code: "7318.15", initStock: 195 },
      { sku: "MAT-SLD-001", name: "Lead-Free Solder Wire (Sn99/Cu0.7, ø0.8mm, 1kg Spool)", unit: "spool", min_stock_threshold: 60, hs_code: "8311.30", initStock: 38 }, // Low stock (< 60)
      { sku: "MAT-PKG-001", name: "Corrugated Cardboard Box (AC Outdoor Unit, 1050x420x430mm)", unit: "pcs", min_stock_threshold: 500, hs_code: "4819.10", initStock: 1600 },
    ];

    const materials: any[] = [];
    for (const def of materialDefs) {
      const { initStock: _ignored, ...matFields } = def;
      const existingMat = await trx("materials").where({ sku: def.sku }).first();
      if (existingMat) {
        const [updated] = await trx("materials")
          .where({ id: existingMat.id })
          .update({ ...matFields, is_active: true })
          .returning("*");
        materials.push(updated);
      } else {
        const [inserted] = await trx("materials")
          .insert({ id: crypto.randomUUID(), is_active: true, ...matFields })
          .returning("*");
        materials.push(inserted);
      }
    }
    const bySku = Object.fromEntries(materials.map((m) => [m.sku, m]));

    // Track in-memory stock so inventory rows and transactions always stay 100% balanced
    const stockState = new Map<string, { avail: number; reserved: number }>();
    const openingDate = daysAgo(14, 8);
    const txCountRow = await trx("inventory_transactions").count("id as count").first();
    const hasOpeningLedger = Number(txCountRow?.count || 0) > 0;

    for (const def of materialDefs) {
      const mat = bySku[def.sku];
      const existingInv = await trx("inventory").where({ material_id: mat.id }).first();
      if (!hasOpeningLedger) {
        stockState.set(mat.id, { avail: def.initStock, reserved: 0 });
        if (existingInv) {
          await trx("inventory")
            .where({ material_id: mat.id })
            .update({ available_stock: def.initStock, reserved_stock: 0 });
        } else {
          await trx("inventory").insert({
            material_id: mat.id,
            available_stock: def.initStock,
            reserved_stock: 0,
          });
        }
        await trx("inventory_transactions").insert({
          id: crypto.randomUUID(),
          material_id: mat.id,
          transaction_type: "Receipt",
          quantity_change: def.initStock,
          reference_id: "OPENING-BALANCE",
          created_at: openingDate,
        });
      } else if (existingInv) {
        const avail = Number(existingInv.available_stock);
        const res = Number(existingInv.reserved_stock);
        if (avail < def.initStock) {
          const topUp = def.initStock - avail;
          await trx("inventory")
            .where({ material_id: mat.id })
            .update({ available_stock: def.initStock });
          await trx("inventory_transactions").insert({
            id: crypto.randomUUID(),
            material_id: mat.id,
            transaction_type: "Receipt",
            quantity_change: topUp,
            reference_id: "OPENING-BALANCE",
            created_at: openingDate,
          });
          stockState.set(mat.id, { avail: def.initStock, reserved: res });
        } else {
          stockState.set(mat.id, { avail, reserved: res });
        }
      } else {
        stockState.set(mat.id, { avail: def.initStock, reserved: 0 });
        await trx("inventory").insert({
          material_id: mat.id,
          available_stock: def.initStock,
          reserved_stock: 0,
        });
      }
    }

    const logAudit = async (
      user: any,
      action_type: string,
      entity_name: string,
      entity_id: string,
      description: string,
      created_at: Date
    ) => {
      await trx("audit_logs").insert({
        id: crypto.randomUUID(),
        user_id: actor(user),
        action_type,
        entity_name,
        entity_id,
        description,
        created_at,
      });
    };

    const applyStockTx = async (
      materialId: string,
      qty: number,
      type: "Receipt" | "Adjustment" | "Reservation" | "Consumption",
      user: any,
      referenceId: string,
      createdAt: Date
    ) => {
      const cur = stockState.get(materialId)!;
      let change = qty;
      if (type === "Receipt" || type === "Adjustment") {
        cur.avail += qty;
      } else if (type === "Reservation") {
        cur.avail -= qty;
        cur.reserved += qty;
        change = -qty;
      } else if (type === "Consumption") {
        cur.reserved -= qty;
        change = -qty;
      }
      if (cur.avail < 0 || cur.reserved < 0) {
        throw new Error(`Seed stock invariant broken for material ${materialId}`);
      }
      await trx("inventory")
        .where({ material_id: materialId })
        .update({ available_stock: cur.avail, reserved_stock: cur.reserved });

      await trx("inventory_transactions").insert({
        id: crypto.randomUUID(),
        material_id: materialId,
        transaction_type: type,
        quantity_change: change,
        reference_id: referenceId,
        created_at: createdAt,
      });

      await logAudit(
        user,
        `INVENTORY_${type.toUpperCase()}`,
        "INVENTORY",
        materialId,
        `Inventory changed by ${change} via ${type}`,
        createdAt
      );
    };

    // ── 3. Products (9 appliance lines, idempotent by SKU) ───────────────────
    await trx("products")
      .whereIn("sku", ["PROD-ENC-01", "PROD-PDU-03", "PROD-SEN-02"])
      .whereNotExists(function () {
        this.select(1).from("production_orders").whereRaw("production_orders.product_id = products.id");
      })
      .delete();

    const productDefs = [
      { sku: "PROD-AC-S10", name: "AC Split Standard 1PK (CS-PN10WKJ)", unit: "unit" },
      { sku: "PROD-AC-I10", name: "AC Split Inverter 1PK (CS-XU10WKPJ)", unit: "unit" },
      { sku: "PROD-AC-I15", name: "AC Split Inverter 1.5PK (CS-XU13WKPJ)", unit: "unit" },
      { sku: "PROD-RF-2DR", name: "Refrigerator 2-Door 268L (NR-BP303VS)", unit: "unit" },
      { sku: "PROD-RF-1DR", name: "Refrigerator 1-Door 100L (NR-AP188VS)", unit: "unit" },
      { sku: "PROD-WM-TT7", name: "Washing Machine Top Load 7kg (NA-F70A9)", unit: "unit" },
      { sku: "PROD-WM-FL8", name: "Washing Machine Front Load 8kg (NA-V80FG3)", unit: "unit" },
      { sku: "PROD-TV-32H", name: "LED TV 32-inch HD Ready (TH-32LS600G)", unit: "unit" },
      { sku: "PROD-TV-43F", name: "LED TV 43-inch Full HD (TH-43LX800G)", unit: "unit" },
    ];
    const products: any[] = [];
    for (const def of productDefs) {
      const existingProd = await trx("products").where({ sku: def.sku }).first();
      if (existingProd) {
        const [updated] = await trx("products")
          .where({ id: existingProd.id })
          .update({ name: def.name, unit: def.unit })
          .returning("*");
        products.push(updated);
      } else {
        const [inserted] = await trx("products")
          .insert({ id: crypto.randomUUID(), ...def })
          .returning("*");
        products.push(inserted);
      }
    }
    const byProd = Object.fromEntries(products.map((p) => [p.sku, p]));

    // ── 4. Procurement Lifecycle (PR -> Approval -> PO -> Partial & Full GR) ─
    const createPrWithHistory = async (
      status: "Pending" | "Approved" | "Rejected" | "Fulfilled",
      createdDaysAgo: number,
      items: Array<{ sku: string; quantity: number }>,
      decisionDaysAgo?: number
    ) => {
      const prId = crypto.randomUUID();
      await trx("purchase_requests").insert({
        id: prId,
        user_id: actor(purchasingUser),
        request_date: dateOnlyDaysAgo(createdDaysAgo),
        status,
      });
      await trx("purchase_request_items").insert(
        items.map((it) => ({
          id: crypto.randomUUID(),
          pr_id: prId,
          material_id: bySku[it.sku].id,
          quantity: it.quantity,
        }))
      );
      await logAudit(
        purchasingUser,
        "CREATE_PR",
        "PURCHASE_REQUEST",
        prId,
        `Created PR with ${items.length} line items`,
        daysAgo(createdDaysAgo, 9)
      );
      if (status !== "Pending" && decisionDaysAgo !== undefined) {
        const decisionStatus = status === "Rejected" ? "Rejected" : "Approved";
        await logAudit(
          managerUser,
          "APPROVE_PR",
          "PURCHASE_REQUEST",
          prId,
          `PR ${decisionStatus} by Operations Manager`,
          daysAgo(decisionDaysAgo, 11)
        );
      }
      return prId;
    };

    const createPoAndReceipts = async (opts: {
      prId: string;
      supplierName: string;
      issueDaysAgo: number;
      status: "Issued" | "Partially_Received" | "Completed";
      items: Array<{ sku: string; quantity: number; unit_price: number; receiveQty?: number }>;
      grDaysAgo?: number;
    }) => {
      const poId = crypto.randomUUID();
      await trx("purchase_orders").insert({
        id: poId,
        pr_id: opts.prId,
        supplier_id: bySup[opts.supplierName].id,
        user_id: actor(purchasingUser),
        issue_date: dateOnlyDaysAgo(opts.issueDaysAgo),
        status: opts.status,
      });
      const poItemRows = opts.items.map((it) => ({
        id: crypto.randomUUID(),
        po_id: poId,
        material_id: bySku[it.sku].id,
        quantity: it.quantity,
        unit_price: it.unit_price,
      }));
      await trx("purchase_order_items").insert(poItemRows);
      await logAudit(
        purchasingUser,
        "CREATE_PO",
        "PURCHASE_ORDER",
        poId,
        `Issued PO to ${opts.supplierName} for PR ${opts.prId}`,
        daysAgo(opts.issueDaysAgo, 14)
      );

      if (opts.status !== "Issued" && opts.grDaysAgo !== undefined) {
        const grId = crypto.randomUUID();
        const grTime = daysAgo(opts.grDaysAgo, 10);
        await trx("goods_receipts").insert({
          id: grId,
          po_id: poId,
          user_id: actor(warehouseUser),
          receipt_date: dateOnlyDaysAgo(opts.grDaysAgo),
        });
        for (let idx = 0; idx < opts.items.length; idx++) {
          const itemDef = opts.items[idx];
          const poItemRow = poItemRows[idx];
          const qtyToRecv = itemDef.receiveQty ?? itemDef.quantity;
          if (qtyToRecv > 0) {
            await trx("goods_receipt_items").insert({
              id: crypto.randomUUID(),
              receipt_id: grId,
              po_item_id: poItemRow.id,
              received_quantity: qtyToRecv,
            });
            await applyStockTx(poItemRow.material_id, qtyToRecv, "Receipt", warehouseUser, grId, grTime);
          }
        }
        await logAudit(
          warehouseUser,
          "CREATE_GR",
          "GOODS_RECEIPT",
          grId,
          `Recorded GR for PO ${poId} (status: ${opts.status})`,
          grTime
        );
      }
      return poId;
    };

    // PO-1 (Completed): Cobalt/Copper Tube + ABS Resin received 9 days ago
    const pr4 = await createPrWithHistory("Fulfilled", 12, [
      { sku: "MAT-COP-001", quantity: 5000 },
      { sku: "MAT-PLS-001", quantity: 2000 },
    ], 11);
    await createPoAndReceipts({
      prId: pr4,
      supplierName: "Kobe Steel Copper Products Asia",
      issueDaysAgo: 10,
      status: "Completed",
      grDaysAgo: 9,
      items: [
        { sku: "MAT-COP-001", quantity: 5000, unit_price: 0.85, receiveQty: 5000 },
        { sku: "MAT-PLS-001", quantity: 2000, unit_price: 1.45, receiveQty: 2000 },
      ],
    });

    // PO-2 (Partially_Received): PCB 4-Layer (600/1000) & DC Fan Motor (400/1000)
    const pr5 = await createPrWithHistory("Fulfilled", 8, [
      { sku: "MAT-PCB-001", quantity: 1000 },
      { sku: "MAT-ELC-003", quantity: 1000 },
    ], 7);
    await createPoAndReceipts({
      prId: pr5,
      supplierName: "Murata Manufacturing (Component Supply)",
      issueDaysAgo: 6,
      status: "Partially_Received",
      grDaysAgo: 4,
      items: [
        { sku: "MAT-PCB-001", quantity: 1000, unit_price: 4.2, receiveQty: 600 },
        { sku: "MAT-ELC-003", quantity: 1000, unit_price: 14.5, receiveQty: 400 },
      ],
    });

    // PO-3 (Issued): Waiting inbound R32 Refrigerant + Compressors
    const pr6 = await createPrWithHistory("Fulfilled", 3, [
      { sku: "MAT-ELC-005", quantity: 120 },
      { sku: "MAT-ELC-004", quantity: 150 },
    ], 2);
    await createPoAndReceipts({
      prId: pr6,
      supplierName: "PT Daikin Compressor Indonesia",
      issueDaysAgo: 1,
      status: "Issued",
      items: [
        { sku: "MAT-ELC-005", quantity: 120, unit_price: 88.0 },
        { sku: "MAT-ELC-004", quantity: 150, unit_price: 42.0 },
      ],
    });

    // Open PRs (Pending, Approved, Rejected)
    await createPrWithHistory("Approved", 2, [
      { sku: "MAT-ALU-001", quantity: 800 },
      { sku: "MAT-STL-002", quantity: 1500 },
    ], 1);
    await createPrWithHistory("Pending", 0, [
      { sku: "MAT-ELC-005", quantity: 100 },
      { sku: "MAT-SLD-001", quantity: 50 },
    ]);
    await createPrWithHistory("Rejected", 5, [{ sku: "MAT-PKG-001", quantity: 2000 }], 4);

    // ── 5. Warehouse Cycle Count Adjustments ─────────────────────────────────
    await applyStockTx(bySku["MAT-STL-001"].id, -15, "Adjustment", warehouseUser, "CYCLE-COUNT-SCRAP", daysAgo(4, 15));
    await applyStockTx(bySku["MAT-FST-001"].id, 12, "Adjustment", warehouseUser, "CYCLE-COUNT-BIN-B2", daysAgo(3, 16));

    // ── 6. Production Orders, Reservations, Consumptions & QC ────────────────
    const createWorkOrder = async (opts: {
      prodSku: string;
      plannedQty: number;
      status: "Planned" | "Ready" | "In_Progress" | "Completed";
      createdDaysAgo: number;
      bom: Array<{ sku: string; qty: number }>;
      reserveDaysAgo?: number;
      completeDaysAgo?: number;
      actualQty?: number;
      qc?: { daysAgo: number; passQty: number; failQty: number; defects?: Array<{ reason: string; qty: number }> };
    }) => {
      const prod = byProd[opts.prodSku];
      const prodoId = crypto.randomUUID();
      await trx("production_orders").insert({
        id: prodoId,
        product_id: prod.id,
        planned_quantity: opts.plannedQty,
        status: opts.status,
      });
      await trx("production_order_materials").insert(
        opts.bom.map((b) => ({
          id: crypto.randomUUID(),
          prodo_id: prodoId,
          material_id: bySku[b.sku].id,
          required_quantity: b.qty,
        }))
      );
      await logAudit(
        productionUser,
        "CREATE_PRODO",
        "PRODUCTION_ORDER",
        prodoId,
        `Created Production Order for ${opts.plannedQty} unit of ${prod.sku}`,
        daysAgo(opts.createdDaysAgo, 8)
      );

      // Handle Reservations (Ready, In_Progress, and Completed orders reserved prior to consumption)
      if (opts.status !== "Planned" && opts.reserveDaysAgo !== undefined) {
        const resTime = daysAgo(opts.reserveDaysAgo, 10);
        for (const b of opts.bom) {
          await applyStockTx(bySku[b.sku].id, b.qty, "Reservation", productionUser, prodoId, resTime);
          if (opts.status === "Ready" || opts.status === "In_Progress") {
            await trx("material_reservations").insert({
              id: crypto.randomUUID(),
              prodo_id: prodoId,
              material_id: bySku[b.sku].id,
              reserved_quantity: b.qty,
            });
          }
        }
        await logAudit(
          productionUser,
          "RESERVE_PRODO_MATERIALS",
          "PRODUCTION_ORDER",
          prodoId,
          `Reserved BOM materials for ${prod.sku} (${prodoId})`,
          resTime
        );
      }

      // Handle Completion + Consumption + Optional QC
      if (opts.status === "Completed" && opts.completeDaysAgo !== undefined) {
        const compTime = daysAgo(opts.completeDaysAgo, 16);
        for (const b of opts.bom) {
          await applyStockTx(bySku[b.sku].id, b.qty, "Consumption", productionUser, prodoId, compTime);
        }
        const prodRecordId = crypto.randomUUID();
        const actual = opts.actualQty ?? opts.plannedQty;
        await trx("production_records").insert({
          id: prodRecordId,
          prodo_id: prodoId,
          actual_quantity_produced: actual,
          completion_date: dateOnlyDaysAgo(opts.completeDaysAgo),
        });
        await logAudit(
          productionUser,
          "RECORD_PRODUCTION",
          "PRODUCTION_ORDER",
          prodoId,
          `Recorded production output ${actual} unit for ${prod.sku}`,
          compTime
        );

        if (opts.qc) {
          const qcTime = daysAgo(opts.qc.daysAgo, 11);
          const inspId = crypto.randomUUID();
          await trx("quality_inspections").insert({
            id: inspId,
            production_record_id: prodRecordId,
            inspector_id: actor(qcUser),
            pass_quantity: opts.qc.passQty,
            fail_quantity: opts.qc.failQty,
            inspection_date: dateOnlyDaysAgo(opts.qc.daysAgo),
            fail_disposition: opts.qc.failQty > 0 ? "Pending" : null,
          });
          if (opts.qc.defects && opts.qc.defects.length > 0) {
            await trx("defect_records").insert(
              opts.qc.defects.map((d) => ({
                id: crypto.randomUUID(),
                inspection_id: inspId,
                defect_reason: d.reason,
                quantity: d.qty,
              }))
            );
          }
          if (opts.qc.passQty > 0) {
            await trx("finished_goods_records").insert({
              id: crypto.randomUUID(),
              product_id: prod.id,
              inspection_id: inspId,
              quantity: opts.qc.passQty,
            });
          }
          await logAudit(
            qcUser,
            "RECORD_INSPECTION",
            "QUALITY_INSPECTION",
            inspId,
            `Inspected ${prod.sku} batch: ${opts.qc.passQty} passed, ${opts.qc.failQty} failed`,
            qcTime
          );
        }
      }
      return prodoId;
    };

    // WO-1: Completed + QC Inspected (with defect breakdown + FG release)
    await createWorkOrder({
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
        daysAgo: 3,
        passQty: 246,
        failQty: 4,
        defects: [
          { reason: "Refrigerant leak at flare joint", qty: 3 },
          { reason: "Blower fan vibration beyond tolerance", qty: 1 },
        ],
      },
    });

    // WO-2: Completed + 100% QC Pass
    await createWorkOrder({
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
      qc: { daysAgo: 5, passQty: 180, failQty: 0 },
    });

    // WO-3: Completed + Pending QC Inspection
    await createWorkOrder({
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

    // WO-4: In_Progress (with active material reservations)
    await createWorkOrder({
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

    // WO-5: Ready (BOM reserved, ready for floor execution)
    await createWorkOrder({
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

    // WO-6: Planned (stock sufficient — ready for Check Stock & Reserve)
    await createWorkOrder({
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

    // WO-7: Planned (highlights low-stock R32 constraint linked to open PO-3)
    await createWorkOrder({
      prodSku: "PROD-AC-I15",
      plannedQty: 120,
      status: "Planned",
      createdDaysAgo: 0,
      bom: [
        { sku: "MAT-ELC-004", qty: 120 },
        { sku: "MAT-ELC-005", qty: 24 }, // Requires 24 cyl while available = 18
        { sku: "MAT-ALU-001", qty: 600 },
      ],
    });

    // ── 3b. Master BOM Templates per Product ──────────────────────────────────
    const masterBomDefs: Array<{ prodSku: string; items: Array<{ sku: string; perUnit: number }> }> = [
      {
        prodSku: "PROD-AC-S10",
        items: [
          { sku: "MAT-ELC-004", perUnit: 1 },
          { sku: "MAT-COP-001", perUnit: 7 },
          { sku: "MAT-PCB-001", perUnit: 1 },
          { sku: "MAT-ELC-005", perUnit: 0.1 },
          { sku: "MAT-PLS-001", perUnit: 2 },
        ],
      },
      {
        prodSku: "PROD-AC-I10",
        items: [
          { sku: "MAT-ELC-004", perUnit: 1 },
          { sku: "MAT-ELC-002", perUnit: 1 },
          { sku: "MAT-COP-001", perUnit: 7 },
          { sku: "MAT-PCB-001", perUnit: 1 },
        ],
      },
      {
        prodSku: "PROD-AC-I15",
        items: [
          { sku: "MAT-ELC-004", perUnit: 1 },
          { sku: "MAT-ELC-005", perUnit: 0.2 },
          { sku: "MAT-ALU-001", perUnit: 5 },
        ],
      },
      {
        prodSku: "PROD-RF-2DR",
        items: [
          { sku: "MAT-STL-001", perUnit: 5 },
          { sku: "MAT-PLS-003", perUnit: 2.5 },
          { sku: "MAT-INS-001", perUnit: 3 },
        ],
      },
      {
        prodSku: "PROD-WM-TT7",
        items: [
          { sku: "MAT-ELC-007", perUnit: 1 },
          { sku: "MAT-STL-003", perUnit: 2 },
          { sku: "MAT-PLS-002", perUnit: 3 },
        ],
      },
      {
        prodSku: "PROD-TV-32H",
        items: [
          { sku: "MAT-ELC-006", perUnit: 1 },
          { sku: "MAT-PCB-002", perUnit: 1 },
          { sku: "MAT-PLS-001", perUnit: 0.8 },
        ],
      },
      {
        prodSku: "PROD-TV-43F",
        items: [
          { sku: "MAT-ELC-006", perUnit: 2 },
          { sku: "MAT-PCB-002", perUnit: 1 },
          { sku: "MAT-PLS-004", perUnit: 1.2 },
        ],
      },
    ];

    for (const def of masterBomDefs) {
      const prod = byProd[def.prodSku];
      if (!prod) continue;
      for (const item of def.items) {
        const mat = bySku[item.sku];
        if (!mat) continue;
        const existingBom = await trx("product_bom_items")
          .where({ product_id: prod.id, material_id: mat.id })
          .first();
        if (!existingBom) {
          await trx("product_bom_items").insert({
            id: crypto.randomUUID(),
            product_id: prod.id,
            material_id: mat.id,
            quantity_per_unit: item.perUnit,
          });
        }
      }
    }

    await logAudit(
      adminUser,
      "SYSTEM_INIT",
      "SYSTEM",
      "SEED",
      "Initialized end-to-end connected manufacturing dataset across Procurement, Inventory, Production, Quality, and Audit Traceability.",
      openingDate
    );
  });

  console.log("Successfully seeded connected operational workflow dataset.");
}
