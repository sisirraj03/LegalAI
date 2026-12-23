"""Helpers for sampling, cleaning and storing legal judgments locally."""
import gzip
import json
import re
import uuid
from collections import Counter
from pathlib import Path
from threading import RLock

CACHE_PATH = Path(__file__).resolve().parent / "local_data" / "corpus.json.gz"
CACHE_LOCK = RLock()
DEFAULT_DATASET = "therajasekhar/india-public-supreme-court-judgments"


def clean_value(value):
    value = str(value).strip() if value is not None else ""
    return "" if value.lower() in {"none", "nan", "null", "n/a", "unknown", "<na>"} else value


def text_quality(text):
    """A modest OCR-noise filter; not a guarantee of accurate transcription."""
    if len(text) < 150:
        return False
    sample = text[:20000]
    visible = [c for c in sample if not c.isspace()]
    if not visible:
        return False
    letters = sum(c.isalpha() for c in visible) / len(visible)
    unusual = sum(not (c.isalnum() or c in ".,;:!?()[]-'\"/%&₹§–—’‘“”") for c in visible) / len(visible)
    words = re.findall(r"\b[A-Za-z]{2,}\b", sample)
    return letters >= 0.64 and unusual <= 0.08 and len(words) >= 25


def extract_title_from_text(text):
    """Use only clearly delimited caption text; leave unclear OCR unchanged."""
    head = text[:2200]
    lines = [re.sub(r"\s+", " ", line).strip() for line in head.splitlines() if line.strip()]
    def plausible(line):
        if not 8 <= len(line) <= 170 or not re.search(r"\b(?:v\.?|vs\.?|versus)\s+", line, re.I):
            return False
        if sum(c.isalpha() or c.isspace() for c in line) / len(line) < 0.78:
            return False
        if re.search(r"\b(?:judgment|judgement|citation|section|appeal no|reported in|referred to|held that|court held)\b", line, re.I):
            return False
        return True
    # First few lines are much safer than citations embedded deep in a judgment.
    for i, line in enumerate(lines[:18]):
        if plausible(line):
            return line
        if i + 2 < len(lines) and re.fullmatch(r"v\.?|vs\.?|versus", lines[i+1], re.I):
            joined = " ".join(lines[i:i+3])
            if plausible(joined):
                return joined
    # Common modern captions explicitly mark both litigants.
    match = re.search(r"([A-Za-z][A-Za-z .,'&()\-]{2,100})\s*\.*\s*(?:APPELLANT|PETITIONER)S?\s*(?:V\.?|VS\.?|VERSUS)\s*([A-Za-z][A-Za-z .,'&()\-]{2,100})\s*\.*\s*RESPONDENTS?\b", " ".join(head.split()), re.I)
    if match:
        return f"{match.group(1).strip()} v. {match.group(2).strip()}"
    return ""


def upgrade_cached_titles(docs):
    for d in docs:
        if d.get("title", "").startswith("Supreme Court judgment ("):
            title = extract_title_from_text(d.get("full_text", ""))
            if title:
                d["title"] = title
                d["title_source"] = "Extracted from judgment text"
    return docs


def make_candidate(item, before_2000):
    year = clean_value(item.get("year")).removesuffix(".0")
    if not year.isdigit() or (int(year) < 2000) != before_2000:
        return None
    text = clean_value(item.get("full_text"))
    if not text_quality(text):
        return None
    case_number = clean_value(item.get("cnr"))
    title = clean_value(item.get("title"))
    petitioner = clean_value(item.get("petitioner"))
    respondent = clean_value(item.get("respondent"))
    if not title and petitioner and respondent:
        title = f"{petitioner} v. {respondent}"
    title_source = "Source metadata" if title else "Case reference"
    if not title:
        title = extract_title_from_text(text)
        if title:
            title_source = "Extracted from judgment text"
    if not title:
        title = f"Supreme Court judgment ({case_number or year})"
    return {
        "id": clean_value(item.get("entity_uid")) or str(uuid.uuid4()),
        "title": title,
        "title_source": title_source,
        "court_name": clean_value(item.get("court_name")) or "Supreme Court of India",
        "decision_date": clean_value(item.get("decision_date")) or year,
        "year": year,
        "case_number": case_number,
        "case_type": clean_value(item.get("case_type")),
        "disposal_nature": clean_value(item.get("disposal_nature_normalized")) or clean_value(item.get("disposal_nature")),
        "full_text": text,
        "status": "Processed",
        "is_uploaded": False,
    }


