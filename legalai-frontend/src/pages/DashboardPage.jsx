
import React from "react";
import { Search, Upload, GitCompare, Layers, BarChart3, FileText, CheckCircle2, Database } from "lucide-react";

export default function DashboardPage({ stats, onNavigate, onLoadCorpus, loadingCorpus }) {
  const [hfId, setHfId] = React.useState("therajasekhar/india-public-supreme-court-judgments");
  const [maxRows, setMaxRows] = React.useState(600);

  const cards = [
    { label: "Total Judgments in DB", value: stats?.total_judgments ?? 0, icon: Database },
    { label: "Processed Documents", value: stats?.processed_docs ?? 0, icon: FileText },
    { label: "Total Searches Performed", value: stats?.total_searches ?? 0, icon: Search },
    { label: "Cases Classified by NLP", value: stats?.classified_cases ?? 0, icon: CheckCircle2 },
  ];

  const categories = stats?.category_distribution || [];
  const maxCat = Math.max(...categories.map((c) => c.count), 1);

  return (
    <div className="space-y-6">
      <div className="bg-espresso text-white rounded-xl p-5 border border-gold/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-gold">Indian Legal Corpus Connection</h2>
          <p className="text-xs text-stone-300 mt-0.5">
            Stream Supreme Court judgments directly from Hugging Face into the LegalAI retrieval & NLP engine.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={hfId}
            onChange={(e) => setHfId(e.target.value)}
            className="px-3 py-2 rounded bg-mahogany border border-gold/40 text-xs text-white w-72"
          />
          <select
            value={maxRows}
            onChange={(e) => setMaxRows(Number(e.target.value))}
            className="px-3 py-2 rounded bg-mahogany border border-gold/40 text-xs text-white"
          >
            <option value={300}>300 Judgments</option>
            <option value={600}>600 Judgments</option>
            <option value={1200}>1,200 Judgments</option>
            <option value={2000}>2,000 Judgments</option>
          </select>
          <button
            onClick={() => onLoadCorpus(hfId, maxRows)}
            disabled={loadingCorpus}
            className="px-4 py-2 rounded bg-gold text-espresso font-semibold text-xs hover:bg-goldlight disabled:opacity-50"
          >
            {loadingCorpus ? "Indexing Corpus..." : "Load & Index Corpus"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c, idx) => {
          const Icon = c.icon;
          return (
            <div key={idx} className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-stone-500 font-semibold">{c.label}</p>
                <p className="text-2xl font-bold text-espresso mt-1">{c.value}</p>
              </div>
              <div className="p-3 rounded-lg bg-sand text-espresso">
                <Icon size={22} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
        <h3 className="text-sm font-bold text-espresso uppercase tracking-wider mb-3">Quick Legal Research Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: "Search Legal Cases", tab: "search", icon: Search },
            { label: "Upload Legal Document", tab: "documents", icon: Upload },
            { label: "Find Similar Cases", tab: "similar", icon: Layers },
            { label: "Compare Judgments", tab: "compare", icon: GitCompare },
            { label: "Model Evaluation", tab: "ml", icon: BarChart3 },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.tab}
                onClick={() => onNavigate(btn.tab)}
                className="flex items-center justify-center gap-2 px-3 py-3 rounded-lg border border-amber-900/20 bg-parchment hover:bg-espresso hover:text-gold transition text-xs font-semibold text-espresso"
              >
                <Icon size={16} />
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <h3 className="text-sm font-bold text-espresso uppercase tracking-wider mb-4">
            Supported Legal Categories & Distribution
          </h3>
          {categories.length === 0 ? (
            <p className="text-xs text-stone-500">Click Load & Index Corpus above to inspect case categories.</p>
          ) : (
            <div className="space-y-3">
              {categories.map((cat, idx) => (
                <div key={idx}>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span className="text-stone-800">{cat.name}</span>
                    <span className="text-stone-500">{cat.count} cases</span>
                  </div>
                  <div className="w-full bg-sand rounded-full h-2.5">
                    <div
                      className="bg-gold h-2.5 rounded-full"
                      style={{ width: `${Math.round((cat.count / maxCat) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <h3 className="text-sm font-bold text-espresso uppercase tracking-wider mb-4">Recent Legal Searches</h3>
          {(stats?.recent_searches || []).length === 0 ? (
            <p className="text-xs text-stone-500">No searches recorded yet.</p>
          ) : (
            <div className="divide-y divide-stone-100">
              {stats.recent_searches.map((s, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-espresso">"{s.query}"</p>
                    <p className="text-stone-400">{s.timestamp}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-sand text-espresso font-medium">
                    {s.results_count} hits
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <h3 className="text-sm font-bold text-espresso uppercase tracking-wider mb-3">Recently Processed Documents</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-sand text-espresso">
                <tr>
                  <th className="p-2">Title</th>
                  <th className="p-2">Category</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(stats?.recent_documents || []).map((d, i) => (
                  <tr key={i}>
                    <td className="p-2 font-medium text-stone-800 truncate max-w-[220px]">{d.title}</td>
                    <td className="p-2 text-stone-600">{d.category || "General"}</td>
                    <td className="p-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium">
                        {d.status || "Processed"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <h3 className="text-sm font-bold text-espresso uppercase tracking-wider mb-3">Recent Platform Activity</h3>
          <div className="space-y-2 text-xs">
            {(stats?.recent_activity || []).map((act, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded bg-parchment border border-stone-100">
                <span className="text-stone-800 font-medium">{act.action}</span>
                <span className="text-stone-400">{act.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
