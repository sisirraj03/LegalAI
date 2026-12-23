
import React from "react";
import { Scale, LayoutDashboard, Search, FileText, Layers, GitCompare, BarChart3, Bell, User } from "lucide-react";
import { api } from "./api";
import DashboardPage from "./pages/DashboardPage";
import SearchPage from "./pages/SearchPage";
import DocumentsPage from "./pages/DocumentsPage";
import SimilarPage from "./pages/SimilarPage";
import ComparePage from "./pages/ComparePage";
import ModelMlPage from "./pages/ModelMlPage";
import CaseModal from "./components/CaseModal";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "search", label: "Legal Case Retrieval", icon: Search },
  { id: "documents", label: "Document Management", icon: FileText },
  { id: "similar", label: "Similar Case Retrieval", icon: Layers },
  { id: "compare", label: "Judgment Comparison", icon: GitCompare },
  { id: "ml", label: "Model Training & Eval", icon: BarChart3 },
];

export default function App() {
  const [activeTab, setActiveTab] = React.useState("dashboard");
  const [stats, setStats] = React.useState(null);
  const [catalog, setCatalog] = React.useState([]);
  const [loadingCorpus, setLoadingCorpus] = React.useState(false);
  const [activeModalDoc, setActiveModalDoc] = React.useState(null);
  const [bookmarks, setBookmarks] = React.useState([]);
  const [compareA, setCompareA] = React.useState(null);
  const [compareB, setCompareB] = React.useState(null);
  const [toast, setToast] = React.useState("");

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const refreshAll = async () => {
    try {
      const d = await api.getDashboard();
      setStats(d);
      const list = await api.getCatalog();
      setCatalog(list.documents || []);
    } catch (_) {}
  };

  React.useEffect(() => { refreshAll(); }, []);

  const handleLoadCorpus = async (hfId, maxRows, period) => {
    setLoadingCorpus(true);
    try {
      const res = await api.loadCorpus(hfId, maxRows, period);
      notify(`Indexed ${res.indexed_count} judgments; ${res.labelled} labelled.`);
      await refreshAll();
    } catch (e) {
      notify("Error: " + e.message);
    } finally {
      setLoadingCorpus(false);
    }
  };

  const toggleBookmark = (doc) => {
    setBookmarks((prev) =>
      prev.some((b) => b.id === doc.id) ? prev.filter((b) => b.id !== doc.id) : [...prev, doc]
    );
  };

  const currentTitle = NAV_ITEMS.find((n) => n.id === activeTab)?.label || "Dashboard";

  return (
    <div className="min-h-screen flex bg-parchment text-stone-900">
      <aside className="w-64 bg-espresso text-white flex flex-col shrink-0">
        <div className="p-6 border-b border-gold/20 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gold text-espresso"><Scale size={22} /></div>
          <div>
            <h1 className="font-bold text-lg tracking-wide text-gold">LegalAI</h1>
            <p className="text-[11px] text-stone-300">Indian Judicial NLP System</p>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition ${
                  active ? "bg-gold text-espresso shadow" : "text-stone-200 hover:bg-mahogany hover:text-gold"
                }`}
              >
                <Icon size={16} />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-gold/20 text-[11px] text-stone-400">
          <p className="mb-2">Maintained by Sisir Raj</p>
          Saved Bookmarks: <strong className="text-gold">{bookmarks.length}</strong>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-stone-200 px-6 flex items-center justify-between">
          <h2 className="text-lg font-bold text-espresso">{currentTitle}</h2>
          <div className="flex items-center gap-4">
            {toast && <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-medium">{toast}</span>}
            <button className="p-2 rounded-full hover:bg-sand text-stone-600"><Bell size={18} /></button>
            <div className="flex items-center gap-2 pl-3 border-l border-stone-200">
              <div className="w-8 h-8 rounded-full bg-espresso text-gold flex items-center justify-center"><User size={15} /></div>
              <span className="text-xs font-semibold text-stone-700">Sisir Raj</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {activeTab === "dashboard" && <DashboardPage stats={stats} onNavigate={setActiveTab} onLoadCorpus={handleLoadCorpus} loadingCorpus={loadingCorpus} />}
          {activeTab === "search" && (
            <SearchPage
              filterOptions={stats?.filter_options}
              onOpenCase={setActiveModalDoc}
              bookmarks={bookmarks}
              onToggleBookmark={toggleBookmark}
              onCompareSelect={(doc) => { setCompareA(doc); setActiveTab("compare"); }}
            />
          )}
          {activeTab === "documents" && <DocumentsPage onOpenCase={setActiveModalDoc} onRefreshDashboard={refreshAll} />}
          {activeTab === "similar" && (
            <SimilarPage
              catalog={catalog}
              onOpenCase={setActiveModalDoc}
              onComparePair={(a, b) => { setCompareA(a); setCompareB(b); setActiveTab("compare"); }}
            />
          )}
          {activeTab === "compare" && <ComparePage catalog={catalog} initialA={compareA} initialB={compareB} />}
          {activeTab === "ml" && <ModelMlPage onRefreshDashboard={refreshAll} />}
        </main>
      </div>

      <CaseModal doc={activeModalDoc} onClose={() => setActiveModalDoc(null)} onBookmark={toggleBookmark} isBookmarked={activeModalDoc && bookmarks.some((b) => b.id === activeModalDoc.id)} />
    </div>
  );
}
