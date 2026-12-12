// Shared frontend API environment resolution (kept separate from client.ts to avoid circular imports)

const configuredApiUrl = (import.meta.env.VITE_API_URL || "").trim();

const isStaticVercelWithoutBackend =
  typeof window !== "undefined" &&
  window.location.hostname.endsWith(".vercel.app") &&
  !configuredApiUrl &&
  import.meta.env.VITE_USE_MOCK !== "false";

export const IS_MOCK_MODE =
  import.meta.env.VITE_USE_MOCK === "true" || isStaticVercelWithoutBackend;

export function resolveApiBaseUrl(): string {
  if (configuredApiUrl) {
    return configuredApiUrl;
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
