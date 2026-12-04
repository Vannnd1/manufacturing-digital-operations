import { Link } from "react-router-dom";
import { Layers, PackagePlus } from "lucide-react";

interface StockSubTabsProps {
  active: "inventory" | "materials";
  lowStockCount: number;
  materialsCount: number;
  materialsLoaded: boolean;
}

export function StockSubTabs({
  active,
  lowStockCount,
  materialsCount,
  materialsLoaded,
}: StockSubTabsProps) {
  return (
    <div className="flex items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-900 rounded-full border border-stone-200/80 dark:border-stone-800 shadow-2xs w-fit">
      <Link
        to="/inventory"
        className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors ${
          active === "inventory"
            ? "brand-bg shadow-xs"
            : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-stone-800"
        }`}
      >
        <Layers className={`w-3.5 h-3.5 ${active === "inventory" ? "" : "text-slate-500 dark:text-stone-400"}`} />
        <span>Inventory Stock</span>
        {lowStockCount > 0 && (
          <span
            aria-label={`Inventory Stock notifications: ${lowStockCount}`}
            className={`px-1.5 py-0.2 text-[10px] font-bold rounded-full font-mono ${
              active === "inventory" ? "brand-chip" : "brand-bg shadow-2xs"
            }`}
          >
            {lowStockCount}
          </span>
        )}
      </Link>
      <Link
        to="/materials"
        className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors ${
          active === "materials"
            ? "brand-bg shadow-xs"
            : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-stone-800"
        }`}
      >
        <PackagePlus className={`w-3.5 h-3.5 ${active === "materials" ? "" : "text-slate-500 dark:text-stone-400"}`} />
        <span>Material Master</span>
        {(materialsLoaded || materialsCount > 0) && (
          <span
            aria-label={`Material Master count: ${materialsCount}`}
            className={`px-1.5 py-0.2 text-[10px] font-bold rounded-full font-mono ${
              active === "materials"
                ? "brand-chip"
                : "bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200"
            }`}
          >
            {materialsCount}
          </span>
        )}
      </Link>
    </div>
  );
}
