import tempfile
import unittest
from pathlib import Path
from corpus_utils import collect_period, assign_categories, save_corpus, read_corpus

TEXT = ("The court considered the appeal and the evidence presented by the parties. "
        "The judgment addresses the ownership of the land and the applicable statutory provisions. ") * 4

def item(i, year, category="", text=TEXT):
    return {"entity_uid": str(i), "year": year, "full_text": text,
            "case_type": category, "petitioner": "A", "respondent": "B", "title": None}

class CorpusTests(unittest.TestCase):
    def test_both_periods_and_titles(self):
        rows = [item(1, 1954), item(2, 1999, "Civil"),
                item(3, 2000, "Criminal"), item(4, 2020, "Civil"),
                item(5, 1980, "Civil", "!@#%*" * 100)]
        older = collect_period(rows, 2, True)
        newer = collect_period(rows, 2, False)
        self.assertEqual([d["id"] for d in older], ["2", "1"])
        self.assertEqual([d["id"] for d in newer], ["3", "4"])
        self.assertEqual(older[0]["title"], "A v. B")
        self.assertEqual(assign_categories(older+newer), "Case type")
        self.assertEqual(older[1]["category"], "")

    def test_cache(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "corpus.json.gz"
            docs = collect_period([item(1, 1980)], 1, True)
            assign_categories(docs)
            save_corpus(docs + [{"is_uploaded": True}], {"period": "all"}, path)
            self.assertEqual(read_corpus(path)["docs"], docs)
            self.assertEqual(read_corpus(path)["metadata"]["period"], "all")
