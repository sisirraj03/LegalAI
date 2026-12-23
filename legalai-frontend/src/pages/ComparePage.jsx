
import React from "react";
import { GitCompare, Copy, Download } from "lucide-react";
import { api } from "../api";

export default function ComparePage({ catalog, initialA, initialB }) {
  const [caseA, setCaseA] = React.useState("");
  const [caseB, setCaseB] = React.useState("");
  const [viewMode, setViewMode] = React.useState("side-by-side");
  const [report, setReport] = React.useState(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (initialA) setCaseA(initialA.id);
    else if (catalog.length > 0 && !caseA) setCaseA(catalog[0].id);
    if (initialB) setCaseB(initialB.id);
    else if (catalog.length > 1 && !caseB) setCaseB(catalog[1].id);
  }, [catalog, initialA, initialB]);

  const runCompare = async () => {
    if (!caseA || !caseB) return;
    setLoading(true);
    try {
      const data = await api.compareJudgments(caseA, caseB);
      setReport(data);
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "judgment_comparison_report.json";
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-6 border border-stone-200 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-espresso mb-1">Case A (Primary Judgment)</label>
            <select value={caseA} onChange={(e) => setCaseA(e.target.value)} className="w-full p-2.5 rounded-lg border text-xs bg-parchment">
              {catalog.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-espresso mb-1">Case B (Comparative Precedent)</label>
            <select value={caseB} onChange={(e) => setCaseB(e.target.value)} className="w-full p-2.5 rounded-lg border text-xs bg-parchment">
              {catalog.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button onClick={runCompare} disabled={loading} className="px-5 py-2.5 rounded-lg bg-espresso text-gold font-semibold text-xs flex items-center gap-2">
            <GitCompare size={15} /> {loading ? "Analyzing Judgments..." : "Compare Judgments"}
          </button>

          {report && (
            <div className="flex gap-2 text-xs">
              <button onClick={() => setViewMode(viewMode === "side-by-side" ? "summary" : "side-by-side")} className="px-3 py-1.5 rounded border bg-parchment font-medium">
                Switch to {viewMode === "side-by-side" ? "Summarized View" : "Side-by-Side View"}
              </button>
              <button onClick={() => navigator.clipboard.writeText(JSON.stringify(report.analysis, null, 2))} className="px-3 py-1.5 rounded border flex items-center gap-1">
                <Copy size={13} /> Copy
              </button>
              <button onClick={downloadReport} className="px-3 py-1.5 rounded border flex items-center gap-1">
                <Download size={13} /> Export Report
              </button>
            </div>
          )}
        </div>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl p-4 border border-stone-200">
              <p className="text-xs text-stone-500">Semantic Similarity Score</p>
              <p className="text-2xl font-bold text-espresso mt-1">{(report.analysis.similarity_score * 100).toFixed(2)}%</p>
            </div>
            <div className="bg-white rounded-xl p-4 border border-stone-200">
              <p className="text-xs text-stone-500">Overlapping Legal Sections</p>
              <p className="text-sm font-bold text-amber-900 mt-1">{report.analysis.common_sections.join(", ") || "None in common"}</p>
            </div>
            <div className="bg-white rounded-xl p-4 border border-stone-200">
              <p className="text-xs text-stone-500">Outcome Comparison</p>
              <p className="text-xs font-semibold text-stone-800 mt-1">Case A: {report.case_a.category || "N/A"} vs. Case B: {report.case_b.category || "N/A"}</p>
            </div>
          </div>

          {viewMode === "side-by-side" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[
                { label: "CASE A", data: report.case_a, uniqueSecs: report.analysis.unique_a_sections },
                { label: "CASE B", data: report.case_b, uniqueSecs: report.analysis.unique_b_sections },
              ].map((col) => (
                <div key={col.label} className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm space-y-3">
                  <span className="px-2.5 py-0.5 rounded bg-espresso text-gold text-[11px] font-bold">{col.label}</span>
                  <h3 className="font-bold text-sm text-espresso">{col.data.title}</h3>
                  <p className="text-xs text-stone-500">{col.data.court_name} • {col.data.decision_date || "Date N/A"}</p>
                  <div className="text-xs"><span className="font-semibold">Distinct Sections: </span>{col.uniqueSecs.join(", ") || "None"}</div>
                  <div className="p-3 rounded-lg bg-parchment border border-stone-200 h-72 overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap">{col.data.full_text}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-xl p-6 border border-stone-200 space-y-4 text-xs">
              <h3 className="font-bold text-sm text-espresso">Structured Legal Comparison Summary</h3>
              <p><strong>Common Statutory Provisions:</strong> {report.analysis.common_sections.join(", ") || "None"}</p>
              <p><strong>Case A Distinct Provisions:</strong> {report.analysis.unique_a_sections.join(", ") || "None"}</p>
              <p><strong>Case B Distinct Provisions:</strong> {report.analysis.unique_b_sections.join(", ") || "None"}</p>
              <p><strong>Shared Legal Entities:</strong> {report.analysis.common_entities.join(", ") || "None"}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
