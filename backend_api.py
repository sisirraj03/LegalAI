
import re, os, io, uuid, joblib
from datetime import datetime
from typing import List, Optional, Literal
from contextlib import asynccontextmanager
from corpus_utils import DEFAULT_DATASET, collect_period, assign_categories, save_corpus, read_corpus, upgrade_cached_titles, plan_year_groups, collect_year_group, summarize_years
from training_data import TRAIN_DATASET, TRAIN_CONFIG, CREDIT, load_training_sample
import numpy as np
import pandas as pd
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pypdf import PdfReader
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import SGDClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, log_loss
from sklearn.metrics.pairwise import cosine_similarity

@asynccontextmanager
async def lifespan(app):
    try:
        cached = read_corpus()
        if cached:
            STATE["docs"] = upgrade_cached_titles(cached["docs"])
            STATE["corpus"] = cached["metadata"]
            log_act(f"Restored {len(STATE['docs'])} judgments from local cache")
    except (OSError, ValueError, KeyError) as exc:
        log_act(f"Local corpus could not be restored: {exc}")
    yield


app = FastAPI(title="LegalAI Backend API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["*"], allow_headers=["*"])

SECTION_RE = re.compile(
    r"\b(?:Section|Sec\.?|S\.|Article|Art\.?)\s+\d+[A-Za-z0-9\-\(\)]*"
    r"(?:\s+(?:of\s+(?:the\s+)?)?(?:IPC|BNS|CrPC|BNSS|CPC|IEA|BSA|Constitution(?:\s+of\s+India)?|"
    r"NDPS\s+Act|Negotiable\s+Instruments\s+Act|Evidence\s+Act|Contract\s+Act|IT\s+Act))?",
    re.IGNORECASE,
)

ENTITY_RE = {
    "Court": re.compile(r"\b(?:Supreme Court of India|High Court of [A-Z][a-z]+|[A-Z][a-z]+ High Court)\b"),
    "Case Number": re.compile(r"\b(?:Criminal|Civil|Writ|Special Leave)\s+(?:Appeal|Petition)\s*(?:\(Crl\.\)|\(C\))?\s*No\.?\s*\d+\s*(?:of|/)\s*\d{4}\b", re.I),
    "Date": re.compile(r"\b\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December),?\s+\d{4}\b"),
}

STATE = {
    "docs": [],
    "corpus": {},
    "searches": [],
    "activity": [{"action": "LegalAI System Initialized", "time": datetime.now().strftime("%H:%M:%S")}],
    "ml": {
        "status": "Not Started",
        "version": "v1.0-legalai",
        "last_trained": None,
        "evaluation": {
            "classification": None,
            "section_extraction": {
                "precision": None, "recall": None, "f1": None,
                "note": "Corpus lacks ground-truth statutory section annotations; live extraction runs without fabricating precision/recall scores.",
            },
            "ner": {
                "precision": None, "recall": None, "f1": None,
                "note": "Corpus lacks token-level BIO entity tags; entity extraction runs on documents without fabricating NER scores.",
            },
        },
    },
}


def extract_sections(text: str):
    return sorted(set(m.group(0).strip() for m in SECTION_RE.finditer(text or "")))


def extract_entities(text: str):
    out = []
    for k, pat in ENTITY_RE.items():
        for m in pat.finditer(text or ""):
            out.append(f"{k}: {m.group(0).strip()}")
    return sorted(set(out))


def log_act(msg: str):
    STATE["activity"].insert(0, {"action": msg, "time": datetime.now().strftime("%H:%M:%S")})
    STATE["activity"] = STATE["activity"][:15]


class LoadReq(BaseModel):
    hf_id: str = DEFAULT_DATASET
    period: Literal["all", "before2000", "from2000"] = "all"
    max_rows: int = Field(default=600, ge=1, le=2000)


class SearchReq(BaseModel):
    query: str = ""
    year: str = ""
    court: str = ""
    category: str = ""
    section: str = ""
    sort_by: str = "relevance"
    page: int = 1
    page_size: int = 8


class SimilarReq(BaseModel):
    case_id: Optional[str] = None
    text: Optional[str] = None
    top_k: int = 6


class CompareReq(BaseModel):
    case_a_id: str
    case_b_id: str


class TrainReq(BaseModel):
    task: str = "classification"
    epochs: int = Field(default=10, ge=1, le=50)
    max_classes: int = Field(default=4, ge=2, le=8)
    source: Literal["labelled", "corpus"] = "labelled"


@app.post("/api/corpus/load")
def load_corpus(req: LoadReq):
    from datasets import load_dataset
    # Each year band is fetched separately using Parquet filter pushdown.
    plan = plan_year_groups(req.period, req.max_rows)
    docs, reserves = [], []
    try:
        for start, end, quota in plan:
            rows = load_dataset(req.hf_id, split="train", streaming=True,
                                filters=[("year", ">=", start), ("year", "<=", end)])
            selected, spare = collect_year_group(rows, start, end, quota)
            docs.extend(selected)
            reserves.extend(spare)
            print(f"LegalAI: {start}-{end}: {len(selected)}/{quota} judgments", flush=True)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Dataset could not be streamed: {exc}") from exc
    # If a particular band has fewer clean documents, use spare records from
    # other permitted bands, preserving the actual coverage in dashboard counts.
    seen = {d["id"] for d in docs}
    for d in reserves:
        if len(docs) >= req.max_rows:
            break
        if d["id"] not in seen:
            docs.append(d)
            seen.add(d["id"])
    docs.sort(key=lambda d: (int(d["year"]), d["id"]))
    if not docs:
        raise HTTPException(status_code=422, detail="No usable judgments found in the selected period.")
    category_basis = assign_categories(docs)
    for d in docs:
        d["sections"] = extract_sections(d["full_text"])
        d["entities"] = extract_entities(d["full_text"])
    metadata = {
        "dataset": req.hf_id,
        "period": req.period,
        "requested": req.max_rows,
        "before_2000": sum(int(d["year"]) < 2000 for d in docs),
        "from_2000": sum(int(d["year"]) >= 2000 for d in docs),
        "labelled": sum(bool(d["category"]) for d in docs),
        "category_basis": category_basis,
        **summarize_years(docs),
    }
    try:
        save_corpus(docs, metadata)
    except OSError as exc:
        raise HTTPException(status_code=500, detail=f"Could not save local corpus: {exc}") from exc
    STATE["docs"] = [d for d in STATE["docs"] if d["is_uploaded"]] + docs
    STATE["corpus"] = metadata
    current_eval = STATE["ml"]["evaluation"]["classification"]
    if not current_eval or current_eval.get("training_source") != f"{TRAIN_DATASET} / {TRAIN_CONFIG}":
        STATE["ml"]["status"] = "Not Started"
        STATE["ml"]["last_trained"] = None
        STATE["ml"]["evaluation"]["classification"] = None
    log_act(f"Indexed {len(docs)} judgments from {req.hf_id}")
    return {"indexed_count": len(docs), **metadata}


@app.get("/api/dashboard")
def dashboard():
    docs = STATE["docs"]
    cat_counts = {}
    years, courts, cats = set(), set(), set()
    for d in docs:
        if d["year"]: years.add(d["year"])
        if d["court_name"]: courts.add(d["court_name"])
        if d["category"]:
            cats.add(d["category"])
            cat_counts[d["category"]] = cat_counts.get(d["category"], 0) + 1
    dist = [{"name": k, "count": v} for k, v in sorted(cat_counts.items(), key=lambda x: -x[1])[:8]]
    cls_eval = STATE["ml"]["evaluation"]["classification"]
    return {
        "total_judgments": len(docs),
        "corpus": {**STATE["corpus"], **summarize_years(docs)},
        "processed_docs": sum(1 for d in docs if d["status"] == "Processed"),
        "total_searches": len(STATE["searches"]),
        "classified_cases": cls_eval["classified_count"] if cls_eval else 0,
        "category_distribution": dist,
        "recent_searches": STATE["searches"][:6],
        "recent_documents": docs[:6],
        "recent_activity": STATE["activity"][:8],
        "filter_options": {"years": sorted(years, reverse=True), "courts": sorted(courts), "categories": sorted(cats)},
    }


@app.post("/api/search")
def search_cases(req: SearchReq):
    filtered = STATE["docs"]
    if req.year: filtered = [d for d in filtered if d["year"] == req.year]
    if req.court: filtered = [d for d in filtered if d["court_name"] == req.court]
    if req.category: filtered = [d for d in filtered if d["category"] == req.category]
    if req.section:
        sec_q = req.section.lower()
        filtered = [d for d in filtered if any(sec_q in s.lower() for s in d["sections"]) or sec_q in d["full_text"].lower()]

    scored = []
    if req.query.strip() and len(filtered) > 0:
        vec = TfidfVectorizer(max_features=4000, stop_words="english")
        mat = vec.fit_transform([d["full_text"] for d in filtered])
        sims = cosine_similarity(vec.transform([req.query]), mat).flatten()
        for d, s in zip(filtered, sims):
            scored.append({**d, "relevance_score": float(s), "excerpt": d["full_text"][:420] + "..."})
        scored.sort(key=lambda x: x["year"] if req.sort_by == "date" else x["relevance_score"], reverse=True)
        STATE["searches"].insert(0, {"query": req.query, "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M"), "results_count": len(scored)})
        log_act(f"Searched: '{req.query[:40]}'")
    else:
        for d in filtered:
            scored.append({**d, "relevance_score": None, "excerpt": d["full_text"][:420] + "..."})
        if req.sort_by == "date":
            scored.sort(key=lambda x: x["year"], reverse=True)

    start = (req.page - 1) * req.page_size
    return {"total": len(scored), "results": scored[start:start + req.page_size]}


