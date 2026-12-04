import { Router } from "express";
import { ProductionController } from "../controllers/production.controller";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validateRequest } from "../middleware/validate";
import { createProdoSchema, prodoIdParamSchema, recordProductionSchema } from "../schemas/production.schema";

const router = Router();

const canViewProduction = requireRole(["Superuser", "Admin", "Manager", "Production", "Warehouse", "QC", "Quality Control"]);
const canManageProduction = requireRole(["Superuser", "Manager", "Production"]);

router.get("/", requireAuth, canViewProduction, ProductionController.list);
router.get("/:id", requireAuth, canViewProduction, validateRequest(prodoIdParamSchema), ProductionController.get);
router.post("/", requireAuth, canManageProduction, validateRequest(createProdoSchema), ProductionController.create);

router.get("/:id/availability", requireAuth, canViewProduction, validateRequest(prodoIdParamSchema), ProductionController.checkAvailability);
router.post("/:id/reserve", requireAuth, canManageProduction, validateRequest(prodoIdParamSchema), ProductionController.reserve);
router.post("/:id/record", requireAuth, canManageProduction, validateRequest(recordProductionSchema), ProductionController.record);
router.post("/:id/cancel", requireAuth, canManageProduction, validateRequest(prodoIdParamSchema), ProductionController.cancel);

export default router;
