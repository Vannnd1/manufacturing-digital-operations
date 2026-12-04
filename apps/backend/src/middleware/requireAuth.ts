import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import db from "../db";

export interface AuthRequest extends Request {
  user?: { userId: string; role: string };
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid token", code: "UNAUTHORIZED" });
  }

  const token = authHeader.split(" ")[1]?.trim();
  if (!token) {
    return res.status(401).json({ error: "Missing or invalid token", code: "UNAUTHORIZED" });
  }

  const jwtSecret =
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === "production" ? "" : "supersecretjwtkey_for_mvp_only");

  if (!jwtSecret) {
    return res
      .status(500)
      .json({ error: "Authentication configuration error", code: "CONFIG_ERROR" });
  }

  let decoded: any;
  try {
    decoded = jwt.verify(token, jwtSecret) as any;
    if (
      !decoded ||
      typeof decoded !== "object" ||
      typeof decoded.userId !== "string" ||
      typeof decoded.role !== "string"
    ) {
      return res.status(401).json({ error: "Invalid token claims", code: "UNAUTHORIZED" });
    }
  } catch {
    return res.status(401).json({ error: "Invalid or expired token", code: "UNAUTHORIZED" });
  }

  try {
    // When running against a real Knex client (or explicit DB auth verification), verify active status and sync role.
    const shouldVerifyDbUser =
      Boolean((db as any)?.client?.config) &&
      (process.env.NODE_ENV !== "test" || process.env.VERIFY_AUTH_DB === "true");

    if (shouldVerifyDbUser) {
      const dbUser = await db("users")
        .leftJoin("roles", "users.role_id", "roles.id")
        .where("users.id", decoded.userId)
        .select("users.is_active", "roles.name as role_name")
        .first();

      if (!dbUser || !dbUser.is_active) {
        return res.status(401).json({ error: "Account is inactive or no longer exists", code: "UNAUTHORIZED" });
      }
      decoded.role = dbUser.role_name || decoded.role;
    }

    req.user = decoded;
    next();
  } catch (err: any) {
    if (err?.code === "22P02") {
      return res.status(401).json({ error: "Invalid token claims", code: "UNAUTHORIZED" });
    }
    next(err);
  }
};

