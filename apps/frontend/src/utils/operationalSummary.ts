export interface OperationalAlertItem {
  id: "stock" | "procurement" | "production" | "quality";
  to: "/inventory" | "/procurement" | "/production" | "/quality";
  moduleName: "Inventory & Stock" | "Procurement & POs" | "Production Orders" | "Quality Control";
  title: string;
  subtitle: string;
  count: number;
}

export interface OperationalSummaryCounts {
  procurement: number;
  stock: number;
  manufacturing: number;
  alerts: OperationalAlertItem[];
}

/**
 * Derive navbar badge counts and operational bell alerts from GET /api/dashboard/summary.
 */
export function computeOperationalSummary(summary: any): OperationalSummaryCounts {
  if (!summary) {
    return { procurement: 0, stock: 0, manufacturing: 0, alerts: [] };
  }

  // Fallback support when running in explicit VITE_USE_MOCK=true mode
  if (summary.kpis && !summary.inventory && !summary.procurement) {
    const stock = Number(summary.kpis.low_stock_alerts || 0);
    const procurement = Number(summary.kpis.pending_purchase_requisitions || 0);
    const manufacturing = Number(summary.kpis.active_production_orders || 0);
    const alerts: OperationalAlertItem[] = [];

    if (stock > 0) {
      alerts.push({
        id: "stock",
        to: "/inventory",
        moduleName: "Inventory & Stock",
        title: `${stock} ${stock === 1 ? "material" : "materials"} below reorder threshold`,
        subtitle: "Warehouse replenishment needed",
        count: stock,
      });
    }
    if (procurement > 0) {
      alerts.push({
        id: "procurement",
        to: "/procurement",
        moduleName: "Procurement & POs",
        title: `${procurement} pending purchase ${procurement === 1 ? "requisition" : "requisitions"}`,
        subtitle: "Approval or PO issuance needed",
        count: procurement,
      });
    }
    if (manufacturing > 0) {
      alerts.push({
        id: "production",
        to: "/production",
        moduleName: "Production Orders",
        title: `${manufacturing} active work ${manufacturing === 1 ? "order" : "orders"}`,
        subtitle: "Production lines executing active orders",
        count: manufacturing,
      });
    }

    return { procurement, stock, manufacturing, alerts };
  }

  const lowStockItems: any[] = Array.isArray(summary.inventory?.low_stock_items)
    ? summary.inventory.low_stock_items
    : [];
  const stock = lowStockItems.length;

  const prCounts = summary.procurement?.pr_status_counts ?? {};
  const poCounts = summary.procurement?.po_status_counts ?? {};
  const openPRs = Number(prCounts["Pending"] || 0) + Number(prCounts["Approved"] || 0);
  const openPOs = Number(poCounts["Issued"] || 0) + Number(poCounts["Partially_Received"] || 0);
  const procurement = openPRs + openPOs;

  const prodoCounts = summary.production?.order_status_counts ?? {};
  const plannedOrders = Number(prodoCounts["Planned"] || 0);
  const activeFloorOrders = Number(prodoCounts["Ready"] || 0) + Number(prodoCounts["In_Progress"] || 0);
  const manufacturing = plannedOrders + activeFloorOrders;

  const failedInspections: any[] = Array.isArray(summary.quality?.recent_failed_inspections)
    ? summary.quality.recent_failed_inspections
    : [];
  const failedCount = failedInspections.length;

  const alerts: OperationalAlertItem[] = [];

  if (stock > 0) {
    const previewNames = lowStockItems
      .slice(0, 2)
      .map((item) => item?.name || item?.sku)
      .filter(Boolean)
      .join(", ");
    alerts.push({
      id: "stock",
      to: "/inventory",
      moduleName: "Inventory & Stock",
      title: `${stock} ${stock === 1 ? "material" : "materials"} below reorder threshold`,
      subtitle: previewNames ? `Replenish: ${previewNames}` : "Warehouse replenishment needed",
      count: stock,
    });
  }

  if (procurement > 0) {
    const parts: string[] = [];
    if (openPRs > 0) parts.push(`${openPRs} open PR`);
    if (openPOs > 0) parts.push(`${openPOs} open PO`);
    alerts.push({
      id: "procurement",
      to: "/procurement",
      moduleName: "Procurement & POs",
      title: `${procurement} open procurement ${procurement === 1 ? "item" : "items"}`,
      subtitle: parts.join(" · ") || "Approval or goods receipt needed",
      count: procurement,
    });
  }

  if (manufacturing > 0) {
    alerts.push({
      id: "production",
      to: "/production",
      moduleName: "Production Orders",
      title: `${manufacturing} active work ${manufacturing === 1 ? "order" : "orders"}`,
      subtitle: `${plannedOrders} planned · ${activeFloorOrders} ready / running`,
      count: manufacturing,
    });
  }

  if (failedCount > 0) {
    alerts.push({
      id: "quality",
      to: "/quality",
      moduleName: "Quality Control",
      title: `${failedCount} quality ${failedCount === 1 ? "inspection" : "inspections"} with defects`,
      subtitle: "Review rejected quantities in Quality Gate",
      count: failedCount,
    });
  }

  return { procurement, stock, manufacturing, alerts };
}
