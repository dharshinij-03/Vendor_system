import ManagerDashboard from "../dashboards/ManagerDashboard";
import ProcurementDashboard from "../dashboards/ProcurementDashboard";
import VendorDashboard from "../dashboards/VendorDashboard";
import AdminDashboard from "../dashboards/AdminDashboard";

export default function DashboardPage({ role }) {
  if (role === "manager") return <ManagerDashboard />;
  if (role === "procurement") return <ProcurementDashboard />;
  if (role === "vendor") return <VendorDashboard />;
  if (role === "admin") return <AdminDashboard />;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600">
      Unknown role.
    </div>
  );
}
