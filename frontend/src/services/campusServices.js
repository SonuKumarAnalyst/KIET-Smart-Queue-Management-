import api from "./api";

export const getActiveCampusServices = async (params = {}) => {
  const res = await api.get("/services", { params });
  return res.data;
};

export const getCampusServiceById = async (serviceId) => {
  const res = await api.get(`/services/${serviceId}`);
  return res.data;
};

export const getManagedCampusServices = async (params = {}) => {
  const res = await api.get("/services/manage", { params });
  return res.data;
};

export const createCampusService = async (payload) => {
  const res = await api.post("/services", payload);
  return res.data;
};

export const updateCampusService = async (serviceId, payload) => {
  const res = await api.put(`/services/${serviceId}`, payload);
  return res.data;
};

export const toggleCampusServiceStatus = async (serviceId, isActive) => {
  const res = await api.patch(`/services/${serviceId}/status`, { isActive });
  return res.data;
};

export const updateServiceAvailability = async (serviceId, payload) => {
  const res = await api.patch(`/services/${serviceId}/availability`, payload);
  return res.data;
};

export const restoreServiceAvailability = async (serviceId) => {
  const res = await api.post(`/services/${serviceId}/availability/restore`);
  return res.data;
};

export const updateServiceSchedule = async (serviceId, payload) => {
  const res = await api.put(`/services/${serviceId}/schedule`, payload);
  return res.data;
};

export const getServiceAvailabilityHistory = async (serviceId) => {
  const res = await api.get(`/services/${serviceId}/availability/history`);
  return res.data;
};
