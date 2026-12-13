import { useEffect, useState, useCallback } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { 
  getProductionOrders, 
  createProductionOrder, 
  reserveMaterials, 
  recordProduction, 
  checkAvailability, 
  cancelProductionOrder 
} from "../api/production";
import { 
  getInspections, 
  getPendingInspections, 
  getInspectionDetails, 
  createInspection 
} from "../api/quality";
import { getProducts, getProductBom, updateProductBom } from "../api/product";
import { getMaterials } from "../api/inventory";
import { disposeInspection } from "../api/quality";
import { IS_MOCK_MODE } from "../api/client";
import { useAuthStore } from "../store/useAuthStore";
import { usePermissionsStore } from "../store/usePermissionsStore";
import { 
  X, 
  AlertTriangle, 
  Plus, 
  Trash2, 
  Target, 
  CheckCircle2, 
  Clock, 
  Layers, 
  Download,
  CheckCircle
} from "lucide-react";
import { PageHeader, Card, Button, Input, Label, STICKY_ACTION_TH, STICKY_ACTION_TD } from "../components/ui";
import { sanitizeNumberInput } from "../utils/number";
import { InteractiveGanttSchedule } from "../components/InteractiveGanttSchedule";
import { ModuleGuard } from "../components/ModuleGuard";
import { SegmentedStrip } from "../components/Charts";

// ─── Types ─────────────────────────────────────────────────────────────────

interface Product {
  id: string;
  sku: string;
  name: string;
  unit: string;
}

interface Material {
  id: string;
  sku: string;
  name: string;
  unit: string;
}

interface BomItem {
  material_id: string;
  required_quantity: string;
}

interface ProductionProps {
  defaultTab?: "scheduling" | "orders" | "quality";
}

const DEFAULT_PANASONIC_PRODUCTS: Product[] = [
  { id: "p-ac-s10", sku: "PROD-AC-S10", name: "AC Split Standard 1PK (CS-PN10WKJ)", unit: "unit" },
  { id: "p-ac-i10", sku: "PROD-AC-I10", name: "AC Split Inverter 1PK (CS-XU10WKPJ)", unit: "unit" },
  { id: "p-ac-i15", sku: "PROD-AC-I15", name: "AC Split Inverter 1.5PK (CS-XU13WKPJ)", unit: "unit" },
  { id: "p-rf-2dr", sku: "PROD-RF-2DR", name: "Refrigerator 2-Door 268L (NR-BP303VS)", unit: "unit" },
  { id: "p-rf-1dr", sku: "PROD-RF-1DR", name: "Refrigerator 1-Door 100L (NR-AP188VS)", unit: "unit" },
  { id: "p-wm-tt7", sku: "PROD-WM-TT7", name: "Washing Machine Top Load 7kg (NA-F70A9)", unit: "unit" },
  { id: "p-wm-fl8", sku: "PROD-WM-FL8", name: "Washing Machine Front Load 8kg (NA-V80FG3)", unit: "unit" },
  { id: "p-tv-32h", sku: "PROD-TV-32H", name: "LED TV 32-inch HD Ready (TH-32LS600G)", unit: "unit" },
  { id: "p-tv-43f", sku: "PROD-TV-43F", name: "LED TV 43-inch Full HD (TH-43LX800G)", unit: "unit" },
];

function getOrderScheduleInfo(order: any, idx: number) {
  const now = new Date();
  const rawName = String(order.product_name || order.product_id || "");

  const workCenters = [
    { code: "WC-AC-01", name: "AC Tube Bending & Heat Exchanger", bay: "Plant 1 · Bay 1" },
    { code: "WC-AC-02", name: "Inverter & Refrigerant Vacuum Bay", bay: "Plant 1 · Bay 2" },
    { code: "WC-RF-01", name: "Refrigerator Cabinet & PU Foaming", bay: "Plant 2 · Line A" },
    { code: "WC-WM-01", name: "Washer Drum & Motor Integration", bay: "Plant 2 · Bay 3" },
    { code: "WC-TV-01", name: "SMT & Display Panel Lamination", bay: "Plant 3 · Cleanroom" },
    { code: "WC-QC-01", name: "High-Voltage Dielectric Gate", bay: "QC Test Lab" },
  ];
  const station = workCenters[idx % workCenters.length];

  const fmtMonthDay = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  let startDate: Date;
  let endDate: Date;
  let scheduleTag: string;
  let progress: number;

  if (order.status === "Completed") {
    // Finished earlier this week
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3 - (idx % 2));
    endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1 - (idx % 2));
    scheduleTag = "Completed " + fmtMonthDay(endDate);
    progress = 100;
  } else if (order.status === "In_Progress") {
    // Currently on shop floor today
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 4);
    scheduleTag = "Active on floor today";
    progress = 65;
  } else if (order.status === "Ready") {
    // Materials reserved, staged for assembly today
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 5);
    scheduleTag = "Starts today";
    progress = 20;
  } else {
    // Planned - queued up for upcoming days
    const dayOffset = 1 + (idx % 4);
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
    endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset + 4);
    scheduleTag = "Starts " + fmtMonthDay(startDate);
    progress = 0;
  }

  const dateRange = `${fmtMonthDay(startDate)} – ${fmtMonthDay(endDate)}, ${endDate.getFullYear()}`;

  return {
    sku: order.product_sku || "PROD-AC-S10",
    name: rawName || "AC Split Standard 1PK (CS-PN10WKJ)",
    workCenterCode: station.code,
    workCenterName: station.name,
    bay: station.bay,
    dateRange,
    scheduleTag,
    progress,
  };
}

