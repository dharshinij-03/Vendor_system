import { Bell, CalendarDays, ExternalLink, Send, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import {
  vendorsApi,
  requirementsApi,
  proposalsApi,
  agreementsApi,
  paymentsApi,
  evaluationsApi,
  notificationsApi,
  workspaceApi,
} from "../lib/api";
import { useToast } from "../context/ToastContext.jsx";
import { Badge, Button, Card, Modal, SectionTitle, Spinner } from "../components/ui";

/* ─── Vendors ─────────────────────────────────────────────── */

export function VendorsPage({ role }) {
  const { success, error: toastError } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ type: null, item: null, reason: "" });
  const canAct = role === "procurement";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await vendorsApi.list({ limit: 200 });
      setRows(data.vendors || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load vendors.");
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (approve) => {
    const v = modal.item;
    if (!v) return;
    try {
      if (approve) await vendorsApi.approve(v._id);
      else await vendorsApi.reject(v._id, modal.reason || "Rejected");
      success(approve ? "Vendor approved." : "Vendor rejected.");
      setModal({ type: null, item: null, reason: "" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Action failed.");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <Card>
      <SectionTitle title="Vendor registry" subtitle={canAct ? "Approve or reject registrations" : "Read-only directory"} />
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Status</th>
              {canAct ? <th className="px-4 py-3 text-right">Actions</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((v) => (
              <tr key={v._id} className="bg-white">
                <td className="px-4 py-3 font-medium">{v.companyName}</td>
                <td className="px-4 py-3">{v.category}</td>
                <td className="px-4 py-3 text-slate-600">{v.user?.email}</td>
                <td className="px-4 py-3">
                  <Badge value={v.status} />
                </td>
                {canAct ? (
                  <td className="px-4 py-3 text-right">
                    {v.status === "pending" ? (
                      <>
                        <Button variant="outline" className="mr-2 h-8 px-2 text-xs" onClick={() => setModal({ type: "reject", item: v, reason: "" })}>
                          Reject
                        </Button>
                        <Button className="h-8 px-2 text-xs" onClick={() => setModal({ type: "approve", item: v, reason: "" })}>
                          Approve
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!modal.type}
        title={modal.type === "approve" ? "Approve vendor?" : "Reject vendor?"}
        onClose={() => setModal({ type: null, item: null, reason: "" })}
        footer={
          <>
            <Button variant="outline" onClick={() => setModal({ type: null, item: null, reason: "" })}>
              Cancel
            </Button>
            {modal.type === "approve" ? <Button onClick={() => act(true)}>Approve</Button> : <Button variant="danger" onClick={() => act(false)}>Reject</Button>}
          </>
        }
      >
        {modal.type === "reject" ? (
          <textarea className="mt-2 w-full rounded-lg border px-3 py-2 text-sm" value={modal.reason} onChange={(e) => setModal((m) => ({ ...m, reason: e.target.value }))} placeholder="Reason" />
        ) : null}
      </Modal>
    </Card>
  );
}

/* ─── Requirements ────────────────────────────────────────── */

export function RequirementsPage({ role }) {
  const { success, error: toastError } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    title: "",
    description: "",
    budget: "",
    deadline: "",
    priority: "medium",
    category: "Other",
  });
  const [edit, setEdit] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = role === "vendor" ? await requirementsApi.approved() : await requirementsApi.list({ limit: 200 });
      setRows(data.requirements || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load requirements.");
    } finally {
      setLoading(false);
    }
  }, [role, toastError]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e) => {
    e.preventDefault();
    if (role !== "procurement") return;
    try {
      await requirementsApi.create({
        ...form,
        budget: Number(form.budget),
        deadline: form.deadline,
      });
      success("Requirement created and sent for manager approval.");
      setForm({ title: "", description: "", budget: "", deadline: "", priority: "medium", category: "Other" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Create failed.");
    }
  };

  const saveEdit = async (e) => {
    e?.preventDefault?.();
    if (!edit) return;
    try {
      await requirementsApi.update(edit._id, {
        title: edit.title,
        description: edit.description,
        budget: Number(edit.budget),
        deadline: edit.deadline,
        priority: edit.priority,
        category: edit.category,
      });
      success("Requirement updated.");
      setEdit(null);
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Update failed.");
    }
  };

  const remove = async (id) => {
    try {
      await requirementsApi.remove(id);
      success("Deleted.");
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Delete failed.");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  const procurement = role === "procurement";
  const readOnly = role === "manager" || role === "admin";

  return (
    <div className="space-y-6">
      {procurement ? (
        <Card>
          <SectionTitle title="Create requirement" subtitle="Goes live immediately — approved vendors can submit proposals" />
          <form className="grid gap-3 md:grid-cols-2" onSubmit={create}>
            <input required className="rounded-xl border px-3 py-2 text-sm" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <input required type="number" className="rounded-xl border px-3 py-2 text-sm" placeholder="Budget (INR)" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
            <input required type="date" className="rounded-xl border px-3 py-2 text-sm" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            <select className="rounded-xl border px-3 py-2 text-sm" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {["low", "medium", "high"].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <textarea required className="md:col-span-2 rounded-xl border px-3 py-2 text-sm" rows={3} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <Button type="submit" className="w-fit">
              Create & send for approval
            </Button>
          </form>
        </Card>
      ) : null}

      <Card>
        <SectionTitle title="Requirements" subtitle={role === "vendor" ? "Approved opportunities" : "Lifecycle overview"} />
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Budget</th>
                {!readOnly && procurement ? <th className="px-4 py-3 text-right">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r._id} className="bg-white">
                  <td className="px-4 py-3 font-medium">{r.title}</td>
                  <td className="px-4 py-3 capitalize">{r.priority}</td>
                  <td className="px-4 py-3">
                    <Badge value={r.status} />
                  </td>
                  <td className="px-4 py-3">₹{Number(r.budget).toLocaleString()}</td>
                  {!readOnly && procurement ? (
                    <td className="px-4 py-3 text-right">
                      {["pending", "draft"].includes(r.status) ? (
                        <>
                          <Button variant="outline" className="mr-2 h-8 px-2 text-xs" onClick={() => setEdit({ ...r, deadline: r.deadline?.slice?.(0, 10) || "" })}>
                            Edit
                          </Button>
                          <Button variant="danger" className="h-8 px-2 text-xs" onClick={() => remove(r._id)}>
                            Delete
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Locked</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!edit} title="Edit requirement" onClose={() => setEdit(null)} footer={<><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button onClick={saveEdit}>Save</Button></>}>
        {edit ? (
          <form className="space-y-3" onSubmit={saveEdit}>
            <input className="w-full rounded-xl border px-3 py-2 text-sm" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <textarea className="w-full rounded-xl border px-3 py-2 text-sm" rows={3} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            <input type="number" className="w-full rounded-xl border px-3 py-2 text-sm" value={edit.budget} onChange={(e) => setEdit({ ...edit, budget: e.target.value })} />
            <input type="date" className="w-full rounded-xl border px-3 py-2 text-sm" value={edit.deadline} onChange={(e) => setEdit({ ...edit, deadline: e.target.value })} />
          </form>
        ) : null}
      </Modal>
    </div>
  );
}

/* ─── Proposals ───────────────────────────────────────────── */

export function ProposalsPage({ role }) {
  const { success, error: toastError } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reqFilter, setReqFilter] = useState("");
  const [modal, setModal] = useState({ type: null, item: null, reason: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (role === "vendor") {
        const { data } = await proposalsApi.my();
        setRows(data.proposals || []);
      } else if (role === "manager") {
        const { data } = await proposalsApi.shortlisted();
        setRows(data.proposals || []);
      } else {
        const { data } = await proposalsApi.list({ requirementId: reqFilter || undefined, limit: 200 });
        setRows(data.proposals || []);
      }
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load proposals.");
    } finally {
      setLoading(false);
    }
  }, [role, reqFilter, toastError]);

  useEffect(() => {
    load();
  }, [load]);

  const shortlist = async (id) => {
    try {
      await proposalsApi.shortlist(id, "");
      success("Shortlisted.");
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Failed.");
    }
  };

  const reject = async () => {
    const p = modal.item;
    if (!p) return;
    try {
      await proposalsApi.reject(p._id, modal.reason || "Rejected");
      success("Proposal rejected.");
      setModal({ type: null, item: null, reason: "" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Failed.");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {role === "procurement" ? (
        <Card>
          <p className="text-sm text-slate-600">Filter by requirement ID (Mongo ObjectId)</p>
          <input className="mt-2 max-w-md rounded-xl border px-3 py-2 text-sm" placeholder="Requirement ID" value={reqFilter} onChange={(e) => setReqFilter(e.target.value)} />
        </Card>
      ) : null}
      {role === "manager" ? (
        <p className="text-sm text-slate-600">
          Final approvals are on the <Link className="font-semibold text-indigo-600" to="/dashboard">dashboard</Link>. This list is read-only.
        </p>
      ) : null}
      {role === "vendor" ? (
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-700">Create a new proposal</p>
              <p className="text-xs text-slate-600">Browse approved requirements and submit your proposal</p>
            </div>
            <Link to="/dashboard">
              <Button className="h-8 px-3 text-xs">Go to Dashboard</Button>
            </Link>
          </div>
        </Card>
      ) : null}
      <Card>
        <SectionTitle title="Proposals" subtitle="Operational review" />
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[800px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Requirement</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
                {role === "procurement" ? <th className="px-4 py-3 text-right">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((p) => (
                <tr key={p._id} className="bg-white">
                  <td className="px-4 py-3 font-medium">{p.requirement?.title}</td>
                  <td className="px-4 py-3">{p.vendor?.companyName || p.vendor?.user?.name}</td>
                  <td className="px-4 py-3">₹{Number(p.proposedPrice).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <Badge value={p.status} />
                  </td>
                  {role === "procurement" ? (
                    <td className="px-4 py-3 text-right">
                      {p.status === "pending" ? (
                        <>
                          <Button variant="outline" className="mr-2 h-8 px-2 text-xs" onClick={() => setModal({ type: "rej", item: p, reason: "" })}>
                            Reject
                          </Button>
                          <Button className="h-8 px-2 text-xs" onClick={() => shortlist(p._id)}>
                            Shortlist
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modal.type === "rej"}
        title="Reject proposal?"
        onClose={() => setModal({ type: null, item: null, reason: "" })}
        footer={
          <>
            <Button variant="outline" onClick={() => setModal({ type: null, item: null, reason: "" })}>Cancel</Button>
            <Button variant="danger" onClick={reject}>Reject</Button>
          </>
        }
      >
        <textarea className="w-full rounded-lg border px-3 py-2 text-sm" value={modal.reason} onChange={(e) => setModal((m) => ({ ...m, reason: e.target.value }))} placeholder="Reason" />
      </Modal>
    </div>
  );
}

/* ─── Agreements ─────────────────────────────────────────── */

export function AgreementsPage({ role }) {
  const { success, error: toastError } = useToast();
  const [rows, setRows] = useState([]);
  const [approvedProposals, setApprovedProposals] = useState([]);
  const [loadingApprovedProposals, setLoadingApprovedProposals] = useState(false);
  const [loading, setLoading] = useState(true);
  const [nego, setNego] = useState({ open: false, item: null, note: "" });
  const [create, setCreate] = useState({ proposal: "", finalPrice: "", termsAndConditions: "", paymentTerms: "", deliveryTerms: "", validityDate: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await agreementsApi.list();
      setRows(data.agreements || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load agreements.");
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (role !== "procurement") return;
    (async () => {
      setLoadingApprovedProposals(true);
      try {
        const { data } = await proposalsApi.list({ status: "approved", limit: 200 });
        setApprovedProposals(data.proposals || []);
      } catch (e) {
        toastError(e.response?.data?.message || "Failed to load approved proposals.");
      } finally {
        setLoadingApprovedProposals(false);
      }
    })();
  }, [role, toastError]);

  const accept = async (id) => {
    try {
      await agreementsApi.accept(id);
      success("Agreement accepted.");
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Failed.");
    }
  };

  const negotiate = async () => {
    try {
      await agreementsApi.negotiate(nego.item._id, nego.note || "Negotiation requested");
      success("Negotiation request sent.");
      setNego({ open: false, item: null, note: "" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Failed.");
    }
  };

  const createAgreement = async (e) => {
    e.preventDefault();
    try {
      await agreementsApi.create({
        proposal: create.proposal,
        finalPrice: Number(create.finalPrice),
        termsAndConditions: create.termsAndConditions,
        paymentTerms: create.paymentTerms,
        deliveryTerms: create.deliveryTerms,
        validityDate: create.validityDate,
      });
      success("Agreement created.");
      setCreate({ proposal: "", finalPrice: "", termsAndConditions: "", paymentTerms: "", deliveryTerms: "", validityDate: "" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Create failed.");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {role === "procurement" ? (
        <Card>
          <SectionTitle title="Create agreement" subtitle="From an approved proposal" />
          <form className="grid gap-3 md:grid-cols-2" onSubmit={createAgreement}>
            <select
              required
              className="rounded-xl border bg-white px-3 py-2 text-sm"
              value={create.proposal}
              onChange={(e) => setCreate({ ...create, proposal: e.target.value })}
              disabled={loadingApprovedProposals}
            >
              <option value="">{loadingApprovedProposals ? "Loading approved proposals..." : "Select approved proposal"}</option>
              {approvedProposals.map((p) => (
                <option key={p._id} value={p._id}>
                  {(p.requirement?.title || "Requirement")} - {(p.vendor?.companyName || p.vendor?.user?.name || "Vendor")} - ₹
                  {Number(p.proposedPrice || 0).toLocaleString()}
                </option>
              ))}
            </select>
            <input required type="number" className="rounded-xl border px-3 py-2 text-sm" placeholder="Final price" value={create.finalPrice} onChange={(e) => setCreate({ ...create, finalPrice: e.target.value })} />
            <input required type="date" className="rounded-xl border px-3 py-2 text-sm" value={create.validityDate} onChange={(e) => setCreate({ ...create, validityDate: e.target.value })} />
            <textarea required className="md:col-span-2 rounded-xl border px-3 py-2 text-sm" placeholder="Terms & conditions" value={create.termsAndConditions} onChange={(e) => setCreate({ ...create, termsAndConditions: e.target.value })} />
            <input required className="rounded-xl border px-3 py-2 text-sm" placeholder="Payment terms" value={create.paymentTerms} onChange={(e) => setCreate({ ...create, paymentTerms: e.target.value })} />
            <input required className="rounded-xl border px-3 py-2 text-sm" placeholder="Delivery terms" value={create.deliveryTerms} onChange={(e) => setCreate({ ...create, deliveryTerms: e.target.value })} />
            <Button type="submit" className="w-fit">
              Create agreement
            </Button>
          </form>
        </Card>
      ) : null}

      <Card>
        <SectionTitle title="Agreements" subtitle="Contract records" />
        <div className="space-y-3">
          {rows.map((a) => (
            <div key={a._id} className="rounded-xl border border-slate-200 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{a.requirement?.title}</span>
                <Badge value={a.status} />
              </div>
              <p className="mt-1 text-slate-600">₹{Number(a.finalPrice).toLocaleString()}</p>
              {role === "vendor" && (a.status === "sent" || a.status === "negotiating") ? (
                <div className="mt-2 flex gap-2">
                  <Button className="h-8 px-3 text-xs" onClick={() => accept(a._id)}>Accept</Button>
                  <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setNego({ open: true, item: a, note: "" })}>Negotiate</Button>
                </div>
              ) : null}
            </div>
          ))}
          {rows.length === 0 ? <p className="text-sm text-slate-500">No agreements.</p> : null}
        </div>
      </Card>

      <Modal open={nego.open} title="Negotiate" onClose={() => setNego({ open: false, item: null, note: "" })} footer={<><Button variant="outline" onClick={() => setNego({ open: false, item: null, note: "" })}>Cancel</Button><Button onClick={negotiate}>Send</Button></>}>
        <textarea className="w-full rounded-xl border px-3 py-2 text-sm" rows={3} value={nego.note} onChange={(e) => setNego((n) => ({ ...n, note: e.target.value }))} />
      </Modal>
    </div>
  );
}

/* ─── Payments ────────────────────────────────────────────── */

export function PaymentsPage({ role }) {
  const { success, error: toastError } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ agreement: "", amount: "", method: "Bank Transfer", transactionId: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = role === "vendor" ? await paymentsApi.my() : await paymentsApi.list();
      setRows(data.payments || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load payments.");
    } finally {
      setLoading(false);
    }
  }, [role, toastError]);

  useEffect(() => {
    load();
  }, [load]);

  const record = async (e) => {
    e.preventDefault();
    if (!["procurement", "manager"].includes(role)) return;
    try {
      await paymentsApi.record({ ...form, amount: Number(form.amount) });
      success("Payment recorded.");
      setForm({ agreement: "", amount: "", method: "Bank Transfer", transactionId: "" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to record.");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {["procurement", "manager"].includes(role) ? (
        <Card>
          <SectionTitle title="Record payment" subtitle="Against an active agreement" />
          <form className="grid gap-3 md:grid-cols-2" onSubmit={record}>
            <input required className="rounded-xl border px-3 py-2 text-sm" placeholder="Agreement ID" value={form.agreement} onChange={(e) => setForm({ ...form, agreement: e.target.value })} />
            <input required type="number" className="rounded-xl border px-3 py-2 text-sm" placeholder="Amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <select className="rounded-xl border px-3 py-2 text-sm" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              {["Bank Transfer", "NEFT", "UPI", "Other"].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input className="rounded-xl border px-3 py-2 text-sm" placeholder="Transaction ID (optional)" value={form.transactionId} onChange={(e) => setForm({ ...form, transactionId: e.target.value })} />
            <Button type="submit" className="w-fit">
              <Wallet size={14} /> Record
            </Button>
          </form>
        </Card>
      ) : null}

      <Card>
        <SectionTitle title="Payment records" subtitle="History" />
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Amount</th>
                <th className="px-4 py-2">Method</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-2">₹{Number(p.amount).toLocaleString()}</td>
                  <td className="px-4 py-2">{p.method}</td>
                  <td className="px-4 py-2">
                    <Badge value={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ─── Evaluations ─────────────────────────────────────────── */

export function EvaluationsPage({ role }) {
  const { error: toastError } = useToast();
  const [rankings, setRankings] = useState([]);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [r, l] = await Promise.all([evaluationsApi.rankings(), evaluationsApi.list()]);
        setRankings(r.data.rankings || []);
        setList(l.data.evaluations || []);
      } catch (e) {
        toastError(e.response?.data?.message || "Failed to load evaluations.");
      } finally {
        setLoading(false);
      }
    })();
  }, [toastError]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <SectionTitle title="Vendor rankings" subtitle="Aggregated KPI scores" />
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">#</th>
                <th className="px-4 py-2">Vendor</th>
                <th className="px-4 py-2">Overall</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankings.map((row) => (
                <tr key={row.rank}>
                  <td className="px-4 py-2">{row.rank}</td>
                  <td className="px-4 py-2 font-medium">{row.vendor?.companyName}</td>
                  <td className="px-4 py-2">{row.scores?.overall}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <SectionTitle title="Evaluation records" subtitle={role === "procurement" ? "Submit new evaluations from the procurement dashboard." : "History"} />
        <div className="space-y-2">
          {list.map((ev) => (
            <div key={ev._id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <span className="font-medium">{ev.vendor?.companyName}</span> — avg {ev.averageScore}
            </div>
          ))}
          {list.length === 0 ? <p className="text-sm text-slate-500">No evaluations yet.</p> : null}
        </div>
      </Card>
    </div>
  );
}

/* ─── Notifications ───────────────────────────────────────── */

export function NotificationsPage() {
  const { error: toastError } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await notificationsApi.list();
        setItems(data.notifications || []);
      } catch (e) {
        toastError(e.response?.data?.message || "Could not load notifications.");
      } finally {
        setLoading(false);
      }
    })();
  }, [toastError]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <Card>
      <SectionTitle title="Notifications" subtitle="System feed" />
      <div className="space-y-2">
        {items.map((n) => (
          <div key={n._id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
            <div className="rounded-lg bg-indigo-100 p-2 text-indigo-700">
              <Bell size={14} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-800">{n.title}</p>
              <p className="text-xs text-slate-600">{n.message}</p>
              <p className="mt-1 text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
            </div>
          </div>
        ))}
        {items.length === 0 ? <p className="text-sm text-slate-500">No notifications.</p> : null}
      </div>
    </Card>
  );
}

/* ─── Workspace ───────────────────────────────────────────── */

export function WorkspacePage({ role = "vendor" }) {
  const { success, error: toastError } = useToast();
  const [workspaceId, setWorkspaceId] = useState(localStorage.getItem("ves_workspace_id") || "");
  const [workspaceChoices, setWorkspaceChoices] = useState([]);
  const [idInput, setIdInput] = useState(localStorage.getItem("ves_workspace_id") || "");
  const [messages, setMessages] = useState([]);
  const [files, setFiles] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [activities, setActivities] = useState([]);
  const [progress, setProgress] = useState("not_started");
  const [progressNote, setProgressNote] = useState("");
  const [messageText, setMessageText] = useState("");
  const [uploadCategory, setUploadCategory] = useState("documents");
  const [meetingModal, setMeetingModal] = useState({
    open: false,
    title: "",
    startsAt: "",
    endsAt: "",
    agenda: "",
    meetLink: "",
  });
  const [toast, setToast] = useState("");
  const fileInputRef = useRef(null);
  const socketRef = useRef(null);
  const canEditProgress = role === "vendor" || role === "procurement";
  const isReadOnly = role === "manager" || role === "admin";
  const currentUserId = localStorage.getItem("ves_user_id");

  const socketUrl = useMemo(() => (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace("/api", ""), []);

  const applyWorkspaceId = () => {
    localStorage.setItem("ves_workspace_id", idInput.trim());
    setWorkspaceId(idInput.trim());
    success("Workspace ID saved.");
  };

  useEffect(() => {
    if (!["procurement", "vendor"].includes(role)) return;
    (async () => {
      try {
        const { data } = await workspaceApi.listMine();
        const choices = data.workspaces || [];
        setWorkspaceChoices(choices);
        if (!workspaceId && choices.length > 0) {
          localStorage.setItem("ves_workspace_id", choices[0]._id);
          setWorkspaceId(choices[0]._id);
        }
      } catch (e) {
        toastError(e.response?.data?.message || "Failed to load workspaces.");
      }
    })();
  }, [role, workspaceId, toastError]);

  useEffect(() => {
    if (!workspaceId) return;
    socketRef.current = io(socketUrl, { transports: ["websocket", "polling"] });
    socketRef.current.emit("join_workspace", { workspaceId });
    socketRef.current.on("receive_message", ({ message }) => setMessages((prev) => [...prev, message]));
    socketRef.current.on("file_uploaded", ({ file }) => setFiles((prev) => [file, ...prev]));
    socketRef.current.on("meeting_scheduled", ({ meeting }) => {
      setMeetings((prev) => [meeting, ...prev]);
      success("New meeting scheduled.");
    });
    socketRef.current.on("status_updated", ({ status, progressNote: note }) => {
      setProgress(status);
      setProgressNote(note || "");
    });
    return () => {
      socketRef.current?.emit("leave_workspace", { workspaceId });
      socketRef.current?.disconnect();
    };
  }, [socketUrl, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    const fetchData = async () => {
      try {
        const [msgRes, fileRes, actRes, wsRes, mtRes] = await Promise.all([
          workspaceApi.getMessages(workspaceId),
          workspaceApi.getFiles(workspaceId),
          workspaceApi.getActivities(workspaceId),
          workspaceApi.get(workspaceId),
          workspaceApi.listMeetings(workspaceId),
        ]);
        setMessages(msgRes.data.messages || []);
        setFiles(fileRes.data.files || []);
        setActivities(actRes.data.activities || []);
        setMeetings((mtRes.data.meetings || []).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)));
        if (wsRes.data?.workspace?.status) {
          setProgress(wsRes.data.workspace.status);
          setProgressNote(wsRes.data.workspace.progressNote || "");
        }
      } catch {
        setToast("Workspace could not be loaded (check ID and permissions).");
        toastError("Workspace load failed.");
      }
    };
    fetchData();
  }, [workspaceId, toastError]);

  const sendMessage = async () => {
    if (!messageText.trim() || !workspaceId) return;
    try {
      await workspaceApi.sendMessage({ workspaceId, text: messageText });
      setMessageText("");
      success("Message sent.");
    } catch {
      setToast("Failed to send message");
      toastError("Send failed.");
    }
  };

  const uploadFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !workspaceId) return;
    const formData = new FormData();
    formData.append("file", file);
    formData.append("workspaceId", workspaceId);
    formData.append("category", uploadCategory);
    try {
      await workspaceApi.uploadFile(formData);
      success("File uploaded.");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch {
      setToast("File upload failed");
      toastError("Upload failed.");
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    if (isReadOnly) return;
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    const dt = new DataTransfer();
    dt.items.add(f);
    fileInputRef.current.files = dt.files;
    uploadFile({ target: { files: dt.files } });
  };

  const updateProgress = async () => {
    if (!workspaceId) return;
    try {
      await workspaceApi.updateProgress({ workspaceId, status: progress, progressNote });
      success("Progress updated.");
    } catch {
      setToast("Progress update failed");
      toastError("Progress update failed.");
    }
  };

  const scheduleMeeting = async () => {
    if (!workspaceId) return;
    if (!meetingModal.title.trim() || !meetingModal.startsAt || !meetingModal.endsAt) {
      toastError("Meeting title, start, and end time are required.");
      return;
    }
    try {
      await workspaceApi.createMeeting(workspaceId, {
        title: meetingModal.title.trim(),
        startsAt: new Date(meetingModal.startsAt).toISOString(),
        endsAt: new Date(meetingModal.endsAt).toISOString(),
        agenda: meetingModal.agenda,
        meetLink: meetingModal.meetLink,
      });
      success("Meeting scheduled.");
      setMeetingModal({ open: false, title: "", startsAt: "", endsAt: "", agenda: "", meetLink: "" });
      const mtRes = await workspaceApi.listMeetings(workspaceId);
      setMeetings((mtRes.data.meetings || []).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)));
    } catch (e) {
      toastError(e.response?.data?.message || "Could not schedule meeting.");
    }
  };

  return (
    <div className="space-y-4">
      <SectionTitle
        title="Project workspace"
        subtitle="Socket.IO chat, files, meetings, and delivery status"
        action={
          <div className="flex items-center gap-2">
            <Badge value={isReadOnly ? "Read Only" : "Collaborative"} />
            {!isReadOnly ? (
              <Button
                variant="outline"
                className="h-8 px-2 text-xs"
                onClick={() => setMeetingModal((m) => ({ ...m, open: true }))}
              >
                <CalendarDays size={14} /> Schedule meeting
              </Button>
            ) : null}
          </div>
        }
      />

      {["procurement", "vendor"].includes(role) ? (
        <Card>
          <p className="text-sm text-slate-600">
            {role === "procurement" ? "Select a vendor workspace to collaborate." : "Select your assigned workspace."}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <select
              className="min-w-[280px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              value={workspaceId}
              onChange={(e) => {
                const id = e.target.value;
                localStorage.setItem("ves_workspace_id", id);
                setWorkspaceId(id);
                setIdInput(id);
              }}
            >
              {workspaceChoices.length === 0 ? <option value="">No workspaces found</option> : null}
              {workspaceChoices.map((w) => (
                <option key={w._id} value={w._id}>
                  {(w.vendor?.companyName || w.vendor?.user?.name || "Vendor")} - {w.requirement?.title || "Requirement"}
                </option>
              ))}
            </select>
          </div>
        </Card>
      ) : (
        <Card>
          <p className="text-sm text-slate-600">Paste a workspace Mongo ID (from procurement after workspace is created).</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input className="min-w-[240px] flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" value={idInput} onChange={(e) => setIdInput(e.target.value)} placeholder="Workspace ID" />
            <Button type="button" onClick={applyWorkspaceId}>
              Save
            </Button>
          </div>
        </Card>
      )}

      {!workspaceId ? (
        <Card>
          <p className="text-sm text-slate-600">Enter a workspace ID above to load collaboration.</p>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[220px_1.2fr_1fr]">
        <Card className="space-y-3">
          <SectionTitle title="Progress" subtitle="Vendor / procurement" />
          <select value={progress} onChange={(e) => setProgress(e.target.value)} disabled={!canEditProgress} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
          <textarea value={progressNote} onChange={(e) => setProgressNote(e.target.value)} disabled={!canEditProgress} className="h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Progress notes..." />
          <Button className="w-full" onClick={updateProgress} disabled={!canEditProgress}>
            Update status
          </Button>
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase text-slate-500">Activity</p>
            <div className="mt-2 space-y-2">
              {activities.slice(0, 6).map((a) => (
                <p key={a._id} className="text-xs text-slate-600">
                  {a.actionType}: {a.details}
                </p>
              ))}
            </div>
          </div>
        </Card>

        <Card className="flex min-h-[520px] flex-col">
          <SectionTitle title="Chat" subtitle="Vendor ↔ procurement" />
          <div className="mb-3 flex-1 space-y-2 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
            {messages.map((m, idx) => {
              const senderId = m.sender && typeof m.sender === "object" ? m.sender._id ?? m.sender.id : m.sender;
              const mine = currentUserId ? String(senderId) === String(currentUserId) : m.sender?.role === role;
              return (
                <div key={m._id || idx} className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${mine ? "ml-auto bg-indigo-600 text-white" : "bg-white text-slate-800"}`}>
                  <p>{m.text}</p>
                  <p className={`mt-1 text-[11px] ${mine ? "text-indigo-100" : "text-slate-500"}`}>{new Date(m.createdAt || Date.now()).toLocaleString()}</p>
                </div>
              );
            })}
          </div>
          <div className="flex gap-2">
            <input value={messageText} onChange={(e) => setMessageText(e.target.value)} disabled={isReadOnly} className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder={isReadOnly ? "Read-only" : "Message…"} />
            <Button onClick={sendMessage} disabled={isReadOnly}>
              <Send size={14} /> Send
            </Button>
          </div>
        </Card>

        <Card className="space-y-3">
          <SectionTitle title="Files & meetings" subtitle="Foldered files, schedule, and upcoming calls" />
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Upcoming meetings</p>
            <div className="mt-2 space-y-2">
              {meetings.slice(0, 6).map((m) => (
                <div key={m._id} className="rounded-lg border border-slate-200 bg-white p-2">
                  <p className="text-sm font-medium text-slate-800">{m.title}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(m.startsAt).toLocaleString()} - {new Date(m.endsAt).toLocaleString()}
                  </p>
                  {m.meetLink ? (
                    <a href={m.meetLink} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-600">
                      <ExternalLink size={12} /> Join meeting
                    </a>
                  ) : null}
                </div>
              ))}
              {meetings.length === 0 ? <p className="text-xs text-slate-500">No meetings scheduled.</p> : null}
            </div>
          </div>
          <select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="documents">Documents</option>
            <option value="deliverables">Deliverables</option>
            <option value="agreements">Agreements</option>
          </select>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            className={`rounded-xl border-2 border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 ${isReadOnly ? "opacity-50" : ""}`}
          >
            Drop file here or browse
            <input ref={fileInputRef} type="file" onChange={uploadFile} disabled={isReadOnly} className="mt-2 w-full text-sm" />
          </div>
          <div className="space-y-2">
            {files.map((f) => (
              <div key={f._id} className="rounded-xl border border-slate-200 p-2">
                <p className="truncate text-sm font-medium text-slate-800">{f.originalName}</p>
                <p className="text-xs text-slate-500">
                  {f.category} · {f.size ? (f.size / 1024).toFixed(1) : "?"} KB
                </p>
                {f.url ? (
                  <a href={f.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-600">
                    <ExternalLink size={12} /> Open file
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal
        open={meetingModal.open}
        title="Schedule meeting"
        onClose={() => setMeetingModal({ open: false, title: "", startsAt: "", endsAt: "", agenda: "", meetLink: "" })}
        footer={
          <>
            <Button variant="outline" onClick={() => setMeetingModal({ open: false, title: "", startsAt: "", endsAt: "", agenda: "", meetLink: "" })}>
              Cancel
            </Button>
            <Button onClick={scheduleMeeting}>Save meeting</Button>
          </>
        }
      >
        <div className="grid gap-3 text-sm">
          <input
            className="rounded-xl border border-slate-300 px-3 py-2"
            placeholder="Meeting title"
            value={meetingModal.title}
            onChange={(e) => setMeetingModal((m) => ({ ...m, title: e.target.value }))}
          />
          <input
            type="datetime-local"
            className="rounded-xl border border-slate-300 px-3 py-2"
            value={meetingModal.startsAt}
            onChange={(e) => setMeetingModal((m) => ({ ...m, startsAt: e.target.value }))}
          />
          <input
            type="datetime-local"
            className="rounded-xl border border-slate-300 px-3 py-2"
            value={meetingModal.endsAt}
            onChange={(e) => setMeetingModal((m) => ({ ...m, endsAt: e.target.value }))}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2"
            placeholder="Google Meet link"
            value={meetingModal.meetLink}
            onChange={(e) => setMeetingModal((m) => ({ ...m, meetLink: e.target.value }))}
          />
          <textarea
            className="rounded-xl border border-slate-300 px-3 py-2"
            rows={3}
            placeholder="Agenda / description"
            value={meetingModal.agenda}
            onChange={(e) => setMeetingModal((m) => ({ ...m, agenda: e.target.value }))}
          />
        </div>
      </Modal>
      {toast ? <p className="text-sm text-amber-700">{toast}</p> : null}
    </div>
  );
}
