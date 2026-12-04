import { Router } from "express";
import { InventoryController } from "../controllers/inventory.controller";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validateRequest } from "../middleware/validate";
import { inventoryTransactionSchema } from "../schemas/inventory.schema";

const router = Router();

// View inventory (All authenticated users)
router.get("/", requireAuth, InventoryController.list);

// View inventory transaction ledger (All authenticated users)
router.get("/transactions", requireAuth, InventoryController.transactions);

// Physical Stock Custody: Warehouse or Break-Glass Superuser only
const canAdjustInventory = requireRole(["Superuser", "Warehouse"]);
router.post("/transaction", requireAuth, canAdjustInventory, validateRequest(inventoryTransactionSchema), InventoryController.adjust);

export default router;
