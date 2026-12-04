import { Router } from "express";
import { UserController } from "../controllers/user.controller";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validateRequest } from "../middleware/validate";
import { createUserSchema, updateUserSchema } from "../schemas/user.schema";

const router = Router();

router.use(requireAuth, requireRole(["Superuser", "Admin"]));

router.get("/roles", UserController.listRoles);
router.get("/", UserController.list);
router.post("/", validateRequest(createUserSchema), UserController.create);
router.patch("/:id", validateRequest(updateUserSchema), UserController.update);

export default router;
