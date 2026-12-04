import axios, { type InternalAxiosRequestConfig, type AxiosResponse } from "axios";
import { useAuthStore } from "../store/useAuthStore";
import { handleMockRequest } from "./mockHandler";

// Use built-in standalone simulation when VITE_USE_MOCK=true, or when hosted as a
// standalone static frontend on *.vercel.app without a configured VITE_API_URL backend.
const isStaticVercelWithoutBackend =
  typeof window !== "undefined" &&
  window.location.hostname.endsWith(".vercel.app") &&
  !import.meta.env.VITE_API_URL &&
  import.meta.env.VITE_USE_MOCK !== "false";

export const IS_MOCK_MODE =
  import.meta.env.VITE_USE_MOCK === "true" || isStaticVercelWithoutBackend;

function resolveApiBaseUrl(): string {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return "/api";
  }
  return "http://localhost:3001/api";
}

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: IS_MOCK_MODE ? 2000 : 15000,
});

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
      error.isNetworkError = true;
      error.userMessage = "Backend server unreachable. Please verify network connectivity and API service status.";
    } else if (error.response.status === 401 && !isAuthEndpoint) {
      useAuthStore.getState().logout();
      window.location.href = "/login";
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