@app.get("/api/catalog")
def catalog():
    return {"documents": [{k: d[k] for k in ("id", "title", "year")} for d in STATE["docs"]]}


@app.get("/api/documents")
def list_documents(q: str = "", status: str = ""):
    docs = STATE["docs"]
    if q: docs = [d for d in docs if q.lower() in d["title"].lower()]
    if status: docs = [d for d in docs if d["status"] == status]
    return {"documents": docs[:100]}


@app.post("/api/documents/upload")
async def upload_pdfs(files: List[UploadFile] = File(...)):
    added = 0
    for f in files:
        raw = await f.read()
        reader = PdfReader(io.BytesIO(raw))
        text = "\n".join(page.extract_text() or "" for page in reader.pages).strip()
        if not text:
            text = f"Uploaded PDF document: {f.filename} (no selectable text layer found)."
        STATE["docs"].insert(0, {
            "id": str(uuid.uuid4()), "title": f.filename, "court_name": "Uploaded Legal Document",
            "decision_date": datetime.now().strftime("%Y-%m-%d"), "year": str(datetime.now().year),
            "case_number": "", "category": "Uploaded PDF", "full_text": text,
            "sections": extract_sections(text), "entities": extract_entities(text),
            "status": "Processed", "is_uploaded": True,
        })
        added += 1
    log_act(f"Uploaded and processed {added} PDF file(s)")
    return {"uploaded_count": added}


