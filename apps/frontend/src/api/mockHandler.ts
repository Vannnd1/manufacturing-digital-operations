import { mockStore } from "./mockData";

export function handleMockRequest(url: string, method: string = "get", data?: any): any {
  const normMethod = (method || "get").toLowerCase();
  // Strip origin and leading /api
  let path = (url || "").replace(/^https?:\/\/[^/]+/, "");
  if (path.startsWith("/api")) {
    path = path.slice(4);
  }
  const [pathname, queryString] = path.split("?");
  const query = new URLSearchParams(queryString || "");

  let payload: any = data;
  if (typeof data === "string") {
    try {
      payload = JSON.parse(data);
    } catch {
      payload = {};
    }
  } else if (!payload || typeof payload !== "object") {
    payload = {};
  }

  // 1. Auth
  if (pathname === "/auth/login" && normMethod === "post") {
    return mockStore.login(payload);
  }
  if (pathname === "/auth/seed-demo-users") {
    return { message: "Demo users ready" };
  }

  // 2. Materials
  if (pathname === "/materials") {
    if (normMethod === "get") {
      const includeInactive = query.get("includeInactive") === "true";
      return mockStore.getMaterials(includeInactive);
    }
    if (normMethod === "post") {
      return mockStore.createMaterial(payload);
    }
  }
  const matMatch = pathname.match(/^\/materials\/([^/]+)$/);
  if (matMatch && normMethod === "patch") {
    return mockStore.updateMaterial(matMatch[1], payload);
  }

  // 3. Inventory
  if (pathname === "/inventory" && normMethod === "get") {
    return mockStore.getInventory();
  }
  if (pathname === "/inventory/transaction" && normMethod === "post") {
    return mockStore.adjustInventory(payload);
  }
  if (pathname === "/inventory/transactions" && normMethod === "get") {
    const materialId = query.get("material_id") || undefined;
    const limitParam = query.get("limit");
    const limit = limitParam ? Number(limitParam) || 100 : 100;
    return mockStore.getInventoryTransactions(materialId, limit);
  }

  // 4. Procurement
  if (pathname === "/suppliers") {
    if (normMethod === "get") {
      const includeInactive = query.get("includeInactive") === "true";
      return mockStore.getSuppliers(includeInactive);
    }
    if (normMethod === "post") return mockStore.createSupplier(payload);
  }
  const supMatch = pathname.match(/^\/suppliers\/([^/]+)$/);
  if (supMatch) {
    if (normMethod === "get") return mockStore.getSupplierById(supMatch[1]);
    if (normMethod === "patch") return mockStore.updateSupplier(supMatch[1], payload);
  }
  if (pathname === "/procurement/pr") {
    if (normMethod === "get") return mockStore.getPRs();
    if (normMethod === "post") return mockStore.createPR(payload);
  }
  const prApproveMatch = pathname.match(/^\/procurement\/pr\/([^/]+)\/approve$/);
  if (prApproveMatch && normMethod === "patch") {
    return mockStore.approvePR(prApproveMatch[1], payload?.status || "Approved");
  }
  if (pathname === "/procurement/po") {
    if (normMethod === "get") return mockStore.getPOs();
    if (normMethod === "post") return mockStore.createPO(payload);
  }
  if (pathname === "/procurement/gr" && normMethod === "post") {
    return mockStore.createGR(payload);
  }

  // 5. Products & Master BOM
  if (pathname === "/products" && normMethod === "get") {
    return mockStore.getProducts();
  }
  const prodBomMatch = pathname.match(/^\/products\/([^/]+)\/bom$/);
  if (prodBomMatch) {
    if (normMethod === "get") return mockStore.getProductBom(prodBomMatch[1]);
    if (normMethod === "put") return mockStore.updateProductBom(prodBomMatch[1], payload?.items || []);
  }

  // 6. Production
  if (pathname === "/production") {
    if (normMethod === "get") return mockStore.getProductionOrders();
    if (normMethod === "post") return mockStore.createProductionOrder(payload);
  }
  const availMatch = pathname.match(/^\/production\/([^/]+)\/availability$/);
  if (availMatch && normMethod === "get") {
    return mockStore.checkAvailability(availMatch[1]);
  }
  const resMatch = pathname.match(/^\/production\/([^/]+)\/reserve$/);
  if (resMatch && normMethod === "post") {
    return mockStore.reserveMaterials(resMatch[1]);
  }
  const recMatch = pathname.match(/^\/production\/([^/]+)\/record$/);
  if (recMatch && normMethod === "post") {
    return mockStore.recordProduction(recMatch[1], Number(payload?.actual_quantity_produced) || 1, {
      is_final: payload?.is_final,
      shift_label: payload?.shift_label,
      release_unused_materials: payload?.release_unused_materials,
    });
  }
  const cancelMatch = pathname.match(/^\/production\/([^/]+)\/cancel$/);
  if (cancelMatch && normMethod === "post") {
    return mockStore.cancelProductionOrder(cancelMatch[1]);
  }
  const prodDetailMatch = pathname.match(/^\/production\/([^/]+)$/);
  if (prodDetailMatch && normMethod === "get") {
    return mockStore.getOrderDetails(prodDetailMatch[1]);
  }

  // 7. Quality
  if (pathname === "/quality") {
    if (normMethod === "get") return mockStore.getInspections();
    if (normMethod === "post") return mockStore.createInspection(payload);
  }
  if (pathname === "/quality/pending" && normMethod === "get") {
    return mockStore.getPendingInspections();
  }
  const qcDisposeMatch = pathname.match(/^\/quality\/([^/]+)\/disposition$/);
  if (qcDisposeMatch && normMethod === "post") {
    return mockStore.disposeFailure(qcDisposeMatch[1], payload);
  }
  const qcDetailMatch = pathname.match(/^\/quality\/([^/]+)$/);
  if (qcDetailMatch && normMethod === "get") {
    return mockStore.getInspectionDetails(qcDetailMatch[1]);
  }

  // 8. Dashboard & Reports
  if (pathname === "/health/sync-catalog") {
    return { status: "ok", message: "Catalog synchronized" };
  }
  if (pathname === "/dashboard/summary" && normMethod === "get") {
    return mockStore.getDashboardSummary();
  }
  if (pathname.startsWith("/reports/summary") && normMethod === "get") {
    return mockStore.getReportsSummary();
  }
  if (pathname.startsWith("/reports/inventory-movements") && normMethod === "get") {
    return mockStore.getInventoryReport();
  }
  if (pathname.startsWith("/reports/procurement-spend") && normMethod === "get") {
    return mockStore.getProcurementReport();
  }
  if (pathname.startsWith("/reports/production-yield") && normMethod === "get") {
    return mockStore.getProductionReport();
  }
  if (pathname.startsWith("/reports/quality-defects") && normMethod === "get") {
    return mockStore.getQualityReport();
  }
  if (pathname.startsWith("/reports/export")) {
    return mockStore.exportReportCsv(query.get("type") || "inventory");
  }

  // 9. Audit & Traceability
  if (pathname.startsWith("/audit/logs") && normMethod === "get") {
    return mockStore.getAuditLogs();
  }
  const traceProdoMatch = pathname.match(/^\/audit\/trace\/([^/]+)$/);
  if (traceProdoMatch && normMethod === "get") {
    return mockStore.getProductionOrderTrace(traceProdoMatch[1]);
  }
  const traceMatMatch = pathname.match(/^\/audit\/material\/([^/]+)$/);
  if (traceMatMatch && normMethod === "get") {
    return mockStore.getMaterialTrace(traceMatMatch[1]);
  }

  // 10. Users & Roles
  if (pathname === "/users/roles" && normMethod === "get") {
    return mockStore.getRoles();
  }
  if (pathname === "/users") {
    if (normMethod === "get") return mockStore.getUsers();
    if (normMethod === "post") return mockStore.createUser(payload);
  }
  const userMatch = pathname.match(/^\/users\/([^/]+)$/);
  if (userMatch && normMethod === "patch") {
    return mockStore.updateUser(userMatch[1], payload);
  }

  // 11. Integrations Registry
  if (pathname === "/integrations" && normMethod === "get") {
    return mockStore.getIntegrations();
  }
  if (pathname === "/integrations/bi/feed" && normMethod === "get") {
    const dataset = (query.get("dataset") as any) || "summary";
    const range = query.get("range") || "30d";
    return mockStore.getBiFeed(dataset, range);
  }
  const integrationEventsMatch = pathname.match(/^\/integrations\/([^/]+)\/events$/);
  if (integrationEventsMatch && normMethod === "get") {
    const limit = Number(query.get("limit")) || 20;
    return mockStore.getIntegrationEvents(integrationEventsMatch[1], limit);
  }
  const integrationTestMatch = pathname.match(/^\/integrations\/([^/]+)\/test$/);
  if (integrationTestMatch && normMethod === "post") {
    return mockStore.testIntegration(integrationTestMatch[1]);
  }
  const integrationMatch = pathname.match(/^\/integrations\/([^/]+)$/);
  if (integrationMatch && normMethod === "patch") {
    return mockStore.updateIntegration(integrationMatch[1], payload);
  }

  return [];
}
