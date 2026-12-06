import { Router, Request, Response, NextFunction } from "express";
import { IntegrationController } from "../controllers/integration.controller";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validateRequest } from "../middleware/validate";
import {
  biFeedQuerySchema,
  ingestEventSchema,
  integrationIdParamSchema,
  updateIntegrationSchema,
} from "../schemas/integration.schema";

const router = Router();

function requireAuthUnlessApiKey(req: Request, res: Response, next: NextFunction) {
  const hasApiKey =
    Boolean(req.headers["x-api-key"]) ||
    (typeof req.headers.authorization === "string" && req.headers.authorization.startsWith("ApiKey "));
  if (hasApiKey) {
    return next();
  }
  return requireAuth(req as any, res, next);
}

// Machine / External Connector Endpoints (API-Key authenticated)
router.post("/ingest/:id", validateRequest(ingestEventSchema), IntegrationController.ingest);
router.get(
  "/bi/feed",
  requireAuthUnlessApiKey,
  validateRequest(biFeedQuerySchema),
  IntegrationController.biFeed
);

// Admin UI Registry Endpoints (JWT authenticated)
router.use(requireAuth);

router.get("/", IntegrationController.list);
router.get(
  "/:id/events",
  requireRole(["Superuser", "Admin"]),
  validateRequest(integrationIdParamSchema),
  IntegrationController.listEvents
);
router.patch(
  "/:id",
  requireRole(["Superuser", "Admin"]),
  validateRequest(updateIntegrationSchema),
  IntegrationController.update
);
router.post(
  "/:id/test",
  requireRole(["Superuser", "Admin"]),
  validateRequest(integrationIdParamSchema),
  IntegrationController.test
);

export default router;
