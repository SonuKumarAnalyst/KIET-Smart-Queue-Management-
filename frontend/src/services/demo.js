import api from "./api";

export const getPublicDemoStatus = async () => {
  const res = await api.get("/demo/status");
  return res.data;
};

export const getAdminDemoStatus = async () => {
  const res = await api.get("/admin/demo/status");
  return res.data;
};

export const seedDemoEnvironment = async () => {
  const res = await api.post("/admin/demo/seed");
  return res.data;
};

export const resetDemoEnvironment = async () => {
  const res = await api.post("/admin/demo/reset");
  return res.data;
};

export const reseedDemoEnvironment = async () => {
  const res = await api.post("/admin/demo/reseed");
  return res.data;
};
