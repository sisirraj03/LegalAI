import unittest
from unittest.mock import patch
from corpus_utils import extract_title_from_text, upgrade_cached_titles
from training_data import select_training_rows
from backend_api import ml_train, TrainReq

class TrainingSourceTests(unittest.TestCase):
    def test_caption(self):
        text = "SUPREME COURT OF INDIA\nABC Kumar\nVERSUS\nState of India\nJUDGMENT"
        self.assertEqual(extract_title_from_text(text), "ABC Kumar VERSUS State of India")
        docs = [{"title": "Supreme Court judgment (ref)", "full_text": text}]
        self.assertEqual(upgrade_cached_titles(docs)[0]["title_source"], "Extracted from judgment text")
        self.assertEqual(extract_title_from_text("No clear caption"), "")

    def test_sample_and_train(self):
        rows = []
        for label, words in [("WP", "administrative service law government writ"),
                             ("CRA", "criminal appeal evidence witness conviction")]:
            for i in range(20):
                text = ("The court considered the relevant arguments in the matter. " + words + f" case number {i}. ") * 12
                rows.append({"cnr": f"{label}-{i}", "case_type": label, "full_text": text})
        docs = select_training_rows(rows + rows)
        self.assertEqual(len(docs), 40)
        with patch("backend_api.load_training_sample", return_value=docs), patch("backend_api.joblib.dump"):
            result = ml_train(TrainReq(epochs=2, max_classes=2))
        self.assertEqual(set(result["evaluation"]["classification"]["classes"]), {"WP", "CRA"})
        self.assertIn("high_courts", result["evaluation"]["classification"]["training_source"])
