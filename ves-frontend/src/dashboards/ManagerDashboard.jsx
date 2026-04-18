import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { requirementsApi, proposalsApi, agreementsApi, evaluationsApi, vendorsApi } from "../lib/api";
import { useToast } from "../context/ToastContext.jsx";
import { Badge, Button, Card, Modal, SectionTitle, Spinner, StatCard } from "../components/ui";

function StatusBadge({ status }) {
  const s = `${status}`.toLowerCase();
  if (s === "approved" || s === "active") return <Badge value="Approved" />;
  if (s === "rejected") return <Badge value="Rejected" />;
  return <Badge value="Pending" />;
}

export default function ManagerDashboard() {
  const location = useLocation();
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const [pendingReqs, setPendingReqs] = useState([]);
  const [shortlisted, setShortlisted] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [rankings, setRankings] = useState([]);
  const [totalReqs, setTotalReqs] = useState(0);
  const [approvedVendors, setApprovedVendors] = useState(0);

  const [modal, setModal] = useState({ type: null, item: null, reason: "" });
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadErr("");
    try {
      const [pend, props, agr, rank, allReq, vendorsRes] = await Promise.all([
        requirementsApi.pending(),
        proposalsApi.shortlisted(),
        agreementsApi.list(),
        evaluationsApi.rankings(),
        requirementsApi.list({ limit: 500 }),
        vendorsApi.list({ status: "approved", limit: 500 }),
      ]);
      setPendingReqs(pend.data.requirements || []);
      setShortlisted(props.data.proposals || []);
      setAgreements(agr.data.agreements || []);
      setRankings(rank.data.rankings || []);
      setTotalReqs(allReq.data.total ?? (allReq.data.requirements || []).length);
      setApprovedVendors(vendorsRes.data.total ?? (vendorsRes.data.vendors || []).length);
    } catch (e) {
      setLoadErr(e.response?.data?.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const hash = (location.hash || "").replace("#", "").trim();
    if (!hash) return;
    const el = document.getElementById(hash);
    if (!el) return;
    window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }, [location.hash]);

  const chartData = useMemo(
    () =>
      (rankings || []).slice(0, 8).map((r) => ({
        name: r.vendor?.companyName?.slice(0, 14) || "Vendor",
        score: r.scores?.overall ?? 0,
      })),
    [rankings]
  );

  const closeModal = () => setModal({ type: null, item: null, reason: "" });

  const confirmReq = async (approve) => {
    const item = modal.item;
    if (!item) return;
    setActing(true);
    try {
      if (approve) await requirementsApi.approve(item._id);
      else await requirementsApi.reject(item._id, modal.reason || "Rejected by manager");
      success(approve ? "Requirement approved." : "Requirement rejected.");
      closeModal();
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Action failed.");
    } finally {
      setActing(false);
    }
  };

  const confirmProp = async (approve) => {
    const item = modal.item;
    if (!item) return;
    setActing(true);
    try {
      if (approve) await proposalsApi.approve(item._id);
      else await proposalsApi.reject(item._id, modal.reason || "Rejected by manager");
      success(approve ? "Proposal approved." : "Proposal rejected.");
      closeModal();
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Action failed.");
    } finally {
      setActing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-600">
        <Spinner />
        Loading manager dashboard…
      </div>
    );
  }

  if (loadErr) {
    return (
      <Card className="border-rose-200 bg-rose-50 text-rose-800">
        <p className="font-semibold">Could not load data</p>
        <p className="mt-1 text-sm">{loadErr}</p>
        <Button className="mt-3" onClick={load}>
          Retry
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {!(location.hash || "").trim() ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total requirements" value={String(totalReqs)} hint="All statuses" />
          <StatCard label="Pending approvals" value={String(pendingReqs.length)} hint="Requirements awaiting you" />
          <StatCard label="Approved vendors" value={String(approvedVendors)} hint="Active vendor registrations" />
          <StatCard label="Shortlisted proposals" value={String(shortlisted.length)} hint="Awaiting final decision" />
        </div>
      ) : null}

      {(!(location.hash || "").trim() || location.hash === "#kpi") && (
        <div id="kpi" className="scroll-mt-28">
          <Card>
            <SectionTitle title="KPI reports dashboard" subtitle="Vendor ranking from evaluation averages" />
            {chartData.length === 0 ? (
              <p className="text-sm text-slate-500">No ranking data yet.</p>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Bar dataKey="score" fill="#6366f1" radius={[6, 6, 0, 0]} name="Overall score" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Line type="monotone" dataKey="score" stroke="#7c3aed" strokeWidth={2} dot />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {(!(location.hash || "").trim() || location.hash === "#req-approvals") && (
        <div id="req-approvals" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Requirement approval list" subtitle="Procurement submissions — approve or reject" />
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Budget</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Created by</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingReqs.map((r) => (
                    <tr key={r._id} className="bg-white">
                      <td className="px-4 py-3 font-medium text-slate-900">{r.title}</td>
                      <td className="px-4 py-3">₹{Number(r.budget).toLocaleString()}</td>
                      <td className="px-4 py-3 capitalize">{r.priority}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-600">{r.createdBy?.name || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="outline" className="mr-2 h-8 px-2 text-xs" onClick={() => setModal({ type: "req-reject", item: r, reason: "" })}>
                          Reject
                        </Button>
                        <Button className="h-8 px-2 text-xs" onClick={() => setModal({ type: "req-approve", item: r, reason: "" })}>
                          Approve
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {pendingReqs.length === 0 ? <p className="p-4 text-sm text-slate-500">No pending requirements.</p> : null}
            </div>
          </Card>
        </div>
      )}

      {(!(location.hash || "").trim() || location.hash === "#proposal-approvals") && (
        <div id="proposal-approvals" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Proposal approval list" subtitle="Shortlisted by procurement — final decision" />
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[800px] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Requirement</th>
                    <th className="px-4 py-3">Vendor</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Timeline</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shortlisted.map((p) => (
                    <tr key={p._id} className="bg-white">
                      <td className="px-4 py-3 font-medium">{p.requirement?.title}</td>
                      <td className="px-4 py-3">{p.vendor?.companyName || p.vendor?.user?.name}</td>
                      <td className="px-4 py-3">₹{Number(p.proposedPrice).toLocaleString()}</td>
                      <td className="px-4 py-3 text-slate-600">{p.timeline}</td>
                      <td className="px-4 py-3">
                        <Badge value="Shortlisted" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="outline" className="mr-2 h-8 px-2 text-xs" onClick={() => setModal({ type: "prop-reject", item: p, reason: "" })}>
                          Reject
                        </Button>
                        <Button className="h-8 px-2 text-xs" onClick={() => setModal({ type: "prop-approve", item: p, reason: "" })}>
                          Approve
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shortlisted.length === 0 ? <p className="p-4 text-sm text-slate-500">No shortlisted proposals.</p> : null}
            </div>
          </Card>
        </div>
      )}

      {(!(location.hash || "").trim() || location.hash === "#agreements") && (
        <div id="agreements" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Agreements view (read-only)" subtitle="Monitor contract status — no edits from this role" />
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Requirement</th>
                    <th className="px-4 py-3">Vendor</th>
                    <th className="px-4 py-3">Final price</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {agreements.map((a) => (
                    <tr key={a._id} className="bg-white">
                      <td className="px-4 py-3 font-medium">{a.requirement?.title}</td>
                      <td className="px-4 py-3">{a.vendor?.companyName || a.vendor?.user?.name}</td>
                      <td className="px-4 py-3">₹{Number(a.finalPrice).toLocaleString()}</td>
                      <td className="px-4 py-3 capitalize">
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {agreements.length === 0 ? <p className="p-4 text-sm text-slate-500">No agreements yet.</p> : null}
            </div>
          </Card>
        </div>
      )}

      {(!(location.hash || "").trim() || location.hash === "#kpi") && (
        <Card>
          <SectionTitle title="KPI reports" subtitle="Vendor ranking detail" />
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3">Overall</th>
                  <th className="px-4 py-3">Quality</th>
                  <th className="px-4 py-3">Cost</th>
                  <th className="px-4 py-3">Delivery</th>
                  <th className="px-4 py-3">Service</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankings.map((row) => {
                  const top = row.rank <= 3;
                  const topStyle = row.rank === 1 ? "bg-amber-50" : row.rank === 2 ? "bg-slate-50" : row.rank === 3 ? "bg-orange-50" : "bg-white";
                  return (
                    <tr key={row.rank} className={topStyle}>
                      <td className="px-4 py-3 font-semibold">
                        #{row.rank}{" "}
                        {row.rank === 1 ? <span className="ml-1 rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-900">Top 1</span> : null}
                        {row.rank === 2 ? <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-800">Top 2</span> : null}
                        {row.rank === 3 ? <span className="ml-1 rounded-full bg-orange-200 px-2 py-0.5 text-[11px] font-semibold text-orange-900">Top 3</span> : null}
                      </td>
                      <td className="px-4 py-3 font-medium">{row.vendor?.companyName}</td>
                      <td className="px-4 py-3">{row.scores?.overall}</td>
                      <td className="px-4 py-3">{row.scores?.quality}</td>
                      <td className="px-4 py-3">{row.scores?.cost}</td>
                      <td className="px-4 py-3">{row.scores?.delivery}</td>
                      <td className="px-4 py-3">{row.scores?.service}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rankings.length === 0 ? <p className="p-4 text-sm text-slate-500">No evaluations yet.</p> : null}
          </div>
        </Card>
      )}

      <Modal
        open={!!modal.type}
        title={
          modal.type === "req-approve"
            ? "Approve requirement?"
            : modal.type === "req-reject"
              ? "Reject requirement?"
              : modal.type === "prop-approve"
                ? "Approve proposal?"
                : modal.type === "prop-reject"
                  ? "Reject proposal?"
                  : "Confirm"
        }
        onClose={closeModal}
        footer={
          <>
            <Button variant="outline" onClick={closeModal} disabled={acting}>
              Cancel
            </Button>
            {modal.type === "req-approve" ? (
              <Button onClick={() => confirmReq(true)} disabled={acting}>
                {acting ? "Working…" : "Confirm approve"}
              </Button>
            ) : null}
            {modal.type === "req-reject" ? (
              <Button variant="danger" onClick={() => confirmReq(false)} disabled={acting}>
                {acting ? "Working…" : "Confirm reject"}
              </Button>
            ) : null}
            {modal.type === "prop-approve" ? (
              <Button onClick={() => confirmProp(true)} disabled={acting}>
                {acting ? "Working…" : "Confirm approve"}
              </Button>
            ) : null}
            {modal.type === "prop-reject" ? (
              <Button variant="danger" onClick={() => confirmProp(false)} disabled={acting}>
                {acting ? "Working…" : "Confirm reject"}
              </Button>
            ) : null}
          </>
        }
      >
        {(modal.type === "req-reject" || modal.type === "prop-reject") && (
          <div className="mt-2">
            <label className="text-xs font-semibold text-slate-600">Reason (optional)</label>
            <textarea
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              rows={3}
              value={modal.reason}
              onChange={(e) => setModal((m) => ({ ...m, reason: e.target.value }))}
            />
          </div>
        )}
        {(modal.type === "req-approve" || modal.type === "prop-approve") && <p>This action cannot be undone from the UI.</p>}
      </Modal>
    </div>
  );
}