@app.delete("/api/documents/{doc_id}")
def delete_doc(doc_id: str):
    remaining = [d for d in STATE["docs"] if d["id"] != doc_id]
    if any(d["id"] == doc_id and not d["is_uploaded"] for d in STATE["docs"]):
        corpus = [d for d in remaining if not d["is_uploaded"]]
        metadata = dict(STATE["corpus"])
        metadata.update(before_2000=sum(int(d["year"]) < 2000 for d in corpus),
                        from_2000=sum(int(d["year"]) >= 2000 for d in corpus),
                        labelled=sum(bool(d["category"]) for d in corpus))
        save_corpus(corpus, metadata)
        STATE["corpus"] = metadata
        STATE["ml"]["evaluation"]["classification"] = None
        STATE["ml"]["status"] = "Not Started"
        STATE["ml"]["last_trained"] = None
    STATE["docs"] = remaining
    log_act("Deleted a document")
    return {"deleted": True}


@app.post("/api/similar")
def similar_cases(req: SimilarReq):
    docs = STATE["docs"]
    if len(docs) < 2:
        raise HTTPException(status_code=400, detail="Load corpus first.")
    source_doc = None
    if req.case_id:
        source_doc = next((d for d in docs if d["id"] == req.case_id), None)
        if not source_doc: raise HTTPException(status_code=404, detail="Case not found.")
        query_text = source_doc["full_text"]
    else:
        query_text = (req.text or "").strip()
        if not query_text: raise HTTPException(status_code=400, detail="Provide case text.")

    vec = TfidfVectorizer(max_features=4000, stop_words="english")
    mat = vec.fit_transform([d["full_text"] for d in docs])
    sims = cosine_similarity(vec.transform([query_text]), mat).flatten()
    src_secs = set(extract_sections(query_text))
    results = []
    for idx in sims.argsort()[::-1]:
        cand = docs[idx]
        if source_doc and cand["id"] == source_doc["id"]: continue
        results.append({**cand, "similarity_score": float(sims[idx]), "excerpt": cand["full_text"][:320] + "...", "shared_sections": sorted(src_secs & set(cand["sections"]))})
        if len(results) >= req.top_k: break
    log_act("Ran semantic similarity search")
    return {"source_case": source_doc, "similar_cases": results}


