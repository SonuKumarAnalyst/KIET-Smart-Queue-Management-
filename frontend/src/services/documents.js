import api from "./api";

export const uploadRequestDocument = async (requestId, { file, requirementId, documentName }) => {
  const formData = new FormData();
  formData.append("file", file);
  if (requirementId) formData.append("requirementId", requirementId);
  if (documentName) formData.append("documentName", documentName);

  const res = await api.post(`/documents/requests/${requestId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const deleteRequestDocument = async (requestId, documentId) => {
  const res = await api.delete(`/documents/requests/${requestId}/${documentId}`);
  return res.data;
};

export const verifyRequestDocument = async (requestId, documentId, payload) => {
  const res = await api.patch(
    `/documents/requests/${requestId}/${documentId}/verify`,
    payload
  );
  return res.data;
};

/**
 * Streams a private document with Bearer JWT authentication (no public URLs)
 * and opens it in a new browser tab.
 */
export const openAuthorizedDocument = async (requestId, documentId) => {
  const res = await api.get(`/documents/requests/${requestId}/${documentId}/file`, {
    responseType: "blob",
  });
  const blobUrl = URL.createObjectURL(res.data);
  window.open(blobUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
};
