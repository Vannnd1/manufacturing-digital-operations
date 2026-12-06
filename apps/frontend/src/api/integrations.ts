import { apiClient } from "./client";

export type IntegrationStatus = "connected" | "attention" | "available";
export type IntegrationAuthType = "mqtt" | "oauth2" | "api_key" | "webhook" | "serial_bridge";

export interface SystemIntegration {
  id: string;
  name: string;
  category: string;
  description: string;
  auth_type: IntegrationAuthType | string;
  status: IntegrationStatus;
  endpoint_url: string | null;
  secret_env_var: string | null;
  env_configured: boolean;
  requires_endpoint: boolean;
  config: Record<string, string | number | boolean | string[]>;
  meta: string;
  last_sync_at: string | null;
  last_error: string | null;
  updated_at: string | null;
}

export interface IntegrationEvent {
  id: string;
  integration_id: string;
  direction: "outbound" | "test" | "inbound";
  event_type: string;
  status: "success" | "failed" | "skipped";
  http_status: number | null;
  latency_ms: number | null;
  target_url: string | null;
  payload_summary: Record<string, unknown>;
  error_message: string | null;
  created_at: string;
}

export interface IntegrationTestResult {
  ok: boolean;
  mode: string;
  http_status: number | null;
  latency_ms: number;
  message: string;
  integration: SystemIntegration;
}

export interface UpdateIntegrationPayload {
  status?: IntegrationStatus;
  endpoint_url?: string | null;
  secret_env_var?: string | null;
  config?: Record<string, string | number | boolean | string[]>;
  meta?: string;
}

export async function getSystemIntegrations(): Promise<SystemIntegration[]> {
  const { data } = await apiClient.get("/integrations");
  return data;
}

export async function updateSystemIntegration(
  id: string,
  payload: UpdateIntegrationPayload
): Promise<SystemIntegration> {
  const { data } = await apiClient.patch(`/integrations/${id}`, payload);
  return data;
}

export async function testSystemIntegration(id: string): Promise<IntegrationTestResult> {
  const { data } = await apiClient.post(`/integrations/${id}/test`);
  return data;
}

export async function getIntegrationEvents(id: string, limit = 20): Promise<IntegrationEvent[]> {
  const { data } = await apiClient.get(`/integrations/${id}/events`, { params: { limit } });
  return data;
}

export async function getBiFeed(params?: {
  dataset?: "summary" | "inventory" | "production" | "quality";
  range?: "7d" | "30d" | "all";
}) {
  const { data } = await apiClient.get("/integrations/bi/feed", { params });
  return data;
}
