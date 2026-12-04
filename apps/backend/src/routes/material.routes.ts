import { Router } from "express";
import { MaterialController } from "../controllers/material.controller";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validateRequest } from "../middleware/validate";
import { createMaterialSchema, updateMaterialSchema, materialIdParamSchema } from "../schemas/material.schema";

const router = Router();

// Everyone logged in can view materials
router.get("/", requireAuth, MaterialController.list);
router.get("/:id", requireAuth, validateRequest(materialIdParamSchema), MaterialController.get);

// Master Data Governance: Purchasing, Operations Manager, or Superuser maintain SKUs and thresholds
const canEditMaterials = requireRole(["Superuser", "Manager", "Purchasing"]);

router.post("/", requireAuth, canEditMaterials, validateRequest(createMaterialSchema), MaterialController.create);
router.patch("/:id", requireAuth, canEditMaterials, validateRequest(updateMaterialSchema), MaterialController.update);

export default router;
