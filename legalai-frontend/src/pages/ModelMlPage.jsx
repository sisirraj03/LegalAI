
import React from "react";
import { Play, Download, Info } from "lucide-react";
import { api } from "../api";

export default function ModelMlPage({ onRefreshDashboard }) {
  const [subTab, setSubTab] = React.useState("training");
  const [task, setTask] = React.useState("classification");
  const [epochs, setEpochs] = React.useState(10);
  const [source, setSource] = React.useState("labelled");
  const [maxClasses, setMaxClasses] = React.useState(4);
  const [status, setStatus] = React.useState(null);
  const [training, setTraining] = React.useState(false);
  const [error, setError] = React.useState("");

  const fetchStatus = async () => {
    const data = await api.getMlStatus();
    setStatus(data);
  };

  React.useEffect(() => { fetchStatus(); }, []);

  const handleTrain = async () => {
    setError("");
    setTraining(true);
    try {
      const data = await api.trainModel({ task, epochs, max_classes: maxClasses, source });
      setStatus(data);
      onRefreshDashboard();
      setSubTab("evaluation");
    } catch (e) {
      setError(e.message);
    } finally {
      setTraining(false);
    }
  };

  const clsEval = status?.evaluation?.classification;
  const secEval = status?.evaluation?.section_extraction;
  const nerEval = status?.evaluation?.ner;

  const exportEval = () => {
    const blob = new Blob([JSON.stringify(status?.evaluation || {}, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "legalai_evaluation_metrics.json";
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-stone-200">
        <div className="flex gap-2">
          <button onClick={() => setSubTab("training")} className={`px-4 py-2 rounded-lg text-xs font-semibold ${subTab === "training" ? "bg-espresso text-gold" : "bg-sand text-stone-700"}`}>
            A. Model Training
          </button>
          <button onClick={() => setSubTab("evaluation")} className={`px-4 py-2 rounded-lg text-xs font-semibold ${subTab === "evaluation" ? "bg-espresso text-gold" : "bg-sand text-stone-700"}`}>
            B. Model Evaluation
          </button>
        </div>
        <button onClick={exportEval} className="px-3 py-1.5 rounded border text-xs flex items-center gap-1 hover:bg-stone-50">
          <Download size={13} /> Export Metrics JSON
        </button>
      </div>

      {subTab === "training" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl p-6 border border-stone-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-espresso uppercase tracking-wider">Training Controls</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Select NLP Task / Model</label>
              <select value={task} onChange={(e) => setTask(e.target.value)} className="w-full p-2.5 rounded border text-xs bg-parchment">
                <option value="classification">Case Classification (TF-IDF + SGD Log-Loss)</option>
                <option value="section_extraction">Legal Section Extraction (Statutory Regex + NLP)</option>
                <option value="ner">Named Entity Recognition (Legal Entity Extractor)</option>
              </select>
            </div>
            {task === "classification" && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">Training dataset</label>
                  <select value={source} onChange={(e) => setSource(e.target.value)} className="w-full p-2.5 rounded border text-xs bg-parchment">
                    <option value="labelled">Labelled Indian High Court cases</option>
                    <option value="corpus">Loaded Supreme Court corpus</option>
                  </select>
                  <p className="mt-2 text-xs text-stone-600">The separate labelled dataset is used for case-type classification, not to label the Supreme Court search results. First use requires a download.</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Epochs: {epochs}</label>
                  <input type="range" min={5} max={25} value={epochs} onChange={(e) => setEpochs(Number(e.target.value))} className="w-full" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Top Categories: {maxClasses}</label>
                  <input type="range" min={2} max={8} value={maxClasses} onChange={(e) => setMaxClasses(Number(e.target.value))} className="w-full" />
                </div>
              </>
            )}
            {task !== "classification" && <p className="text-xs text-stone-600">Rule-based extraction runs automatically when documents are indexed. No model training is required.</p>}
            {error && <p className="text-xs text-red-700">{error}</p>}
            <button onClick={handleTrain} disabled={training || task !== "classification"} className="w-full py-3 rounded-lg bg-espresso text-gold font-semibold text-xs flex items-center justify-center gap-2 hover:bg-mahogany">
              <Play size={15} /> {training ? "Training in Progress..." : "Train Model"}
            </button>
            <div className="p-3 rounded bg-parchment border border-stone-200 text-xs space-y-1">
              <p><strong>Status:</strong> {status?.status || "Not Started"}</p>
              <p><strong>Model Version:</strong> {status?.version || "v1.0-legalai"}</p>
              <p><strong>Last Trained:</strong> {status?.last_trained || "Not trained yet"}</p>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white rounded-xl p-6 border border-stone-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-espresso uppercase tracking-wider">Training Logs & Loss Convergence</h3>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded bg-sand"><p className="text-stone-500">Train Split</p><p className="font-bold text-espresso text-base">{clsEval?.splits?.train ?? "-"}</p></div>
              <div className="p-3 rounded bg-sand"><p className="text-stone-500">Validation Split</p><p className="font-bold text-espresso text-base">{clsEval?.splits?.val ?? "-"}</p></div>
              <div className="p-3 rounded bg-sand"><p className="text-stone-500">Test Split</p><p className="font-bold text-espresso text-base">{clsEval?.splits?.test ?? "-"}</p></div>
            </div>
            {clsEval?.train_losses ? (
              <div className="overflow-x-auto max-h-56">
                <table className="w-full text-xs text-left">
                  <thead className="bg-sand"><tr><th className="p-2">Epoch</th><th className="p-2">Training Loss</th><th className="p-2">Validation Loss</th></tr></thead>
                  <tbody className="divide-y">
                    {clsEval.train_losses.map((tl, idx) => (
                      <tr key={idx}><td className="p-2 font-medium">Epoch {idx + 1}</td><td className="p-2">{tl.toFixed(4)}</td><td className="p-2">{clsEval.val_losses[idx].toFixed(4)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-stone-500">Click Train Model to run reproducible stratified training and view loss logs.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex gap-2">
            {[
              { id: "classification", label: "1. Case Classification" },
              { id: "section_extraction", label: "2. Legal Section Extraction" },
              { id: "ner", label: "3. Named Entity Recognition (NER)" },
            ].map((t) => (
              <button key={t.id} onClick={() => setTask(t.id)} className={`px-4 py-2 rounded-lg text-xs font-semibold border ${task === t.id ? "bg-espresso text-gold border-espresso" : "bg-white text-stone-700"}`}>
                {t.label}
              </button>
            ))}
          </div>

          {task === "classification" && (
            !clsEval ? (
              <div className="bg-white p-6 rounded-xl border text-xs text-stone-600">Switch to <strong>Model Training</strong> and click <strong>Train Model</strong> first.</div>
            ) : (
              <div className="space-y-6">
                <div className="bg-white p-4 rounded-xl border text-xs">
                  <p><strong>Training data:</strong> {clsEval.training_source}</p>
                  <p><strong>Label:</strong> {clsEval.category_basis}</p>
                  {clsEval.credit && <p className="mt-1 text-stone-600">{clsEval.credit}</p>}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: "Accuracy", val: clsEval.accuracy },
                    { label: "Precision (Macro)", val: clsEval.precision },
                    { label: "Recall (Macro)", val: clsEval.recall },
                    { label: "Macro-F1 Score", val: clsEval.macro_f1 },
                  ].map((m) => (
                    <div key={m.label} className="bg-white p-5 rounded-xl border border-stone-200 shadow-sm">
                      <p className="text-xs text-stone-500">{m.label}</p>
                      <p className="text-2xl font-bold text-espresso mt-1">{m.val.toFixed(4)}</p>
                    </div>
                  ))}
                </div>
                <div className="bg-white p-6 rounded-xl border border-stone-200 shadow-sm overflow-x-auto">
                  <h4 className="text-sm font-bold text-espresso mb-3">Confusion Matrix (Rows = Actual, Columns = Predicted)</h4>
                  <table className="text-xs border-collapse">
                    <thead>
                      <tr>
                        <th className="p-2 border bg-sand">Actual \ Predicted</th>
                        {clsEval.classes.map((c) => <th key={c} className="p-2 border bg-sand font-semibold">{c}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {clsEval.confusion_matrix.map((row, rIdx) => (
                        <tr key={rIdx}>
                          <td className="p-2 border bg-parchment font-semibold">{clsEval.classes[rIdx]}</td>
                          {row.map((val, cIdx) => (
                            <td key={cIdx} className={`p-2 border text-center font-bold ${rIdx === cIdx ? "bg-amber-100 text-espresso" : "text-stone-600"}`}>{val}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}

          {task === "section_extraction" && (
            <div className="bg-white p-6 rounded-xl border border-stone-200 space-y-4">
              <div className="flex items-start gap-2 p-3 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <Info size={16} className="shrink-0 mt-0.5" />
                <span>{secEval?.note}</span>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded bg-parchment border"><p className="text-xs text-stone-500">Precision</p><p className="text-xl font-bold text-espresso mt-1">{secEval?.precision ?? "N/A"}</p></div>
                <div className="p-4 rounded bg-parchment border"><p className="text-xs text-stone-500">Recall</p><p className="text-xl font-bold text-espresso mt-1">{secEval?.recall ?? "N/A"}</p></div>
                <div className="p-4 rounded bg-parchment border"><p className="text-xs text-stone-500">F1-Score</p><p className="text-xl font-bold text-espresso mt-1">{secEval?.f1 ?? "N/A"}</p></div>
              </div>
            </div>
          )}

          {task === "ner" && (
            <div className="bg-white p-6 rounded-xl border border-stone-200 space-y-4">
              <div className="flex items-start gap-2 p-3 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <Info size={16} className="shrink-0 mt-0.5" />
                <span>{nerEval?.note}</span>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded bg-parchment border"><p className="text-xs text-stone-500">Entity Precision</p><p className="text-xl font-bold text-espresso mt-1">{nerEval?.precision ?? "N/A"}</p></div>
                <div className="p-4 rounded bg-parchment border"><p className="text-xs text-stone-500">Entity Recall</p><p className="text-xl font-bold text-espresso mt-1">{nerEval?.recall ?? "N/A"}</p></div>
                <div className="p-4 rounded bg-parchment border"><p className="text-xs text-stone-500">Entity F1-Score</p><p className="text-xl font-bold text-espresso mt-1">{nerEval?.f1 ?? "N/A"}</p></div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
