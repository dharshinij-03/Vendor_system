import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { vendorsApi, requirementsApi, proposalsApi, evaluationsApi } from "../lib/api";
import { useToast } from "../context/ToastContext.jsx";
import { Badge, Button, Card, Modal, SectionTitle, Spinner, StatCard } from "../components/ui";
import { WorkspacePage } from "../pages/ResourcePages.jsx";

export default function ProcurementDashboard() {
  const location = useLocation();
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [vendors, setVendors] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [rankings, setRankings] = useState([]);
  const [evalVendorId, setEvalVendorId] = useState("");
  const [scores, setScores] = useState({ qualityScore: 80, costScore: 80, deliveryScore: 80, serviceScore: 80, notes: "" });
  const [modal, setModal] = useState({ type: null, item: null, reason: "" });
  const [acting, setActing] = useState(false);
  const [compareReq, setCompareReq] = useState("");
  const [compareProps, setCompareProps] = useState([]);
  const [vendorSearch, setVendorSearch] = useState("");
  const [vendorStatus, setVendorStatus] = useState("");
  const [reqForm, setReqForm] = useState({ title: "", description: "", budget: "", deadline: "", priority: "medium", category: "Other" });
  const [reqEdit, setReqEdit] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [v, r, p, rk] = await Promise.all([
        vendorsApi.list({ limit: 200 }),
        requirementsApi.list({ limit: 200 }),
        proposalsApi.list({ limit: 500 }),
        evaluationsApi.rankings(),
      ]);
      setVendors(v.data.vendors || []);
      setRequirements(r.data.requirements || []);
      setProposals(p.data.proposals || []);
      setRankings(rk.data.rankings || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load procurement data.");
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
    window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }, [location.hash]);

  const showAll = !(location.hash || "").trim();

  const loadCompare = useCallback(async () => {
    if (!compareReq) {
      setCompareProps([]);
      return;
    }
    try {
      const { data } = await proposalsApi.byRequirement(compareReq);
      setCompareProps(data.proposals || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Could not load proposals.");
    }
  }, [compareReq, toastError]);

  useEffect(() => {
    loadCompare();
  }, [loadCompare]);

  const pendingVendors = vendors.filter((x) => x.status === "pending").length;
  const activeReqs = requirements.filter((x) => x.status === "approved").length;
  const proposalsReceived = proposals.length;
  const workInProgress = proposals.filter((p) => ["shortlisted", "approved"].includes(p.status)).length;

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    return vendors.filter((v) => {
      if (vendorStatus && v.status !== vendorStatus) return false;
      if (!q) return true;
      const hay = `${v.companyName || ""} ${v.category || ""} ${v.user?.email || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [vendorSearch, vendorStatus, vendors]);

  const confirmVendor = async (approve) => {
    const v = modal.item;
    if (!v) return;
    setActing(true);
    try {
      if (approve) await vendorsApi.approve(v._id);
      else await vendorsApi.reject(v._id, modal.reason || "Rejected");
      success(approve ? "Vendor approved." : "Vendor rejected.");
      setModal({ type: null, item: null, reason: "" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Action failed.");
    } finally {
      setActing(false);
    }
  };

  const submitEval = async (e) => {
    e.preventDefault();
    if (!evalVendorId) {
      toastError("Select a vendor.");
      return;
    }
    try {
      await evaluationsApi.submit({
        vendor: evalVendorId,
        qualityScore: Number(scores.qualityScore),
        costScore: Number(scores.costScore),
        deliveryScore: Number(scores.deliveryScore),
        serviceScore: Number(scores.serviceScore),
        notes: scores.notes,
      });
      // Refresh rankings so manager/procurement can see updated rank immediately
      const { data } = await evaluationsApi.rankings();
      const next = data.rankings || [];
      setRankings(next);
      const vRow = next.find((x) => x.vendor?._id === evalVendorId);
      success(vRow ? `KPI evaluation saved. Current rank: #${vRow.rank}` : "KPI evaluation saved.");
      setEvalVendorId("");
    } catch (e) {
      toastError(e.response?.data?.message || "Evaluation failed.");
    }
  };

  const shortlistOne = async (id) => {
    try {
      await proposalsApi.shortlist(id, "");
      success("Proposal shortlisted for manager.");
      await loadCompare();
    } catch (e) {
      toastError(e.response?.data?.message || "Shortlist failed.");
    }
  };

  const createRequirement = async (e) => {
    e.preventDefault();
    if (!reqForm.title.trim() || !reqForm.description.trim() || !reqForm.budget || !reqForm.deadline) {
      toastError("Title, description, budget, and deadline are required.");
      return;
    }
    try {
      await requirementsApi.create({
        ...reqForm,
        title: reqForm.title.trim(),
        description: reqForm.description.trim(),
        budget: Number(reqForm.budget),
        deadline: reqForm.deadline,
      });
      success("Requirement created and sent for manager approval.");
      setReqForm({ title: "", description: "", budget: "", deadline: "", priority: "medium", category: "Other" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Create failed.");
    }
  };

  const saveRequirement = async () => {
    if (!reqEdit) return;
    try {
      await requirementsApi.update(reqEdit._id, {
        title: reqEdit.title,
        description: reqEdit.description,
        budget: Number(reqEdit.budget),
        deadline: reqEdit.deadline,
        priority: reqEdit.priority,
        category: reqEdit.category,
      });
      success("Requirement updated.");
      setReqEdit(null);
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Update failed.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-600">
        <Spinner />
        Loading procurement dashboard…
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {showAll ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total vendors" value={String(vendors.length)} />
          <StatCard label="Pending vendor reviews" value={String(pendingVendors)} />
          <StatCard label="Active requirements" value={String(activeReqs)} />
          <StatCard label="Work in progress" value={String(workInProgress)} hint="Shortlisted + approved proposals" />
        </div>
      ) : null}

      {(showAll || location.hash === "#proc-vendors") && (
        <div id="proc-vendors" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Vendor management" subtitle="View vendor list and approve/reject registrations" />
            <div className="mb-3 flex flex-wrap gap-2">
              <input
                className="max-w-xs flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Search vendors (company, email, category)"
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
              />
              <select className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" value={vendorStatus} onChange={(e) => setVendorStatus(e.target.value)}>
                <option value="">All statuses</option>
                {["pending", "approved", "rejected", "inactive"].map((s) => (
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
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVendors.map((v) => (
                    <tr key={v._id} className="bg-white">
                      <td className="px-4 py-3 font-medium">{v.companyName}</td>
                      <td className="px-4 py-3">{v.category}</td>
                      <td className="px-4 py-3 text-slate-600">{v.user?.email || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge value={v.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {v.status === "pending" ? (
                          <>
                            <Button variant="outline" className="mr-2 h-8 px-2 text-xs" onClick={() => setModal({ type: "v-reject", item: v, reason: "" })}>
                              Reject
                            </Button>
                            <Button className="h-8 px-2 text-xs" onClick={() => setModal({ type: "v-approve", item: v, reason: "" })}>
                              Approve
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredVendors.length === 0 ? <p className="p-4 text-sm text-slate-500">No vendors found.</p> : null}
            </div>
          </Card>
        </div>
      )}

      {(showAll || location.hash === "#proc-requirements") && (
        <div id="proc-requirements" className="scroll-mt-28 space-y-6">
          <Card>
            <SectionTitle title="Requirement creation" subtitle="Create requirement and send for manager approval" />
            <form className="grid gap-3 md:grid-cols-2" onSubmit={createRequirement}>
              <input required className="rounded-xl border px-3 py-2 text-sm" placeholder="Title" value={reqForm.title} onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })} />
              <input required type="number" className="rounded-xl border px-3 py-2 text-sm" placeholder="Budget (INR)" value={reqForm.budget} onChange={(e) => setReqForm({ ...reqForm, budget: e.target.value })} />
              <input required type="date" className="rounded-xl border px-3 py-2 text-sm" value={reqForm.deadline} onChange={(e) => setReqForm({ ...reqForm, deadline: e.target.value })} />
              <select className="rounded-xl border px-3 py-2 text-sm" value={reqForm.priority} onChange={(e) => setReqForm({ ...reqForm, priority: e.target.value })}>
                {["low", "medium", "high"].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <textarea required className="rounded-xl border px-3 py-2 text-sm md:col-span-2" rows={3} placeholder="Description" value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} />
              <Button type="submit" className="w-fit">
                Create & send for approval
              </Button>
            </form>
          </Card>

          <Card>
            <SectionTitle title="Requirements" subtitle="Edit pending requirements you created" />
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Budget</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requirements.map((r) => (
                    <tr key={r._id} className="bg-white">
                      <td className="px-4 py-3 font-medium">{r.title}</td>
                      <td className="px-4 py-3 capitalize">{r.priority}</td>
                      <td className="px-4 py-3">
                        <Badge value={r.status} />
                      </td>
                      <td className="px-4 py-3">₹{Number(r.budget).toLocaleString()}</td>
                      <td className="px-4 py-3 text-right">
                        {["pending", "draft"].includes(r.status) ? (
                          <Button variant="outline" className="h-8 px-2 text-xs" onClick={() => setReqEdit({ ...r })}>
                            Edit
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {requirements.length === 0 ? <p className="p-4 text-sm text-slate-500">No requirements yet.</p> : null}
            </div>
          </Card>
        </div>
      )}

      {(showAll || location.hash === "#proc-proposals") && (
        <div id="proc-proposals" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Proposal evaluation" subtitle="Pick a requirement — compare side by side — shortlist vendors" />
            <select
              className="mb-4 w-full max-w-md rounded-xl border border-slate-300 px-3 py-2 text-sm"
              value={compareReq}
              onChange={(e) => setCompareReq(e.target.value)}
            >
              <option value="">Select requirement</option>
              {requirements.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.title} ({r.status})
                </option>
              ))}
            </select>
            {compareProps.length === 0 ? (
              <p className="text-sm text-slate-500">No proposals for this requirement yet.</p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {compareProps.map((p) => (
                  <div key={p._id} className="rounded-xl border border-slate-200 p-4">
                    <p className="font-semibold">{p.vendor?.companyName || p.vendor?.user?.name}</p>
                    <p className="mt-1 text-xs text-slate-500">₹{Number(p.proposedPrice).toLocaleString()}</p>
                    <p className="mt-2 text-sm text-slate-700">{p.timeline}</p>
                    <p className="mt-2 line-clamp-3 text-xs text-slate-600">{p.technicalDetails}</p>
                    <Badge value={p.status} />
                    <div className="mt-3">
                      <Button className="h-8 px-2 text-xs" disabled={p.status !== "pending"} variant="outline" onClick={() => shortlistOne(p._id)}>
                        Shortlist
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {(showAll || location.hash === "#proc-workspace") && (
        <div id="proc-workspace" className="scroll-mt-28">
          <WorkspacePage role="procurement" />
        </div>
      )}

      {(showAll || location.hash === "#proc-kpi") && (
        <div id="proc-kpi" className="scroll-mt-28">
          <Card>
            <SectionTitle title="KPI evaluation" subtitle="Rate vendor: quality, cost, delivery, service (0–100) and track rankings" />
            <form className="grid gap-4 md:grid-cols-2" onSubmit={submitEval}>
          <div className="md:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Vendor</label>
            <select
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              value={evalVendorId}
              onChange={(e) => setEvalVendorId(e.target.value)}
            >
              <option value="">Select vendor</option>
              {vendors
                .filter((v) => v.status === "approved")
                .map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.companyName}
                  </option>
                ))}
            </select>
          </div>
          {["qualityScore", "costScore", "deliveryScore", "serviceScore"].map((key) => (
            <div key={key}>
              <label className="text-xs font-semibold capitalize text-slate-600">{key.replace("Score", "")}</label>
              <input
                type="range"
                min={0}
                max={100}
                className="mt-2 w-full"
                value={scores[key]}
                onChange={(e) => setScores((s) => ({ ...s, [key]: e.target.value }))}
              />
              <p className="text-xs text-slate-500">{scores[key]}</p>
            </div>
          ))}
          <div className="md:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Notes</label>
            <textarea
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              rows={2}
              value={scores.notes}
              onChange={(e) => setScores((s) => ({ ...s, notes: e.target.value }))}
            />
          </div>
          <Button type="submit">Submit evaluation</Button>
        </form>

            <div className="mt-6">
              <SectionTitle title="Vendor KPI rankings" subtitle="Top performers are highlighted (updates after each evaluation)" />
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">Vendor</th>
                      <th className="px-4 py-3">Overall</th>
                      <th className="px-4 py-3">Quality</th>
                      <th className="px-4 py-3">Cost</th>
                      <th className="px-4 py-3">Delivery</th>
                      <th className="px-4 py-3">Service</th>
                      <th className="px-4 py-3">Evals</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rankings.slice(0, 12).map((row) => {
                      const top = row.rank <= 3;
                      const topStyle = row.rank === 1 ? "bg-amber-50" : row.rank === 2 ? "bg-slate-50" : "bg-orange-50";
                      return (
                        <tr key={row.vendor?._id || row.rank} className={top ? topStyle : "bg-white"}>
                          <td className="px-4 py-3 font-semibold">
                            #{row.rank}{" "}
                            {row.rank === 1 ? <span className="ml-1 rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-900">Top 1</span> : null}
                            {row.rank === 2 ? <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-800">Top 2</span> : null}
                            {row.rank === 3 ? <span className="ml-1 rounded-full bg-orange-200 px-2 py-0.5 text-[11px] font-semibold text-orange-900">Top 3</span> : null}
                          </td>
                          <td className="px-4 py-3 font-medium">{row.vendor?.companyName || row.vendor?.user?.name || "Vendor"}</td>
                          <td className="px-4 py-3">{row.scores?.overall}</td>
                          <td className="px-4 py-3">{row.scores?.quality}</td>
                          <td className="px-4 py-3">{row.scores?.cost}</td>
                          <td className="px-4 py-3">{row.scores?.delivery}</td>
                          <td className="px-4 py-3">{row.scores?.service}</td>
                          <td className="px-4 py-3 text-xs text-slate-600">{row.totalEvaluations}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {rankings.length === 0 ? <p className="p-4 text-sm text-slate-500">No evaluations yet.</p> : null}
              </div>
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={!!reqEdit}
        title="Edit requirement"
        onClose={() => setReqEdit(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setReqEdit(null)}>
              Cancel
            </Button>
            <Button onClick={saveRequirement}>Save</Button>
          </>
        }
      >
        {reqEdit ? (
          <div className="space-y-3">
            <input className="w-full rounded-xl border px-3 py-2 text-sm" value={reqEdit.title || ""} onChange={(e) => setReqEdit((r) => ({ ...r, title: e.target.value }))} />
            <input className="w-full rounded-xl border px-3 py-2 text-sm" type="number" value={reqEdit.budget ?? ""} onChange={(e) => setReqEdit((r) => ({ ...r, budget: e.target.value }))} />
            <input className="w-full rounded-xl border px-3 py-2 text-sm" type="date" value={reqEdit.deadline ? String(reqEdit.deadline).slice(0, 10) : ""} onChange={(e) => setReqEdit((r) => ({ ...r, deadline: e.target.value }))} />
            <select className="w-full rounded-xl border px-3 py-2 text-sm" value={reqEdit.priority || "medium"} onChange={(e) => setReqEdit((r) => ({ ...r, priority: e.target.value }))}>
              {["low", "medium", "high"].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <textarea className="w-full rounded-xl border px-3 py-2 text-sm" rows={4} value={reqEdit.description || ""} onChange={(e) => setReqEdit((r) => ({ ...r, description: e.target.value }))} />
          </div>
        ) : null}
      </Modal>

      <Modal
        open={!!modal.type}
        title={modal.type === "v-approve" ? "Approve vendor?" : "Reject vendor?"}
        onClose={() => setModal({ type: null, item: null, reason: "" })}
        footer={
          <>
            <Button variant="outline" onClick={() => setModal({ type: null, item: null, reason: "" })} disabled={acting}>
              Cancel
            </Button>
            {modal.type === "v-approve" ? (
              <Button onClick={() => confirmVendor(true)} disabled={acting}>
                {acting ? "…" : "Approve"}
              </Button>
            ) : (
              <Button variant="danger" onClick={() => confirmVendor(false)} disabled={acting}>
                {acting ? "…" : "Reject"}
              </Button>
            )}
          </>
        }
      >
        {modal.type === "v-reject" && (
          <textarea
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            placeholder="Reason"
            value={modal.reason}
            onChange={(e) => setModal((m) => ({ ...m, reason: e.target.value }))}
          />
        )}
      </Modal>
    </div>
  );
}
