import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Sparkles } from "lucide-react";
import { Button, Card } from "../components/ui";
import { authApi } from "../lib/api";

const ROLE_OPTIONS = [
  { value: "", label: "Select your role" },
  { value: "admin", label: "Admin — platform oversight" },
  { value: "manager", label: "Manager — approvals & decisions" },
  { value: "procurement", label: "Procurement — operations" },
  { value: "vendor", label: "Vendor — external supplier" },
];

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter email and password to sign in.");
      return;
    }
    if (!role) {
      setError("Choose your role from the list.");
      return;
    }
    setLoading(true);
    try {
      const { data } = await authApi.login({ email: email.trim(), password, role });
      if (!data?.user?.role || !data?.token) {
        setError("Unexpected response from server.");
        return;
      }
      onLogin({
        role: data.user.role,
        token: data.token,
        userId: data.user.id,
      });
    } catch (err) {
      const d = err.response?.data;
      const first = Array.isArray(d?.errors) && d.errors[0]?.message;
      setError(first || d?.message || "Sign in failed. Check credentials and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 p-4">
      <div className="absolute -left-16 -top-20 h-72 w-72 rounded-full bg-indigo-500/30 blur-3xl" />
      <div className="absolute -bottom-20 -right-20 h-80 w-80 rounded-full bg-violet-500/30 blur-3xl" />

      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-700/60 bg-white/95 shadow-2xl md:grid-cols-2">
        <div className="hidden bg-gradient-to-br from-indigo-700 via-violet-700 to-slate-900 p-8 text-white md:block">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
            <Sparkles size={14} />
            Professional Procurement Suite
          </div>
          <h1 className="mt-5 text-3xl font-bold leading-tight">Vendor Evaluation System</h1>
          <p className="mt-3 text-sm text-indigo-100">
            End-to-end vendor onboarding, approval workflow, agreement lifecycle, and KPI-based rankings in one modern dashboard.
          </p>
          <div className="mt-8 space-y-3 text-sm text-indigo-100">
            <p>- Manager-controlled final approvals</p>
            <p>- Procurement-driven operations</p>
            <p>- Secure vendor workspace and progress tracking</p>
          </div>
        </div>

        <Card className="m-3 rounded-2xl border-slate-200 p-7 md:m-5">
          <div className="mb-5">
            <div className="mb-3 inline-flex rounded-xl bg-indigo-100 p-2 text-indigo-700">
              <ShieldCheck size={20} />
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Sign in to continue</h2>
            <p className="mt-1 text-sm text-slate-500">Pick the role for this account so we route you to the right workspace.</p>
          </div>

          <form className="space-y-3" onSubmit={handleSignIn}>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
              aria-label="Account role"
            >
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value || "placeholder"} value={o.value} disabled={o.value === ""}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
              placeholder="Email address"
              type="email"
              autoComplete="username"
            />
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
              placeholder="Password"
              type="password"
              autoComplete="current-password"
            />
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <Button type="submit" className="w-full py-2.5" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-600">
            New user?{" "}
            <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-500">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
