"""Independent labelled case-type training sample (not the search corpus)."""
from collections import Counter
from hashlib import sha256
from pathlib import Path

from corpus_utils import clean_value, text_quality, save_corpus, read_corpus

TRAIN_DATASET = "overthelex/indian-court-decisions"
TRAIN_CONFIG = "high_courts"
TRAIN_CACHE = Path(__file__).resolve().parent / "local_data" / "training_cases.json.gz"
CREDIT = "Indian Court Decisions, overthelex; source Dattam Labs / AWS Open Data (CC BY 4.0)"


def select_training_rows(rows, max_rows=600, per_class=150, scan_limit=3000):
    chosen = []
    counts = Counter()
    seen = set()
    for i, row in enumerate(rows):
        if i >= scan_limit:
            break
        label = clean_value(row.get("case_type")).upper()
        text = clean_value(row.get("full_text"))
        if not label or counts[label] >= per_class or not text_quality(text):
            continue
        digest = sha256(text.encode("utf-8")).hexdigest()
        key = clean_value(row.get("cnr")) or digest
        if key in seen or digest in seen:
            continue
        seen.update((key, digest))
        chosen.append({"id": key, "category": label, "full_text": text, "is_uploaded": False})
        counts[label] += 1
        if len(chosen) >= max_rows:
            break
    return chosen


def load_training_sample():
    cached = read_corpus(TRAIN_CACHE)
    if cached and len(cached.get("docs", [])):
        docs = cached["docs"]
        counts = Counter(d["category"] for d in docs)
        if sum(n >= 10 for n in counts.values()) >= 2:
            return docs
    from datasets import load_dataset
    stream = load_dataset(
        TRAIN_DATASET, TRAIN_CONFIG, split="train", streaming=True,
        columns=["cnr", "full_text", "case_type"],
        filters=[("case_type", "!=", "")],
    )
    docs = select_training_rows(stream)
    counts = Counter(d["category"] for d in docs)
    if sum(n >= 10 for n in counts.values()) < 2:
        raise ValueError("The labelled source did not return at least two case types with 10 examples each.")
    save_corpus(docs, {"dataset": TRAIN_DATASET, "configuration": TRAIN_CONFIG,
                       "label_field": "case_type", "credit": CREDIT}, TRAIN_CACHE)
    return docs
