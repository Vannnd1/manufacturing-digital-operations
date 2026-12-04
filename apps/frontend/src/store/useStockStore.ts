import { create } from "zustand";
import { getInventory, getMaterials } from "../api/inventory";

interface StockStoreState {
  inventory: any[];
  materials: any[];
  inventoryLoaded: boolean;
  materialsLoaded: boolean;
  materialsIncludeInactive: boolean;
  inventoryError: string;
  materialsError: string;
  loadInventory: (force?: boolean) => Promise<void>;
  loadMaterials: (includeInactive?: boolean, force?: boolean) => Promise<void>;
  refreshAll: (includeInactive?: boolean) => Promise<void>;
  reset: () => void;
}

export const useStockStore = create<StockStoreState>((set, get) => ({
  inventory: [],
  materials: [],
  inventoryLoaded: false,
  materialsLoaded: false,
  materialsIncludeInactive: false,
  inventoryError: "",
  materialsError: "",

  loadInventory: async (force = false) => {
    const state = get();
    if (state.inventoryLoaded && !force) return;
    try {
      const data = await getInventory();
      set({
        inventory: Array.isArray(data) ? data : [],
        inventoryLoaded: true,
        inventoryError: "",
      });
    } catch {
      if (!get().inventoryLoaded) {
        set({ inventoryError: "Failed to load inventory", inventoryLoaded: true });
      }
    }
  },

  loadMaterials: async (includeInactive = false, force = false) => {
    const state = get();
    if (state.materialsLoaded && state.materialsIncludeInactive === includeInactive && !force) return;
    try {
      const data = await getMaterials(includeInactive);
      set({
        materials: Array.isArray(data) ? data : [],
        materialsLoaded: true,
        materialsIncludeInactive: includeInactive,
        materialsError: "",
      });
    } catch {
      if (!get().materialsLoaded) {
        set({ materialsError: "Failed to load materials", materialsLoaded: true });
      }
    }
  },

  refreshAll: async (includeInactive = false) => {
    await Promise.allSettled([
      get().loadInventory(true),
      get().loadMaterials(includeInactive, true),
    ]);
  },

  reset: () =>
    set({
      inventory: [],
      materials: [],
      inventoryLoaded: false,
      materialsLoaded: false,
      materialsIncludeInactive: false,
      inventoryError: "",
      materialsError: "",
    }),
}));
