import { Router } from "express";
import { ProductController } from "../controllers/product.controller";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validateRequest } from "../middleware/validate";
import { createProductSchema, productIdParamSchema, updateProductBomSchema } from "../schemas/product.schema";

const router = Router();

router.get("/", requireAuth, ProductController.list);
router.get("/:id/bom", requireAuth, validateRequest(productIdParamSchema), ProductController.getBom);

const canEditProducts = requireRole(["Superuser", "Manager", "Production"]);
router.post("/", requireAuth, canEditProducts, validateRequest(createProductSchema), ProductController.create);
router.put("/:id/bom", requireAuth, canEditProducts, validateRequest(updateProductBomSchema), ProductController.updateBom);

export default router;