export function Production({ defaultTab = "scheduling" }: ProductionProps) {
  const { user } = useAuthStore();
  const { canAccess, canEdit } = usePermissionsStore();
  const canAccessProduction = canAccess(user?.role, "Production Orders");
  const canAccessQuality = canAccess(user?.role, "Quality Control");
  const canEditProduction = canEdit(user?.role, "Production Orders");
  const canEditQuality = canEdit(user?.role, "Quality Control");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  // ── Sub-Page Navigation State (synchronized with route & URL query) ────
  const activeSubPage: "scheduling" | "orders" | "quality" = (() => {
    if (location.pathname === "/quality" || defaultTab === "quality") return "quality";
    const tabParam = searchParams.get("tab");
    if (tabParam === "orders") return "orders";
    if (tabParam === "quality") return "quality";
    return "scheduling";
  })();

  const setActiveSubPage = (subPage: "scheduling" | "orders" | "quality") => {
    if (subPage === "quality") {
      navigate(canAccessQuality ? "/quality" : "/production?tab=quality");
      return;
    }
    if (subPage === "orders") {
      navigate("/production?tab=orders");
      return;
    }
    navigate("/production");
  };

  // ── Production Orders State ────────────────────────────────────────────
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [activeModal, setActiveModal] = useState<"check" | "record" | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  const [availabilityCheck, setAvailabilityCheck] = useState<any>(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [reserveLoading, setReserveLoading] = useState(false);
  const [reserveError, setReserveError] = useState("");

  const [actualQty, setActualQty] = useState<string | number>(0);
  const [recordIsFinal, setRecordIsFinal] = useState(true);
  const [recordShiftLabel, setRecordShiftLabel] = useState("Shift 1 (Morning)");
  const [releaseUnusedMaterials, setReleaseUnusedMaterials] = useState(false);
  const [recordLoading, setRecordLoading] = useState(false);
  const [recordError, setRecordError] = useState("");

  // Create Production Order form state
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [orderProductId, setOrderProductId] = useState("");
  const [orderPlannedQty, setOrderPlannedQty] = useState("");
  const [bomItems, setBomItems] = useState<BomItem[]>([{ material_id: "", required_quantity: "" }]);
  const [masterBomTemplate, setMasterBomTemplate] = useState<Array<{ material_id: string; quantity_per_unit: number }>>([]);
  const [bomAutoFilled, setBomAutoFilled] = useState(false);
  const [createFormError, setCreateFormError] = useState("");
  const [createSubmitting, setCreateSubmitting] = useState(false);

  // Master BOM Template modal state
  const [showMasterBomModal, setShowMasterBomModal] = useState(false);
  const [masterBomProductId, setMasterBomProductId] = useState("");
  const [masterBomRows, setMasterBomRows] = useState<Array<{ material_id: string; quantity_per_unit: string }>>([
    { material_id: "", quantity_per_unit: "" },
  ]);
  const [masterBomLoading, setMasterBomLoading] = useState(false);
  const [masterBomSaving, setMasterBomSaving] = useState(false);
  const [masterBomError, setMasterBomError] = useState("");
  const [masterBomNotice, setMasterBomNotice] = useState("");

  // Status Filter
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // ── Quality Control State ──────────────────────────────────────────────
  const [qualityTab, setQualityTab] = useState<"Pending" | "Inspections">("Pending");
  const [pendingInspections, setPendingInspections] = useState<any[]>([]);
  const [inspections, setInspections] = useState<any[]>([]);
  const [qualityLoading, setQualityLoading] = useState(false);
  const [qualityError, setQualityError] = useState("");

  const [activeQualityModal, setActiveQualityModal] = useState<"inspect" | "details" | "dispose" | null>(null);
  const [selectedInspectionRecord, setSelectedInspectionRecord] = useState<any>(null);
  const [inspectionDetails, setInspectionDetails] = useState<any>(null);
  const [selectedDisposeInspection, setSelectedDisposeInspection] = useState<any>(null);
  const [dispositionChoice, setDispositionChoice] = useState<"Rework" | "Scrap">("Rework");
  const [dispositionNotes, setDispositionNotes] = useState("");
  const [disposeLoading, setDisposeLoading] = useState(false);
  const [disposeError, setDisposeError] = useState("");

  const [passQty, setPassQty] = useState<string | number>(0);
  const [failQty, setFailQty] = useState<string | number>(0);
  const [defectReason, setDefectReason] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [detailsError, setDetailsError] = useState("");

  // Fetch master data once
  useEffect(() => {
    getProducts()
      .then((d: Product[]) => {
        if (IS_MOCK_MODE && (!d || d.length === 0)) {
          setProducts(DEFAULT_PANASONIC_PRODUCTS);
          return;
        }
        setProducts(Array.isArray(d) ? d : []);
      })
      .catch(() => {
        if (IS_MOCK_MODE) {
          setProducts(DEFAULT_PANASONIC_PRODUCTS);
        } else {
          setProducts([]);
          setError("Failed to load product catalog from backend.");
        }
      });
    getMaterials()
      .then((d: Material[]) => setMaterials(Array.isArray(d) ? d : []))
      .catch(() => {
        if (!IS_MOCK_MODE) {
          setError("Failed to load materials catalog from backend.");
        }
      });
  }, []);

  // Fetch production orders eagerly when user can access Production Orders
  useEffect(() => {
    if (!canAccessProduction) {
      setOrders([]);
      setLoading(false);
      return;
    }
    const fetchOrders = async () => {
      try {
        setLoading(true);
        setOrders(await getProductionOrders());
      } catch {
        setError("Failed to load production orders");
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [refresh, canAccessProduction]);

  // Fetch quality records eagerly so Quality Control & Pending Inspections badges stay live
  useEffect(() => {
    if (!canAccessQuality) {
      setPendingInspections([]);
      setInspections([]);
      setQualityLoading(false);
      return;
    }
    const fetchQuality = async () => {
      setQualityLoading(true);
      setQualityError("");
      try {
        const [pendingRes, inspectionsRes] = await Promise.allSettled([
          getPendingInspections(),
          getInspections(),
        ]);
        if (pendingRes.status === "fulfilled") {
          setPendingInspections(Array.isArray(pendingRes.value) ? pendingRes.value : []);
        }
        if (inspectionsRes.status === "fulfilled") {
          setInspections(Array.isArray(inspectionsRes.value) ? inspectionsRes.value : []);
        }
        if (pendingRes.status === "rejected" && inspectionsRes.status === "rejected") {
          const reason: any = pendingRes.reason || inspectionsRes.reason;
          setQualityError(
            reason?.userMessage ||
              reason?.response?.data?.error ||
              "Failed to load quality inspection records."
          );
        }
      } catch (err: any) {
        setQualityError(err?.userMessage || "Failed to load quality inspection records.");
      } finally {
        setQualityLoading(false);
      }
    };
    fetchQuality();
  }, [refresh, canAccessQuality]);

  // ── Create Production Order Handlers ───────────────────────────────────

  const openCreateOrder = useCallback(() => {
    setOrderProductId("");
    setOrderPlannedQty("");
    setBomItems([{ material_id: "", required_quantity: "" }]);
    setMasterBomTemplate([]);
    setBomAutoFilled(false);
    setCreateFormError("");
    setShowCreateOrder(true);
  }, []);

  const closeCreateOrder = useCallback(() => {
    setShowCreateOrder(false);
  }, []);

  const applyMasterBomToOrder = useCallback(
    (template: Array<{ material_id: string; quantity_per_unit: number }>, plannedVal: string) => {
      if (!template || template.length === 0) return;
      const qtyNum = Number(plannedVal);
      const scale = qtyNum > 0 ? qtyNum : 1;
      setBomItems(
        template.map((t) => ({
          material_id: t.material_id,
          required_quantity: String(Math.round(Number(t.quantity_per_unit) * scale * 100) / 100),
        }))
      );
      setBomAutoFilled(true);
    },
    []
  );

  const handleOrderProductChange = async (productId: string) => {
    setOrderProductId(productId);
    setMasterBomTemplate([]);
    setBomAutoFilled(false);
    if (!productId) {
      setBomItems([{ material_id: "", required_quantity: "" }]);
      return;
    }
    try {
      const bom = await getProductBom(productId);
      if (Array.isArray(bom) && bom.length > 0) {
        const normalized = bom.map((b: any) => ({
          material_id: b.material_id,
          quantity_per_unit: Number(b.quantity_per_unit) || 1,
        }));
        setMasterBomTemplate(normalized);
        applyMasterBomToOrder(normalized, orderPlannedQty);
      } else {
        setBomItems([{ material_id: "", required_quantity: "" }]);
      }
    } catch {
      // Fall back to manual BOM input
    }
  };

  const handleOrderPlannedQtyChange = (val: string) => {
    const clean = sanitizeNumberInput(val);
    setOrderPlannedQty(clean);
    if (bomAutoFilled && masterBomTemplate.length > 0) {
      applyMasterBomToOrder(masterBomTemplate, clean);
    }
  };

  const openMasterBomModal = async (initialProductId?: string) => {
    const targetId = initialProductId || products[0]?.id || "";
    setMasterBomProductId(targetId);
    setMasterBomError("");
    setMasterBomNotice("");
    setShowMasterBomModal(true);
    if (targetId) {
      await loadMasterBomForEditor(targetId);
    } else {
      setMasterBomRows([{ material_id: "", quantity_per_unit: "" }]);
    }
  };

  const loadMasterBomForEditor = async (productId: string) => {
    setMasterBomLoading(true);
    setMasterBomError("");
    try {
      const items = await getProductBom(productId);
      if (Array.isArray(items) && items.length > 0) {
        setMasterBomRows(
          items.map((it: any) => ({
            material_id: it.material_id,
            quantity_per_unit: String(it.quantity_per_unit),
          }))
        );
      } else {
        setMasterBomRows([{ material_id: "", quantity_per_unit: "" }]);
      }
    } catch {
      setMasterBomRows([{ material_id: "", quantity_per_unit: "" }]);
    } finally {
      setMasterBomLoading(false);
    }
  };

  const handleSaveMasterBom = async (e: React.FormEvent) => {
    e.preventDefault();
    setMasterBomError("");
    setMasterBomNotice("");
    if (!masterBomProductId) {
      setMasterBomError("Please select a product.");
      return;
    }
    for (let i = 0; i < masterBomRows.length; i++) {
      const row = masterBomRows[i];
      if (!row.material_id) {
        setMasterBomError(`Row ${i + 1}: select a raw material.`);
        return;
      }
      const qty = Number(row.quantity_per_unit);
      if (!row.quantity_per_unit || isNaN(qty) || qty <= 0) {
        setMasterBomError(`Row ${i + 1}: quantity per unit must be greater than zero.`);
        return;
      }
    }
    if (new Set(masterBomRows.map((r) => r.material_id)).size !== masterBomRows.length) {
      setMasterBomError("Duplicate materials are not allowed in a Master BOM.");
      return;
    }

    setMasterBomSaving(true);
    try {
      const payload = masterBomRows.map((r) => ({
        material_id: r.material_id,
        quantity_per_unit: Number(r.quantity_per_unit),
      }));
      await updateProductBom(masterBomProductId, payload);
      setMasterBomNotice("Master BOM template saved.");
      if (showCreateOrder && orderProductId === masterBomProductId) {
        setMasterBomTemplate(payload);
        applyMasterBomToOrder(payload, orderPlannedQty);
      }
    } catch (err: any) {
      setMasterBomError(err.response?.data?.error || "Failed to update Master BOM.");
    } finally {
      setMasterBomSaving(false);
    }
  };

  const updateBomItem = (index: number, field: keyof BomItem, value: string) => {
    setBomAutoFilled(false);
    setBomItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const addBomItem = () => {
    setBomAutoFilled(false);
    setBomItems(prev => [...prev, { material_id: "", required_quantity: "" }]);
  };
  const removeBomItem = (index: number) => {
    setBomAutoFilled(false);
    setBomItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateFormError("");

    if (!orderProductId) { setCreateFormError("Please select a product."); return; }
    const qty = Number(orderPlannedQty);
    if (!orderPlannedQty || isNaN(qty) || qty <= 0) { setCreateFormError("Planned quantity must be a positive number."); return; }

    for (let i = 0; i < bomItems.length; i++) {
      const item = bomItems[i];
      if (!item.material_id) { setCreateFormError(`BOM row ${i + 1}: please select a material.`); return; }
      const rq = Number(item.required_quantity);
      if (!item.required_quantity || isNaN(rq) || rq <= 0) { setCreateFormError(`BOM row ${i + 1}: required quantity must be a positive number.`); return; }
    }

    const matIds = bomItems.map(it => it.material_id);
    if (new Set(matIds).size !== matIds.length) { setCreateFormError("Each material may only appear once in the BOM. Remove the duplicate."); return; }

    setCreateSubmitting(true);
    try {
      await createProductionOrder({
        product_id: orderProductId,
        planned_quantity: qty,
        materials: bomItems.map(it => ({
          material_id: it.material_id,
          required_quantity: Number(it.required_quantity),
        })),
      });
      closeCreateOrder();
      setRefresh(r => r + 1);
    } catch (err: any) {
      setCreateFormError(err.response?.data?.error || "Failed to create production order. Please try again.");
    }
    setCreateSubmitting(false);
  };

  const openCheck = async (order: any) => {
    setSelectedOrder(order);
    setAvailabilityCheck(null);
    setCheckError("");
    setReserveError("");
    setActiveModal("check");
    setCheckLoading(true);
    try {
      setAvailabilityCheck(await checkAvailability(order.id));
    } catch {
      setCheckError("Failed to check material availability. Please try again.");
    }
    setCheckLoading(false);
  };

  const handleReserve = async () => {
    setReserveLoading(true);
    setReserveError("");
    try {
      await reserveMaterials(selectedOrder.id);
      setActiveModal(null);
      setRefresh(r => r + 1);
    } catch (err: any) {
      setReserveError(err.response?.data?.error || "Failed to reserve materials. Please try again.");
    }
    setReserveLoading(false);
  };

  const openRecord = (order: any) => {
    setSelectedOrder(order);
    const alreadyLogged = Number(order.actual_quantity) || 0;
    const remaining = Math.max(1, Number(order.planned_quantity) - alreadyLogged);
    setActualQty(remaining);
    setRecordIsFinal(true);
    setRecordShiftLabel("Shift 1 (Morning)");
    setReleaseUnusedMaterials(false);
    setRecordError("");
    setActiveModal("record");
  };

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecordLoading(true);
    setRecordError("");
    try {
      await recordProduction(selectedOrder.id, Number(actualQty), {
        is_final: recordIsFinal,
        shift_label: recordShiftLabel,
        release_unused_materials: recordIsFinal ? releaseUnusedMaterials : false,
      });
      setActiveModal(null);
      setRefresh(r => r + 1);
    } catch (err: any) {
      setRecordError(err.response?.data?.error || "Failed to record production output. Please try again.");
    }
    setRecordLoading(false);
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!window.confirm("Are you sure you want to cancel this order? Any reserved materials will be released back to available inventory.")) {
      return;
    }
    try {
      await cancelProductionOrder(orderId);
      setRefresh(r => r + 1);
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to cancel production order.");
    }
  };

  // ── Quality Handlers ───────────────────────────────────────────────────

  const openInspect = (record: any) => {
    if (!canInspect) return;
    setSelectedInspectionRecord(record);
    setPassQty(Number(record.actual_quantity_produced));
    setFailQty(0);
    setDefectReason("");
    setFormError("");
    setActiveQualityModal("inspect");
  };

  const openDetails = async (inspection: any) => {
    setActiveQualityModal("details");
    setInspectionDetails(null);
    setDetailsError("");
    try {
      setInspectionDetails(await getInspectionDetails(inspection.id));
    } catch {
      setDetailsError("Failed to load inspection details. Please try again.");
    }
  };

  const openDispose = (inspection: any) => {
    setSelectedDisposeInspection(inspection);
    setDispositionChoice("Rework");
    setDispositionNotes("");
    setDisposeError("");
    setActiveQualityModal("dispose");
  };

  const handleDisposeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDisposeInspection) return;
    setDisposeLoading(true);
    setDisposeError("");
    try {
      await disposeInspection(selectedDisposeInspection.id, {
        disposition: dispositionChoice,
        notes: dispositionNotes.trim() || undefined,
        create_rework_order: dispositionChoice === "Rework",
      });
      setActiveQualityModal(null);
      setRefresh((r) => r + 1);
    } catch (err: any) {
      setDisposeError(err.response?.data?.error || "Failed to record failure disposition.");
    } finally {
      setDisposeLoading(false);
    }
  };

  const handleInspectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError("");
    try {
      const numPass = Number(passQty) || 0;
      const numFail = Number(failQty) || 0;
      const payload: any = {
        production_record_id: selectedInspectionRecord.id,
        pass_quantity: numPass,
        fail_quantity: numFail,
      };
      if (numFail > 0) {
        payload.defects = [{ defect_reason: defectReason, quantity: numFail }];
      }
      await createInspection(payload);
      setActiveQualityModal(null);
      setRefresh(r => r + 1);
    } catch (err: any) {
      setFormError(err.response?.data?.error || "Failed to create inspection record. Please try again.");
    }
    setFormLoading(false);
  };

  // ── Export CSV Handler ─────────────────────────────────────────────────
  const handleExport = () => {
    let csv = "";
    if (activeSubPage === "orders" || activeSubPage === "scheduling") {
      csv = "Order ID,Product,Planned Qty,Status,Created At\n" +
        orders.map(o => `"${o.id}","${o.product_name || o.product_id}","${o.planned_quantity}","${o.status}","${o.created_at}"`).join("\n");
    } else {
      csv = "Inspection ID,Production Record,Date,Pass Qty,Fail Qty\n" +
        inspections.map(i => `"${i.id}","${i.prodo_id}","${i.inspection_date}","${i.pass_quantity}","${i.fail_quantity}"`).join("\n");
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `mfg_${activeSubPage}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ── Calculations ───────────────────────────────────────────────────────
  const inProductionCount = orders.filter(o => o.status === "Ready" || o.status === "In_Progress").length;
  const plannedCount = orders.filter(o => o.status === "Planned").length;
  const completedCount = orders.filter(o => o.status === "Completed").length;
  const activeWorkOrdersCount = inProductionCount + plannedCount;
  const failedInspectionsCount = inspections.filter(ins => Number(ins.fail_quantity) > 0).length;

  const filteredOrders = orders.filter(o => {
    if (filterStatus === "all") return true;
    if (filterStatus === "needs_action") {
      return o.status === "Planned" || o.status === "Ready" || o.status === "In_Progress";
    }
    if (filterStatus === "in_production") return o.status === "Ready" || o.status === "In_Progress";
    return o.status.toLowerCase() === filterStatus.toLowerCase();
  });

  const canCreate = canEditProduction;
  const canInspect = canEditQuality;
  const canDispose = Boolean(!user || ["Superuser", "Manager", "QC", "Quality Control"].includes(user.role));

  const subPageTitles = {
    scheduling: "Production Scheduling",
    orders: "Work Orders Execution",
    quality: "Quality Control Inspections",
  };

  const subPageDescriptions = {
    scheduling: "Interactive Gantt timeline, machine capacity planning, and operational shift sequencing.",
    orders: "Execute shop floor production orders, bill of materials reservations, and output tracking.",
    quality: "Quality assurance inspections, pass/fail thresholds, and non-conformance quarantine signoffs.",
  };

  return (
    <div className="space-y-6">
      
      {/* ── Page Header with Title, Description, and Actions ── */}
      <PageHeader
        title={subPageTitles[activeSubPage]}
        description={subPageDescriptions[activeSubPage]}
        action={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={handleExport}
              className="gap-1.5 text-xs font-semibold"
              title="Export CSV data"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </Button>

            {canCreate && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => openMasterBomModal()}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Master BOM</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={openCreateOrder}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Work Order</span>
                </Button>
              </>
            )}
          </>
        }
      />

      {/* ── Sub-Navigation Capsule Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 shadow-2xs w-fit">
          {canAccessProduction && (
            <>
              <button
                type="button"
                onClick={() => setActiveSubPage("scheduling")}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeSubPage === "scheduling"
                    ? "brand-bg shadow-xs font-bold"
                    : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Scheduling
              </button>
              <button
                type="button"
                onClick={() => setActiveSubPage("orders")}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeSubPage === "orders"
                    ? "brand-bg shadow-xs font-bold"
                    : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>Work orders</span>
                {activeWorkOrdersCount > 0 && (
                  <span
                    aria-label={`Work orders notifications: ${activeWorkOrdersCount}`}
                    className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${
                      activeSubPage === "orders" ? "brand-chip" : "brand-bg shadow-2xs"
                    }`}
                  >
                    {activeWorkOrdersCount}
                  </span>
                )}
              </button>
            </>
          )}
          {canAccessQuality && (
            <button
              type="button"
              onClick={() => setActiveSubPage("quality")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeSubPage === "quality"
                  ? "brand-bg shadow-xs font-bold"
                  : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>Quality control</span>
              {pendingInspections.length > 0 && (
                <span
                  aria-label={`Quality control notifications: ${pendingInspections.length}`}
                  className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${
                    activeSubPage === "quality" ? "brand-chip" : "brand-bg shadow-2xs"
                  }`}
                >
                  {pendingInspections.length}
                </span>
              )}
            </button>
          )}
        </div>

        {((canAccessProduction && activeWorkOrdersCount > 0) || (canAccessQuality && pendingInspections.length > 0)) && (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-stone-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 px-3 py-1.5 rounded-full">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>
              Needs attention:{" "}
              {canAccessProduction && (
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {activeWorkOrdersCount} Orders
                </strong>
              )}
              {canAccessProduction && canAccessQuality && " · "}
              {canAccessQuality && (
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {pendingInspections.length} Pending QC
                </strong>
              )}
            </span>
          </div>
        )}
      </div>

      {/* Guard direct query tab access when sub-module is restricted */}
      {activeSubPage === "quality" && !canAccessQuality && (
        <ModuleGuard moduleName="Quality Control">{null}</ModuleGuard>
      )}
      {(activeSubPage === "scheduling" || activeSubPage === "orders") && !canAccessProduction && (
        <ModuleGuard moduleName="Production Orders">{null}</ModuleGuard>
      )}

      {/* ── Sub-Page 1: Scheduling (Interactive Visual Timeline Gantt Board) ── */}
      {activeSubPage === "scheduling" && canAccessProduction && (
        <InteractiveGanttSchedule 
          orders={orders}
          onNavigateToOrders={() => setActiveSubPage("orders")} 
        />
      )}

      {/* ── Sub-Page 2: Work Orders (Production Operations View) ── */}
      {activeSubPage === "orders" && canAccessProduction && (
        <div className="space-y-6 animate-in fade-in duration-150">
          
          {/* 4 Hero Metric Cards (Unified Industrial Design) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 flex flex-col justify-between h-32 border-l-4 border-l-blue-600 bg-white dark:bg-[#18181B] border border-stone-200/80 dark:border-stone-800 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-700 dark:text-blue-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                  Active In Production
                </span>
                <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-slate-900 dark:text-stone-100">
                  {inProductionCount}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-1 font-medium">
                  Shop floor machining active
                </p>
              </div>
            </Card>

            <Card className="p-5 flex flex-col justify-between h-32 border-l-4 border-l-amber-500 bg-white dark:bg-[#18181B] border border-stone-200/80 dark:border-stone-800 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-400">
                <span>Awaiting Allocation</span>
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-slate-900 dark:text-stone-100">
                  {plannedCount}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-1 font-medium">
                  BOM check & reserve required
                </p>
              </div>
            </Card>

            <Card className="p-5 flex flex-col justify-between h-32 border-l-4 border-l-emerald-500 bg-white dark:bg-[#18181B] border border-stone-200/80 dark:border-stone-800 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <span>Completed Orders</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-slate-900 dark:text-stone-100">
                  {completedCount}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-1 font-medium">
                  Passed through QC verification
                </p>
              </div>
            </Card>

            <Card className="p-5 flex flex-col justify-between h-32 border-l-4 border-l-slate-800 dark:border-l-stone-400 bg-white dark:bg-[#18181B] border border-stone-200/80 dark:border-stone-800 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-stone-400">
                <span>Active Work Centers</span>
                <Layers className="w-4 h-4 text-slate-400 dark:text-stone-500" />
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-slate-900 dark:text-stone-100">
                  6 Work Centers
                </div>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-1 font-medium">
                  Operating at 88.4% capacity today
                </p>
              </div>
            </Card>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 w-fit">
            {[
              { id: "all", label: "All", count: orders.length },
              { id: "needs_action", label: "Needs action", count: activeWorkOrdersCount },
              { id: "in_production", label: "In production", count: inProductionCount },
              { id: "planned", label: "Planned", count: plannedCount },
              { id: "completed", label: "Completed", count: completedCount },
            ].map(pill => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterStatus(pill.id)}
                className={`px-3.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  filterStatus === pill.id
                    ? "bg-slate-900 dark:bg-stone-800 text-white shadow-2xs font-bold"
                    : "text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>{pill.label}</span>
                <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${
                  filterStatus === pill.id
                    ? "bg-white/20 text-white"
                    : pill.id === "needs_action" && pill.count > 0
                      ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                      : "bg-stone-200/80 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                }`}>
                  {pill.count}
                </span>
              </button>
            ))}
          </div>

          {orders.length > 0 && (
            <SegmentedStrip
              title="Work Order Pipeline Status"
              totalLabel="orders"
              segments={[
                { label: "Planned", value: plannedCount, color: "#F59E0B" },
                { label: "Ready", value: orders.filter((o) => o.status === "Ready").length, color: "#0284C7" },
                { label: "In Progress", value: orders.filter((o) => o.status === "In_Progress").length, color: "#2563EB" },
                { label: "Completed", value: completedCount, color: "#059669" },
              ]}
            />
          )}

          {/* Orders Table Container */}
          {error && <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-200 text-xs">{error}</div>}
          {loading && <div className="p-8 text-slate-500 animate-pulse text-xs">Loading production orders...</div>}
          <Card className="rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-2xs overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-sm text-left text-slate-800 dark:text-stone-200">
                <thead>
                  <tr className="border-b border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 text-slate-600 dark:text-stone-400 text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                    <th className="py-2.5 px-2.5">Work Order</th>
                    <th className="py-2.5 px-2.5">Work Center & Line</th>
                    <th className="py-2.5 px-2.5">Schedule</th>
                    <th className="py-2.5 px-2.5 text-right">Planned</th>
                    <th className="py-2.5 px-2.5 text-right">Actual</th>
                    <th className="py-2.5 px-2.5">Progress</th>
                    <th className="py-2.5 px-2.5">Status</th>
                    <th className={`py-2.5 px-2.5 text-center ${STICKY_ACTION_TH}`}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/60 text-xs">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-slate-400 dark:text-stone-500 italic">
                        No production orders found matching the filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order, idx) => {
                      const prodInfo = getOrderScheduleInfo(order, idx);
                      const displayId = order.id.startsWith("mo-") ? order.id.toUpperCase() : order.id.slice(0, 8).toUpperCase();
                      return (
                        <tr key={order.id} className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors">
                          {/* Work Order (ID + Product / SKU) */}
                          <td className="py-2.5 px-2.5 min-w-[175px] max-w-[235px]">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold text-slate-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 whitespace-nowrap">
                                  {displayId}
                                </span>
                                {order.order_type === "Rework" && (
                                  <span className="px-1.5 py-0.5 rounded-full font-mono text-[9px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 whitespace-nowrap">
                                    Rework
                                  </span>
                                )}
                                <span className="font-mono text-[10px] text-slate-500 dark:text-stone-400 whitespace-nowrap">
                                  {prodInfo.sku}
                                </span>
                              </div>
                              <span className="font-bold text-xs text-slate-900 dark:text-stone-100 leading-snug">
                                {prodInfo.name}
                              </span>
                            </div>
                          </td>

                          {/* Station / Line */}
                          <td className="py-2.5 px-2.5 min-w-[140px] max-w-[195px]">
                            <div className="flex flex-col">
                              <span className="font-semibold text-xs text-slate-800 dark:text-stone-200 whitespace-nowrap">
                                {prodInfo.workCenterCode}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-stone-400 leading-snug">
                                {prodInfo.workCenterName}
                              </span>
                            </div>
                          </td>

                          {/* Schedule (Real-Time) */}
                          <td className="py-2.5 px-2.5 min-w-[125px]">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-stone-200 whitespace-nowrap">
                                <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                                <span>{prodInfo.dateRange}</span>
                              </div>
                              <span className="text-[10px] font-medium text-slate-500 dark:text-stone-400 mt-0.5">
                                {prodInfo.scheduleTag}
                              </span>
                            </div>
                          </td>

                          {/* Planned Qty */}
                          <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-stone-100 whitespace-nowrap">
                            {Number(order.planned_quantity).toLocaleString()}{" "}
                            <span className="text-[10px] font-normal text-slate-400">units</span>
                          </td>

                          {/* Actual Qty */}
                          <td className="py-2.5 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-stone-100 whitespace-nowrap">
                            {order.actual_quantity !== null && order.actual_quantity !== undefined ? (
                              <span>
                                {Number(order.actual_quantity).toLocaleString()}{" "}
                                <span className="text-[10px] font-normal text-slate-400">units</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal">—</span>
                            )}
                          </td>

                          {/* Progress */}
                          <td className="py-2.5 px-2.5 min-w-[85px]">
                            <div className="flex items-center justify-between text-[11px] font-mono font-bold mb-1 text-slate-700 dark:text-stone-300">
                              <span>{prodInfo.progress}%</span>
                              <span className="text-[10px] font-sans font-medium text-slate-400">
                                {order.status === "Completed"
                                  ? "Verified"
                                  : order.status === "In_Progress"
                                  ? "Assembly"
                                  : order.status === "Ready"
                                  ? "Staged"
                                  : "Planned"}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  order.status === "Completed"
                                    ? "bg-emerald-500"
                                    : order.status === "In_Progress"
                                    ? "bg-blue-600"
                                    : order.status === "Ready"
                                    ? "bg-amber-500"
                                    : "bg-stone-300 dark:bg-stone-600"
                                }`}
                                style={{ width: `${prodInfo.progress}%` }}
                              />
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-2.5 px-2.5 whitespace-nowrap">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                  order.status === "Completed"
                                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80"
                                    : order.status === "In_Progress"
                                    ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80"
                                    : order.status === "Ready"
                                    ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80"
                                    : "bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    order.status === "Completed"
                                      ? "bg-emerald-500"
                                      : order.status === "In_Progress"
                                      ? "bg-blue-500 animate-pulse"
                                      : order.status === "Ready"
                                      ? "bg-amber-500"
                                      : "bg-stone-400"
                                  }`}
                                />
                                <span>{order.status === "In_Progress" ? "In Progress" : order.status}</span>
                              </span>
                              {order.status !== "Completed" && (
                                <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                  {order.status === "Planned"
                                    ? "Needs BOM check"
                                    : order.status === "Ready"
                                      ? "Ready to produce"
                                      : "Needs output completion"}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Actions */}
                          <td className={`py-2.5 px-2.5 text-center ${STICKY_ACTION_TD}`}>
                            <div className="flex items-center justify-center gap-1.5">
                              {order.status === "Planned" && canCreate && (
                                <Button
                                  onClick={() => openCheck(order)}
                                  variant="secondary"
                                  className="py-1 px-2.5 text-xs font-semibold"
                                >
                                  Check BOM
                                </Button>
                              )}
                              {order.status === "Ready" && canCreate && (
                                <Button
                                  onClick={() => openRecord(order)}
                                  variant="primary"
                                  className="py-1 px-2.5 text-xs font-semibold"
                                >
                                  Record Output
                                </Button>
                              )}
                              {order.status === "In_Progress" && canCreate && (
                                <Button
                                  onClick={() => openRecord(order)}
                                  variant="primary"
                                  className="py-1 px-2.5 text-xs font-semibold"
                                >
                                  Complete Order
                                </Button>
                              )}
                              {(order.status === "Planned" || order.status === "Ready") && canCreate && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelOrder(order.id)}
                                  className="p-1.5 text-stone-400 hover:text-red-600 rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors inline-flex items-center cursor-pointer"
                                  title="Cancel Order"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ── Sub-Page 3: Quality Control (Integrated Inspection Gate) ── */}
      {activeSubPage === "quality" && canAccessQuality && (
        <div className="space-y-6 animate-in fade-in duration-150">
          
          {inspections.length > 0 && (
            <SegmentedStrip
              title="Inspection Yield Distribution"
              totalLabel="units"
              segments={[
                {
                  label: "Passed",
                  value: inspections.reduce((sum, i) => sum + (Number(i.pass_quantity) || 0), 0),
                  color: "#059669",
                },
                {
                  label: "Failed / Defects",
                  value: inspections.reduce((sum, i) => sum + (Number(i.fail_quantity) || 0), 0),
                  color: "#E11D48",
                },
              ]}
            />
          )}

          {/* Quality Sub-Tabs (Pending vs Inspection Records) */}
          <div className="flex items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 w-fit shadow-2xs">
            <button 
              type="button"
              onClick={() => setQualityTab("Pending")} 
              className={`px-4 py-1.5 text-xs font-semibold rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                qualityTab === "Pending" ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs font-bold" : "text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>Pending Inspections</span>
              {pendingInspections.length > 0 && (
                <span
                  aria-label={`Pending Inspections notifications: ${pendingInspections.length}`}
                  className="text-[10px] font-bold rounded-full px-1.5 py-0.2 bg-amber-500 text-white"
                >
                  {pendingInspections.length}
                </span>
              )}
            </button>
            <button 
              type="button"
              onClick={() => setQualityTab("Inspections")} 
              className={`px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 rounded-full transition-all cursor-pointer ${
                qualityTab === "Inspections" ? "bg-white dark:bg-stone-800 text-slate-900 dark:text-white shadow-xs font-bold" : "text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>Inspection Records</span>
              <span className="text-[10px] font-bold rounded-full px-1.5 py-0.2 bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200">
                {inspections.length}
              </span>
              {failedInspectionsCount > 0 && (
                <span className="text-[10px] font-bold rounded-full px-1.5 py-0.2 bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200/80 dark:border-red-800/70">
                  {failedInspectionsCount} defect
                </span>
              )}
            </button>
          </div>

          {qualityLoading && <div className="p-8 text-slate-500 animate-pulse text-xs">Loading quality control records...</div>}
          {qualityError && <div className="p-4 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">{qualityError}</div>}

          {/* Pending Inspections View */}
          {!qualityLoading && !qualityError && qualityTab === "Pending" && (
            <Card className="rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-2xs overflow-hidden">
              <div className="w-full overflow-x-auto">
                <table className="w-full text-sm text-left whitespace-nowrap text-slate-800 dark:text-stone-200">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 text-slate-600 dark:text-stone-400 text-xs font-semibold uppercase tracking-wider">
                      <th className="py-3 px-4">Record ID</th>
                      <th className="py-3 px-4">Product / Assembly</th>
                      <th className="py-3 px-4">Production Date</th>
                      <th className="py-3 px-4 text-right">Produced Qty</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800/60 text-xs">
                    {pendingInspections.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-12 text-slate-400 dark:text-stone-500 italic">
                          No pending inspections. All shop floor production lots have been released.
                        </td>
                      </tr>
                    ) : (
                      pendingInspections.map((record) => {
                        const recId = String(record?.id || record?.production_record_id || record?.production_order_id || "rec-01");
                        const recDate = record?.completion_date ? new Date(record.completion_date) : new Date();
                        const displayRecId = recId.toLowerCase().startsWith("rec-") ? recId.toUpperCase() : recId.slice(0, 8).toUpperCase();
                        return (
                          <tr key={recId} className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors">
                            <td className="py-3.5 px-4 font-mono font-bold text-slate-700 dark:text-stone-300">
                              <span className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                                {displayRecId}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-xs text-slate-900 dark:text-stone-100">{record.product_name}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono text-[10px] text-slate-500 dark:text-stone-400">{record.product_sku}</span>
                                {record.shift_label && (
                                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70">
                                    {record.shift_label}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-slate-700 dark:text-stone-300">
                              <div className="flex items-center gap-1.5 text-xs font-medium">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span>{recDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-stone-100">
                              {Number(record.actual_quantity_produced).toLocaleString()} <span className="text-[10px] font-normal text-slate-400">units</span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {canInspect ? (
                                <button 
                                  type="button"
                                  onClick={() => openInspect(record)} 
                                  className="py-1.5 px-3.5 text-xs font-semibold rounded-full brand-btn transition-colors shadow-2xs cursor-pointer"
                                >
                                  Inspect Lot
                                </button>
                              ) : (
                                <span className="text-[11px] text-stone-400 dark:text-stone-500 italic">
                                  Pending QA Release
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Completed Inspections View */}
          {!qualityLoading && !qualityError && qualityTab === "Inspections" && (
            <Card className="rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-2xs overflow-hidden">
              <div className="w-full overflow-x-auto">
                <table className="w-full text-sm text-left whitespace-nowrap text-slate-800 dark:text-stone-200">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 text-slate-600 dark:text-stone-400 text-xs font-semibold uppercase tracking-wider">
                      <th className="py-3 px-4">Inspection ID</th>
                      <th className="py-3 px-4">Production Record</th>
                      <th className="py-3 px-4">Inspection Date</th>
                      <th className="py-3 px-4">Inspector</th>
                      <th className="py-3 px-4 text-right">Pass Qty</th>
                      <th className="py-3 px-4 text-right">Defect Qty</th>
                      <th className="py-3 px-4 text-center">Yield Rate</th>
                      <th className="py-3 px-4 text-center">Disposition</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800/60 text-xs">
                    {inspections.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center py-12 text-slate-400 dark:text-stone-500 italic">
                          No inspection records found.
                        </td>
                      </tr>
                    ) : (
                      inspections.map((i) => {
                        const total = (Number(i.pass_quantity) || 0) + (Number(i.fail_quantity) || 0);
                        const yieldPercent = total > 0 ? ((Number(i.pass_quantity) / total) * 100).toFixed(1) : "100.0";
                        const inspDate = i.inspection_date ? new Date(i.inspection_date) : new Date();
                        const inspId = String(i?.id || i?.inspection_id || "qc-default");
                        const displayInspId = inspId.toLowerCase().startsWith("qc-") ? inspId.toUpperCase() : inspId.slice(0, 8).toUpperCase();
                        const displayProdoId = String(i?.prodo_id || "").toLowerCase().startsWith("mo-") ? String(i.prodo_id).toUpperCase() : String(i?.prodo_id || "BATCH-REL").slice(0, 8).toUpperCase();

                        return (
                          <tr key={inspId} className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors">
                            <td className="py-3.5 px-4 font-mono font-bold text-slate-700 dark:text-stone-300">
                              <span className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                                {displayInspId}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-slate-500 dark:text-stone-400">
                              {displayProdoId || "BATCH-REL"}
                            </td>
                            <td className="py-3.5 px-4 text-slate-700 dark:text-stone-300">
                              <div className="flex items-center gap-1.5 text-xs font-medium">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span>{inspDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-stone-100">
                              {i.inspector_name}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {Number(i.pass_quantity).toLocaleString()}{" "}
                              <span className="text-[10px] font-normal text-emerald-600/70">passed</span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-red-600 dark:text-red-400">
                              {Number(i.fail_quantity).toLocaleString()}{" "}
                              <span className="text-[10px] font-normal text-red-500/70">defects</span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full font-mono text-[11px] font-bold ${
                                  Number(yieldPercent) >= 98
                                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80"
                                    : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80"
                                }`}
                              >
                                {yieldPercent}%
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {Number(i.fail_quantity) <= 0 ? (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                  All Passed
                                </span>
                              ) : i.fail_disposition === "Rework" ? (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70">
                                  Rework
                                </span>
                              ) : i.fail_disposition === "Scrap" ? (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
                                  Scrap
                                </span>
                              ) : (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                                  Pending
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <div className="inline-flex items-center justify-center gap-1.5">
                                {Number(i.fail_quantity) > 0 && (!i.fail_disposition || i.fail_disposition === "Pending") && canDispose && (
                                  <button
                                    type="button"
                                    onClick={() => openDispose(i)}
                                    className="py-1 px-2.5 text-xs font-semibold rounded-full bg-amber-100 dark:bg-amber-950/70 hover:bg-amber-200 dark:hover:bg-amber-900/70 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/80 transition-colors cursor-pointer"
                                  >
                                    Dispose
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openDetails(i)}
                                  className="py-1 px-3 text-xs font-semibold rounded-full bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-slate-700 dark:text-stone-200 transition-colors cursor-pointer"
                                >
                                  Details
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── Modals & Overlays ────────────────────────────────────────────── */}

      {/* 1. Create Work Order Modal */}
      {showCreateOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-stone-100">New Production Work Order</h3>
              <button onClick={closeCreateOrder} className="p-1 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-900 dark:hover:text-stone-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-4">
              {createFormError && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
                  {createFormError}
                </div>
              )}

              <div>
                <Label htmlFor="order-product">Target Assembly / Product</Label>
                <select
                  id="order-product"
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100 focus:outline-none brand-focus cursor-pointer"
                  value={orderProductId}
                  onChange={(e) => void handleOrderProductChange(e.target.value)}
                >
                  <option value="">Select product to manufacture...</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="order-qty">Planned Build Quantity</Label>
                <Input
                  id="order-qty"
                  type="number"
                  min="1"
                  placeholder="e.g. 50"
                  value={orderPlannedQty}
                  onChange={(e) => handleOrderPlannedQtyChange(e.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Label>Bill of Materials (BOM Requirements)</Label>
                    {bomAutoFilled && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        Master BOM Auto-Scaled
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {masterBomTemplate.length > 0 && !bomAutoFilled && (
                      <button
                        type="button"
                        onClick={() => applyMasterBomToOrder(masterBomTemplate, orderPlannedQty)}
                        className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-stone-400 dark:hover:text-stone-200 underline cursor-pointer"
                      >
                        Reset to Master BOM
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={addBomItem}
                      className="text-xs font-semibold brand-text hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Item</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {bomItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        className="flex-1 px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100 cursor-pointer"
                        value={item.material_id}
                        onChange={(e) => updateBomItem(idx, "material_id", e.target.value)}
                      >
                        <option value="">Select raw material...</option>
                        {materials.map(m => (
                          <option key={m.id} value={m.id}>{m.name} ({m.sku})</option>
                        ))}
                      </select>

                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="Qty"
                        value={item.required_quantity}
                        onChange={(e) => updateBomItem(idx, "required_quantity", sanitizeNumberInput(e.target.value))}
                        className="w-24 rounded-xl text-xs py-2"
                      />

                      {bomItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBomItem(idx)}
                          className="p-2 text-stone-400 hover:text-red-600 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-stone-100 dark:border-stone-800">
                <Button type="button" onClick={closeCreateOrder} variant="ghost" className="rounded-full text-xs">
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={createSubmitting} className="rounded-full text-xs px-5">
                  {createSubmitting ? "Creating..." : "Create Work Order"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. BOM Check & Allocation Modal */}
      {activeModal === "check" && selectedOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-stone-100">BOM Material Allocation Check</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {checkLoading && <div className="p-6 text-center text-xs text-slate-500 animate-pulse">Checking warehouse stocks...</div>}
            {checkError && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl">{checkError}</div>}
            {reserveError && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl">{reserveError}</div>}

            {availabilityCheck && (
              <div className="space-y-4 text-xs">
                <div className={`p-3.5 rounded-2xl flex items-center gap-2.5 ${
                  availabilityCheck.all_available ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800" : "bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800"
                }`}>
                  {availabilityCheck.all_available ? (
                    <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  )}
                  <span className="font-medium">
                    {availabilityCheck.all_available
                      ? "All required BOM materials are in stock and ready to be reserved."
                      : "Insufficient stock for one or more BOM items. Procurement required."}
                  </span>
                </div>

                <div className="border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden divide-y divide-stone-100 dark:divide-stone-800 max-h-48 overflow-y-auto">
                  {(availabilityCheck.items || availabilityCheck.materials || []).map((it: any) => {
                    const reqQty = it.required_quantity ?? it.required ?? 0;
                    const availQty = it.available_quantity ?? it.available ?? 0;
                    const sufficient = it.is_available ?? it.is_sufficient ?? false;
                    return (
                      <div key={it.material_id} className="p-2.5 flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-stone-200">{it.material_name}</div>
                          <div className="text-[11px] text-stone-400">
                            Req: {Number(reqQty).toLocaleString()} · Avail: {Number(availQty).toLocaleString()} {it.unit || ""}
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          sufficient ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                        }`}>
                          {sufficient ? "In Stock" : "Shortage"}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <Button onClick={() => setActiveModal(null)} variant="ghost" className="rounded-full text-xs">
                    Cancel
                  </Button>
                  <Button
                    onClick={handleReserve}
                    disabled={reserveLoading || !availabilityCheck.all_available}
                    variant="primary"
                    className="rounded-full text-xs px-5"
                  >
                    {reserveLoading ? "Reserving..." : "Reserve Materials"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Record Output Modal */}
      {activeModal === "record" && selectedOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl shadow-2xl max-w-md w-full p-6 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-stone-100">Record Production Output</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecord} className="space-y-4 text-xs">
              {recordError && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl">{recordError}</div>}

              <div>
                <Label htmlFor="actual-qty">Batch Produced Units</Label>
                <Input
                  id="actual-qty"
                  type="number"
                  min="1"
                  value={actualQty}
                  onChange={(e) => setActualQty(sanitizeNumberInput(e.target.value))}
                  className="mt-1 rounded-xl"
                  required
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Planned: {selectedOrder.planned_quantity} units
                  {Number(selectedOrder.actual_quantity) > 0
                    ? ` · Already logged: ${Number(selectedOrder.actual_quantity)} units`
                    : ""}
                </p>
              </div>

              <div>
                <Label htmlFor="record-shift">Production Shift</Label>
                <select
                  id="record-shift"
                  value={recordShiftLabel}
                  onChange={(e) => setRecordShiftLabel(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100 brand-focus cursor-pointer"
                >
                  <option value="Shift 1 (Morning)">Shift 1 (Morning 07:00 – 15:30)</option>
                  <option value="Shift 2 (Afternoon)">Shift 2 (Afternoon 15:00 – 23:30)</option>
                  <option value="Shift 3 (Night)">Shift 3 (Night 23:00 – 07:00)</option>
                  <option value="General Shift">General Shift (08:00 – 17:00)</option>
                </select>
              </div>

              <div>
                <Label>Batch Completion Mode</Label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRecordIsFinal(false)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      !recordIsFinal
                        ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 font-semibold"
                        : "border-stone-200 dark:border-stone-700 text-slate-600 dark:text-stone-300"
                    }`}
                  >
                    <div className="font-bold">Partial Shift Batch</div>
                    <div className="text-[10px] opacity-80 mt-0.5">Keep order In Progress</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecordIsFinal(true)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      recordIsFinal
                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold"
                        : "border-stone-200 dark:border-stone-700 text-slate-600 dark:text-stone-300"
                    }`}
                  >
                    <div className="font-bold">Final Batch</div>
                    <div className="text-[10px] opacity-80 mt-0.5">Complete Work Order</div>
                  </button>
                </div>
              </div>

              {recordIsFinal &&
                (Number(selectedOrder.actual_quantity) || 0) + (Number(actualQty) || 0) <
                  Number(selectedOrder.planned_quantity) && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={releaseUnusedMaterials}
                      onChange={(e) => setReleaseUnusedMaterials(e.target.checked)}
                      className="mt-0.5 rounded border-amber-400 cursor-pointer"
                    />
                    <span className="text-[11px] text-amber-950 dark:text-amber-200 leading-snug">
                      <strong>Return unused BOM materials to Available Stock</strong>
                      <span className="block text-amber-800 dark:text-amber-300/80 mt-0.5">
                        Output is below planned target. Check this to release unconsumed reserved stock instead of writing it off as floor consumption.
                      </span>
                    </span>
                  </label>
                )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                <Button type="button" onClick={() => setActiveModal(null)} variant="ghost" className="rounded-full text-xs">
                  Cancel
                </Button>
                <Button type="submit" disabled={recordLoading} variant="primary" className="rounded-full text-xs px-5">
                  {recordLoading ? "Saving..." : recordIsFinal ? "Complete & Send to QC" : "Log Shift Batch to QC"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Quality Inspection Modal */}
      {activeQualityModal === "inspect" && selectedInspectionRecord && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl shadow-2xl max-w-sm w-full p-6 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-stone-100">QC Gate Inspection</h3>
              <button onClick={() => setActiveQualityModal(null)} className="p-1 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs p-3 bg-stone-50 dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800">
              <p className="text-stone-500 dark:text-stone-400">Product: <strong className="text-slate-900 dark:text-stone-100">{selectedInspectionRecord.product_name}</strong></p>
              <p className="text-stone-500 dark:text-stone-400 mt-0.5">Total Produced: <strong className="text-slate-900 dark:text-stone-100">{selectedInspectionRecord.actual_quantity_produced} units</strong></p>
            </div>

            <form onSubmit={handleInspectSubmit} className="space-y-4 text-xs">
              {formError && <div className="p-3 bg-red-50 text-red-700 rounded-xl">{formError}</div>}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="pass-qty">Pass Qty</Label>
                  <Input
                    id="pass-qty"
                    type="number"
                    min="0"
                    value={passQty}
                    onChange={(e) => {
                      const sanitized = sanitizeNumberInput(e.target.value);
                      setPassQty(sanitized);
                      const total = Number(selectedInspectionRecord.actual_quantity_produced) || 0;
                      if (sanitized !== "") {
                        setFailQty(Math.max(0, total - Number(sanitized)));
                      }
                    }}
                    className="mt-1 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="fail-qty">Fail Qty</Label>
                  <Input
                    id="fail-qty"
                    type="number"
                    min="0"
                    value={failQty}
                    onChange={(e) => {
                      const sanitized = sanitizeNumberInput(e.target.value);
                      setFailQty(sanitized);
                      const total = Number(selectedInspectionRecord.actual_quantity_produced) || 0;
                      if (sanitized !== "") {
                        setPassQty(Math.max(0, total - Number(sanitized)));
                      }
                    }}
                    className="mt-1 rounded-xl"
                    required
                  />
                </div>
              </div>

              {Number(failQty) > 0 && (
                <div>
                  <Label htmlFor="defect-reason">Defect Reason Classification</Label>
                  <select
                    id="defect-reason"
                    required
                    value={defectReason}
                    onChange={(e) => setDefectReason(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100 brand-focus cursor-pointer"
                  >
                    <option value="">Select defect classification...</option>
                    <option value="Scratch/Cosmetic">Scratch / Cosmetic Defect</option>
                    <option value="Assembly Error">Assembly / Placement Error</option>
                    <option value="Material Failure">Material Fatigue / Solder Void</option>
                    <option value="Dimensional Out of Spec">Dimensional Out of Spec</option>
                    <option value="Other">Other Floor Anomaly</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                <Button type="button" onClick={() => setActiveQualityModal(null)} variant="ghost" className="rounded-full text-xs">
                  Cancel
                </Button>
                <Button type="submit" disabled={formLoading} variant="primary" className="rounded-full text-xs px-5">
                  {formLoading ? "Recording..." : "Release Batch"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Quality Details Modal */}
      {activeQualityModal === "details" && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl shadow-2xl max-w-md w-full p-6 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-stone-100">Inspection Digital Genealogy</h3>
              <button onClick={() => setActiveQualityModal(null)} className="p-1 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailsError && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl">{detailsError}</div>}
            
            {inspectionDetails ? (
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-stone-50 dark:bg-stone-900 rounded-xl space-y-1 border border-stone-200/80 dark:border-stone-800">
                  <p><strong className="text-slate-900 dark:text-stone-100">Product:</strong> {inspectionDetails.product_name}</p>
                  <p><strong className="text-slate-900 dark:text-stone-100">Inspector:</strong> {inspectionDetails.inspector_name}</p>
                  <p><strong className="text-slate-900 dark:text-stone-100">Date:</strong> {new Date(inspectionDetails.inspection_date).toLocaleString()}</p>
                  <p><strong className="text-slate-900 dark:text-stone-100">Digital Seal:</strong> <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">SHA256-AUTHENTICATED</span></p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 rounded-xl font-bold font-mono border border-emerald-200 dark:border-emerald-800/80">
                    {inspectionDetails.pass_quantity} Passed
                  </div>
                  <div className="p-2.5 bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 rounded-xl font-bold font-mono border border-red-200 dark:border-red-800/80">
                    {inspectionDetails.fail_quantity} Defective
                  </div>
                </div>
                {Number(inspectionDetails.fail_quantity) > 0 && (
                  <div className="p-3 bg-stone-50 dark:bg-stone-900 rounded-xl border border-stone-200/80 dark:border-stone-800 space-y-1">
                    <p>
                      <strong className="text-slate-900 dark:text-stone-100">Disposition:</strong>{" "}
                      <span className="font-semibold">{inspectionDetails.fail_disposition || "Pending"}</span>
                    </p>
                    {inspectionDetails.disposition_notes && (
                      <p className="text-slate-600 dark:text-stone-400">
                        <strong className="text-slate-900 dark:text-stone-100">Notes:</strong> {inspectionDetails.disposition_notes}
                      </p>
                    )}
                    {inspectionDetails.rework_prodo_id && (
                      <p className="font-mono text-[11px] text-blue-700 dark:text-blue-400">
                        Rework Work Order: {String(inspectionDetails.rework_prodo_id).toUpperCase()}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 animate-pulse">Loading genealogy stamp...</div>
            )}

            <div className="flex justify-end pt-2 border-t border-stone-100 dark:border-stone-800">
              <Button onClick={() => setActiveQualityModal(null)} variant="secondary" className="rounded-full text-xs">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 6. QC Failure Disposition Modal (Rework vs Scrap) */}
      {activeQualityModal === "dispose" && selectedDisposeInspection && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl shadow-2xl max-w-md w-full p-6 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-stone-100">Non-Conformance Disposition</h3>
              <button onClick={() => setActiveQualityModal(null)} className="p-1 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-red-50/70 dark:bg-red-950/30 rounded-xl border border-red-200 dark:border-red-800/70 text-xs">
              <span className="font-bold text-red-900 dark:text-red-200">
                {Number(selectedDisposeInspection.fail_quantity).toLocaleString()} defective units
              </span>{" "}
              <span className="text-red-800 dark:text-red-300">require disposition decision.</span>
            </div>

            <form onSubmit={handleDisposeSubmit} className="space-y-4 text-xs">
              {disposeError && <div className="p-3 bg-red-50 text-red-700 rounded-xl">{disposeError}</div>}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDispositionChoice("Rework")}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    dispositionChoice === "Rework"
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200"
                      : "border-stone-200 dark:border-stone-700 text-slate-600 dark:text-stone-300"
                  }`}
                >
                  <div className="font-bold">Rework</div>
                  <div className="text-[10px] opacity-80 mt-0.5">Spawn Rework Work Order for failed units</div>
                </button>
                <button
                  type="button"
                  onClick={() => setDispositionChoice("Scrap")}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    dispositionChoice === "Scrap"
                      ? "border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200"
                      : "border-stone-200 dark:border-stone-700 text-slate-600 dark:text-stone-300"
                  }`}
                >
                  <div className="font-bold">Scrap Write-Off</div>
                  <div className="text-[10px] opacity-80 mt-0.5">Quarantine &amp; write off non-recoverable units</div>
                </button>
              </div>

              <div>
                <Label htmlFor="disposition-notes">Engineering / MRB Notes (optional)</Label>
                <Input
                  id="disposition-notes"
                  type="text"
                  placeholder="e.g. Re-braze flare joint and pressure test at 4.2 MPa"
                  value={dispositionNotes}
                  onChange={(e) => setDispositionNotes(e.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                <Button type="button" onClick={() => setActiveQualityModal(null)} variant="ghost" className="rounded-full text-xs">
                  Cancel
                </Button>
                <Button type="submit" disabled={disposeLoading} variant="primary" className="rounded-full text-xs px-5">
                  {disposeLoading ? "Saving..." : `Confirm ${dispositionChoice}`}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Master BOM Template Editor Modal */}
      {showMasterBomModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#18181B] rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-stone-100">Product Master BOM Template</h3>
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  Define per-unit raw material recipes to auto-scale new Work Orders.
                </p>
              </div>
              <button onClick={() => setShowMasterBomModal(false)} className="p-1 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMasterBom} className="space-y-4 text-xs">
              {masterBomError && <div className="p-3 bg-red-50 text-red-700 rounded-xl border border-red-200">{masterBomError}</div>}
              {masterBomNotice && <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200">{masterBomNotice}</div>}

              <div>
                <Label htmlFor="master-bom-product">Product</Label>
                <select
                  id="master-bom-product"
                  value={masterBomProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setMasterBomProductId(pid);
                    setMasterBomNotice("");
                    if (pid) void loadMasterBomForEditor(pid);
                  }}
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100 brand-focus cursor-pointer"
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Per-Unit Material Recipe</Label>
                  <button
                    type="button"
                    onClick={() => setMasterBomRows((prev) => [...prev, { material_id: "", quantity_per_unit: "" }])}
                    className="text-xs font-semibold brand-text hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Material</span>
                  </button>
                </div>

                {masterBomLoading ? (
                  <div className="py-6 text-center text-slate-400 animate-pulse">Loading Master BOM...</div>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {masterBomRows.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <select
                          className="flex-1 px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-slate-900 dark:text-stone-100 cursor-pointer"
                          value={row.material_id}
                          onChange={(e) =>
                            setMasterBomRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, material_id: e.target.value } : r))
                            )
                          }
                        >
                          <option value="">Select material...</option>
                          {materials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.sku})
                            </option>
                          ))}
                        </select>
                        <Input
                          type="number"
                          min="0.0001"
                          step="0.01"
                          placeholder="Qty / unit"
                          value={row.quantity_per_unit}
                          onChange={(e) =>
                            setMasterBomRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, quantity_per_unit: sanitizeNumberInput(e.target.value) } : r
                              )
                            )
                          }
                          className="w-28 rounded-xl text-xs py-2"
                        />
                        {masterBomRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setMasterBomRows((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-2 text-stone-400 hover:text-red-600 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-stone-100 dark:border-stone-800">
                <Button type="button" onClick={() => setShowMasterBomModal(false)} variant="ghost" className="rounded-full text-xs">
                  Close
                </Button>
                <Button type="submit" variant="primary" disabled={masterBomSaving} className="rounded-full text-xs px-5">
                  {masterBomSaving ? "Saving..." : "Save Master BOM"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
export default Production;
