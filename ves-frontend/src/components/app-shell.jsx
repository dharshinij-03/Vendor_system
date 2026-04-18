import { Bell, FileText, Handshake, LayoutDashboard, LayoutGrid, LogOut, Menu, ScrollText, Search, Star, Users, Wallet, X } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "./ui";

const menuByRole = {
  admin: ["dashboard", "admin-users", "admin-monitoring", "admin-logs", "digital-agreements"],
  manager: ["dashboard", "mgr-req-approvals", "mgr-prop-approvals", "mgr-agreements", "mgr-kpi", "digital-agreements"],
  procurement: ["dashboard", "proc-vendors", "proc-requirements", "proc-proposals", "agreements", "proc-workspace", "proc-kpi", "digital-agreements"],
  vendor: ["dashboard", "ven-profile", "ven-requirements", "ven-proposals", "ven-workspace", "ven-agreements", "ven-payments", "digital-agreements"],
};

const meta = {
  dashboard: { icon: LayoutDashboard, label: "Dashboard" },
  "admin-users": { icon: Users, label: "User management" },
  "admin-monitoring": { icon: LayoutGrid, label: "System monitoring" },
  "admin-logs": { icon: ScrollText, label: "Logs & reports" },
  "mgr-req-approvals": { icon: FileText, label: "Requirement approvals" },
  "mgr-prop-approvals": { icon: FileText, label: "Proposal approvals" },
  "mgr-agreements": { icon: Handshake, label: "Agreements (view)" },
  "mgr-kpi": { icon: Star, label: "KPI reports" },
  "proc-vendors": { icon: Users, label: "Vendor management" },
  "proc-requirements": { icon: FileText, label: "Requirement creation" },
  "proc-proposals": { icon: FileText, label: "Proposal evaluation" },
  "proc-workspace": { icon: LayoutGrid, label: "Workspace" },
  "proc-kpi": { icon: Star, label: "KPI evaluation" },
  "ven-profile": { icon: Users, label: "Profile management" },
  "ven-requirements": { icon: FileText, label: "Browse requirements" },
  "ven-proposals": { icon: FileText, label: "Proposal submission" },
  "ven-workspace": { icon: LayoutGrid, label: "Workspace" },
  "ven-agreements": { icon: Handshake, label: "Agreement view" },
  "ven-payments": { icon: Wallet, label: "Payment history" },
  vendors: { icon: Users, label: "Vendors" },
  requirements: { icon: FileText, label: "Requirements" },
  proposals: { icon: FileText, label: "Proposals" },
  agreements: { icon: Handshake, label: "Agreements" },
  "digital-agreements": { icon: ScrollText, label: "Digital agreements" },
  payments: { icon: Wallet, label: "Payments" },
  evaluations: { icon: Star, label: "Evaluation" },
  workspace: { icon: Users, label: "Workspace" },
  "workspace-operations": { icon: LayoutGrid, label: "Operations hub" },
  notifications: { icon: Bell, label: "Notifications" },
};

function navHref(key) {
  if (key === "admin-users") return "/dashboard#users";
  if (key === "admin-monitoring") return "/dashboard#monitoring";
  if (key === "admin-logs") return "/dashboard#logs";
  if (key === "mgr-req-approvals") return "/dashboard#req-approvals";
  if (key === "mgr-prop-approvals") return "/dashboard#proposal-approvals";
  if (key === "mgr-agreements") return "/dashboard#agreements";
  if (key === "mgr-kpi") return "/dashboard#kpi";
  if (key === "proc-vendors") return "/dashboard#proc-vendors";
  if (key === "proc-requirements") return "/dashboard#proc-requirements";
  if (key === "proc-proposals") return "/dashboard#proc-proposals";
  if (key === "proc-workspace") return "/dashboard#proc-workspace";
  if (key === "proc-kpi") return "/dashboard#proc-kpi";
  if (key === "ven-profile") return "/dashboard#ven-profile";
  if (key === "ven-requirements") return "/dashboard#ven-requirements";
  if (key === "ven-proposals") return "/dashboard#ven-proposals";
  if (key === "ven-workspace") return "/dashboard#ven-workspace";
  if (key === "ven-agreements") return "/dashboard#ven-agreements";
  if (key === "ven-payments") return "/dashboard#ven-payments";
  if (key === "digital-agreements") return "/digital-agreements";
  if (key === "workspace-operations") return "/workspace-operations";
  return `/${key}`;
}

