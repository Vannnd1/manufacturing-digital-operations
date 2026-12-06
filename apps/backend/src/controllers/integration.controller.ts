import { Request, Response } from "express";
import { AuthRequest } from "../middleware/requireAuth";
import { IntegrationService } from "../services/integration.service";

function extractApiKey(req: Request): string | undefined {
  const direct = req.headers["x-api-key"];
  if (typeof direct === "string" && direct.trim()) {
    return direct.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("ApiKey ")) {
    return auth.slice(7).trim();
  }
  return undefined;
}

function handleApiKeyAuthError(res: Response, error: any): boolean {
  if (error.message === "INTEGRATION_NOT_FOUND") {
    res.status(404).json({ error: "Integration connector not found", code: "NOT_FOUND" });
    return true;
  }
  if (error.message === "INTEGRATION_DISABLED") {
    res.status(403).json({ error: "Integration connector is not enabled", code: "INTEGRATION_DISABLED" });
    return true;
  }
  if (error.message === "INTEGRATION_KEY_NOT_CONFIGURED") {
    res.status(503).json({
      error: "Server API key environment variable is not configured for this connector",
      code: "INTEGRATION_KEY_NOT_CONFIGURED",
    });
    return true;
  }
  if (error.message === "INVALID_API_KEY") {
    res.status(401).json({ error: "Invalid or missing integration API key", code: "UNAUTHORIZED" });
    return true;
  }
  return false;
}

export class IntegrationController {
  static async list(req: AuthRequest, res: Response) {
    try {
      const items = await IntegrationService.listIntegrations(req.user?.role);
      res.json(items);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
    }
  }

  static async update(req: AuthRequest, res: Response) {
    try {
      const updated = await IntegrationService.updateIntegration(
        req.user!.userId,
        req.params.id,
        req.body
      );
      res.json(updated);
    } catch (error: any) {
      if (error.message === "INTEGRATION_NOT_FOUND") {
        res.status(404).json({ error: "Integration connector not found", code: "NOT_FOUND" });
      } else if (error.message === "ENDPOINT_REQUIRED") {
        res.status(400).json({
          error: "Endpoint URL is required before enabling this integration",
          code: "ENDPOINT_REQUIRED",
        });
      } else {
        console.error(error);
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }

  static async test(req: AuthRequest, res: Response) {
    try {
      const result = await IntegrationService.testIntegration(req.user!.userId, req.params.id);
      res.json(result);
    } catch (error: any) {
      if (error.message === "INTEGRATION_NOT_FOUND") {
        res.status(404).json({ error: "Integration connector not found", code: "NOT_FOUND" });
      } else if (error.message === "ENDPOINT_REQUIRED") {
        res.status(400).json({
          error: "Endpoint URL is required before testing this integration",
          code: "ENDPOINT_REQUIRED",
        });
      } else if (error.message === "PRIVATE_NETWORK_BLOCKED") {
        res.status(400).json({
          error: "Private or loopback network URLs are blocked in production",
          code: "PRIVATE_NETWORK_BLOCKED",
        });
      } else {
        console.error(error);
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }

  static async listEvents(req: AuthRequest, res: Response) {
    try {
      const limit = Number(req.query.limit) || 20;
      const events = await IntegrationService.listIntegrationEvents(req.params.id, limit);
      res.json(events);
    } catch (error: any) {
      if (error.message === "INTEGRATION_NOT_FOUND") {
        res.status(404).json({ error: "Integration connector not found", code: "NOT_FOUND" });
      } else {
        console.error(error);
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }

  static async ingest(req: Request, res: Response) {
    try {
      const connectorId = req.params.id as "barcode-rfid" | "weigh-scale" | "opc-ua";
      await IntegrationService.verifyConnectorApiKey(connectorId, extractApiKey(req));
      const outcome = await IntegrationService.ingestExternalEvent(connectorId, req.body);
      res.status(201).json(outcome);
    } catch (error: any) {
      if (handleApiKeyAuthError(res, error)) return;
      if (error.message === "MATERIAL_NOT_FOUND" || error.message === "NOT_FOUND") {
        res.status(404).json({ error: "Referenced material or production order not found", code: "NOT_FOUND" });
      } else if (error.message === "INVALID_STATUS") {
        res.status(400).json({ error: "Production order is not Ready or In_Progress", code: "INVALID_STATUS" });
      } else if (error.message === "NEGATIVE_STOCK") {
        res.status(400).json({ error: "Resulting inventory stock cannot be negative", code: "NEGATIVE_STOCK" });
      } else if (error.message === "INVENTORY_NOT_FOUND") {
        res.status(404).json({ error: "Inventory record not found for material", code: "NOT_FOUND" });
      } else {
        console.error(error);
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }

  static async biFeed(req: AuthRequest, res: Response) {
    try {
      const apiKey = extractApiKey(req);
      let viaApiKey = false;
      if (apiKey) {
        await IntegrationService.verifyConnectorApiKey("bi-data-lake", apiKey);
        viaApiKey = true;
      } else if (!req.user || !["Superuser", "Admin", "Manager"].includes(req.user.role)) {
        return res.status(403).json({
          error: "Forbidden: BI feed requires a valid API key or Manager/Admin role",
          code: "FORBIDDEN",
        });
      }

      const feed = await IntegrationService.getBiFeed(req.query as any, viaApiKey);
      res.json(feed);
    } catch (error: any) {
      if (handleApiKeyAuthError(res, error)) return;
      console.error(error);
      res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
    }
  }
}