def collect_period(rows, limit, before_2000):
    """Prefer labelled records, filling the remaining slots with unlabelled cases."""
    labelled, unlabelled = [], []
    seen = set()
    scanned = 0
    for item in rows:
        scanned += 1
        if scanned > max(1200, limit * 6):
            break
        doc = make_candidate(item, before_2000)
        if doc is None or doc["id"] in seen:
            continue
        seen.add(doc["id"])
        if doc["case_type"] or doc["disposal_nature"]:
            labelled.append(doc)
        elif len(unlabelled) < limit:
            unlabelled.append(doc)
        if len(labelled) >= limit:
            break
    return (labelled + unlabelled)[:limit]


def assign_categories(docs):
    """Use a single real metadata field, never mix outcomes and case types."""
    def viable(key):
        counts = Counter(d[key].casefold() for d in docs if d[key])
        return sum(n >= 10 for n in counts.values())
    has_case_type = any(d["case_type"] for d in docs)
    if viable("case_type") >= 2 or (has_case_type and viable("disposal_nature") < 2):
        key, name = "case_type", "Case type"
    else:
        key, name = "disposal_nature", "Disposal outcome"
    canonical = {}
    for d in docs:
        label = d[key]
        d["category"] = canonical.setdefault(label.casefold(), label) if label else ""
    return name if any(d["category"] for d in docs) else "No source labels available"


def save_corpus(docs, metadata, path=CACHE_PATH):
    # Uploaded PDFs are deliberately not written to the public-judgment cache.
    with CACHE_LOCK:
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        with gzip.open(tmp, "wt", encoding="utf-8") as file:
            json.dump({"docs": [d for d in docs if not d.get("is_uploaded")],
                       "metadata": metadata}, file, ensure_ascii=False)
        tmp.replace(path)


def read_corpus(path=CACHE_PATH):
    with CACHE_LOCK:
        path = Path(path)
        if not path.exists():
            return None
        with gzip.open(path, "rt", encoding="utf-8") as file:
            return json.load(file)


def plan_year_groups(period, total):
    # A separate 2025 group ensures the latest source year is explicitly queried.
    old = [(1950, 1959), (1960, 1969), (1970, 1979), (1980, 1989), (1990, 1999)]
    new = [(2000, 2009), (2010, 2019), (2020, 2024), (2025, 2025)]
    def distribute(groups, count):
        base, remainder = divmod(count, len(groups))
        return [(start, end, base + (i < remainder)) for i, (start, end) in enumerate(groups)
                if base + (i < remainder) > 0]
    if period == "before2000":
        return distribute(old, total)
    if period == "from2000":
        return distribute(new, total)
    return distribute(old, total // 2) + distribute(new, total - total // 2)


def collect_year_group(rows, start, end, quota):
    """Bounded scan with year-balanced selection and some spare candidates."""
    from collections import defaultdict
    groups = defaultdict(list)
    seen = set()
    # Keep a bounded reserve for filling shortages in other bands.
    cap = max(12, quota * 2)
    scan_limit = max(600, quota * 12)
    for index, item in enumerate(rows):
        if index >= scan_limit:
            break
        raw = clean_value(item.get("year")).removesuffix(".0")
        if not raw.isdigit() or not start <= int(raw) <= end:
            continue
        year = int(raw)
        if len(groups[year]) >= cap:
            continue
        candidate = make_candidate(item, year < 2000)
        if candidate is None or candidate["id"] in seen:
            continue
        seen.add(candidate["id"])
        groups[year].append(candidate)
        if len(groups) == end - start + 1 and sum(map(len, groups.values())) >= quota * 2:
            break
    # Prefer real source labels inside each year without starving other years.
    for group in groups.values():
        group.sort(key=lambda d: not bool(d["case_type"] or d["disposal_nature"]))
    pool = []
    # Newest year first on each pass; all available years get a turn.
    years = sorted(groups, reverse=True)
    for i in range(max((len(v) for v in groups.values()), default=0)):
        for year in years:
            if i < len(groups[year]):
                pool.append(groups[year][i])
        if len(pool) >= quota * 2:
            break
    return pool[:quota], pool[quota:quota*2]


def summarize_years(docs):
    counts = Counter(int(d["year"]) for d in docs
                     if not d.get("is_uploaded") and str(d.get("year", "")).isdigit())
    return {
        "earliest_year": min(counts, default=None),
        "latest_year": max(counts, default=None),
        "year_distribution": [{"year": y, "count": n} for y, n in sorted(counts.items())],
        "years_covered": len(counts),
    }
