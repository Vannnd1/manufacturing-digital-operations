import axios, { type InternalAxiosRequestConfig, type AxiosResponse } from "axios";
import { useAuthStore } from "../store/useAuthStore";
import { handleMockRequest } from "./mockHandler";
import { IS_MOCK_MODE, resolveApiBaseUrl } from "./env";

export { IS_MOCK_MODE };

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: IS_MOCK_MODE ? 2000 : 45000,
});

function isUnexpectedHtmlPayload(response: AxiosResponse): boolean {
  if (IS_MOCK_MODE || response.config?.responseType === "blob") {
    return false;
  }
  const contentType = String(response.headers?.["content-type"] || "").toLowerCase();
  if (contentType.includes("text/html")) {
    return true;
  }
  return (
    typeof response.data === "string" &&
    /^\s*(<!doctype\s+html|<html[\s>])/i.test(response.data)
  );
}

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (IS_MOCK_MODE) {
    config.adapter = async () => {
      const data = handleMockRequest(config.url || "", config.method || "get", config.data);
      const res: AxiosResponse = {
        data,
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
      return res;
    };
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    if (isUnexpectedHtmlPayload(response)) {
      const err: any = new Error(
        "API endpoint returned an HTML page instead of JSON. Please verify VITE_API_URL or backend routing."
      );
      err.isInvalidApiResponse = true;
      err.userMessage = err.message;
      return Promise.reject(err);
    }

    const method = (response.config?.method || "get").toLowerCase();
    const url = response.config?.url || "";
    if (method !== "get" && !url.includes("/auth/") && typeof window !== "undefined") {
      window.dispatchEvent(new Event("mfg-operations-updated"));
    }
    return response;
  },
  async (error) => {
    const url = error.config?.url || "";
    const isAuthEndpoint = url.includes("/auth/login") || url.includes("/auth/seed-demo-users");

    const requestId = error.response?.headers?.["x-request-id"];
    if (requestId) {
      error.requestId = requestId;
    }

    if (!error.response) {
      if (error.code === "ECONNABORTED") {
        error.isTimeout = true;
        error.userMessage =
          "Backend server timed out while waking up. Please retry in a few seconds.";
      } else {
        error.isNetworkError = true;
        error.userMessage =
          "Backend server unreachable. Please verify network connectivity and API service status.";
      }
    } else if (error.response.status === 401 && !isAuthEndpoint) {
      useAuthStore.getState().logout();
      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    } else if (error.response.status === 403) {
      error.userMessage = error.response.data?.error || "Access restricted: your account lacks permission for this action.";
      error.isForbidden = true;
    } else if (error.response.status === 503) {
      error.userMessage = error.response.data?.error || "Service temporarily unavailable. Please retry shortly.";
    } else if (error.response.status >= 500) {
      error.userMessage = error.response.data?.error || "Internal server error occurred.";
    }

    return Promise.reject(error);
  }
);