@app.post("/api/compare")
def compare_cases(req: CompareReq):
    docs = STATE["docs"]
    a = next((d for d in docs if d["id"] == req.case_a_id), None)
    b = next((d for d in docs if d["id"] == req.case_b_id), None)
    if not a or not b: raise HTTPException(status_code=404, detail="Selected cases not found.")

    vec = TfidfVectorizer(max_features=4000, stop_words="english")
    m = vec.fit_transform([a["full_text"], b["full_text"]])
    sim = float(cosine_similarity(m[0:1], m[1:2])[0][0])
    sa, sb = set(a["sections"]), set(b["sections"])
    ea, eb = set(a["entities"]), set(b["entities"])
    log_act(f"Compared '{a['title'][:25]}' vs '{b['title'][:25]}'")
    return {
        "case_a": a, "case_b": b,
        "analysis": {
            "similarity_score": sim,
            "common_sections": sorted(sa & sb),
            "unique_a_sections": sorted(sa - sb),
            "unique_b_sections": sorted(sb - sa),
            "common_entities": sorted(ea & eb),
        },
    }


@app.get("/api/ml/status")
def ml_status():
    return STATE["ml"]


@app.post("/api/ml/train")
def ml_train(req: TrainReq):
    if req.task != "classification":
        raise HTTPException(status_code=400, detail="This task uses rule-based extraction; no model training is required.")

    if req.source == "labelled":
        try:
            docs = load_training_sample()
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Labelled training data could not be loaded: {exc}") from exc
        source = f"{TRAIN_DATASET} / {TRAIN_CONFIG}"
        category_basis = "Case type (source metadata)"
        credit = CREDIT
    else:
        docs = [d for d in STATE["docs"] if d["category"] and not d["is_uploaded"]]
        source = STATE["corpus"].get("dataset", "Loaded search corpus")
        category_basis = STATE["corpus"].get("category_basis", "Source category")
        credit = ""
    vc = pd.Series([d["category"] for d in docs], dtype="str").value_counts()
    top_cats = vc[vc >= 10].head(req.max_classes).index.tolist()
    filtered = [d for d in docs if d["category"] in top_cats]
    if len(top_cats) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 source-labelled categories with 10 samples each. Choose a larger corpus or another period. Unlabelled judgments are not used for training.")

    X = [d["full_text"] for d in filtered]
    y = [d["category"] for d in filtered]
    try:
        X_tv, X_test, y_tv, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
        X_train, X_val, y_train, y_val = train_test_split(X_tv, y_tv, test_size=0.18, random_state=42, stratify=y_tv)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Not enough labelled samples for stratified training, validation and testing.") from exc

    vec = TfidfVectorizer(max_features=5000, stop_words="english", ngram_range=(1, 2))
    X_tr_v = vec.fit_transform(X_train)
    X_va_v = vec.transform(X_val)
    X_te_v = vec.transform(X_test)

    classes = np.unique(y_train)
    clf = SGDClassifier(loss="log_loss", random_state=42, max_iter=1, warm_start=False)
    tr_losses, va_losses = [], []
    for _ in range(req.epochs):
        clf.partial_fit(X_tr_v, y_train, classes=classes)
        tr_losses.append(float(log_loss(y_train, clf.predict_proba(X_tr_v), labels=classes)))
        va_losses.append(float(log_loss(y_val, clf.predict_proba(X_va_v), labels=classes)))

    y_pred = clf.predict(X_te_v)
    cm = confusion_matrix(y_test, y_pred, labels=classes)
    model_dir = Path(__file__).resolve().parent / "saved_models"
    model_dir.mkdir(exist_ok=True)
    joblib.dump({"vectorizer": vec, "model": clf, "classes": classes}, model_dir / "legalai_clf.joblib")

    STATE["ml"]["status"] = "Completed"
    STATE["ml"]["last_trained"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    STATE["ml"]["evaluation"]["classification"] = {
        "category_basis": category_basis,
        "training_source": source,
        "credit": credit,
        "accuracy": float(accuracy_score(y_test, y_pred)),
        "precision": float(precision_score(y_test, y_pred, average="macro", zero_division=0)),
        "recall": float(recall_score(y_test, y_pred, average="macro", zero_division=0)),
        "macro_f1": float(f1_score(y_test, y_pred, average="macro", zero_division=0)),
        "classes": classes.tolist(),
        "confusion_matrix": cm.tolist(),
        "train_losses": tr_losses,
        "val_losses": va_losses,
        "classified_count": len(filtered),
        "splits": {"train": len(X_train), "val": len(X_val), "test": len(X_test)},
    }
    log_act(f"Trained case classifier using {source}")
    return STATE["ml"]
