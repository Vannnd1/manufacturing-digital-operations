import { Request, Response } from "express";
import { AuthRequest } from "../middleware/requireAuth";
import { UserService } from "../services/user.service";

export class UserController {
  static async listRoles(_req: Request, res: Response) {
    try {
      const roles = await UserService.listRoles();
      res.json(roles);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
    }
  }

  static async list(_req: Request, res: Response) {
    try {
      const users = await UserService.listUsers();
      res.json(users);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
    }
  }

  static async create(req: AuthRequest, res: Response) {
    try {
      const created = await UserService.createUser(req.user!.userId, req.body);
      res.status(201).json(created);
    } catch (error: any) {
      if (error.message === "INVALID_ROLE") {
        res.status(400).json({ error: "Selected role does not exist", code: "BAD_REQUEST" });
      } else if (error.message === "EMAIL_EXISTS") {
        res.status(409).json({ error: "A user with this email already exists", code: "CONFLICT" });
      } else {
        console.error(error);
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }

  static async update(req: AuthRequest, res: Response) {
    try {
      const updated = await UserService.updateUser(req.user!.userId, req.params.id, req.body);
      res.json(updated);
    } catch (error: any) {
      if (error.message === "USER_NOT_FOUND") {
        res.status(404).json({ error: "User not found", code: "NOT_FOUND" });
      } else if (error.message === "INVALID_ROLE") {
        res.status(400).json({ error: "Selected role does not exist", code: "BAD_REQUEST" });
      } else if (error.message === "CANNOT_DEACTIVATE_SELF") {
        res.status(400).json({ error: "Administrators cannot deactivate their own account", code: "BAD_REQUEST" });
      } else if (error.message === "CANNOT_CHANGE_OWN_ROLE") {
        res.status(400).json({ error: "Administrators cannot demote their own role", code: "BAD_REQUEST" });
      } else {
        console.error(error);
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }
}
