import { Router } from "express";
import {
  getHealth,
  getLiveness,
  getReadiness,
  getDiagnostics,
  syncCatalog,
} from "../controllers/health.controller";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";

const router = Router();

router.get("/", getHealth);
router.get("/liveness", getLiveness);
router.get("/readiness", getReadiness);
router.get("/diagnostics", getDiagnostics);
router.post("/sync-catalog", requireAuth, requireRole(["Superuser", "Admin"]), syncCatalog);

export default router;
