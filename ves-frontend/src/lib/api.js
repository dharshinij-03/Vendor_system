import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ves_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    if (status === 401) {
      localStorage.removeItem("ves_token");
      localStorage.removeItem("ves_role");
      localStorage.removeItem("ves_user_id");
      window.dispatchEvent(new CustomEvent("ves:unauthorized"));
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  login: (payload) => api.post("/auth/login", payload),
  register: (payload) => api.post("/auth/register", payload),
  me: () => api.get("/auth/me"),
};

export const usersApi = {
  list: (params) => api.get("/users", { params }),
  get: (id) => api.get(`/users/${id}`),
  create: (payload) => api.post("/users", payload),
  update: (id, payload) => api.put(`/users/${id}`, payload),
  remove: (id) => api.delete(`/users/${id}`),
};

export const logsApi = {
  list: (params) => api.get("/logs", { params }),
};

export const vendorsApi = {
  me: () => api.get("/vendors/me"),
  list: (params) => api.get("/vendors", { params }),
  get: (id) => api.get(`/vendors/${id}`),
  update: (id, payload) => api.put(`/vendors/${id}`, payload),
  approve: (id) => api.patch(`/vendors/${id}/approve`),
  reject: (id, reason) => api.patch(`/vendors/${id}/reject`, { reason }),
};

export const requirementsApi = {
  list: (params) => api.get("/requirements", { params }),
  pending: () => api.get("/requirements/pending"),
  approved: () => api.get("/requirements/approved"),
  get: (id) => api.get(`/requirements/${id}`),
  create: (payload) => api.post("/requirements", payload),
  update: (id, payload) => api.put(`/requirements/${id}`, payload),
  remove: (id) => api.delete(`/requirements/${id}`),
  approve: (id) => api.patch(`/requirements/${id}/approve`),
  reject: (id, reason) => api.patch(`/requirements/${id}/reject`, { reason }),
};

export const proposalsApi = {
  list: (params) => api.get("/proposals", { params }),
  shortlisted: () => api.get("/proposals/shortlisted"),
  my: () => api.get("/proposals/my"),
  byRequirement: (requirementId) => api.get(`/proposals/requirement/${requirementId}`),
  submit: (payload) => api.post("/proposals", payload),
  shortlist: (id, notes) => api.patch(`/proposals/${id}/shortlist`, { notes }),
  approve: (id) => api.patch(`/proposals/${id}/approve`),
  reject: (id, reason) => api.patch(`/proposals/${id}/reject`, { reason }),
};

export const agreementsApi = {
  list: (params) => api.get("/agreements", { params }),
  create: (payload) => api.post("/agreements", payload),
  accept: (id) => api.patch(`/agreements/${id}/accept`, {}),
  negotiate: (id, negotiationNote) => api.patch(`/agreements/${id}/negotiate`, { negotiationNote }),
};

/** Digital Agreement Module (workflow + versioning) */
export const digitalAgreementsApi = {
  createDraft: (payload) => api.post("/agreements/digital", payload),
  listVendor: () => api.get("/agreements/vendor"),
  listProcurement: () => api.get("/agreements/procurement"),
  listManagerQueue: () => api.get("/agreements/manager-queue"),
  get: (id) => api.get(`/agreements/${id}`),
  update: (id, payload) => api.put(`/agreements/${id}`, payload),
  sendToVendor: (id) => api.patch(`/agreements/${id}/workflow/send`),
  vendorAccept: (id, body) => api.patch(`/agreements/${id}/workflow/vendor-accept`, body),
  vendorNegotiate: (id, negotiationNote) =>
    api.patch(`/agreements/${id}/workflow/vendor-negotiate`, { negotiationNote }),
  managerApprove: (id) => api.patch(`/agreements/${id}/workflow/manager-approve`),
  managerReject: (id, reason) => api.patch(`/agreements/${id}/workflow/manager-reject`, { reason }),
  exportText: (id) =>
    api.get(`/agreements/${id}/export-text`, {
      responseType: "blob",
    }),
  exportPdf: (id) =>
    api.get(`/agreements/${id}/export-pdf`, {
      responseType: "blob",
    }),
};

/** Post-agreement workspace (meetings, submissions, milestones) */
export const postWorkspaceApi = {
  meetingsList: (workspaceId) => api.get(`/workspace/${workspaceId}/post/meetings`),
  meetingCreate: (workspaceId, payload) => api.post(`/workspace/${workspaceId}/post/meetings`, payload),
  meetingUpdate: (workspaceId, meetingId, payload) =>
    api.patch(`/workspace/${workspaceId}/post/meetings/${meetingId}`, payload),
  meetingDelete: (workspaceId, meetingId) => api.delete(`/workspace/${workspaceId}/post/meetings/${meetingId}`),
  submissionsList: (workspaceId) => api.get(`/workspace/${workspaceId}/post/submissions`),
  submissionCreate: (workspaceId, payload) => api.post(`/workspace/${workspaceId}/post/submissions`, payload),
  submissionReview: (workspaceId, submissionId, payload) =>
    api.patch(`/workspace/${workspaceId}/post/submissions/${submissionId}`, payload),
  milestonesList: (workspaceId) => api.get(`/workspace/${workspaceId}/post/milestones`),
  milestoneAdd: (workspaceId, payload) => api.post(`/workspace/${workspaceId}/post/milestones`, payload),
  milestoneUpdate: (workspaceId, milestoneId, payload) =>
    api.patch(`/workspace/${workspaceId}/post/milestones/${milestoneId}`, payload),
};

export const paymentsApi = {
  list: (params) => api.get("/payments", { params }),
  my: () => api.get("/payments/my"),
  record: (payload) => api.post("/payments", payload),
};

export const evaluationsApi = {
  list: () => api.get("/evaluations"),
  rankings: () => api.get("/evaluations/rankings"),
  submit: (payload) => api.post("/evaluations", payload),
};

export const notificationsApi = {
  list: () => api.get("/notifications"),
};

export const workspaceApi = {
  create: (payload) => api.post("/workspace/create", payload),
  listMine: () => api.get("/workspace/my"),
  get: (id) => api.get(`/workspace/${id}`),
  sendMessage: (payload) => api.post("/workspace/message", payload),
  getMessages: (workspaceId) => api.get(`/message/${workspaceId}`),
  uploadFile: (formData) =>
    api.post("/workspace/file", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  getFiles: (workspaceId) => api.get(`/file/${workspaceId}`),
  updateProgress: (payload) => api.patch("/progress/update", payload),
  getActivities: (workspaceId) => api.get(`/activity/${workspaceId}`),
  createMeeting: (workspaceId, payload) => api.post(`/workspace/${workspaceId}/post/meetings`, payload),
  listMeetings: (workspaceId) => api.get(`/workspace/${workspaceId}/post/meetings`),
  updateMeeting: (workspaceId, meetingId, payload) => api.patch(`/workspace/${workspaceId}/post/meetings/${meetingId}`, payload),
};

export default api;
