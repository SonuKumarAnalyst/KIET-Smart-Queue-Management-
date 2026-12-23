import api from "./api";

export const createSupportRequest = async (payload) => {
  const res = await api.post("/support/requests", payload);
  return res.data;
};

export const getMySupportRequests = async (params = {}) => {
  const res = await api.get("/support/requests/mine", { params });
  return res.data;
};

export const getSupportRequestById = async (id) => {
  const res = await api.get(`/support/requests/${id}`);
  return res.data;
};

export const getDepartmentSupportRequests = async (params = {}) => {
  const res = await api.get("/staff/support-requests", { params });
  return res.data;
};

export const updateSupportRequest = async (id, payload) => {
  const res = await api.put(`/staff/support-requests/${id}`, payload);
  return res.data;
};

export const getAdminSupportRequests = async (params = {}) => {
  const res = await api.get("/support/requests/admin", { params });
  return res.data;
};

export const getRoutingRecommendation = async (payload) => {
  const res = await api.post("/support/routing/recommend", payload);
  return res.data;
};

export const getRoutingDestinations = async () => {
  const res = await api.get("/support/routing/destinations");
  return res.data;
};

export const transferSupportRequest = async (id, payload) => {
  const res = await api.post(`/support/requests/${id}/transfer`, payload);
  return res.data;
};
