import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import AppShell from "./components/app-shell";
import RoleRoute from "./components/RoleRoute.jsx";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import { authApi } from "./lib/api";
import {
  AgreementsPage,
  EvaluationsPage,
  NotificationsPage,
  PaymentsPage,
  ProposalsPage,
  RequirementsPage,
  WorkspacePage,
  VendorsPage,
} from "./pages/ResourcePages";
import DigitalAgreementHub from "./modules/DigitalAgreementHub.jsx";
import PostWorkspaceHub from "./modules/PostWorkspaceHub.jsx";

const validRoles = new Set(["admin", "manager", "procurement", "vendor"]);

export default function App() {
  const [role, setRole] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const onUnauthorized = () => {
      setRole(null);
    };
    window.addEventListener("ves:unauthorized", onUnauthorized);
    return () => window.removeEventListener("ves:unauthorized", onUnauthorized);
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      const token = localStorage.getItem("ves_token");
      if (token) {
        try {
          const { data } = await authApi.me();
          const u = data?.user;
          if (u?.role && validRoles.has(u.role)) {
            localStorage.setItem("ves_role", u.role);
            const uid = u.id ?? u._id;
            if (uid != null) localStorage.setItem("ves_user_id", String(uid));
            setRole(u.role);
          } else {
            localStorage.removeItem("ves_token");
            localStorage.removeItem("ves_user_id");
            localStorage.removeItem("ves_role");
            setRole(null);
          }
        } catch {
          localStorage.removeItem("ves_token");
          localStorage.removeItem("ves_user_id");
          localStorage.removeItem("ves_role");
          setRole(null);
        }
      } else {
        localStorage.removeItem("ves_role");
        localStorage.removeItem("ves_user_id");
        setRole(null);
      }
      setAuthChecked(true);
    };
    bootstrap();
  }, []);

  const login = ({ role: nextRole, token, userId }) => {
    if (token) localStorage.setItem("ves_token", token);
    else localStorage.removeItem("ves_token");
    if (userId != null && userId !== "") localStorage.setItem("ves_user_id", String(userId));
    else localStorage.removeItem("ves_user_id");
    localStorage.setItem("ves_role", nextRole);
    setRole(nextRole);
  };

  const logout = () => {
    localStorage.removeItem("ves_role");
    localStorage.removeItem("ves_token");
    localStorage.removeItem("ves_user_id");
    setRole(null);
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
        Loading session…
      </div>
    );
  }

  if (!role) {
    return (
      <Routes>
        <Route path="/register" element={<RegisterPage onRegistered={login} />} />
        <Route path="*" element={<LoginPage onLogin={login} />} />
      </Routes>
    );
  }

  return (
    <AppShell role={role} onLogout={logout}>
      <Routes>
        <Route path="/dashboard" element={<DashboardPage role={role} />} />
        <Route
          path="/vendors"
          element={
            <RoleRoute role={role} allow={["procurement"]}>
              <VendorsPage role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/requirements"
          element={
            <RoleRoute role={role} allow={["procurement"]}>
              <RequirementsPage role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/proposals"
          element={
            <RoleRoute role={role} allow={["procurement"]}>
              <ProposalsPage role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/agreements"
          element={
            <RoleRoute role={role} allow={["procurement"]}>
              <AgreementsPage role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/digital-agreements"
          element={
            <RoleRoute role={role} allow={["procurement", "vendor", "manager", "admin"]}>
              <DigitalAgreementHub role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/payments"
          element={
            <RoleRoute role={role} allow={["procurement"]}>
              <PaymentsPage role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/evaluations"
          element={
            <RoleRoute role={role} allow={["procurement", "vendor"]}>
              <EvaluationsPage role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/workspace"
          element={
            <RoleRoute role={role} allow={["procurement"]}>
              <WorkspacePage role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/workspace-operations"
          element={
            <RoleRoute role={role} allow={["vendor", "procurement"]}>
              <PostWorkspaceHub role={role} />
            </RoleRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <RoleRoute role={role} allow={["vendor", "procurement"]}>
              <NotificationsPage />
            </RoleRoute>
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppShell>
  );
}
