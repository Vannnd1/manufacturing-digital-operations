import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";
import { apiClient } from "../api/client";
import { Factory, LogIn, Eye, EyeOff } from "lucide-react";
import { Button, Input, Label } from "../components/ui";

const currentYear = new Date().getFullYear();
const SHOW_DEMO_LOGIN = import.meta.env.VITE_ENABLE_DEMO_LOGIN !== "false";

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@mfg.com", pass: "admin123", scope: "Full platform, RBAC & audit access" },
  { role: "Manager", email: "manager@mfg.com", pass: "demo123", scope: "PR approvals, operations & OEE overview" },
  { role: "Purchasing", email: "purchasing@mfg.com", pass: "demo123", scope: "PR/PO creation, suppliers & material master" },
  { role: "Warehouse", email: "warehouse@mfg.com", pass: "demo123", scope: "Goods receipts, stock & inventory ledger" },
  { role: "Production", email: "production@mfg.com", pass: "demo123", scope: "Scheduling, BOM reserve & work orders" },
  { role: "Quality", email: "qc@mfg.com", pass: "demo123", scope: "Quality control gate & lot inspections" },
] as const;

export function Login() {
  const [email, setEmail] = useState(SHOW_DEMO_LOGIN ? "admin@mfg.com" : "");
  const [password, setPassword] = useState(SHOW_DEMO_LOGIN ? "admin123" : "");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const setAuth = useAuthStore((state) => state.setAuth);
  const navigate = useNavigate();

  const submitCredentials = async (rawEmail: string, rawPassword: string) => {
    setError("");
    setLoading(true);

    try {
      const cleanEmail = (rawEmail || "").trim();
      const cleanPassword = (rawPassword || "").trim();
      const { data } = await apiClient.post("/auth/login", { email: cleanEmail, password: cleanPassword });
      setAuth(data.token, data.user);
      navigate("/");
    } catch (err: any) {
      const serverError = err.response?.data?.error || err.response?.data?.message;
      if (serverError) {
        setError(serverError);
      } else if (err.message === "Network Error") {
        setError("Network error: Unable to reach the server. Please check your internet or wait for backend wake-up.");
      } else {
        setError(err.message || "An error occurred during login.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCredentials(email, password);
  };

  const selectedDemo = DEMO_ACCOUNTS.find((d) => d.email.toLowerCase() === email.trim().toLowerCase());

  return (
    <div className="min-h-screen bg-[var(--color-sidebar)] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="w-full max-w-md bg-white border border-slate-200 shadow-2xl p-8 sm:p-10 z-10 rounded-2xl">
        <div className="flex items-center justify-center mb-8">
          <div className="brand-bg p-3 rounded-sm shadow-sm transition-colors">
            <Factory className="w-8 h-8" />
          </div>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 text-center tracking-tight mb-2">MfgOps System</h1>
        <p className="text-sm text-slate-500 text-center mb-8 font-medium">Enterprise Manufacturing Platform</p>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <Label htmlFor="email">Work Email</Label>
            <Input
              id="email"
              type="email"
              required
              className="py-2.5"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                className="py-2.5 pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <Button
            type="submit"
            variant="primary"
            disabled={loading}
            className="w-full py-3 mt-4 font-semibold text-sm"
          >
            {loading ? "Authenticating..." : (
              <>
                <LogIn className="w-4 h-4 mr-2" />
                Access System
              </>
            )}
          </Button>
        </form>

        {/* Demo Accounts Selector */}
        {SHOW_DEMO_LOGIN && (
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-stone-400 uppercase tracking-wider">
                Demo Role Accounts
              </span>
              <span className="text-[11px] text-slate-400 dark:text-stone-500">
                Click a role to fill
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((d) => (
                <button
                  key={d.role}
                  type="button"
                  onClick={() => {
                    setEmail(d.email);
                    setPassword(d.pass);
                    setError("");
                  }}
                  className={`py-2 px-2 text-xs font-medium border text-center transition-colors rounded-lg cursor-pointer ${
                    email.trim().toLowerCase() === d.email
                      ? "brand-soft brand-border font-bold"
                      : "bg-slate-50 dark:bg-stone-900 hover:bg-slate-100 dark:hover:bg-stone-800 border-slate-200 dark:border-stone-700 text-slate-700 dark:text-stone-200"
                  }`}
                >
                  {d.role}
                </button>
              ))}
            </div>
            {selectedDemo && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-stone-900/70 border border-slate-200/80 dark:border-stone-800 text-xs">
                <div className="min-w-0">
                  <div className="font-mono font-semibold text-slate-800 dark:text-stone-200 truncate">
                    {selectedDemo.email}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                    {selectedDemo.scope}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void submitCredentials(selectedDemo.email, selectedDemo.pass)}
                  className="shrink-0 px-2.5 py-1 rounded-md brand-bg text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  Sign In
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 text-slate-400 text-xs tracking-wider z-10 flex flex-col items-center gap-3">
        <div>&copy; {currentYear} MfgOps Portfolio Platform. All rights reserved.</div>
      </div>
    </div>
  );
}