function isActiveNav(location, href) {
  const [path, hash = ""] = href.split("#");
  if (location.pathname !== path && !location.pathname.startsWith(`${path}/`)) return false;
  if (!hash) return location.pathname === path || location.pathname.startsWith(`${path}/`);
  return location.pathname === path && (location.hash || "") === `#${hash}`;
}

export default function AppShell({ role, onLogout, children }) {
  const location = useLocation();
  const nav = menuByRole[role] || [];
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#e0e7ff_0,_#f8fafc_38%)] text-slate-900">
      <div className="mx-auto flex max-w-[1500px] gap-5 px-3 py-4 md:px-5">
        <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] w-72 shrink-0 rounded-3xl border border-slate-200/70 bg-slate-950 p-4 text-slate-100 shadow-2xl md:flex md:flex-col">
          <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-indigo-100">Workspace</p>
            <h2 className="mt-1 text-xl font-bold">VES Platform</h2>
            <p className="mt-1 text-xs text-indigo-100">Role-Based Procurement Intelligence</p>
          </div>

          <nav className="mt-5 space-y-1">
            {nav.map((key) => {
              const Icon = meta[key].icon;
              const href = navHref(key);
              const active = isActiveNav(location, href);
              return (
                <Link
                  key={key}
                  to={href}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active ? "bg-indigo-600 text-white shadow-lg" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon size={17} />
                  <span>{meta[key].label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto rounded-2xl border border-slate-700 bg-slate-900/60 p-3">
            <p className="text-xs text-slate-400">Signed in as</p>
            <p className="mt-1 text-sm font-semibold capitalize text-white">{role}</p>
            <Button variant="ghost" onClick={onLogout} className="mt-2 w-full justify-start text-slate-300 hover:bg-slate-800 hover:text-white">
              <LogOut size={15} />
              Logout
            </Button>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="mb-5 rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold tracking-tight">Vendor Evaluation System</h1>
                <p className="text-sm text-slate-500">Workflow optimization with enterprise-grade RBAC</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setMobileNavOpen((prev) => !prev)}
                  className="rounded-xl border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50 md:hidden"
                >
                  {mobileNavOpen ? <X size={16} /> : <Menu size={16} />}
                </button>
                <div className="hidden items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 md:flex">
                  <Search size={15} className="text-slate-400" />
                  <input className="w-44 bg-transparent text-sm outline-none" placeholder="Search module..." />
                </div>
                <button className="rounded-xl border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50">
                  <Bell size={16} />
                </button>
                <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold capitalize text-indigo-700 ring-1 ring-indigo-200">
                  {role}
                </span>
              </div>
            </div>
            {mobileNavOpen && (
              <div className="mt-4 space-y-1 rounded-2xl border border-slate-200 bg-slate-50 p-2 md:hidden">
                {nav.map((key) => {
                  const Icon = meta[key].icon;
                  const href = navHref(key);
                  const active = isActiveNav(location, href);
                  return (
                    <Link
                      key={key}
                      to={href}
                      onClick={() => setMobileNavOpen(false)}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm ${
                        active ? "bg-indigo-600 text-white" : "text-slate-700 hover:bg-white"
                      }`}
                    >
                      <Icon size={16} />
                      {meta[key].label}
                    </Link>
                  );
                })}
                <Button variant="danger" className="mt-2 w-full" onClick={onLogout}>
                  <LogOut size={15} />
                  Logout
                </Button>
              </div>
            )}
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
