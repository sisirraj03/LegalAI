
import React from "react";
import { X, Bookmark, Copy, Check } from "lucide-react";

export default function CaseModal({ doc, onClose, onBookmark, isBookmarked }) {
  const [copied, setCopied] = React.useState(false);
  if (!doc) return null;

  const copyRef = () => {
    navigator.clipboard.writeText(`${doc.title} | ${doc.court_name} | ${doc.decision_date} | ${doc.case_number || ""}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white border border-amber-900/20 rounded-xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl">
        <div className="bg-espresso text-white px-6 py-4 rounded-t-xl flex items-start justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider text-gold font-semibold">
              {doc.court_name || "Supreme Court of India"} • {doc.decision_date || "Date N/A"}
            </span>
            <h3 className="text-lg font-bold mt-1">{doc.title}</h3>
          </div>
          <button onClick={onClose} className="text-stone-300 hover:text-white p-1">
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-3 bg-sand/70 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-2">
            {doc.case_number && <span className="px-2 py-1 bg-white rounded border">Case No: {doc.case_number}</span>}
            {doc.category && <span className="px-2 py-1 bg-amber-100 text-amber-900 rounded font-medium">{doc.category}</span>}
            {(doc.sections || []).slice(0, 6).map((s, i) => (
              <span key={i} className="px-2 py-1 bg-espresso/10 text-espresso rounded font-medium">{s}</span>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={copyRef} className="flex items-center gap-1 px-3 py-1.5 rounded border bg-white hover:bg-stone-50">
              {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy Citation"}
            </button>
            {onBookmark && (
              <button
                onClick={() => onBookmark(doc)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded border ${
                  isBookmarked ? "bg-gold text-espresso font-semibold" : "bg-white hover:bg-stone-50"
                }`}
              >
                <Bookmark size={14} /> {isBookmarked ? "Saved" : "Bookmark"}
              </button>
            )}
          </div>
        </div>

        <div className="p-6 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-stone-800">
          {doc.full_text}
        </div>
      </div>
    </div>
  );
}
