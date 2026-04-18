import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { vendorsApi, requirementsApi, proposalsApi, agreementsApi, paymentsApi } from "../lib/api";
import { useToast } from "../context/ToastContext.jsx";
import { Badge, Button, Card, Modal, SectionTitle, Spinner, StatCard } from "../components/ui";
import { WorkspacePage } from "../pages/ResourcePages.jsx";

export default function VendorDashboard() {
  const location = useLocation();
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [vendor, setVendor] = useState(null);
  const [approvedReqs, setApprovedReqs] = useState([]);
  const [myProposals, setMyProposals] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [payments, setPayments] = useState([]);
  const [proposalModal, setProposalModal] = useState({ open: false, requirementId: "" });
  const [form, setForm] = useState({
    proposedPrice: "",
    timeline: "",
    technicalDetails: "",
    methodology: "",
  });
  const [negoModal, setNegoModal] = useState({ open: false, agreement: null, note: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [me, reqs, mine, agr, pay] = await Promise.all([
        vendorsApi.me(),
        requirementsApi.approved(),
        proposalsApi.my(),
        agreementsApi.list(),
        paymentsApi.my(),
      ]);
      setVendor(me.data.vendor);
      setApprovedReqs(reqs.data.requirements || []);
      setMyProposals(mine.data.proposals || []);
      setAgreements(agr.data.agreements || []);
      setPayments(pay.data.payments || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load vendor dashboard.");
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

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!vendor?._id) return;
    try {
      await vendorsApi.update(vendor._id, {
        companyName: vendor.companyName,
        category: vendor.category,
        description: vendor.description,
        website: vendor.website,
        phone: vendor.phone,
        country: vendor.country,
        address: vendor.address,
      });
      success("Profile updated.");
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Update failed.");
    }
  };

  const submitProposal = async (e) => {
    e.preventDefault();
    try {
      await proposalsApi.submit({
        requirement: proposalModal.requirementId,
        proposedPrice: Number(form.proposedPrice),
        timeline: form.timeline,
        technicalDetails: form.technicalDetails,
        methodology: form.methodology || "N/A",
      });
      success("Proposal submitted.");
      setProposalModal({ open: false, requirementId: "" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Could not submit proposal.");
    }
  };

  const acceptAgreement = async (id) => {
    try {
      await agreementsApi.accept(id);
      success("Agreement accepted.");
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Failed.");
    }
  };

  const negotiateAgreement = async () => {
    const a = negoModal.agreement;
    if (!a) return;
    try {
      await agreementsApi.negotiate(a._id, negoModal.note || "Requesting negotiation");
      success("Negotiation request sent.");
      setNegoModal({ open: false, agreement: null, note: "" });
      await load();
    } catch (e) {
      toastError(e.response?.data?.message || "Failed.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-600">
        <Spinner />
        Loading vendor dashboard…
      </div>
    );
  }

  const activeProjects = agreements.filter((a) => ["sent", "negotiating", "active"].includes(a.status)).length;

  return (
    <div className="space-y-8">
      {showAll ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Available requirements" value={String(approvedReqs.length)} />
          <StatCard label="Submitted proposals" value={String(myProposals.length)} />
          <StatCard label="Active projects" value={String(activeProjects)} />
          <StatCard label="Performance score" value={vendor?.kpiScore != null ? `${vendor.kpiScore}` : "—"} hint="From KPI evaluations" />
        </div>
      ) : null}

      {(showAll || location.hash === "#ven-profile") && (
        <div id="ven-profile" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Profile management" subtitle="Update your company details" />
            {vendor ? (
              <form className="grid gap-3 md:grid-cols-2" onSubmit={saveProfile}>
                <input
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  value={vendor.companyName}
                  onChange={(e) => setVendor({ ...vendor, companyName: e.target.value })}
                  placeholder="Company name"
                />
                <select
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={vendor.category}
                  onChange={(e) => setVendor({ ...vendor, category: e.target.value })}
                >
                  {["IT Infrastructure", "Software", "Logistics", "Construction", "Consulting", "Manufacturing", "Other"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <textarea
                  className="md:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  rows={2}
                  placeholder="Description"
                  value={vendor.description || ""}
                  onChange={(e) => setVendor({ ...vendor, description: e.target.value })}
                />
                <input
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  value={vendor.phone || ""}
                  onChange={(e) => setVendor({ ...vendor, phone: e.target.value })}
                  placeholder="Phone"
                />
                <input
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  value={vendor.country || ""}
                  onChange={(e) => setVendor({ ...vendor, country: e.target.value })}
                  placeholder="Country"
                />
                <Button type="submit" className="md:col-span-2 w-fit">
                  Save profile
                </Button>
              </form>
            ) : (
              <p className="text-sm text-slate-500">No vendor profile linked.</p>
            )}
          </Card>
        </div>
      )}

      {(showAll || location.hash === "#ven-requirements") && (
        <div id="ven-requirements" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Browse requirements" subtitle="Approved requirements available for bidding" />
            <div className="grid gap-4 md:grid-cols-2">
              {approvedReqs.map((r) => (
                <div key={r._id} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                  <p className="font-semibold text-slate-900">{r.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{r.description}</p>
                  <p className="mt-2 text-sm font-medium text-indigo-700">₹{Number(r.budget).toLocaleString()}</p>
                  <Badge value={r.status} />
                  <Button
                    className="mt-3 w-full"
                    variant="outline"
                    onClick={() => {
                      setProposalModal({ open: true, requirementId: r._id });
                      setForm({ proposedPrice: "", timeline: "", technicalDetails: "", methodology: "" });
                    }}
                  >
                    Submit proposal
                  </Button>
                </div>
              ))}
            </div>
            {approvedReqs.length === 0 ? <p className="text-sm text-slate-500">No approved requirements available.</p> : null}
          </Card>
        </div>
      )}

      {(showAll || location.hash === "#ven-proposals") && (
        <div id="ven-proposals" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Proposal submission" subtitle="Your submitted proposals and their status" />
            <div className="space-y-2">
              {myProposals.map((p) => (
                <div key={p._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <span className="font-medium">{p.requirement?.title}</span>
                  <Badge value={p.status} />
                </div>
              ))}
              {myProposals.length === 0 ? <p className="text-sm text-slate-500">No proposals yet.</p> : null}
            </div>
          </Card>
        </div>
      )}

      {(showAll || location.hash === "#ven-workspace") && (
        <div id="ven-workspace" className="scroll-mt-28">
          <WorkspacePage role="vendor" />
        </div>
      )}

      {(showAll || location.hash === "#ven-agreements") && (
        <div id="ven-agreements" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Agreement view" subtitle="Accept or request negotiation" />
            <div className="space-y-3">
              {agreements.map((a) => (
                <div key={a._id} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{a.requirement?.title}</span>
                    <Badge value={a.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">₹{Number(a.finalPrice).toLocaleString()}</p>
                  {a.status === "sent" || a.status === "negotiating" ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button className="h-8 px-3 text-xs" onClick={() => acceptAgreement(a._id)}>
                        Accept
                      </Button>
                      <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setNegoModal({ open: true, agreement: a, note: "" })}>
                        Negotiate
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
              {agreements.length === 0 ? <p className="text-sm text-slate-500">No agreements.</p> : null}
            </div>
          </Card>
        </div>
      )}

      {(showAll || location.hash === "#ven-payments") && (
        <div id="ven-payments" className="scroll-mt-28">
          <Card>
            <SectionTitle title="Payment history" subtitle="Your payment records" />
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
                  {payments.slice(0, 25).map((p) => (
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
              {payments.length === 0 ? <p className="p-3 text-sm text-slate-500">No payments yet.</p> : null}
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={proposalModal.open}
        title="Submit proposal"
        onClose={() => setProposalModal({ open: false, requirementId: "" })}
        footer={
          <>
            <Button variant="outline" type="button" onClick={() => setProposalModal({ open: false, requirementId: "" })}>
              Cancel
            </Button>
            <Button type="submit" form="proposal-form-dash">
              Submit
            </Button>
          </>
        }
      >
        <form id="proposal-form-dash" className="space-y-3" onSubmit={submitProposal}>
          <input
            required
            type="number"
            min={1}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Proposed price (INR)"
            value={form.proposedPrice}
            onChange={(e) => setForm({ ...form, proposedPrice: e.target.value })}
          />
          <input
            required
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Timeline (e.g. 45 days)"
            value={form.timeline}
            onChange={(e) => setForm({ ...form, timeline: e.target.value })}
          />
          <textarea
            required
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            rows={3}
            placeholder="Technical approach / description"
            value={form.technicalDetails}
            onChange={(e) => setForm({ ...form, technicalDetails: e.target.value })}
          />
          <input
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Methodology (optional)"
            value={form.methodology}
            onChange={(e) => setForm({ ...form, methodology: e.target.value })}
          />
        </form>
      </Modal>

      <Modal
        open={negoModal.open}
        title="Request negotiation"
        onClose={() => setNegoModal({ open: false, agreement: null, note: "" })}
        footer={
          <>
            <Button variant="outline" onClick={() => setNegoModal({ open: false, agreement: null, note: "" })}>
              Cancel
            </Button>
            <Button onClick={negotiateAgreement}>Send</Button>
          </>
        }
      >
        <textarea
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          rows={3}
          value={negoModal.note}
          onChange={(e) => setNegoModal((m) => ({ ...m, note: e.target.value }))}
          placeholder="What would you like to negotiate?"
        />
      </Modal>
    </div>
  );
}
