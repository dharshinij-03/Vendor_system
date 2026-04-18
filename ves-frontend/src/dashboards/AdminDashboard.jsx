import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { usersApi, logsApi, vendorsApi } from "../lib/api";
import { useToast } from "../context/ToastContext.jsx";
import { Badge, Button, Card, Modal, SectionTitle, Spinner, StatCard } from "../components/ui";

const roles = ["admin", "manager", "procurement", "vendor"];
const statuses = ["active", "inactive", "pending"];

export default function AdminDashboard() {
  const location = useLocation();
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [logSearch, setLogSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [modal, setModal] = useState({ type: null, user: null });
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "procurement", status: "active" });
  const [editForm, setEditForm] = useState({ name: "", role: "procurement", status: "active" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [u, l, v] = await Promise.all([usersApi.list({ limit: 200 }), logsApi.list({ limit: 200 }), vendorsApi.list({ limit: 200 })]);
      setUsers(u.data.users || []);
      setLogs(l.data.logs || []);
      setVendors(v.data.vendors || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const hash = (location.hash || "").replace("#", "").trim();
    if (!hash) return;
    const el = document.getElementById(hash);
    if (!el) return;
    // Allow layout to settle (header height, async renders)
    window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }, [location.hash]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter && u.status !== statusFilter) return false;
      if (!q) return true;
      return (u.name || "").toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q);
    });
  }, [roleFilter, search, statusFilter, users]);

  const actionTypes = useMemo(() => {
    const set = new Set();
    for (const l of logs) if (l?.actionType) set.add(l.actionType);
    return Array.from(set).sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter && l.actionType !== actionFilter) return false;
      if (!q) return true;
      const actor = (l.actor?.name || "") + " " + (l.actor?.email || "");
      const hay = `${actor} ${l.actionType || ""} ${l.details || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [actionFilter, logSearch, logs]);

  const createUser = async (e) => {
    e.preventDefault();
    try {
      await usersApi.create(form);
      success("User created.");
      setModal({ type: null, user: null });
      setForm({ name: "", email: "", password: "", role: "procurement", status: "active" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Create failed.");
    }
  };

  const saveUser = async () => {
    const u = modal.user;
    if (!u) return;
    try {
      await usersApi.update(u._id, { name: editForm.name, role: editForm.role, status: editForm.status });
      success("User updated.");
      setModal({ type: null, user: null });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Update failed.");
    }
  };

  const deleteUser = async () => {
    const u = modal.user;
    if (!u) return;
    try {
      await usersApi.remove(u._id);
      success("User deleted.");
      setModal({ type: null, user: null });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Delete failed.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-600">
        <Spinner />
        Loading admin dashboard…
      </div>
    );
  }

  const activeVendors = vendors.filter((v) => v.status === "approved").length;
  const view = (location.hash || "").replace("#", "").trim(); // users | monitoring | logs | ""
  const showAll = !view;

  const inlineUpdateUser = async (userId, patch) => {
    try {
      await usersApi.update(userId, patch);
      success("User updated.");
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Update failed.");
    }
  };

  return (
    <div className="space-y-8">
      {showAll ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Total users" value={String(users.length)} />
          <StatCard label="Active vendors" value={String(activeVendors)} />
          <StatCard label="System logs" value={String(logs.length)} />
        </div>
      ) : null}

      {(showAll || view === "users") && (
        <div id="users" className="scroll-mt-28">
        <Card>
        <SectionTitle
          title="User management"
          subtitle="Create, update roles, deactivate users"
          action={<Button onClick={() => setModal({ type: "create", user: null })}>New user</Button>}
        />
        <div className="mb-3 flex flex-wrap gap-2">
          <input
            className="max-w-xs flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Search name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">All roles</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => (
                <tr key={u._id} className="bg-white">
                  <td className="px-4 py-3 font-medium">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm capitalize"
                      value={u.role}
                      onChange={(e) => inlineUpdateUser(u._id, { role: e.target.value })}
                    >
                      {roles.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm"
                      value={u.status}
                      onChange={(e) => inlineUpdateUser(u._id, { status: e.target.value })}
                    >
                      {statuses.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" className="mr-2 h-8 px-2 text-xs" onClick={() => {
                      setEditForm({ name: u.name, role: u.role, status: u.status });
                      setModal({ type: "edit", user: u });
                    }}>
                      Edit
                    </Button>
                    <Button variant="danger" className="h-8 px-2 text-xs" onClick={() => setModal({ type: "delete", user: u })}>
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </Card>
        </div>
      )}

      {(showAll || view === "monitoring") && (
        <div id="monitoring" className="scroll-mt-28">
        <Card>
        <SectionTitle title="System monitoring" subtitle="Recent system activity events" />
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[800px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.slice(0, 15).map((log) => (
                <tr key={log._id} className="bg-white">
                  <td className="px-4 py-2 text-xs text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2">{log.actor?.name || "—"}</td>
                  <td className="px-4 py-2">{log.actionType}</td>
                  <td className="px-4 py-2 text-xs text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {logs.length === 0 ? <p className="p-4 text-sm text-slate-500">No log entries yet.</p> : null}
        </div>
        </Card>
        </div>
      )}

      {(showAll || view === "logs") && (
        <div id="logs" className="scroll-mt-28">
        <Card>
        <SectionTitle title="Logs & reports" subtitle="Filter and review full activity log stream" />
        <div className="mb-3 flex flex-wrap gap-2">
          <input
            className="max-w-sm flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Search logs (actor, action, details)"
            value={logSearch}
            onChange={(e) => setLogSearch(e.target.value)}
          />
          <select className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
            <option value="">All actions</option>
            {actionTypes.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.slice(0, 80).map((log) => (
                <tr key={log._id} className="bg-white">
                  <td className="px-4 py-2 text-xs text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2">{log.actor?.name || "—"}</td>
                  <td className="px-4 py-2 text-xs text-slate-600 capitalize">{log.actor?.role || "—"}</td>
                  <td className="px-4 py-2">{log.actionType}</td>
                  <td className="px-4 py-2 text-xs text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredLogs.length === 0 ? <p className="p-4 text-sm text-slate-500">No matching log entries.</p> : null}
        </div>
        </Card>
        </div>
      )}

      <Modal open={modal.type === "create"} title="Create user" onClose={() => setModal({ type: null, user: null })}>
        <form className="space-y-3" onSubmit={createUser}>
          <input required className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input required type="email" className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input required minLength={6} className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <select className="w-full rounded-xl border px-3 py-2 text-sm" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select className="w-full rounded-xl border px-3 py-2 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <Button type="submit">Create</Button>
        </form>
      </Modal>

      <Modal
        open={modal.type === "edit"}
        title="Edit user"
        onClose={() => setModal({ type: null, user: null })}
        footer={
          <>
            <Button variant="outline" onClick={() => setModal({ type: null, user: null })}>
              Cancel
            </Button>
            <Button onClick={saveUser}>Save</Button>
          </>
        }
      >
        <div className="space-y-3">
          <input className="w-full rounded-xl border px-3 py-2 text-sm" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
          <select className="w-full rounded-xl border px-3 py-2 text-sm" value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select className="w-full rounded-xl border px-3 py-2 text-sm" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
            {["active", "inactive", "pending"].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Modal>

      <Modal
        open={modal.type === "delete"}
        title="Delete user?"
        onClose={() => setModal({ type: null, user: null })}
        footer={
          <>
            <Button variant="outline" onClick={() => setModal({ type: null, user: null })}>
              Cancel
            </Button>
            <Button variant="danger" onClick={deleteUser}>
              Delete
            </Button>
          </>
        }
      >
        <p>This will remove {modal.user?.email} from the system.</p>
      </Modal>
    </div>
  );
}
