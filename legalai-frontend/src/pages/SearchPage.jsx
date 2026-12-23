
import React from "react";
import { Search, Bookmark, Copy, ExternalLink, Sparkles } from "lucide-react";
import { api } from "../api";

const EXAMPLES = [
  "Judgments related to breach of contract and damages",
  "Cases involving constitutional rights under Article 21",
  "Supreme Court decisions regarding medical negligence",
  "Anticipatory bail conditions under Section 438 CrPC",
];

export default function SearchPage({ filterOptions, onOpenCase, bookmarks, onToggleBookmark, onCompareSelect }) {
  const [query, setQuery] = React.useState("");
  const [year, setYear] = React.useState("");
  const [court, setCourt] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [section, setSection] = React.useState("");
  const [sortBy, setSortBy] = React.useState("relevance");
  const [page, setPage] = React.useState(1);
  const [results, setResults] = React.useState([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const runSearch = async (overrideQuery = null, targetPage = 1) => {
    const q = overrideQuery !== null ? overrideQuery : query;
    setLoading(true);
    setError("");
    try {
      const data = await api.searchCases({
        query: q, year, court, category, section, sort_by: sortBy, page: targetPage, page_size: 8,
      });
      setResults(data.results || []);
      setTotal(data.total || 0);
      setPage(targetPage);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { runSearch("", 1); }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-6 border border-stone-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 text-stone-400" size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runSearch(query, 1)}
              placeholder="Ask a legal question or describe facts (e.g., Cases involving constitutional rights under Article 21)..."
              className="w-full pl-10 pr-4 py-3 rounded-lg border border-stone-300 focus:border-gold focus:outline-none text-sm"
            />
          </div>
          <button
            onClick={() => runSearch(query, 1)}
            disabled={loading}
            className="px-6 py-3 rounded-lg bg-espresso text-gold font-semibold text-sm hover:bg-mahogany disabled:opacity-50"
          >
            {loading ? "Searching..." : "Retrieve Judgments"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-stone-500 flex items-center gap-1 font-medium">
            <Sparkles size={13} className="text-gold" /> Try:
          </span>
          {EXAMPLES.map((ex, i) => (
            <button
              key={i}
              onClick={() => { setQuery(ex); runSearch(ex, 1); }}
              className="px-2.5 py-1 rounded-full bg-parchment hover:bg-sand border border-stone-200 text-stone-700"
            >
              {ex}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2 border-t border-stone-100">
          <select value={court} onChange={(e) => setCourt(e.target.value)} className="p-2 rounded border text-xs bg-parchment">
            <option value="">All Courts</option>
            {(filterOptions?.courts || []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={year} onChange={(e) => setYear(e.target.value)} className="p-2 rounded border text-xs bg-parchment">
            <option value="">All Years</option>
            {(filterOptions?.years || []).map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="p-2 rounded border text-xs bg-parchment">
            <option value="">All Categories / Case Types</option>
            {(filterOptions?.categories || []).map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </select>
          <input
            value={section}
            onChange={(e) => setSection(e.target.value)}
            placeholder="Legal Section (e.g. Article 21)"
            className="p-2 rounded border text-xs bg-parchment"
          />
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="p-2 rounded border text-xs bg-parchment">
            <option value="relevance">Sort: Relevance Score</option>
            <option value="date">Sort: Judgment Year (Newest)</option>
          </select>
        </div>
      </div>

      {error && <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>}

      <div className="flex items-center justify-between text-xs text-stone-600">
        <span>Showing {results.length} of {total} matching judgments</span>
        <span>Page {page}</span>
      </div>

      {results.length === 0 && !loading ? (
        <div className="bg-white rounded-xl p-10 text-center border border-stone-200 text-sm text-stone-500">
          No matching judgments found. Click <strong>Load & Index Corpus</strong> on the Dashboard first.
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((item) => {
            const saved = bookmarks.some((b) => b.id === item.id);
            return (
              <div key={item.id} className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm hover:border-gold/60 transition">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mb-1">
                      <span className="font-semibold text-espresso">{item.court_name}</span>
                      <span>•</span>
                      <span>{item.decision_date || item.year || "Date N/A"}</span>
                      {item.case_number && <><span>•</span><span>{item.case_number}</span></>}
                      {item.category && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-medium">{item.category}</span>
                      )}
                    </div>
                    <h3 onClick={() => onOpenCase(item)} className="text-base font-bold text-espresso hover:text-amber-800 cursor-pointer">
                      {item.title}
                    </h3>
                  </div>

                  {item.relevance_score !== null && item.relevance_score !== undefined && (
                    <span className="px-3 py-1 rounded-full bg-espresso text-gold text-xs font-bold">
                      Relevance: {(item.relevance_score * 100).toFixed(1)}%
                    </span>
                  )}
                </div>

                <p className="text-xs text-stone-700 leading-relaxed mt-3">{item.excerpt}</p>

                <div className="mt-4 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(item.sections || []).slice(0, 5).map((sec, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded bg-sand text-espresso text-[11px] font-medium">{sec}</span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      onClick={() => navigator.clipboard.writeText(`${item.title} (${item.decision_date})`)}
                      className="px-2.5 py-1.5 rounded border hover:bg-stone-50 flex items-center gap-1"
                    >
                      <Copy size={13} /> Copy Ref
                    </button>
                    <button
                      onClick={() => onToggleBookmark(item)}
                      className={`px-2.5 py-1.5 rounded border flex items-center gap-1 ${
                        saved ? "bg-gold text-espresso font-semibold" : "hover:bg-stone-50"
                      }`}
                    >
                      <Bookmark size={13} /> {saved ? "Saved" : "Save"}
                    </button>
                    <button
                      onClick={() => onCompareSelect(item)}
                      className="px-2.5 py-1.5 rounded border border-espresso/30 text-espresso hover:bg-sand"
                    >
                      Send to Compare
                    </button>
                    <button
                      onClick={() => onOpenCase(item)}
                      className="px-3 py-1.5 rounded bg-espresso text-gold font-semibold flex items-center gap-1"
                    >
                      <ExternalLink size={13} /> Full Judgment
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {total > 8 && (
        <div className="flex justify-center gap-3 pt-2">
          <button disabled={page <= 1} onClick={() => runSearch(query, page - 1)} className="px-4 py-2 rounded border bg-white text-xs font-medium disabled:opacity-40">
            Previous
          </button>
          <button disabled={page * 8 >= total} onClick={() => runSearch(query, page + 1)} className="px-4 py-2 rounded bg-espresso text-gold text-xs font-semibold disabled:opacity-40">
            Next Page
          </button>
        </div>
      )}
    </div>
  );
}
