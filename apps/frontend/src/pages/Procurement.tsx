import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { getSuppliers, createSupplier, updateSupplier, getPRs, approvePR, getPOs, createPR, createPO, createGR } from "../api/procurement";
import { getMaterials } from "../api/inventory";
import { useAuthStore } from "../store/useAuthStore";
import { usePermissionsStore } from "../store/usePermissionsStore";
import { PageHeader, Card, Table, Th, Td, Button, Badge, Input, Label, STICKY_ACTION_TH, STICKY_ACTION_TD } from "../components/ui";
import { SegmentedStrip } from "../components/Charts";
import { sanitizeNumberInput } from "../utils/number";
import { Plus, Trash2, X, Edit, Search } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Material {
  id: string;
  sku: string;
  name: string;
  unit: string;
}

interface PRItem {
  material_id: string;
  quantity: string; // kept as string while editing; converted to number on submit
}

// ─── Component ───────────────────────────────────────────────────────────────

export function Procurement() {
  const { user } = useAuthStore();
  const { canAccess, canEdit } = usePermissionsStore();
  const canAccessModule = canAccess(user?.role, "Procurement & POs");
  const canEditModule = canEdit(user?.role, "Procurement & POs");
  const canCreatePR = canEditModule && Boolean(!user || ["Superuser", "Purchasing"].includes(user.role));
  const canCreatePO = canEditModule && Boolean(!user || ["Superuser", "Purchasing"].includes(user.role));
  const canManageSuppliers = canEditModule && Boolean(!user || ["Superuser", "Purchasing"].includes(user.role));
  const canReceiveGoods = canAccessModule && Boolean(!user || ["Superuser", "Warehouse"].includes(user.role));
  const canApprovePR = canEditModule && Boolean(!user || ["Superuser", "Manager"].includes(user.role));

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab: "PR" | "PO" | "Supplier" =
    tabParam === "po" ? "PO" : tabParam === "suppliers" ? "Supplier" : "PR";

  const setActiveTab = (tab: "PR" | "PO" | "Supplier") => {
    const next = new URLSearchParams(searchParams);
    if (tab === "PR") next.delete("tab");
    else next.set("tab", tab === "PO" ? "po" : "suppliers");
    setSearchParams(next, { replace: true });
  };
  const [prFilter, setPrFilter] = useState<"all" | "action" | "Pending" | "Approved">("all");
  const [poFilter, setPoFilter] = useState<"all" | "action" | "Completed">("all");

  const [prs, setPrs] = useState<any[]>([]);
  const [pos, setPos] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [refresh, setRefresh] = useState(0);

  // ── Create PR modal state ──
  const [showCreatePR, setShowCreatePR] = useState(false);
  const [prItems, setPrItems] = useState<PRItem[]>([{ material_id: "", quantity: "" }]);
  const [prFormError, setPrFormError] = useState("");
  const [prSubmitting, setPrSubmitting] = useState(false);

  // ── Create PO modal state ──
  const [showCreatePO, setShowCreatePO] = useState(false);
  const [selectedPR, setSelectedPR] = useState<any>(null);
  const [poSupplierId, setPoSupplierId] = useState("");
  const [poItems, setPoItems] = useState<Array<{ material_id: string; material_name: string; unit: string; quantity: number; unit_price: string }>>([]);
  const [poFormError, setPoFormError] = useState("");
  const [poSubmitting, setPoSubmitting] = useState(false);

  // ── Receive Goods modal state ──
  const [showReceivePO, setShowReceivePO] = useState(false);
  const [selectedPO, setSelectedPO] = useState<any>(null);
  const [grItems, setGrItems] = useState<Array<{ po_item_id: string; material_name: string; unit: string; ordered_quantity: number; already_received: number; remaining_quantity: number; received_quantity: string }>>([]);
  const [grFormError, setGrFormError] = useState("");
  const [grSubmitting, setGrSubmitting] = useState(false);

  // ── Supplier management state ──
  const [supplierSearch, setSupplierSearch] = useState("");
  const [showInactiveSuppliers, setShowInactiveSuppliers] = useState(false);
  const [suppliersLoading, setSuppliersLoading] = useState(false);
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [supplierFormData, setSupplierFormData] = useState({ name: "", contact_info: "", is_active: true });
  const [supplierFormError, setSupplierFormError] = useState("");
  const [supplierSubmitting, setSupplierSubmitting] = useState(false);
  const [togglingSupplierId, setTogglingSupplierId] = useState<string | null>(null);

  // ── Fetch material catalog once ──
  useEffect(() => {
    getMaterials()
      .then((data: Material[]) => setMaterials(data))
      .catch(() => {});
  }, []);

  // ── Fetch PR & PO lists on mount/refresh ──
  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      setLoading(true);
      setError("");
      setActionError("");
      try {
        const [prRes, poRes] = await Promise.allSettled([getPRs(), getPOs()]);
        if (!active) return;
        if (prRes.status === "fulfilled") setPrs(Array.isArray(prRes.value) ? prRes.value : []);
        if (poRes.status === "fulfilled") setPos(Array.isArray(poRes.value) ? poRes.value : []);
        if (prRes.status === "rejected" && poRes.status === "rejected") {
          const reason: any = prRes.reason || poRes.reason;
          setError(
            reason?.userMessage ||
              reason?.response?.data?.error ||
              "Failed to load procurement data. Please verify backend connectivity."
          );
        }
      } catch (err: any) {
        console.warn("Procurement data notice:", err);
      }
      if (active) setLoading(false);
    };
    void fetchData();
    return () => {
      active = false;
    };
  }, [refresh]);

  // ── Fetch Suppliers independently so Show Inactive toggles without full-page loading flicker ──
  useEffect(() => {
    let active = true;
    const fetchSuppliers = async () => {
      setSuppliersLoading(true);
      try {
        const data = await getSuppliers(showInactiveSuppliers);
        if (active) setSuppliers(Array.isArray(data) ? data : []);
      } catch (err: any) {
        if (active) {
          console.warn("Supplier fetch notice:", err);
        }
      } finally {
        if (active) setSuppliersLoading(false);
      }
    };
    void fetchSuppliers();
    return () => {
      active = false;
    };
  }, [refresh, showInactiveSuppliers]);

  const handleApprovePR = async (id: string, status: "Approved" | "Rejected") => {
    if (!canApprovePR) return;
    setActionError("");
    try {
      await approvePR(id, status);
      setRefresh(r => r + 1);
    } catch (err: any) {
      setActionError(err.response?.data?.error || "Action restricted for your current role.");
    }
  };

  // ── PR form helpers ──────────────────────────────────────────────────────

  const openCreatePR = useCallback(() => {
    if (!canCreatePR) return;
    setPrItems([{ material_id: "", quantity: "" }]);
    setPrFormError("");
    setShowCreatePR(true);
  }, [canCreatePR]);

  const closeCreatePR = useCallback(() => {
    setShowCreatePR(false);
  }, []);

  const updatePrItem = (index: number, field: keyof PRItem, value: string) => {
    setPrItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const addPrItem = () => {
    setPrItems(prev => [...prev, { material_id: "", quantity: "" }]);
  };

  const removePrItem = (index: number) => {
    setPrItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleCreatePR = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrFormError("");

    // Client-side validation
    for (let i = 0; i < prItems.length; i++) {
      const item = prItems[i];
      if (!item.material_id) {
        setPrFormError(`Row ${i + 1}: please select a material.`);
        return;
      }
      const qty = Number(item.quantity);
      if (!item.quantity || isNaN(qty) || qty <= 0) {
        setPrFormError(`Row ${i + 1}: quantity must be a positive number.`);
        return;
      }
    }

    // Duplicate material check
    const ids = prItems.map(it => it.material_id);
    if (new Set(ids).size !== ids.length) {
      setPrFormError("Each material may only appear once per request. Remove the duplicate.");
      return;
    }

    setPrSubmitting(true);
    try {
      await createPR({
        items: prItems.map(it => ({
          material_id: it.material_id,
          quantity: Number(it.quantity),
        })),
      });
      closeCreatePR();
      // Switch to PR tab and refresh the list
      setActiveTab("PR");
      setRefresh(r => r + 1);
    } catch (err: any) {
      setPrFormError(
        err.response?.data?.error || "Failed to create purchase request. Please try again."
      );
    }
    setPrSubmitting(false);
  };

  // ── PO form helpers ──────────────────────────────────────────────────────
  const openCreatePO = (pr: any) => {
    if (!canCreatePO) return;
    setSelectedPR(pr);
    setPoSupplierId(suppliers.find(s => s.is_active)?.id || "");
    setPoItems(
      (pr.items || []).map((it: any) => {
        const matchedMat = materials.find(
          m => m.id === it.material_id || (it.material_name && m.name.toLowerCase() === it.material_name.toLowerCase())
        );
        return {
          material_id: it.material_id || matchedMat?.id || "",
          material_name: it.material_name || matchedMat?.name || "Unknown Material",
          unit: it.unit || matchedMat?.unit || "pcs",
          quantity: Number(it.quantity),
          unit_price: "10.00",
        };
      })
    );
    setPoFormError("");
    setShowCreatePO(true);
  };

  const handleCreatePOSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPoFormError("");

    if (!poSupplierId) {
      setPoFormError("Please select a supplier.");
      return;
    }

    for (let i = 0; i < poItems.length; i++) {
      if (!poItems[i].material_id) {
        setPoFormError(`Item ${poItems[i].material_name || i + 1}: Material ID is missing. Please reload.`);
        return;
      }
      const price = Number(poItems[i].unit_price);
      if (isNaN(price) || price <= 0) {
        setPoFormError(`Item ${poItems[i].material_name}: unit price must be greater than zero.`);
        return;
      }
    }

    setPoSubmitting(true);
    try {
      await createPO({
        pr_id: selectedPR.id,
        supplier_id: poSupplierId,
        items: poItems.map(it => ({
          material_id: it.material_id,
          quantity: it.quantity,
          unit_price: Number(it.unit_price),
        })),
      });
      setShowCreatePO(false);
      setActiveTab("PO");
      setRefresh(r => r + 1);
    } catch (err: any) {
      const details = err.response?.data?.details;
      let errorMsg = err.response?.data?.error || "Failed to create Purchase Order.";
      if (Array.isArray(details) && details.length > 0) {
        const detailStr = details.map((d: any) => `${d.path?.join(".") || "field"}: ${d.message}`).join(", ");
        errorMsg += ` (${detailStr})`;
      }
      setPoFormError(errorMsg);
    }
    setPoSubmitting(false);
  };

  // ── Goods Receipt form helpers ───────────────────────────────────────────
  const openReceivePO = (po: any) => {
    if (!canReceiveGoods) return;
    setSelectedPO(po);
    setGrItems(
      (po.items || [])
        .map((it: any) => {
          const ordered = Number(it.quantity);
          const alreadyReceived = Number(it.received_quantity || 0);
          const remaining =
            it.remaining_quantity !== undefined
              ? Number(it.remaining_quantity)
              : Math.max(0, Math.round((ordered - alreadyReceived) * 10000) / 10000);
          return {
            po_item_id: it.po_item_id,
            material_name: it.material_name,
            unit: it.unit,
            ordered_quantity: ordered,
            already_received: alreadyReceived,
            remaining_quantity: remaining,
            received_quantity: String(remaining),
          };
        })
        .filter((it: any) => it.remaining_quantity > 0)
    );
    setGrFormError("");
    setShowReceivePO(true);
  };

  const handleReceivePOSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrFormError("");

    const payloadItems: Array<{ po_item_id: string; received_quantity: number }> = [];

    for (let i = 0; i < grItems.length; i++) {
      const it = grItems[i];
      const rawVal = String(it.received_quantity).replace(",", ".").trim();
      const received = rawVal === "" ? 0 : Number(rawVal);
      if (isNaN(received) || received < 0) {
        setGrFormError(`Item ${it.material_name}: received quantity must be zero or a positive number.`);
        return;
      }
      if (received > it.remaining_quantity) {
        setGrFormError(`Item ${it.material_name}: received quantity (${received}) cannot exceed remaining quantity (${it.remaining_quantity}).`);
        return;
      }
      if (received > 0) {
        payloadItems.push({
          po_item_id: it.po_item_id,
          received_quantity: received,
        });
      }
    }

    if (payloadItems.length === 0) {
      setGrFormError("Enter a positive received quantity for at least one item.");
      return;
    }

    setGrSubmitting(true);
    try {
      await createGR({
        po_id: selectedPO.id,
        items: payloadItems,
      });
      setShowReceivePO(false);
      setRefresh(r => r + 1);
    } catch (err: any) {
      const details = err.response?.data?.details;
      let errorMsg = err.response?.data?.error || "Failed to record Goods Receipt.";
      if (Array.isArray(details) && details.length > 0) {
        const detailStr = details.map((d: any) => `${d.path?.join(".") || "field"}: ${d.message}`).join(", ");
        errorMsg += ` (${detailStr})`;
      } else if (typeof details === "string" && details !== errorMsg) {
        errorMsg += ` (${details})`;
      }
      setGrFormError(errorMsg);
    }
    setGrSubmitting(false);
  };

  // ── Supplier management helpers ─────────────────────────────────────────
  const handleToggleShowInactiveSuppliers = (checked: boolean) => {
    setActionError("");
    setShowInactiveSuppliers(checked);
  };

  const openSupplierForm = (supplier?: any) => {
    if (!canManageSuppliers) return;
    if (supplier) {
      setEditingSupplierId(supplier.id);
      setSupplierFormData({
        name: supplier.name || "",
        contact_info: supplier.contact_info || "",
        is_active: supplier.is_active !== false,
      });
    } else {
      setEditingSupplierId(null);
      setSupplierFormData({ name: "", contact_info: "", is_active: true });
    }
    setSupplierFormError("");
    setShowSupplierForm(true);
  };

  const closeSupplierForm = () => {
    setShowSupplierForm(false);
    setEditingSupplierId(null);
    setSupplierFormError("");
  };

  const handleSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSuppliers) return;

    const cleanName = supplierFormData.name.trim();
    const cleanContact = supplierFormData.contact_info.trim();
    if (!cleanName) {
      setSupplierFormError("Supplier name is required.");
      return;
    }

    setSupplierSubmitting(true);
    setSupplierFormError("");
    try {
      const payload = {
        name: cleanName,
        contact_info: cleanContact,
        is_active: supplierFormData.is_active,
      };
      if (editingSupplierId) {
        await updateSupplier(editingSupplierId, payload);
      } else {
        await createSupplier(payload);
      }
      closeSupplierForm();
      setRefresh(r => r + 1);
    } catch (err: any) {
      const details = err.response?.data?.details;
      let errorMsg = err.response?.data?.error || err.message || "Failed to save supplier.";
      if (Array.isArray(details) && details.length > 0) {
        const detailStr = details.map((d: any) => `${d.path?.join(".") || "field"}: ${d.message}`).join(", ");
        errorMsg += ` (${detailStr})`;
      }
      setSupplierFormError(errorMsg);
    } finally {
      setSupplierSubmitting(false);
    }
  };

  const handleToggleSupplierActive = async (supplier: any) => {
    if (!canManageSuppliers) return;
    setActionError("");
    setTogglingSupplierId(supplier.id);
    try {
      await updateSupplier(supplier.id, { is_active: !supplier.is_active });
      setRefresh(r => r + 1);
    } catch (err: any) {
      setActionError(err.response?.data?.error || err.message || "Failed to update supplier status.");
    } finally {
      setTogglingSupplierId(null);
    }
  };

  // ── Status badges ────────────────────────────────────────────────────────

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Approved":  return <Badge variant="success">Approved</Badge>;
      case "Pending":   return <Badge variant="warning">Pending</Badge>;
      case "Rejected":  return <Badge variant="error">Rejected</Badge>;
      case "Fulfilled": return <Badge variant="info">Fulfilled</Badge>;
      case "Issued":             return <Badge variant="warning">Issued</Badge>;
      case "Partially_Received": return <Badge variant="info">Partially Received</Badge>;
      case "Completed":          return <Badge variant="success">Completed</Badge>;
      default:          return <Badge variant="default">{status}</Badge>;
    }
  };

  const pendingPrCount = prs.filter((pr) => pr.status === "Pending").length;
  const approvedPrCount = prs.filter((pr) => pr.status === "Approved").length;
  const openPrCount = pendingPrCount + approvedPrCount;
  const openPoCount = pos.filter(
    (po) => po.status === "Issued" || po.status === "Partially_Received"
  ).length;
  const completedPoCount = pos.filter((po) => po.status === "Completed").length;

  const filteredPrs = prs.filter((pr) => {
    if (prFilter === "action") return pr.status === "Pending" || pr.status === "Approved";
    if (prFilter === "Pending" || prFilter === "Approved") return pr.status === prFilter;
    return true;
  });

  const filteredPos = pos.filter((po) => {
    if (poFilter === "action") return po.status === "Issued" || po.status === "Partially_Received";
    if (poFilter === "Completed") return po.status === "Completed";
    return true;
  });

  const filteredSuppliers = suppliers.filter((sup) => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (sup.name || "").toLowerCase().includes(q) ||
      (sup.contact_info || "").toLowerCase().includes(q)
    );
  });

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Page Header with Create PR action */}
      <PageHeader
        title="Procurement Management"
        description="Manage purchase requests, purchase orders, and supplier information."
        action={
          activeTab === "PR" ? (
            canCreatePR ? (
              <Button 
                variant="primary"
                onClick={openCreatePR} 
                className="gap-1.5 text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>New PR</span>
              </Button>
            ) : (
              <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border border-stone-200/80 dark:border-stone-700 shadow-2xs">
                Read-Only ({user?.role || "Staff"})
              </span>
            )
          ) : activeTab === "Supplier" ? (
            canManageSuppliers ? (
              <Button
                variant="primary"
                onClick={() => openSupplierForm()}
                className="gap-1.5 text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>New Supplier</span>
              </Button>
            ) : (
              <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border border-stone-200/80 dark:border-stone-700 shadow-2xs">
                Read-Only ({user?.role || "Staff"})
              </span>
            )
          ) : null
        }
      />

      {/* Sub-Navigation Pill Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 w-fit shadow-2xs">
          {[
            { id: "PR" as const, label: "Purchase Requests", count: openPrCount },
            { id: "PO" as const, label: "Purchase Orders", count: openPoCount },
            { id: "Supplier" as const, label: "Suppliers", count: 0 },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "brand-bg shadow-xs font-bold"
                  : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span
                  aria-label={`${tab.label} notifications: ${tab.count}`}
                  className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${
                    activeTab === tab.id ? "brand-chip" : "brand-bg shadow-2xs"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
        {(openPrCount > 0 || openPoCount > 0) && (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-stone-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 px-3 py-1.5 rounded-full">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>
              Needs attention:{" "}
              <strong className="font-semibold text-slate-900 dark:text-white">
                {openPrCount} PR
              </strong>{" "}
              &middot;{" "}
              <strong className="font-semibold text-slate-900 dark:text-white">
                {openPoCount} PO
              </strong>
            </span>
          </div>
        )}
      </div>

      {loading && <div className="p-8 text-slate-500 animate-pulse">Loading procurement data...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 text-sm border-l-4 border-red-500">{error}</div>}
      {actionError && (
        <div role="alert" aria-live="assertive" className="p-4 bg-red-50 text-red-700 text-sm border-l-4 border-red-500 flex items-start justify-between">
          <span>{actionError}</span>
          <button onClick={() => setActionError("")} className="ml-4 text-red-500 hover:text-red-800 font-bold leading-none shrink-0" aria-label="Dismiss error">×</button>
        </div>
      )}

      {/* PR table */}
      {!loading && !error && activeTab === "PR" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 w-fit">
            {[
              { id: "all" as const, label: "All", count: prs.length },
              { id: "action" as const, label: "Needs action", count: openPrCount },
              { id: "Pending" as const, label: "Pending approval", count: pendingPrCount },
              { id: "Approved" as const, label: "Ready for PO", count: approvedPrCount },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setPrFilter(pill.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  prFilter === pill.id
                    ? "bg-slate-900 dark:bg-stone-800 text-white shadow-2xs font-bold"
                    : "text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>{pill.label}</span>
                <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${
                  prFilter === pill.id
                    ? "bg-white/20 text-white"
                    : pill.id === "action" && pill.count > 0
                      ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                      : "bg-stone-200/80 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                }`}>
                  {pill.count}
                </span>
              </button>
            ))}
          </div>

          {prs.length > 0 && (
            <SegmentedStrip
              title="Requisition Funnel Breakdown"
              totalLabel="PRs"
              segments={[
                { label: "Pending", value: pendingPrCount, color: "#F59E0B" },
                { label: "Approved", value: approvedPrCount, color: "#2563EB" },
                { label: "Fulfilled", value: prs.filter((p) => p.status === "Fulfilled").length, color: "#059669" },
                { label: "Rejected", value: prs.filter((p) => p.status === "Rejected").length, color: "#E11D48" },
              ]}
            />
          )}

          <Card>
            <Table>
              <thead>
                <tr>
                  <Th>PR ID</Th>
                  <Th>Date</Th>
                  <Th>Requester</Th>
                  <Th>Items</Th>
                  <Th>Status</Th>
                  <Th className={`text-center ${STICKY_ACTION_TH}`}>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {filteredPrs.length === 0 ? (
                  <tr><Td colSpan={6} className="text-center py-8 text-slate-500 dark:text-stone-400 italic">No Purchase Requests found.</Td></tr>
                ) : filteredPrs.map(pr => {
                  const prActionHint =
                    pr.status === "Pending"
                      ? "Needs approval"
                      : pr.status === "Approved"
                        ? "Ready for PO"
                        : null;
                  return (
                  <tr
                    key={pr.id}
                    className={`transition-colors ${
                      prActionHint
                        ? "bg-amber-50/40 dark:bg-amber-950/15 hover:bg-amber-50/70 dark:hover:bg-amber-950/25"
                        : "hover:bg-stone-50/80 dark:hover:bg-stone-800/40"
                    }`}
                  >
                    <Td className="font-mono text-xs text-slate-500 dark:text-stone-400 font-medium whitespace-nowrap">{pr.id.substring(0, 8)}…</Td>
                    <Td className="text-slate-700 dark:text-stone-300 whitespace-nowrap">{new Date(pr.request_date).toLocaleDateString()}</Td>
                    <Td className="font-medium text-slate-900 dark:text-stone-100 min-w-[120px]">{pr.requester_name}</Td>
                    <Td className="text-xs text-slate-600 dark:text-stone-400 min-w-[180px] max-w-[340px]">
                      {pr.items && pr.items.length > 0 ? (
                        <ul className="list-disc pl-3 space-y-0.5 max-h-32 overflow-y-auto">
                          {pr.items.map((it: any, idx: number) => (
                            <li key={idx}>
                              <span className="font-medium text-slate-700 dark:text-stone-200">{it.material_name}</span>
                              <span className="text-slate-400 dark:text-stone-500 ml-1 whitespace-nowrap">({it.quantity} {it.unit})</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "-"
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        {getStatusBadge(pr.status)}
                        {prActionHint && (
                          <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            {prActionHint}
                          </span>
                        )}
                      </div>
                    </Td>
                    <Td className={`text-center ${STICKY_ACTION_TD}`}>
                      {pr.status === "Pending" && canApprovePR && (
                        <div className="flex items-center justify-center gap-2">
                          <Button onClick={() => handleApprovePR(pr.id, "Approved")} variant="success" className="py-1 px-3 text-xs">Approve</Button>
                          <Button onClick={() => handleApprovePR(pr.id, "Rejected")} variant="danger" className="py-1 px-3 text-xs">Reject</Button>
                        </div>
                      )}
                      {pr.status === "Approved" && canCreatePO && (
                        <div className="flex items-center justify-center">
                          <Button onClick={() => openCreatePO(pr)} variant="primary" className="py-1 px-3 text-xs">
                            Create PO
                          </Button>
                        </div>
                      )}
                    </Td>
                  </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </div>
      )}

      {/* PO table */}
      {!loading && !error && activeTab === "PO" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 w-fit">
            {[
              { id: "all" as const, label: "All", count: pos.length },
              { id: "action" as const, label: "Needs receiving", count: openPoCount },
              { id: "Completed" as const, label: "Completed", count: completedPoCount },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setPoFilter(pill.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  poFilter === pill.id
                    ? "bg-slate-900 dark:bg-stone-800 text-white shadow-2xs font-bold"
                    : "text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>{pill.label}</span>
                <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${
                  poFilter === pill.id
                    ? "bg-white/20 text-white"
                    : pill.id === "action" && pill.count > 0
                      ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                      : "bg-stone-200/80 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                }`}>
                  {pill.count}
                </span>
              </button>
            ))}
          </div>

          {pos.length > 0 && (
            <SegmentedStrip
              title="Purchase Order Receiving Progress"
              totalLabel="POs"
              segments={[
                { label: "Issued", value: pos.filter((p) => p.status === "Issued").length, color: "#F59E0B" },
                { label: "Partially Received", value: pos.filter((p) => p.status === "Partially_Received").length, color: "#2563EB" },
                { label: "Completed", value: completedPoCount, color: "#059669" },
              ]}
            />
          )}

          <Card>
            <Table>
              <thead>
                <tr>
                  <Th>PO ID</Th>
                  <Th>Issue Date</Th>
                  <Th>Supplier</Th>
                  <Th>Items</Th>
                  <Th>Status</Th>
                  <Th className={`text-center ${STICKY_ACTION_TH}`}>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {filteredPos.length === 0 ? (
                  <tr><Td colSpan={6} className="text-center py-8 text-slate-500 dark:text-stone-400 italic">No Purchase Orders found.</Td></tr>
                ) : filteredPos.map(po => {
                  const poActionHint =
                    po.status === "Issued"
                      ? "Awaiting receipt"
                      : po.status === "Partially_Received"
                        ? "Remaining delivery"
                        : null;
                  return (
                  <tr
                    key={po.id}
                    className={`transition-colors ${
                      poActionHint
                        ? "bg-amber-50/40 dark:bg-amber-950/15 hover:bg-amber-50/70 dark:hover:bg-amber-950/25"
                        : "hover:bg-stone-50/80 dark:hover:bg-stone-800/40"
                    }`}
                  >
                    <Td className="font-mono text-xs text-slate-500 dark:text-stone-400 font-medium whitespace-nowrap">{po.id.substring(0, 8)}…</Td>
                    <Td className="text-slate-700 dark:text-stone-300 whitespace-nowrap">{new Date(po.issue_date).toLocaleDateString()}</Td>
                    <Td className="font-medium text-slate-900 dark:text-stone-100 min-w-[140px] max-w-[220px]">{po.supplier_name}</Td>
                    <Td className="text-xs text-slate-600 dark:text-stone-400 min-w-[180px] max-w-[340px]">
                      {po.items && po.items.length > 0 ? (
                        <ul className="list-disc pl-3 space-y-0.5 max-h-32 overflow-y-auto">
                          {po.items.map((it: any, idx: number) => (
                            <li key={idx}>
                              <span className="font-medium text-slate-700 dark:text-stone-200">{it.material_name}</span>
                              <span className="text-slate-400 dark:text-stone-500 ml-1 whitespace-nowrap">
                                ({it.quantity} {it.unit} @ ${it.unit_price}
                                {Number(it.received_quantity) > 0 ? ` · rcvd ${it.received_quantity}/${it.quantity}` : ""})
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "-"
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        {getStatusBadge(po.status)}
                        {poActionHint && (
                          <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            {poActionHint}
                          </span>
                        )}
                      </div>
                    </Td>
                    <Td className={`text-center ${STICKY_ACTION_TD}`}>
                      {(po.status === "Issued" || po.status === "Partially_Received") && canReceiveGoods && (
                        <Button onClick={() => openReceivePO(po)} variant="secondary" className="py-1 px-3 text-xs">
                          {po.status === "Partially_Received" ? "Receive Remaining" : "Receive Goods"}
                        </Button>
                      )}
                    </Td>
                  </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </div>
      )}

      {/* Suppliers table */}
      {!loading && !error && activeTab === "Supplier" && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-stone-100 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="relative w-full max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by supplier name or contact info..."
                aria-label="Search suppliers"
                className="w-full pl-9 pr-4 py-2 rounded-full border border-stone-200/80 dark:border-stone-700 bg-white dark:bg-stone-900/90 text-xs text-slate-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 brand-focus transition-all"
                value={supplierSearch}
                onChange={e => setSupplierSearch(e.target.value)}
              />
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                id="toggle-inactive-suppliers"
                className="w-4 h-4 rounded-sm border-slate-300 dark:border-stone-700 brand-control cursor-pointer"
                checked={showInactiveSuppliers}
                onChange={e => handleToggleShowInactiveSuppliers(e.target.checked)}
              />
              <label htmlFor="toggle-inactive-suppliers" className="ml-2 text-xs font-medium text-slate-700 dark:text-stone-300 cursor-pointer">
                Show Inactive
              </label>
            </div>
          </div>

          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Contact Info</Th>
                <Th>Status</Th>
                {canManageSuppliers && <Th className={`text-center ${STICKY_ACTION_TH}`}>Actions</Th>}
              </tr>
            </thead>
            <tbody>
              {suppliersLoading ? (
                <tr>
                  <Td colSpan={canManageSuppliers ? 4 : 3} className="text-center py-8 text-slate-500 dark:text-stone-400 animate-pulse">
                    Loading suppliers...
                  </Td>
                </tr>
              ) : filteredSuppliers.length === 0 ? (
                <tr>
                  <Td colSpan={canManageSuppliers ? 4 : 3} className="text-center py-8 text-slate-500 dark:text-stone-400 italic">
                    {supplierSearch.trim() ? "No suppliers match your search." : "No suppliers found."}
                  </Td>
                </tr>
              ) : filteredSuppliers.map(sup => (
                <tr key={sup.id} className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors">
                  <Td className="font-medium text-slate-900 dark:text-stone-100">{sup.name}</Td>
                  <Td className="text-slate-600 dark:text-stone-300">
                    {sup.contact_info ? sup.contact_info : <span className="text-xs text-stone-400 dark:text-stone-500 italic">—</span>}
                  </Td>
                  <Td className="whitespace-nowrap">
                    <Badge variant={sup.is_active ? "success" : "default"}>{sup.is_active ? "Active" : "Inactive"}</Badge>
                  </Td>
                  {canManageSuppliers && (
                    <Td className={`text-center ${STICKY_ACTION_TD}`}>
                      <div className="flex items-center justify-center gap-2">
                        <Button
                          type="button"
                          onClick={() => openSupplierForm(sup)}
                          variant="secondary"
                          className="py-1 px-3 text-xs gap-1"
                          aria-label={`Edit ${sup.name}`}
                          title="Edit Supplier"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          type="button"
                          onClick={() => handleToggleSupplierActive(sup)}
                          variant="ghost"
                          disabled={togglingSupplierId === sup.id}
                          className={`py-1 px-2.5 text-xs ${
                            sup.is_active
                              ? "text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                              : "text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          }`}
                          aria-label={`${sup.is_active ? "Deactivate" : "Activate"} ${sup.name}`}
                        >
                          {togglingSupplierId === sup.id
                            ? "Updating…"
                            : sup.is_active
                              ? "Deactivate"
                              : "Activate"}
                        </Button>
                      </div>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {/* ── Create Purchase Request Modal ──────────────────────────────────── */}
      {showCreatePR && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] shadow-2xl w-full max-w-xl flex flex-col border border-slate-200 dark:border-stone-800 rounded-2xl max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150">

            {/* Modal header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 shrink-0">
              <h3 className="font-semibold text-slate-900 dark:text-stone-100 tracking-tight text-base">New Purchase Request</h3>
              <button
                onClick={closeCreatePR}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-stone-200 p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="p-6 overflow-y-auto flex-1">
              <p className="text-sm text-slate-500 dark:text-stone-400 mb-5 leading-relaxed">
                Add the materials you need to request. Each item requires a material and a positive quantity.
                The request will be submitted with <strong className="text-slate-800 dark:text-stone-200 font-semibold">Pending</strong> status for manager approval.
              </p>

              <form id="create-pr-form" onSubmit={handleCreatePR} className="space-y-4">
                {/* Column headers */}
                <div className="grid grid-cols-[1fr_120px_32px] gap-3 items-center">
                  <span className="text-xs font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wider">Material</span>
                  <span className="text-xs font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wider">Quantity</span>
                  <span />
                </div>

                {prItems.map((item, index) => {
                  const selectedIds = prItems.map(it => it.material_id).filter((_, i) => i !== index);
                  return (
                    <div key={index} className="grid grid-cols-[1fr_120px_32px] gap-3 items-start">
                      {/* Material select */}
                      <div>
                        <label htmlFor={`pr-material-${index}`} className="sr-only">Material {index + 1}</label>
                        <select
                          id={`pr-material-${index}`}
                          required
                          value={item.material_id}
                          onChange={e => updatePrItem(index, "material_id", e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm text-slate-900 dark:text-stone-100 rounded-xl focus:outline-none brand-focus transition-shadow cursor-pointer"
                        >
                          <option value="">Select material…</option>
                          {materials.map(m => (
                            <option
                              key={m.id}
                              value={m.id}
                              disabled={selectedIds.includes(m.id)}
                            >
                              {m.name} ({m.sku}) — {m.unit}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Quantity input */}
                      <div>
                        <label htmlFor={`pr-qty-${index}`} className="sr-only">Quantity for item {index + 1}</label>
                        <Input
                          id={`pr-qty-${index}`}
                          type="number"
                          min="0.001"
                          step="any"
                          required
                          placeholder="0"
                          value={item.quantity}
                          onChange={e => updatePrItem(index, "quantity", sanitizeNumberInput(e.target.value))}
                          className="rounded-xl"
                        />
                      </div>

                      {/* Remove row button */}
                      <button
                        type="button"
                        onClick={() => removePrItem(index)}
                        disabled={prItems.length === 1}
                        className="mt-1 p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        aria-label={`Remove item ${index + 1}`}
                        title="Remove row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}

                {/* Add row */}
                <button
                  type="button"
                  onClick={addPrItem}
                  className="inline-flex items-center gap-1.5 text-sm brand-text hover:underline font-semibold transition-colors mt-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add material
                </button>
              </form>
            </div>

            {/* Modal footer */}
            <div className="p-5 border-t border-slate-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 space-y-3 shrink-0">
              {prFormError && (
                <div role="alert" aria-live="assertive" className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm border-l-4 border-red-500 rounded-r-xl">
                  {prFormError}
                </div>
              )}
              <div className="flex justify-end space-x-3">
                <Button onClick={closeCreatePR} variant="ghost" type="button">Cancel</Button>
                <Button
                  form="create-pr-form"
                  type="submit"
                  variant="primary"
                  disabled={prSubmitting}
                >
                  {prSubmitting ? "Submitting…" : "Submit Request"}
                </Button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ── Create Purchase Order Modal ──────────────────────────────────── */}
      {showCreatePO && selectedPR && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] shadow-2xl w-full max-w-2xl flex flex-col border border-slate-200 dark:border-stone-800 rounded-2xl max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 shrink-0">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-stone-100 tracking-tight text-base">Create Purchase Order</h3>
                <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 font-mono">Originating from PR #{selectedPR.id.slice(0, 8)}</p>
              </div>
              <button
                onClick={() => setShowCreatePO(false)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-stone-200 p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              <div>
                <label htmlFor="po-supplier-select" className="block text-xs font-bold text-slate-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Supplier <span className="text-red-500">*</span>
                </label>
                <select
                  id="po-supplier-select"
                  value={poSupplierId}
                  onChange={e => setPoSupplierId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm text-slate-900 dark:text-stone-100 rounded-xl focus:outline-none brand-focus transition-shadow cursor-pointer"
                  required
                >
                  <option value="">Select a supplier…</option>
                  {suppliers.map(sup => (
                    <option key={sup.id} value={sup.id} disabled={!sup.is_active}>
                      {sup.name} {!sup.is_active ? "(Inactive)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-stone-300 uppercase tracking-wider mb-2">
                  Line Items & Unit Prices
                </label>
                <div className="border border-slate-200 dark:border-stone-800 rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-stone-900/80 border-b border-slate-200 dark:border-stone-800 text-xs font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wider">
                        <th className="py-2.5 px-3">Material</th>
                        <th className="py-2.5 px-3 text-right">Quantity</th>
                        <th className="py-2.5 px-3 text-right">Unit Price ($)</th>
                        <th className="py-2.5 px-3 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-stone-800">
                      {poItems.map((item, idx) => {
                        const subtotal = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
                        return (
                          <tr key={item.material_id || idx} className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors">
                            <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-stone-100">
                              {item.material_name}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-600 dark:text-stone-400 font-mono">
                              {item.quantity} {item.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right w-36">
                              <Input
                                type="number"
                                min="0.01"
                                step="any"
                                required
                                value={item.unit_price}
                                onChange={e => {
                                  const val = sanitizeNumberInput(e.target.value);
                                  setPoItems(prev => prev.map((p, i) => i === idx ? { ...p, unit_price: val } : p));
                                }}
                                className="text-right py-1 px-2 text-sm font-mono rounded-lg"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-800 dark:text-stone-200">
                              ${subtotal.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-50/75 dark:bg-stone-900/80 border-t border-slate-200 dark:border-stone-800 font-medium">
                        <td colSpan={3} className="py-2.5 px-3 text-right text-xs uppercase tracking-wider text-slate-600 dark:text-stone-400 font-bold">Total:</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-stone-100">
                          ${poItems.reduce((acc, it) => acc + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0), 0).toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>

            {/* Modal footer */}
            <div className="p-5 border-t border-slate-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 space-y-3 shrink-0">
              {poFormError && (
                <div role="alert" aria-live="assertive" className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm border-l-4 border-red-500 rounded-r-xl">
                  {poFormError}
                </div>
              )}
              <div className="flex justify-end space-x-3">
                <Button onClick={() => setShowCreatePO(false)} variant="ghost" type="button">Cancel</Button>
                <Button
                  onClick={handleCreatePOSubmit}
                  type="button"
                  variant="primary"
                  disabled={poSubmitting}
                >
                  {poSubmitting ? "Issuing PO…" : "Issue Purchase Order"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Receive Goods Modal ────────────────────────────────────────────── */}
      {showReceivePO && selectedPO && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] shadow-2xl w-full max-w-2xl flex flex-col border border-slate-200 dark:border-stone-800 rounded-2xl max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 shrink-0">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-stone-100 tracking-tight text-base">Receive Goods against PO</h3>
                <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 font-mono">Purchase Order #{selectedPO.id.slice(0, 8)}</p>
              </div>
              <button
                onClick={() => setShowReceivePO(false)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-stone-200 p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              <p className="text-sm text-slate-600 dark:text-stone-400 leading-relaxed">
                Verify the delivered quantities and confirm receipt. Stock balances will be automatically updated upon submission.
              </p>

              <div className="border border-slate-200 dark:border-stone-800 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-stone-900/80 border-b border-slate-200 dark:border-stone-800 text-xs font-bold text-slate-500 dark:text-stone-400 uppercase tracking-wider">
                      <th className="py-2.5 px-3">Material</th>
                      <th className="py-2.5 px-3 text-right">Ordered</th>
                      <th className="py-2.5 px-3 text-right">Remaining</th>
                      <th className="py-2.5 px-3 text-right">Receive Now</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-stone-800">
                    {grItems.map((item, idx) => (
                      <tr key={item.po_item_id || idx} className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors">
                        <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-stone-100">
                          {item.material_name}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-600 dark:text-stone-400 font-mono">
                          {item.ordered_quantity} {item.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700 dark:text-stone-300 font-mono font-semibold">
                          {item.remaining_quantity} {item.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right w-40">
                          <div className="flex items-center justify-end gap-1.5">
                            <Input
                              type="number"
                              min="0"
                              max={item.remaining_quantity}
                              step="any"
                              value={item.received_quantity}
                              onChange={e => {
                                const val = sanitizeNumberInput(e.target.value);
                                setGrItems(prev => prev.map((g, i) => i === idx ? { ...g, received_quantity: val } : g));
                              }}
                              className="text-right py-1 px-2 text-sm font-mono w-28 rounded-lg"
                            />
                            <span className="text-xs text-slate-500 dark:text-stone-400 font-mono">{item.unit}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal footer */}
            <div className="p-5 border-t border-slate-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 space-y-3 shrink-0">
              {grFormError && (
                <div role="alert" aria-live="assertive" className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm border-l-4 border-red-500 rounded-r-xl">
                  {grFormError}
                </div>
              )}
              <div className="flex justify-end space-x-3">
                <Button onClick={() => setShowReceivePO(false)} variant="ghost" type="button">Cancel</Button>
                <Button
                  onClick={handleReceivePOSubmit}
                  type="button"
                  variant="primary"
                  disabled={grSubmitting}
                >
                  {grSubmitting ? "Receiving Goods…" : "Confirm Goods Receipt"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Create / Edit Supplier Modal ───────────────────────────────────── */}
      {showSupplierForm && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] shadow-2xl w-full max-w-md flex flex-col border border-slate-200 dark:border-stone-800 rounded-2xl max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 shrink-0">
              <h3 className="font-semibold text-slate-900 dark:text-stone-100 tracking-tight text-base">
                {editingSupplierId ? "Edit Supplier" : "New Supplier"}
              </h3>
              <button
                type="button"
                onClick={closeSupplierForm}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-stone-200 p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="p-6 overflow-y-auto flex-1">
              <form id="supplier-form" onSubmit={handleSupplierSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="supplier-name">
                    Supplier Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="supplier-name"
                    type="text"
                    required
                    maxLength={255}
                    placeholder="e.g. PT Metal Nusantara"
                    value={supplierFormData.name}
                    onChange={e => setSupplierFormData(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>

                <div>
                  <Label htmlFor="supplier-contact">Contact Info</Label>
                  <Input
                    id="supplier-contact"
                    type="text"
                    maxLength={255}
                    placeholder="e.g. sales@supplier.com / +62-21-555-0199"
                    value={supplierFormData.contact_info}
                    onChange={e => setSupplierFormData(prev => ({ ...prev, contact_info: e.target.value }))}
                  />
                </div>

                <div className="flex items-center pt-1">
                  <input
                    type="checkbox"
                    id="supplier-active"
                    className="w-4 h-4 rounded-sm border-slate-300 dark:border-stone-700 brand-control cursor-pointer"
                    checked={supplierFormData.is_active}
                    onChange={e => setSupplierFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                  />
                  <label htmlFor="supplier-active" className="ml-2 text-xs font-medium text-slate-700 dark:text-stone-300 cursor-pointer">
                    Active Supplier
                  </label>
                </div>
              </form>
            </div>

            {/* Modal footer */}
            <div className="p-5 border-t border-slate-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 space-y-3 shrink-0">
              {supplierFormError && (
                <div role="alert" aria-live="assertive" className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm border-l-4 border-red-500 rounded-r-xl">
                  {supplierFormError}
                </div>
              )}
              <div className="flex justify-end space-x-3">
                <Button onClick={closeSupplierForm} variant="ghost" type="button">Cancel</Button>
                <Button
                  form="supplier-form"
                  type="submit"
                  variant="primary"
                  disabled={supplierSubmitting}
                >
                  {supplierSubmitting ? "Saving…" : editingSupplierId ? "Save Changes" : "Create Supplier"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
