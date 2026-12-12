import { create } from "zustand";
import { useStockStore } from "./useStockStore";
import { IS_MOCK_MODE } from "../api/env";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  setAuth: (token: string, user: AuthUser) => void;
  logout: () => void;
}

const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return atob(padded + "=".repeat(padLen));
}

export function isTokenValidForSession(token: string | null | undefined): boolean {
  if (!token || typeof token !== "string") return false;
  const trimmed = token.trim();
  if (!trimmed) return false;

  // Standalone mock tokens are never valid against a real backend
  if (trimmed.startsWith("demo-jwt-token-")) {
    if (!IS_MOCK_MODE) return false;
    const match = trimmed.match(/^demo-jwt-token-(\d+)$/);
    if (match) {
      const issuedAt = Number(match[1]);
      if (Number.isFinite(issuedAt) && Date.now() - issuedAt > SESSION_MAX_AGE_MS) {
        return false;
      }
    }
    return true;
  }

  // Standard 3-segment JWT: enforce exp claim when present
  const parts = trimmed.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(decodeBase64Url(parts[1]));
      if (typeof payload?.exp === "number" && payload.exp * 1000 <= Date.now()) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  return true;
}

function isValidUser(val: unknown): val is AuthUser {
  if (!val || typeof val !== "object") return false;
  const candidate = val as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.email === "string" &&
    candidate.email.trim().length > 0 &&
    typeof candidate.role === "string" &&
    candidate.role.trim().length > 0
  );
}

export function isSessionValid(
  token: string | null | undefined,
  user: AuthUser | null | undefined
): boolean {
  return isTokenValidForSession(token) && isValidUser(user);
}

function clearLegacyLocalAuth(): void {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

function getInitialAuth(): { token: string | null; user: AuthUser | null } {
  try {
    // Always purge legacy persistent localStorage auth so fresh visits start at /login
    clearLegacyLocalAuth();

    const token = sessionStorage.getItem("token")?.trim() || null;
    const rawUser = sessionStorage.getItem("user");
    const user = rawUser ? JSON.parse(rawUser) : null;

    if (!isSessionValid(token, user)) {
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("user");
      return { token: null, user: null };
    }

    return { token, user };
  } catch {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    return { token: null, user: null };
  }
}

const initialAuth = getInitialAuth();

export const useAuthStore = create<AuthState>((set) => ({
  token: initialAuth.token,
  user: initialAuth.user,
  setAuth: (token, user) => {
    clearLegacyLocalAuth();
    sessionStorage.setItem("token", token);
    sessionStorage.setItem("user", JSON.stringify(user));
    useStockStore.getState().reset();
    set({ token, user });
  },
  logout: () => {
    clearLegacyLocalAuth();
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    useStockStore.getState().reset();
    set({ token: null, user: null });
  },
}));
