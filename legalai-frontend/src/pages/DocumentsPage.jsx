
import React from "react";
import { Upload, FileText, Trash2, Eye, CheckCircle, AlertCircle } from "lucide-react";
import { api } from "../api";

export default function DocumentsPage({ onOpenCase, onRefreshDashboard }) {
  const [docs, setDocs] = React.useState([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [message, setMessage] = React.useState(null);

  const loadDocs = async () => {
    const q = new URLSearchParams();
    if (search) q.set("q", search);
    if (statusFilter) q.set("status", statusFilter);
    const data = await api.getDocuments("?" + q.toString());
    setDocs(data.documents || []);
  };

  React.useEffect(() => { loadDocs(); }, [search, statusFilter]);

  const handleFiles = async (fileList) => {
    const valid = Array.from(fileList).filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    if (valid.length === 0) {
      setMessage({ type: "error", text: "Please select valid PDF files only." });
      return;
    }
    setUploading(true);
    setMessage(null);
    try {
      const res = await api.uploadDocuments(valid);
      setMessage({ type: "success", text: `Uploaded and processed ${res.uploaded_count} PDF judgment(s).` });
      await loadDocs();
      onRefreshDashboard();
    } catch (e) {
      setMessage({ type: "error", text: e.message });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    await api.deleteDocument(id);
    await loadDocs();
    onRefreshDashboard();
  };

  return (
    <div className="space-y-6">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
        className="bg-white border-2 border-dashed border-gold/60 rounded-xl p-8 text-center hover:bg-parchment/70 transition"
      >
        <Upload className="mx-auto text-espresso mb-2" size={32} />
        <h3 className="text-base font-bold text-espresso">Upload Legal Judgments (PDF)</h3>
        <p className="text-xs text-stone-500 mt-1">
          Drag & drop multiple PDF judgment files here, or browse from your computer.
        </p>
        <label className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-espresso text-gold text-xs font-semibold cursor-pointer hover:bg-mahogany">
          {uploading ? "Processing PDFs..." : "Select PDF Files"}
          <input type="file" accept=".pdf" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        </label>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-xs flex items-center gap-2 ${message.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {message.type === "success" ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
          {message.text}
        </div>
      )}

      <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-espresso uppercase tracking-wider">Indexed Legal Document Library</h3>
          <div className="flex gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter by title..." className="px-3 py-1.5 rounded border text-xs bg-parchment" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded border text-xs bg-parchment">
              <option value="">All Statuses</option>
              <option value="Processed">Processed</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-sand text-espresso">
              <tr>
                <th className="p-3">Document Name</th>
                <th className="p-3">Court</th>
                <th className="p-3">Date</th>
                <th className="p-3">Category</th>
                <th className="p-3">Sections</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {docs.slice(0, 30).map((d) => (
                <tr key={d.id} className="hover:bg-parchment/60">
                  <td className="p-3 font-medium text-stone-800 flex items-center gap-2 max-w-[260px] truncate">
                    <FileText size={14} className="text-gold shrink-0" />
                    <span className="truncate">{d.title}</span>
                  </td>
                  <td className="p-3 text-stone-600">{d.court_name}</td>
                  <td className="p-3 text-stone-600">{d.decision_date || "N/A"}</td>
                  <td className="p-3 text-stone-600">{d.category || "Unlabelled"}</td>
                  <td className="p-3 text-stone-600">{(d.sections || []).length}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">{d.status}</span>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <button onClick={() => onOpenCase(d)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border hover:bg-stone-50">
                      <Eye size={13} /> Inspect
                    </button>
                    {d.is_uploaded && (
                      <button onClick={() => handleDelete(d.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50">
                        <Trash2 size={13} /> Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
