import { Router } from "express";
import { QualityController } from "../controllers/quality.controller";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validateRequest } from "../middleware/validate";
import { createInspectionSchema, disposeInspectionSchema, inspectionIdParamSchema } from "../schemas/quality.schema";

const router = Router();

const canViewQuality = requireRole(["Superuser", "Admin", "Manager", "Production", "QC", "Quality Control"]);
// Strict ISO 9001 Separation of Duties: Only independent QC or Break-Glass Superuser can submit inspection sign-offs
const canManageQuality = requireRole(["Superuser", "QC", "Quality Control"]);
const canDisposeQuality = requireRole(["Superuser", "Manager", "QC", "Quality Control"]);

router.get("/", requireAuth, canViewQuality, QualityController.list);
router.get("/pending", requireAuth, canViewQuality, QualityController.listPending);
router.get("/:id", requireAuth, canViewQuality, validateRequest(inspectionIdParamSchema), QualityController.get);
router.post("/", requireAuth, canManageQuality, validateRequest(createInspectionSchema), QualityController.create);
router.post("/:id/disposition", requireAuth, canDisposeQuality, validateRequest(disposeInspectionSchema), QualityController.dispose);

export default router;
