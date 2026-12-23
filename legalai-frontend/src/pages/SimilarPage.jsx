
import React from "react";
import { Layers, ExternalLink, GitCompare } from "lucide-react";
import { api } from "../api";

export default function SimilarPage({ catalog, onOpenCase, onComparePair }) {
  const [mode, setMode] = React.useState("existing");
  const [selectedId, setSelectedId] = React.useState("");
  const [customText, setCustomText] = React.useState("");
  const [similar, setSimilar] = React.useState([]);
  const [sourceDoc, setSourceDoc] = React.useState(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (catalog.length > 0 && !selectedId) setSelectedId(catalog[0].id);
  }, [catalog]);

  const findSimilar = async () => {
    setLoading(true);
    try {
      const payload = mode === "existing" ? { case_id: selectedId, top_k: 6 } : { text: customText, top_k: 6 };
      const data = await api.getSimilar(payload);
      setSimilar(data.similar_cases || []);
      setSourceDoc(data.source_case || null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-6 border border-stone-200 shadow-sm space-y-4">
        <div className="flex gap-3">
          <button onClick={() => setMode("existing")} className={`px-4 py-2 rounded-lg text-xs font-semibold ${mode === "existing" ? "bg-espresso text-gold" : "bg-sand text-stone-700"}`}>
            Select Case from Database
          </button>
          <button onClick={() => setMode("paste")} className={`px-4 py-2 rounded-lg text-xs font-semibold ${mode === "paste" ? "bg-espresso text-gold" : "bg-sand text-stone-700"}`}>
            Paste Case Facts / Excerpt
          </button>
        </div>

        {mode === "existing" ? (
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="w-full p-3 rounded-lg border border-stone-300 text-xs bg-parchment">
            {catalog.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.year || "N/A"})</option>)}
          </select>
        ) : (
          <textarea value={customText} onChange={(e) => setCustomText(e.target.value)} rows={4} placeholder="Paste legal facts or judgment excerpt..." className="w-full p-3 rounded-lg border border-stone-300 text-xs" />
        )}

        <button onClick={findSimilar} disabled={loading} className="px-5 py-2.5 rounded-lg bg-espresso text-gold font-semibold text-xs flex items-center gap-2">
          <Layers size={15} /> {loading ? "Computing Semantic Similarity..." : "Retrieve Similar Judgments"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {similar.map((item) => (
          <div key={item.id} className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs text-stone-500">{item.court_name} • {item.decision_date || "N/A"}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-espresso text-gold text-xs font-bold">
                  Similarity: {(item.similarity_score * 100).toFixed(1)}%
                </span>
              </div>
              <h4 className="font-bold text-sm text-espresso">{item.title}</h4>
              <p className="text-xs text-stone-600 mt-2 line-clamp-3">{item.excerpt}</p>
              {(item.shared_sections || []).length > 0 && (
                <div className="mt-3">
                  <span className="text-[11px] font-semibold text-amber-900">Shared Statutory Provisions: </span>
                  <span className="text-[11px] text-stone-700">{item.shared_sections.join(", ")}</span>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-100 flex justify-end gap-2 text-xs">
              {sourceDoc && (
                <button onClick={() => onComparePair(sourceDoc, item)} className="px-3 py-1.5 rounded border border-espresso/30 text-espresso hover:bg-sand flex items-center gap-1">
                  <GitCompare size={13} /> Compare
                </button>
              )}
              <button onClick={() => onOpenCase(item)} className="px-3 py-1.5 rounded bg-espresso text-gold font-semibold flex items-center gap-1">
                <ExternalLink size={13} /> Open Case
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
