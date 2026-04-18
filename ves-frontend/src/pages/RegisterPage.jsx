import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Sparkles } from "lucide-react";
import { Button, Card } from "../components/ui";
import { authApi } from "../lib/api";

const REGISTER_ROLE_OPTIONS = [
  { value: "vendor", label: "Vendor — register my company" },
  { value: "procurement", label: "Procurement — internal operations" },
  { value: "manager", label: "Manager — approvals & KPI oversight" },
  { value: "admin", label: "Admin — users, logs, governance" },
];

const VENDOR_CATEGORIES = ["IT Infrastructure", "Software", "Logistics", "Construction", "Consulting", "Manufacturing", "Other"];

export default function RegisterPage({ onRegistered }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("vendor");
  const [companyName, setCompanyName] = useState("");
  const [category, setCategory] = useState("Other");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email.trim() || !password) {
      setError("Name, email, and password are required.");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        phone: phone.trim() || undefined,
        country: country.trim() || undefined,
        ...(role === "vendor"
          ? {
              companyName: companyName.trim() || undefined,
              category: category.trim() || undefined,
            }
          : {}),
      };
      const { data } = await authApi.register(payload);
      if (!data?.user?.role || !data?.token) {
        setError("Unexpected response from server.");
        return;
      }
      onRegistered({
        role: data.user.role,
        token: data.token,
        userId: data.user.id,
      });
    } catch (err) {
      const d = err.response?.data;
      const first = Array.isArray(d?.errors) && d.errors[0]?.message;
      setError(first || d?.message || "Registration failed. Try a different email.");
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
            Join the platform
          </div>
          <h1 className="mt-5 text-3xl font-bold leading-tight">Create your account</h1>
          <p className="mt-3 text-sm text-indigo-100">
            Choose your role on the form. Vendors start as pending until procurement approves your company profile.
          </p>
          <div className="mt-8 space-y-3 text-sm text-indigo-100">
            <p>- Vendors: company profile submitted for procurement approval</p>
            <p>- Procurement, Manager, Admin: active immediately after signup</p>
          </div>
        </div>

        <Card className="m-3 rounded-2xl border-slate-200 p-7 md:m-5">
          <div className="mb-5">
            <div className="mb-3 inline-flex rounded-xl bg-indigo-100 p-2 text-indigo-700">
              <ShieldCheck size={20} />
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Register</h2>
            <p className="mt-1 text-sm text-slate-500">Select a role, then complete the fields for that account type.</p>
          </div>

          <form className="space-y-3" onSubmit={handleRegister}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
              placeholder="Full name"
              autoComplete="name"
            />
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
              placeholder="Email address"
              type="email"
              autoComplete="email"
            />
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
              placeholder="Password (min. 6 characters)"
              type="password"
              autoComplete="new-password"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
              aria-label="Account role"
            >
              {REGISTER_ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            {role === "vendor" ? (
              <>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
                  placeholder="Company name"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
                  aria-label="Vendor category"
                >
                  {VENDOR_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
                placeholder="Phone (optional)"
              />
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none ring-indigo-200 focus:ring-2"
                placeholder="Country (optional)"
              />
            </div>

            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <Button type="submit" className="w-full py-2.5" disabled={loading}>
              {loading ? "Creating account…" : "Create account"}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link to="/" className="font-semibold text-indigo-600 hover:text-indigo-500">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
