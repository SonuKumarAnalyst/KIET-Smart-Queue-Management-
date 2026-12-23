import api from "./api";

const basePath = (role) =>
  role === "admin" ? "/admin/intelligence" : "/staff/intelligence";

const cleanParams = (params = {}) => {
  const out = {};
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== "" && val !== "all") {
      out[key] = val;
    }
  });
  return out;
};

export const getIntelligenceSummary = async (role = "admin", params = {}) => {
  const res = await api.get(`${basePath(role)}/summary`, {
    params: cleanParams(params),
  });
  return res.data;
};

export const exportIntelligenceCsv = async (role = "admin", params = {}) => {
  const res = await api.get(`${basePath(role)}/export`, {
    params: cleanParams(params),
    responseType: "blob",
  });
  const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `kiet-campusflow-intelligence-${role}-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
