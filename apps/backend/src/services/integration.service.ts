import crypto from "crypto";
import db from "../db";
import { InventoryService } from "./inventory.service";
import { ProductionService } from "./production.service";
import { ReportsService } from "./reports.service";

export type IntegrationStatus = "connected" | "attention" | "available";
export type OperationalEventType = "low_stock" | "qc_fail" | "po_issued";

export interface UpdateIntegrationInput {
  status?: IntegrationStatus;
  endpoint_url?: string | null;
  secret_env_var?: string | null;
  config?: Record<string, string | number | boolean | string[]>;
  meta?: string;
}

const INBOUND_CAPABLE_IDS = new Set(["barcode-rfid", "bi-data-lake"]);
const MAX_HTTP_TIMEOUT_MS = 10000;
const DEFAULT_HTTP_TIMEOUT_MS = 5000;

function parseConfig(raw: unknown): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, any>) : {};
}

function sanitizeUrlForLog(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return rawUrl.slice(0, 200);
  }
}

function isBlockedPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host === "::1" || host.endsWith(".local")) {
    return true;
  }
  const parts = host.split(".").map(Number);
  if (parts.length === 4 && parts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
    const [a, b] = parts;
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

function validateOutboundHttpTarget(endpointUrl: string): URL {
  const parsed = new URL(endpointUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("NON_HTTP_PROTOCOL");
  }
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PRIVATE_INTEGRATION_URLS !== "true" &&
    isBlockedPrivateHost(parsed.hostname)
  ) {
    throw new Error("PRIVATE_NETWORK_BLOCKED");
  }
  return parsed;
}

function resolveTimeoutMs(config: Record<string, any>): number {
  const raw = Number(config?.timeout_ms);
  if (!Number.isFinite(raw) || raw < 500) return DEFAULT_HTTP_TIMEOUT_MS;
  return Math.min(raw, MAX_HTTP_TIMEOUT_MS);
}

function buildWebhookHeaders(
  eventType: string,
  deliveryId: string,
  bodyText: string,
  secretEnvVar?: string | null
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "MfgOps-Webhook/1.0",
    "X-MfgOps-Event": eventType,
    "X-MfgOps-Delivery": deliveryId,
  };
  const secret = secretEnvVar ? process.env[secretEnvVar] : undefined;
  if (secret) {
    const signature = crypto.createHmac("sha256", secret).update(bodyText).digest("hex");
    headers["X-MfgOps-Signature"] = `sha256=${signature}`;
  }
  return headers;
}

function toSafeDto(row: any, includePrivilegedConfig: boolean) {
  const envName = row.secret_env_var ? String(row.secret_env_var) : null;
  const envConfigured = Boolean(envName && process.env[envName]);

  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    auth_type: row.auth_type,
    status: row.status as IntegrationStatus,
    endpoint_url: includePrivilegedConfig ? row.endpoint_url || null : null,
    secret_env_var: includePrivilegedConfig ? envName : null,
    env_configured: envConfigured,
    requires_endpoint: !INBOUND_CAPABLE_IDS.has(row.id),
    config: includePrivilegedConfig ? parseConfig(row.config) : {},
    meta: row.meta,
    last_sync_at: row.last_sync_at || null,
    last_error: row.last_error || null,
    updated_at: row.updated_at || null,
  };
}

function shouldDispatchEvent(row: any, eventType: OperationalEventType): boolean {
  if (row.status !== "connected" || !row.endpoint_url) return false;
  if (row.auth_type !== "webhook") return false;
  const cfg = parseConfig(row.config);
  if (Array.isArray(cfg.events)) {
    return cfg.events.includes(eventType);
  }
  if (row.id === "cmms-maintenance") {
    return eventType === "qc_fail" && Boolean(cfg.trigger_on_defect_spike);
  }
  return true;
}

export class IntegrationService {
  static async listIntegrations(actorRole?: string) {
    const includePrivilegedConfig = actorRole === "Superuser" || actorRole === "Admin";
    const rows = await db("integrations")
      .select(
        "id",
        "name",
        "category",
        "description",
        "auth_type",
        "status",
        "endpoint_url",
        "secret_env_var",
        "config",
        "meta",
        "last_sync_at",
        "last_error",
        "updated_at"
      )
      .orderBy("name", "asc");

    return rows.map((row: any) => toSafeDto(row, includePrivilegedConfig));
  }

