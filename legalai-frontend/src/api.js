
const BASE = "/api";

async function req(url, options = {}) {
  const res = await fetch(BASE + url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Request failed");
  return data;
}

export const api = {
  loadCorpus: (hf_id, max_rows, period) =>
    req("/corpus/load", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hf_id, max_rows, period }),
    }),
  getDashboard: () => req("/dashboard"),
  getCatalog: () => req("/catalog"),
  searchCases: (payload) =>
    req("/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  getDocuments: (params = "") => req("/documents" + params),
  uploadDocuments: (filesList) => {
    const fd = new FormData();
    for (const f of filesList) fd.append("files", f);
    return req("/documents/upload", { method: "POST", body: fd });
  },
  deleteDocument: (docId) => req(`/documents/${docId}`, { method: "DELETE" }),
  getSimilar: (payload) =>
    req("/similar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  compareJudgments: (case_a_id, case_b_id) =>
    req("/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ case_a_id, case_b_id }),
    }),
  getMlStatus: () => req("/ml/status"),
  trainModel: (payload) =>
    req("/ml/train", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};
