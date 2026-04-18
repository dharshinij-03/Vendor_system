import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Download,
  FileText,
  History,
  Send,
  Shield,
  Sparkles,
  XCircle,
} from "lucide-react";
import { digitalAgreementsApi, proposalsApi } from "../lib/api";
import { useToast } from "../context/ToastContext.jsx";
import { Button, Card, Modal, Spinner } from "../components/ui";
import { cn } from "../lib/utils";

const workflowLabels = {
  draft: "Draft",
  pending_vendor: "Pending vendor",
  negotiation: "Negotiation",
  accepted_vendor: "Accepted · Manager review",
  pending_manager: "Manager review",
  finalized: "Finalized",
  rejected_manager: "Returned",
};

function StatusRibbon({ workflowStatus, status, isLocked }) {
  const w = workflowStatus || "classic";
  const label = workflowLabels[w] || status || "—";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={cn(
          "rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ring-1",
          isLocked ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-indigo-50 text-indigo-800 ring-indigo-200"
        )}
      >
        {label}
      </span>
      {isLocked ? (
        <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
          <Shield size={14} /> Locked
        </span>
      ) : null}
    </div>
  );
}

export default function DigitalAgreementHub({ role }) {
  const { success, error: toastError } = useToast();
  const [rows, setRows] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [negotiateOpen, setNegotiateOpen] = useState(false);
  const [negotiateNote, setNegotiateNote] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [approvedProposals, setApprovedProposals] = useState([]);
  const [loadingApprovedProposals, setLoadingApprovedProposals] = useState(false);
  const [createForm, setCreateForm] = useState({
    proposal: "",
    finalPrice: "",
    termsAndConditions: "",
    paymentTerms: "",
    deliveryTerms: "",
    validityDate: "",
    executionTimeline: "",
  });
  const [editOpen, setEditOpen] = useState(false);

  const loadList = useCallback(async () => {
    setLoadingList(true);
    try {
      let res;
      if (role === "vendor") res = await digitalAgreementsApi.listVendor();
      else if (role === "procurement") res = await digitalAgreementsApi.listProcurement();
      else if (role === "manager" || role === "admin") res = await digitalAgreementsApi.listManagerQueue();
      else res = { data: { agreements: [] } };
      const list = res.data.agreements || [];
      setRows(list);
      setSelectedId((prev) => (prev && list.some((x) => x._id === prev) ? prev : list[0]?._id || null));
    } catch (e) {
      toastError(e.response?.data?.message || "Could not load agreements.");
    } finally {
      setLoadingList(false);
    }
  }, [role, toastError]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const loadDetail = useCallback(async () => {
    if (!selectedId) {
      setDetail(null);
      setDetailError("");
      return;
    }
    setLoadingDetail(true);
    try {
      const { data } = await digitalAgreementsApi.get(selectedId);
      setDetail(data.agreement);
      setDetailError("");
    } catch (e) {
      const msg = e.response?.data?.message || "Could not load agreement.";
      // If one pipeline row is no longer accessible, skip it and move on.
      if (e.response?.status === 403) {
        setRows((prev) => {
          const next = prev.filter((x) => x._id !== selectedId);
          setSelectedId(next[0]?._id || null);
          return next;
        });
        setDetailError("Some agreements are not accessible for this account. Showing available items only.");
      } else {
        toastError(msg);
        setDetailError(msg);
      }
      setDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }, [selectedId, toastError]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!createOpen || role !== "procurement") return;
    (async () => {
      setLoadingApprovedProposals(true);
      try {
        const { data } = await proposalsApi.list({ status: "approved", limit: 200 });
        setApprovedProposals(data.proposals || []);
      } catch (e) {
        toastError(e.response?.data?.message || "Could not load approved proposals.");
      } finally {
        setLoadingApprovedProposals(false);
      }
    })();
  }, [createOpen, role, toastError]);

  const refresh = () => {
    loadList();
    loadDetail();
  };

  const createDraft = async (e) => {
    e?.preventDefault?.();
    try {
      await digitalAgreementsApi.createDraft({
        ...createForm,
        finalPrice: Number(createForm.finalPrice),
      });
      success("Digital agreement draft created.");
      setCreateOpen(false);
      setCreateForm({
        proposal: "",
        finalPrice: "",
        termsAndConditions: "",
        paymentTerms: "",
        deliveryTerms: "",
        validityDate: "",
        executionTimeline: "",
      });
      await loadList();
    } catch (e) {
      toastError(e.response?.data?.message || "Create failed.");
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!detail) return;
    try {
      await digitalAgreementsApi.update(detail._id, {
        finalPrice: Number(detail.finalPrice),
        termsAndConditions: detail.termsAndConditions,
        paymentTerms: detail.paymentTerms,
        deliveryTerms: detail.deliveryTerms,
        executionTimeline: detail.executionTimeline,
        validityDate: detail.validityDate,
        changeSummary: "Terms revised",
      });
      success("Agreement updated.");
      setEditOpen(false);
      refresh();
    } catch (e) {
      toastError(e.response?.data?.message || "Update failed.");
    }
  };

  const send = async () => {
    if (!detail) return;
    try {
      await digitalAgreementsApi.sendToVendor(detail._id);
      success("Sent to vendor.");
      refresh();
    } catch (e) {
      toastError(e.response?.data?.message || "Send failed.");
    }
  };

  const vendorAccept = async () => {
    if (!detail) return;
    try {
      await digitalAgreementsApi.vendorAccept(detail._id, { acknowledged: true });
      success("Agreement accepted.");
      refresh();
    } catch (e) {
      toastError(e.response?.data?.message || "Accept failed.");
    }
  };

  const vendorNegotiate = async () => {
    if (!detail) return;
    try {
      await digitalAgreementsApi.vendorNegotiate(detail._id, negotiateNote);
      success("Negotiation request sent.");
      setNegotiateOpen(false);
      setNegotiateNote("");
      refresh();
    } catch (e) {
      toastError(e.response?.data?.message || "Request failed.");
    }
  };

  const managerApprove = async () => {
    if (!detail) return;
    try {
      await digitalAgreementsApi.managerApprove(detail._id);
      success("Agreement finalized.");
      refresh();
    } catch (e) {
      toastError(e.response?.data?.message || "Approval failed.");
    }
  };

  const managerReject = async () => {
    if (!detail) return;
    const reason = window.prompt("Reason for return to procurement?");
    if (reason === null) return;
    try {
      await digitalAgreementsApi.managerReject(detail._id, reason || "");
      success("Returned to procurement.");
      refresh();
    } catch (e) {
      toastError(e.response?.data?.message || "Action failed.");
    }
  };

  const downloadExport = async () => {
    if (!detail) return;
    try {
      const res = await digitalAgreementsApi.exportText(detail._id);
      const blob = new Blob([res.data], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `agreement-${detail._id}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toastError("Export failed.");
    }
  };

  const downloadPdf = async () => {
    if (!detail) return;
    try {
      const res = await digitalAgreementsApi.exportPdf(detail._id);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `agreement-${detail._id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toastError("PDF export failed.");
    }
  };

  const canProcEdit = role === "procurement" && detail && !detail.isLocked && ["draft", "negotiation"].includes(detail.workflowStatus);
  const canVendorAct = role === "vendor" && detail?.workflowStatus === "pending_vendor" && !detail.isLocked;
  const canManagerAct =
    role === "manager" && detail && (detail.workflowStatus === "accepted_vendor" || detail.status === "pending_manager");

  const history = useMemo(() => [...(detail?.history || [])].reverse(), [detail]);

  return (
    <div className="min-h-[calc(100vh-6rem)] rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 shadow-xl">
      <div className="border-b border-slate-200/80 bg-white/80 px-6 py-5 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600">VES Enterprise</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Digital Agreement Center</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Versioned contracts, negotiation trail, and manager-gated finalization — aligned with your procurement governance model.
            </p>
          </div>
          {role === "procurement" ? (
            <Button onClick={() => setCreateOpen(true)} className="shadow-lg shadow-indigo-500/25">
              <Sparkles size={16} /> New digital agreement
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[320px_1fr]">
        <aside className="border-r border-slate-200/80 bg-slate-950/95 p-4 text-slate-100 lg:min-h-[560px]">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Pipeline</p>
          {loadingList ? (
            <div className="mt-8 flex justify-center">
              <Spinner className="border-slate-600 border-t-indigo-400" />
            </div>
          ) : (
            <ul className="mt-4 space-y-1">
              {rows.map((r) => (
                <li key={r._id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(r._id)}
                    className={cn(
                      "w-full rounded-xl px-3 py-2.5 text-left text-sm transition",
                      selectedId === r._id ? "bg-indigo-600 text-white shadow-lg" : "text-slate-300 hover:bg-slate-800"
                    )}
                  >
                    <span className="block font-medium line-clamp-1">{r.requirement?.title || "Agreement"}</span>
                    <span className="mt-0.5 block text-[11px] opacity-80">v{r.version || 1}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!loadingList && rows.length === 0 ? <p className="mt-4 text-xs text-slate-500">No digital agreements yet.</p> : null}
        </aside>

        <main className="relative p-6 pb-28">
          {loadingDetail ? (
            <div className="flex h-64 items-center justify-center gap-3 text-slate-500">
              <Spinner /> Loading agreement…
            </div>
          ) : !detail ? (
            <p className="text-sm text-slate-500">{detailError || "Select an agreement from the pipeline."}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <StatusRibbon workflowStatus={detail.workflowStatus} status={detail.status} isLocked={detail.isLocked} />
                  <h2 className="mt-3 text-xl font-bold text-slate-900">{detail.requirement?.title}</h2>
                  <p className="text-sm text-slate-500">Version {detail.version || 1}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={downloadExport}>
                    <Download size={15} /> Export
                  </Button>
                  <Button variant="outline" onClick={downloadPdf}>
                    <Download size={15} /> PDF
                  </Button>
                  {canProcEdit ? (
                    <Button variant="outline" onClick={() => setEditOpen(true)}>
                      <FileText size={15} /> Edit terms
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
                <article className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                  <header className="border-b border-slate-100 pb-4">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Parties & scope</h3>
                    <p className="mt-2 text-sm text-slate-700">
                      <span className="font-semibold text-slate-900">Vendor:</span>{" "}
                      {detail.vendor?.companyName || detail.vendor?.user?.name}
                    </p>
                    <p className="mt-1 text-sm text-slate-700">
                      <span className="font-semibold text-slate-900">Procurement:</span> {detail.createdBy?.name}
                    </p>
                  </header>

                  <section className="mt-6">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Commercial</h3>
                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-semibold text-slate-500">Final price</dt>
                        <dd className="mt-1 text-lg font-bold text-slate-900">₹{Number(detail.finalPrice).toLocaleString()}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-semibold text-slate-500">Validity</dt>
                        <dd className="mt-1 font-medium text-slate-900">{detail.validityDate?.slice?.(0, 10) || "—"}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
                        <dt className="text-xs font-semibold text-slate-500">Execution timeline</dt>
                        <dd className="mt-1 text-slate-800">{detail.executionTimeline || detail.deliveryTerms}</dd>
                      </div>
                    </dl>
                  </section>

                  <section className="mt-8">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Payment</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{detail.paymentTerms}</p>
                  </section>

                  <section className="mt-8">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Terms & conditions</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{detail.termsAndConditions}</p>
                  </section>

                  <section className="mt-8">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Digital signatures & approvals</h3>
                    <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs font-semibold text-slate-500">Vendor digital signature</p>
                        <p className="mt-1 font-medium text-slate-900">
                          {detail.digitalAcknowledgement?.confirmed ? "Accepted" : "Pending"}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          By: {detail.digitalAcknowledgement?.user?.name || detail.vendor?.user?.name || "—"}
                        </p>
                        <p className="text-xs text-slate-600">
                          At:{" "}
                          {detail.digitalAcknowledgement?.acceptedAt
                            ? new Date(detail.digitalAcknowledgement.acceptedAt).toLocaleString()
                            : detail.vendorSignedAt
                              ? new Date(detail.vendorSignedAt).toLocaleString()
                              : "—"}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs font-semibold text-slate-500">Manager final approval</p>
                        <p className="mt-1 font-medium text-slate-900">{detail.finalizedAt ? "Approved" : "Pending"}</p>
                        <p className="mt-1 text-xs text-slate-600">By: {detail.finalizedBy?.name || "—"}</p>
                        <p className="text-xs text-slate-600">
                          At: {detail.finalizedAt ? new Date(detail.finalizedAt).toLocaleString() : "—"}
                        </p>
                      </div>
                    </div>
                  </section>
                </article>

                <Card className="h-fit border-slate-200/90 bg-slate-50/80 p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
                    <History size={16} className="text-indigo-600" /> History
                  </div>
                  <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1 text-xs">
                    {history.map((h, i) => (
                      <div key={i} className="rounded-lg border border-slate-200 bg-white p-2.5">
                        <p className="font-semibold text-slate-800">{h.action}</p>
                        <p className="text-[11px] text-slate-500">{new Date(h.at).toLocaleString()}</p>
                        {h.notes ? <p className="mt-1 text-slate-600">{h.notes}</p> : null}
                      </div>
                    ))}
                    {history.length === 0 ? <p className="text-slate-500">No events yet.</p> : null}
                  </div>
                </Card>
              </div>
            </>
          )}
        </main>
      </div>

      {detail ? (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_-12px_rgba(15,23,42,0.25)] backdrop-blur md:pl-[calc(18rem+1.25rem)]">
          <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-end gap-2">
            {canProcEdit && ["draft", "negotiation"].includes(detail.workflowStatus) ? (
              <>
                {detail.workflowStatus === "draft" ? (
                  <Button onClick={send}>
                    <Send size={15} /> Save & send to vendor
                  </Button>
                ) : (
                  <Button onClick={send}>
                    <Send size={15} /> Resend to vendor
                  </Button>
                )}
              </>
            ) : null}
            {canVendorAct ? (
              <>
                <Button variant="outline" onClick={() => setNegotiateOpen(true)}>
                  <XCircle size={15} /> Request changes
                </Button>
                <Button onClick={vendorAccept}>
                  <Check size={15} /> Accept & acknowledge
                </Button>
              </>
            ) : null}
            {canManagerAct ? (
              <>
                <Button variant="outline" onClick={managerReject}>
                  Return to procurement
                </Button>
                <Button onClick={managerApprove}>
                  <Shield size={15} /> Finalize agreement
                </Button>
              </>
            ) : null}
            {role === "admin" && detail ? (
              <span className="text-xs font-medium text-slate-500">Admin monitoring — read-only</span>
            ) : null}
          </div>
        </div>
      ) : null}

      <Modal open={negotiateOpen} title="Request changes" onClose={() => setNegotiateOpen(false)} footer={<><Button variant="outline" onClick={() => setNegotiateOpen(false)}>Cancel</Button><Button onClick={vendorNegotiate}>Submit</Button></>}>
        <textarea className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" rows={4} value={negotiateNote} onChange={(e) => setNegotiateNote(e.target.value)} placeholder="Describe requested changes…" />
      </Modal>

      <Modal open={createOpen} title="Create digital agreement draft" onClose={() => setCreateOpen(false)} footer={<><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button onClick={createDraft}>Create</Button></>}>
        <div className="grid gap-3 text-sm">
          <select
            required
            className="rounded-xl border bg-white px-3 py-2"
            value={createForm.proposal}
            onChange={(e) => setCreateForm({ ...createForm, proposal: e.target.value })}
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
          <input required type="number" className="rounded-xl border px-3 py-2" placeholder="Final price" value={createForm.finalPrice} onChange={(e) => setCreateForm({ ...createForm, finalPrice: e.target.value })} />
          <input required type="date" className="rounded-xl border px-3 py-2" value={createForm.validityDate} onChange={(e) => setCreateForm({ ...createForm, validityDate: e.target.value })} />
          <textarea required className="rounded-xl border px-3 py-2" rows={3} placeholder="Payment terms" value={createForm.paymentTerms} onChange={(e) => setCreateForm({ ...createForm, paymentTerms: e.target.value })} />
          <textarea required className="rounded-xl border px-3 py-2" rows={3} placeholder="Delivery terms" value={createForm.deliveryTerms} onChange={(e) => setCreateForm({ ...createForm, deliveryTerms: e.target.value })} />
          <textarea required className="rounded-xl border px-3 py-2" rows={4} placeholder="Terms & conditions" value={createForm.termsAndConditions} onChange={(e) => setCreateForm({ ...createForm, termsAndConditions: e.target.value })} />
          <input className="rounded-xl border px-3 py-2" placeholder="Execution timeline (optional)" value={createForm.executionTimeline} onChange={(e) => setCreateForm({ ...createForm, executionTimeline: e.target.value })} />
        </div>
      </Modal>

      <Modal open={editOpen} title="Edit agreement" onClose={() => setEditOpen(false)} footer={<><Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button><Button onClick={saveEdit}>Save</Button></>}>
        {detail ? (
          <form className="grid gap-3 text-sm" onSubmit={saveEdit}>
            <input type="number" className="rounded-xl border px-3 py-2" value={detail.finalPrice} onChange={(e) => setDetail({ ...detail, finalPrice: e.target.value })} />
            <textarea className="rounded-xl border px-3 py-2" rows={3} value={detail.paymentTerms} onChange={(e) => setDetail({ ...detail, paymentTerms: e.target.value })} />
            <textarea className="rounded-xl border px-3 py-2" rows={3} value={detail.deliveryTerms} onChange={(e) => setDetail({ ...detail, deliveryTerms: e.target.value })} />
            <textarea className="rounded-xl border px-3 py-2" rows={4} value={detail.termsAndConditions} onChange={(e) => setDetail({ ...detail, termsAndConditions: e.target.value })} />
            <input className="rounded-xl border px-3 py-2" value={detail.executionTimeline || ""} onChange={(e) => setDetail({ ...detail, executionTimeline: e.target.value })} />
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
