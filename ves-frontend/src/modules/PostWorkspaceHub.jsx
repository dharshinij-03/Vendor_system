import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { Send } from "lucide-react";
import { postWorkspaceApi } from "../lib/api";
import { useToast } from "../context/ToastContext.jsx";
import { Button, Card, SectionTitle, Spinner } from "../components/ui";
import { cn } from "../lib/utils";

const tabs = [
  { id: "meetings", label: "Meetings" },
  { id: "submissions", label: "Work submissions" },
  { id: "milestones", label: "Delivery" },
];

export default function PostWorkspaceHub({ role }) {
  const { success, error: toastError } = useToast();
  const [workspaceId, setWorkspaceId] = useState(() => localStorage.getItem("ves_workspace_id") || "");
  const [tab, setTab] = useState("meetings");
  const [meetings, setMeetings] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mForm, setMForm] = useState({ title: "", startsAt: "", endsAt: "", agenda: "", meetLink: "" });
  const [sForm, setSForm] = useState({ title: "", description: "", fileUrl: "" });
  const [msForm, setMsForm] = useState({ label: "", dueDate: "" });

  const persistId = (id) => {
    const v = id.trim();
    localStorage.setItem("ves_workspace_id", v);
    setWorkspaceId(v);
  };

  const loadAll = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const [m, s, ms] = await Promise.all([
        postWorkspaceApi.meetingsList(workspaceId),
        postWorkspaceApi.submissionsList(workspaceId),
        postWorkspaceApi.milestonesList(workspaceId),
      ]);
      setMeetings(m.data.meetings || []);
      setSubmissions(s.data.submissions || []);
      setMilestones(ms.data.milestones || []);
    } catch (e) {
      toastError(e.response?.data?.message || "Failed to load workspace data.");
    } finally {
      setLoading(false);
    }
  }, [workspaceId, toastError]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!workspaceId) return;
    const base = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace("/api", "");
    const socket = io(base, { transports: ["websocket", "polling"] });
    socket.emit("join_workspace", { workspaceId });
    const bump = () => {
      Promise.all([
        postWorkspaceApi.meetingsList(workspaceId),
        postWorkspaceApi.submissionsList(workspaceId),
        postWorkspaceApi.milestonesList(workspaceId),
      ])
        .then(([m, s, ms]) => {
          setMeetings(m.data.meetings || []);
          setSubmissions(s.data.submissions || []);
          setMilestones(ms.data.milestones || []);
        })
        .catch(() => {});
    };
    socket.on("meeting_scheduled", bump);
    socket.on("submission_created", bump);
    return () => {
      socket.emit("leave_workspace", { workspaceId });
      socket.disconnect();
    };
  }, [workspaceId]);

  const createMeeting = async (e) => {
    e.preventDefault();
    try {
      await postWorkspaceApi.meetingCreate(workspaceId, {
        title: mForm.title,
        startsAt: new Date(mForm.startsAt).toISOString(),
        endsAt: new Date(mForm.endsAt).toISOString(),
        agenda: mForm.agenda,
        meetLink: mForm.meetLink,
      });
      success("Meeting scheduled.");
      setMForm({ title: "", startsAt: "", endsAt: "", agenda: "", meetLink: "" });
      loadAll();
    } catch (e) {
      toastError(e.response?.data?.message || "Could not schedule meeting.");
    }
  };

  const createSubmission = async (e) => {
    e.preventDefault();
    try {
      await postWorkspaceApi.submissionCreate(workspaceId, sForm);
      success("Work package submitted.");
      setSForm({ title: "", description: "", fileUrl: "" });
      loadAll();
    } catch (e) {
      toastError(e.response?.data?.message || "Submission failed.");
    }
  };

  const addMilestone = async (e) => {
    e.preventDefault();
    try {
      await postWorkspaceApi.milestoneAdd(workspaceId, msForm);
      success("Milestone added.");
      setMsForm({ label: "", dueDate: "" });
      loadAll();
    } catch (e) {
      toastError(e.response?.data?.message || "Could not add milestone.");
    }
  };

  const toggleMilestone = async (id, completed) => {
    try {
      await postWorkspaceApi.milestoneUpdate(workspaceId, id, { completed: !completed });
      loadAll();
    } catch (e) {
      toastError(e.response?.data?.message || "Update failed.");
    }
  };

  const reviewSubmission = async (id, status) => {
    try {
      await postWorkspaceApi.submissionReview(workspaceId, id, { status, reviewNote: "" });
      success("Submission updated.");
      loadAll();
    } catch (e) {
      toastError(e.response?.data?.message || "Review failed.");
    }
  };

  const canSchedule = ["vendor", "procurement", "manager", "admin"].includes(role);
  const canSubmitWork = ["vendor", "procurement"].includes(role);
  const canReview = ["procurement", "admin"].includes(role);

  return (
    <div className="min-h-[calc(100vh-6rem)] rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100 shadow-2xl">
      <div className="border-b border-white/10 px-6 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">Post-Agreement</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">Operations Workspace</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">Meetings, deliverables, and delivery milestones after contract activation — with real-time updates.</p>
          </div>
          <div className="flex max-w-md flex-1 flex-wrap items-center gap-2">
            <input
              className="min-w-[200px] flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none ring-indigo-400/30 focus:ring-2"
              placeholder="Workspace ID"
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
            />
            <Button className="bg-indigo-500 hover:from-indigo-500" onClick={() => persistId(workspaceId)}>
              Load
            </Button>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-wide transition",
                tab === t.id ? "bg-white text-slate-900" : "bg-white/5 text-slate-300 hover:bg-white/10"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-6">
        {!workspaceId ? (
          <p className="text-sm text-slate-400">Enter a workspace ID to unlock meetings, submissions, and delivery tracking.</p>
        ) : loading ? (
          <div className="flex justify-center py-16">
            <Spinner className="border-white/20 border-t-indigo-400" />
          </div>
        ) : (
          <>
            {tab === "meetings" ? (
              <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                <Card className="border-white/10 bg-white/5 p-5 text-slate-900">
                  <SectionTitle title="Upcoming meetings" subtitle="Synced in real time to all workspace members" />
                  <div className="mt-4 space-y-3">
                    {meetings.map((m) => (
                      <div key={m._id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800">
                        <p className="font-semibold">{m.title}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {new Date(m.startsAt).toLocaleString()} → {new Date(m.endsAt).toLocaleString()}
                        </p>
                        {m.meetLink ? (
                          <a href={m.meetLink} className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:underline" target="_blank" rel="noreferrer">
                            Join link
                          </a>
                        ) : null}
                      </div>
                    ))}
                    {meetings.length === 0 ? <p className="text-sm text-slate-500">No meetings yet.</p> : null}
                  </div>
                </Card>
                {canSchedule ? (
                  <Card className="border-white/10 bg-white p-5 text-slate-900">
                    <SectionTitle title="Schedule" subtitle="Enterprise calendar — synced to workspace room" />
                    <form className="mt-4 space-y-3 text-sm" onSubmit={createMeeting}>
                      <input required className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="Title" value={mForm.title} onChange={(e) => setMForm({ ...mForm, title: e.target.value })} />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input required type="datetime-local" className="rounded-xl border border-slate-300 px-3 py-2" value={mForm.startsAt} onChange={(e) => setMForm({ ...mForm, startsAt: e.target.value })} />
                        <input required type="datetime-local" className="rounded-xl border border-slate-300 px-3 py-2" value={mForm.endsAt} onChange={(e) => setMForm({ ...mForm, endsAt: e.target.value })} />
                      </div>
                      <textarea className="w-full rounded-xl border border-slate-300 px-3 py-2" rows={2} placeholder="Agenda" value={mForm.agenda} onChange={(e) => setMForm({ ...mForm, agenda: e.target.value })} />
                      <input className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="Meet link (Teams / Meet)" value={mForm.meetLink} onChange={(e) => setMForm({ ...mForm, meetLink: e.target.value })} />
                      <Button type="submit" className="w-full">
                        <Send size={15} /> Publish meeting
                      </Button>
                    </form>
                  </Card>
                ) : null}
              </div>
            ) : null}

            {tab === "submissions" ? (
              <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                <Card className="border-white/10 bg-white/5 p-5 text-slate-900">
                  <SectionTitle title="Deliverables" subtitle="Work packages & evidence trail" />
                  <div className="mt-4 space-y-3">
                    {submissions.map((s) => (
                      <div key={s._id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold">{s.title}</p>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600">{s.status}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{s.description}</p>
                        {s.fileUrl ? (
                          <a href={s.fileUrl} className="mt-2 text-xs font-semibold text-indigo-600 hover:underline" target="_blank" rel="noreferrer">
                            Attachment
                          </a>
                        ) : null}
                        {canReview ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button variant="outline" className="h-8 px-2 text-xs" onClick={() => reviewSubmission(s._id, "accepted")}>
                              Accept
                            </Button>
                            <Button variant="outline" className="h-8 px-2 text-xs" onClick={() => reviewSubmission(s._id, "revision_requested")}>
                              Request revision
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                    {submissions.length === 0 ? <p className="text-sm text-slate-500">No submissions yet.</p> : null}
                  </div>
                </Card>
                {canSubmitWork ? (
                  <Card className="border-white/10 bg-white p-5 text-slate-900">
                    <SectionTitle title="Submit work" subtitle="Attach a file URL from workspace file upload" />
                    <form className="mt-4 space-y-3 text-sm" onSubmit={createSubmission}>
                      <input required className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="Title" value={sForm.title} onChange={(e) => setSForm({ ...sForm, title: e.target.value })} />
                      <textarea className="w-full rounded-xl border border-slate-300 px-3 py-2" rows={3} placeholder="Description" value={sForm.description} onChange={(e) => setSForm({ ...sForm, description: e.target.value })} />
                      <input className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="File URL (from workspace file upload)" value={sForm.fileUrl} onChange={(e) => setSForm({ ...sForm, fileUrl: e.target.value })} />
                      <Button type="submit" className="w-full">
                        Submit package
                      </Button>
                    </form>
                  </Card>
                ) : null}
              </div>
            ) : null}

            {tab === "milestones" ? (
              <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                <Card className="border-white/10 bg-white/5 p-5 text-slate-900">
                  <SectionTitle title="Delivery milestones" subtitle="Track execution health" />
                  <ul className="mt-4 space-y-2">
                    {milestones.map((ms) => (
                      <li key={ms._id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800">
                        <div>
                          <p className="font-semibold">{ms.label}</p>
                          <p className="text-xs text-slate-500">{ms.dueDate ? new Date(ms.dueDate).toLocaleDateString() : "No due date"}</p>
                        </div>
                        <Button variant={ms.completed ? "outline" : "default"} className="h-8 px-3 text-xs" onClick={() => toggleMilestone(ms._id, ms.completed)}>
                          {ms.completed ? "Reopen" : "Complete"}
                        </Button>
                      </li>
                    ))}
                    {milestones.length === 0 ? <p className="text-sm text-slate-500">No milestones yet.</p> : null}
                  </ul>
                </Card>
                <Card className="border-white/10 bg-white p-5 text-slate-900">
                  <SectionTitle title="Add milestone" subtitle="Delivery plan checkpoints" />
                  <form className="mt-4 space-y-3 text-sm" onSubmit={addMilestone}>
                    <input required className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="Label" value={msForm.label} onChange={(e) => setMsForm({ ...msForm, label: e.target.value })} />
                    <input type="date" className="w-full rounded-xl border border-slate-300 px-3 py-2" value={msForm.dueDate} onChange={(e) => setMsForm({ ...msForm, dueDate: e.target.value })} />
                    <Button type="submit" className="w-full">
                      Add milestone
                    </Button>
                  </form>
                </Card>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