  static async updateIntegration(
    actorUserId: string,
    integrationId: string,
    input: UpdateIntegrationInput
  ) {
    return await db.transaction(async (trx) => {
      const existing = await trx("integrations").where({ id: integrationId }).first();
      if (!existing) {
        throw new Error("INTEGRATION_NOT_FOUND");
      }

      const nextEndpointUrl =
        input.endpoint_url !== undefined ? input.endpoint_url : existing.endpoint_url || null;
      const nextStatus: IntegrationStatus = input.status || existing.status;

      if (nextStatus === "connected" && !INBOUND_CAPABLE_IDS.has(integrationId) && !nextEndpointUrl) {
        throw new Error("ENDPOINT_REQUIRED");
      }

      const mergedConfig =
        input.config !== undefined
          ? { ...parseConfig(existing.config), ...input.config }
          : parseConfig(existing.config);

      const nextSecretEnvVar =
        input.secret_env_var !== undefined ? input.secret_env_var : existing.secret_env_var || null;

      let nextMeta = input.meta;
      if (!nextMeta) {
        if (nextStatus === "connected") {
          let targetLabel = nextEndpointUrl;
          if (nextEndpointUrl) {
            try {
              const parsed = new URL(nextEndpointUrl);
              targetLabel = parsed.host || parsed.pathname || nextEndpointUrl;
            } catch {
              targetLabel = nextEndpointUrl;
            }
          }
          nextMeta = targetLabel
            ? `Configured · ${targetLabel}`
            : "Enabled · Ready for external requests";
        } else if (nextStatus === "available") {
          nextMeta = nextEndpointUrl ? "Disconnected · Endpoint saved" : "Not connected";
        } else {
          nextMeta = existing.meta;
        }
      }

      const now = new Date();
      const updateFields: Record<string, any> = {
        status: nextStatus,
        endpoint_url: nextEndpointUrl,
        secret_env_var: nextSecretEnvVar,
        config: JSON.stringify(mergedConfig),
        meta: nextMeta,
        updated_by: actorUserId,
        updated_at: now,
      };

      if (nextStatus === "connected") {
        updateFields.last_error = null;
      }

      await trx("integrations").where({ id: integrationId }).update(updateFields);

      await trx("audit_logs").insert({
        user_id: actorUserId,
        action_type: "UPDATE_INTEGRATION",
        entity_name: "INTEGRATION",
        entity_id: integrationId,
        description: `Updated integration ${existing.name} (${integrationId}) status to ${nextStatus}`,
      });

      const updated = await trx("integrations").where({ id: integrationId }).first();
      return toSafeDto(updated || { ...existing, ...updateFields, config: mergedConfig }, true);
    });
  }

  static async listIntegrationEvents(integrationId: string, limit: number = 20) {
    const existing = await db("integrations").where({ id: integrationId }).first();
    if (!existing) {
      throw new Error("INTEGRATION_NOT_FOUND");
    }
    const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 50);
    const rows = await db("integration_events")
      .where({ integration_id: integrationId })
      .orderBy("created_at", "desc")
      .limit(safeLimit);

    return rows.map((row: any) => ({
      ...row,
      payload_summary: parseConfig(row.payload_summary),
    }));
  }

  static async testIntegration(actorUserId: string, integrationId: string) {
    const existing = await db("integrations").where({ id: integrationId }).first();
    if (!existing) {
      throw new Error("INTEGRATION_NOT_FOUND");
    }

    const endpointUrl: string | null = existing.endpoint_url || null;
    if (!endpointUrl) {
      if (INBOUND_CAPABLE_IDS.has(integrationId)) {
        const now = new Date();
        const eventId = crypto.randomUUID();
        const message = "Inbound endpoint readiness verified (no outbound URL configured).";
        await db("integration_events").insert({
          id: eventId,
          integration_id: integrationId,
          direction: "test",
          event_type: "connection_test",
          status: "success",
          http_status: null,
          latency_ms: 0,
          target_url: null,
          payload_summary: JSON.stringify({ mode: "inbound_readiness" }),
          error_message: null,
          created_at: now,
        });
        await db("integrations")
          .where({ id: integrationId })
          .update({ last_sync_at: now, last_error: null, updated_by: actorUserId, updated_at: now });
        const refreshed = await db("integrations").where({ id: integrationId }).first();
        return {
          ok: true,
          mode: "inbound_readiness",
          http_status: null,
          latency_ms: 0,
          message,
          integration: toSafeDto(refreshed || existing, true),
        };
      }
      throw new Error("ENDPOINT_REQUIRED");
    }

    const config = parseConfig(existing.config);
    const parsedUrl = new URL(endpointUrl);
    const now = new Date();

    // Non-HTTP industrial protocols (opc.tcp, mqtt, mqtts, serial) cannot be probed via fetch
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      const eventId = crypto.randomUUID();
      const message = `Protocol readiness verified (${parsedUrl.protocol.replace(":", "").toUpperCase()} URI valid; native bridge required for live socket).`;
      await db("integration_events").insert({
        id: eventId,
        integration_id: integrationId,
        direction: "test",
        event_type: "connection_test",
        status: "success",
        http_status: null,
        latency_ms: 0,
        target_url: sanitizeUrlForLog(endpointUrl),
        payload_summary: JSON.stringify({ mode: "protocol_readiness", protocol: parsedUrl.protocol }),
        error_message: null,
        created_at: now,
      });
      await db("integrations").where({ id: integrationId }).update({
        last_sync_at: now,
        last_error: null,
        meta: `URI verified · ${parsedUrl.host || parsedUrl.pathname}`,
        updated_by: actorUserId,
        updated_at: now,
      });
      const refreshed = await db("integrations").where({ id: integrationId }).first();
      return {
        ok: true,
        mode: "protocol_readiness",
        http_status: null,
        latency_ms: 0,
        message,
        integration: toSafeDto(refreshed || existing, true),
      };
    }

    // Real outbound HTTP/HTTPS probe
    validateOutboundHttpTarget(endpointUrl);
    const timeoutMs = resolveTimeoutMs(config);
    const deliveryId = crypto.randomUUID();
    const isWebhook = existing.auth_type === "webhook";
    const bodyText = JSON.stringify({
      event: "connection_test",
      timestamp: now.toISOString(),
      source: "mfgops",
      integration_id: integrationId,
    });

    const start = Date.now();
    let ok = false;
    let httpStatus: number | null = null;
    let errorMessage: string | null = null;

    try {
      const res = await fetch(endpointUrl, {
        method: isWebhook ? "POST" : "GET",
        headers: isWebhook
          ? buildWebhookHeaders("connection_test", deliveryId, bodyText, existing.secret_env_var)
          : { "User-Agent": "MfgOps-Probe/1.0" },
        body: isWebhook ? bodyText : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
      httpStatus = res.status;
      ok = res.ok;
      if (!res.ok) {
        errorMessage = `HTTP ${res.status} ${res.statusText || "Error"}`.trim();
      }
    } catch (err: any) {
      errorMessage = (err?.message || "Connection test failed").slice(0, 480);
    }

    const latencyMs = Date.now() - start;
    const finishedAt = new Date();

    await db("integration_events").insert({
      id: deliveryId,
      integration_id: integrationId,
      direction: "test",
      event_type: "connection_test",
      status: ok ? "success" : "failed",
      http_status: httpStatus,
      latency_ms: latencyMs,
      target_url: sanitizeUrlForLog(endpointUrl),
      payload_summary: JSON.stringify({ mode: isWebhook ? "webhook_post" : "http_get" }),
      error_message: errorMessage,
      created_at: finishedAt,
    });

    const nextStatus: IntegrationStatus =
      ok ? existing.status : existing.status === "connected" ? "attention" : existing.status;

    const nextMeta = ok
      ? `Test passed (${httpStatus}) · ${latencyMs}ms`
      : `Test failed · ${errorMessage}`.slice(0, 255);

    await db("integrations").where({ id: integrationId }).update({
      status: nextStatus,
      last_sync_at: ok ? finishedAt : existing.last_sync_at,
      last_error: errorMessage,
      meta: nextMeta,
      updated_by: actorUserId,
      updated_at: finishedAt,
    });

    await db("audit_logs").insert({
      user_id: actorUserId,
      action_type: "TEST_INTEGRATION",
      entity_name: "INTEGRATION",
      entity_id: integrationId,
      description: ok
        ? `Connection test succeeded for ${existing.name} (HTTP ${httpStatus}, ${latencyMs}ms)`
        : `Connection test failed for ${existing.name}: ${errorMessage}`,
    });

    const refreshed = await db("integrations").where({ id: integrationId }).first();
    return {
      ok,
      mode: isWebhook ? "webhook_post" : "http_get",
      http_status: httpStatus,
      latency_ms: latencyMs,
      message: ok ? `Reachable (HTTP ${httpStatus} in ${latencyMs}ms)` : errorMessage || "Request failed",
      integration: toSafeDto(refreshed || existing, true),
    };
  }

  /**
   * Dispatches outbound operational events to connected webhook integrations.
   * Never throws into domain transactions so core MES writes remain resilient.
   */
  static async emitOperationalEvent(
    eventType: OperationalEventType,
    data: Record<string, any>
  ): Promise<void> {
    try {
      const candidates = await db("integrations")
        .where({ status: "connected", auth_type: "webhook" })
        .select("*");

      if (!Array.isArray(candidates) || candidates.length === 0) {
        return;
      }

      const targets = candidates.filter((row: any) => shouldDispatchEvent(row, eventType));
      if (targets.length === 0) return;

      await Promise.all(
        targets.map(async (target: any) => {
          const deliveryId = crypto.randomUUID();
          const now = new Date();
          const config = parseConfig(target.config);
          const timeoutMs = resolveTimeoutMs(config);
          const bodyText = JSON.stringify({
            event: eventType,
            timestamp: now.toISOString(),
            source: "mfgops",
            delivery_id: deliveryId,
            data,
          });

          let ok = false;
          let httpStatus: number | null = null;
          let errorMessage: string | null = null;
          const start = Date.now();

          try {
            validateOutboundHttpTarget(target.endpoint_url);
            const res = await fetch(target.endpoint_url, {
              method: "POST",
              headers: buildWebhookHeaders(eventType, deliveryId, bodyText, target.secret_env_var),
              body: bodyText,
              signal: AbortSignal.timeout(timeoutMs),
            });
            httpStatus = res.status;
            ok = res.ok;
            if (!res.ok) {
              errorMessage = `HTTP ${res.status} ${res.statusText || "Error"}`.trim();
            }
          } catch (err: any) {
            errorMessage = (err?.message || "Webhook dispatch failed").slice(0, 480);
          }

          const latencyMs = Date.now() - start;
          const finishedAt = new Date();

          try {
            await db("integration_events").insert({
              id: deliveryId,
              integration_id: target.id,
              direction: "outbound",
              event_type: eventType,
              status: ok ? "success" : "failed",
              http_status: httpStatus,
              latency_ms: latencyMs,
              target_url: sanitizeUrlForLog(target.endpoint_url),
              payload_summary: JSON.stringify(data),
              error_message: errorMessage,
              created_at: finishedAt,
            });

            await db("integrations").where({ id: target.id }).update({
              last_sync_at: ok ? finishedAt : target.last_sync_at,
              last_error: errorMessage,
              meta: ok
                ? `Last event (${eventType}) · ${latencyMs}ms`
                : `Delivery failed (${eventType}) · ${errorMessage}`.slice(0, 255),
              updated_at: finishedAt,
            });
          } catch {
            // Swallow telemetry logging failure if DB mock lacks integration tables
          }
        })
      );
    } catch {
      // Never propagate outbound webhook failures to core manufacturing transactions
    }
  }

  static async verifyConnectorApiKey(connectorId: string, providedKey?: string) {
    const existing = await db("integrations").where({ id: connectorId }).first();
    if (!existing) {
      throw new Error("INTEGRATION_NOT_FOUND");
    }
    if (existing.status !== "connected") {
      throw new Error("INTEGRATION_DISABLED");
    }
    const envName = existing.secret_env_var ? String(existing.secret_env_var) : null;
    const expectedKey = envName ? process.env[envName] : undefined;
    if (!expectedKey) {
      throw new Error("INTEGRATION_KEY_NOT_CONFIGURED");
    }
    if (!providedKey) {
      throw new Error("INVALID_API_KEY");
    }
    const providedDigest = crypto.createHash("sha256").update(providedKey).digest();
    const expectedDigest = crypto.createHash("sha256").update(expectedKey).digest();
    if (!crypto.timingSafeEqual(providedDigest, expectedDigest)) {
      throw new Error("INVALID_API_KEY");
    }
    return existing;
  }

  static async ingestExternalEvent(
    connectorId: "barcode-rfid" | "weigh-scale" | "opc-ua",
    payload:
      | {
          action: "inventory_receipt" | "inventory_adjustment";
          material_id?: string;
          sku?: string;
          quantity: number;
          reference_id?: string;
          external_event_id?: string;
        }
      | {
          action: "production_output";
          prodo_id: string;
          actual_quantity: number;
          external_event_id?: string;
        }
  ) {
    const start = Date.now();
    const deliveryId = crypto.randomUUID();
    const refId =
      "reference_id" in payload && payload.reference_id
        ? payload.reference_id
        : payload.external_event_id || connectorId;

    try {
      let result: any;

      if (payload.action === "production_output") {
        result = await ProductionService.recordProduction(
          null,
          payload.prodo_id,
          payload.actual_quantity
        );
      } else {
        const material = payload.material_id
          ? await db("materials").where({ id: payload.material_id, is_active: true }).first()
          : await db("materials").where({ sku: payload.sku, is_active: true }).first();

        if (!material) {
          throw new Error("MATERIAL_NOT_FOUND");
        }

        const txType = payload.action === "inventory_receipt" ? "Receipt" : "Adjustment";
        result = await InventoryService.recordTransaction(
          material.id,
          payload.quantity,
          txType,
          null,
          refId
        );
      }

      const latencyMs = Date.now() - start;
      const finishedAt = new Date();

      await db("integration_events").insert({
        id: deliveryId,
        integration_id: connectorId,
        direction: "inbound",
        event_type: payload.action,
        status: "success",
        http_status: 201,
        latency_ms: latencyMs,
        target_url: `/api/integrations/ingest/${connectorId}`,
        payload_summary: JSON.stringify(payload),
        error_message: null,
        created_at: finishedAt,
      });

      await db("integrations").where({ id: connectorId }).update({
        last_sync_at: finishedAt,
        last_error: null,
        meta: `Last ingest (${payload.action}) · ${latencyMs}ms`,
        updated_at: finishedAt,
      });

      return {
        ok: true,
        delivery_id: deliveryId,
        connector_id: connectorId,
        action: payload.action,
        result,
      };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      const finishedAt = new Date();
      const errorMessage = (err?.message || "Ingestion failed").slice(0, 480);

      try {
        await db("integration_events").insert({
          id: deliveryId,
          integration_id: connectorId,
          direction: "inbound",
          event_type: payload.action,
          status: "failed",
          http_status: 400,
          latency_ms: latencyMs,
          target_url: `/api/integrations/ingest/${connectorId}`,
          payload_summary: JSON.stringify(payload),
          error_message: errorMessage,
          created_at: finishedAt,
        });
        await db("integrations").where({ id: connectorId }).update({
          last_error: errorMessage,
          updated_at: finishedAt,
        });
      } catch {
        // ignore telemetry write errors
      }

      throw err;
    }
  }

  static async getBiFeed(
    params: {
      dataset: "summary" | "inventory" | "production" | "quality";
      range: "7d" | "30d" | "all" | "custom";
      startDate?: string;
      endDate?: string;
    },
    viaApiKey: boolean
  ) {
    const start = Date.now();
    const reportParams = {
      range: params.range,
      startDate: params.startDate,
      endDate: params.endDate,
    };

    let data: any;
    if (params.dataset === "inventory") {
      data = await ReportsService.getInventoryReport(reportParams);
    } else if (params.dataset === "production") {
      data = await ReportsService.getProductionReport(reportParams);
    } else if (params.dataset === "quality") {
      data = await ReportsService.getQualityReport(reportParams);
    } else {
      data = await ReportsService.getSummary(reportParams);
    }

    const latencyMs = Date.now() - start;
    const now = new Date();

    if (viaApiKey) {
      try {
        await db("integration_events").insert({
          id: crypto.randomUUID(),
          integration_id: "bi-data-lake",
          direction: "inbound",
          event_type: "bi_feed_pull",
          status: "success",
          http_status: 200,
          latency_ms: latencyMs,
          target_url: "/api/integrations/bi/feed",
          payload_summary: JSON.stringify({ dataset: params.dataset, range: params.range }),
          error_message: null,
          created_at: now,
        });
        await db("integrations").where({ id: "bi-data-lake" }).update({
          last_sync_at: now,
          last_error: null,
          meta: `Last BI pull (${params.dataset}) · ${latencyMs}ms`,
          updated_at: now,
        });
      } catch {
        // ignore telemetry write errors
      }
    }

    return {
      source: "mfgops",
      dataset: params.dataset,
      range: params.range,
      generated_at: now.toISOString(),
      data,
    };
  }
}
