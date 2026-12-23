import unittest
from backend_api import (
    STATE, extract_sections, extract_entities, dashboard,
    search_cases, SearchReq, similar_cases, SimilarReq,
    compare_cases, CompareReq
)

class BackendTests(unittest.TestCase):
    def setUp(self):
        self.old = STATE["docs"]
        def doc(i, text):
            return dict(id=i, title=i, full_text=text, court_name="Supreme Court of India",
                        year="2020", decision_date="2020", case_number="", category="Civil",
                        sections=extract_sections(text), entities=extract_entities(text),
                        status="Processed", is_uploaded=False)
        STATE["docs"] = [
            doc("a", "Property dispute under Section 10 of CPC. Contract agreement."),
            doc("b", "Property agreement under Section 10 of CPC. Civil dispute."),
            doc("c", "Appeal on criminal evidence before Supreme Court of India.")
        ]

    def tearDown(self):
        STATE["docs"] = self.old

    def test_extraction(self):
        self.assertIn("Section 10 of CPC", STATE["docs"][0]["sections"])
        self.assertTrue(STATE["docs"][2]["entities"])

    def test_dashboard(self):
        self.assertEqual(dashboard()["total_judgments"], 3)

    def test_search(self):
        result = search_cases(SearchReq(query="property"))
        self.assertEqual(result["total"], 3)
        self.assertIn(result["results"][0]["id"], ["a", "b"])

    def test_similar(self):
        result = similar_cases(SimilarReq(case_id="a", top_k=1))
        self.assertEqual(result["similar_cases"][0]["id"], "b")

    def test_compare(self):
        result = compare_cases(CompareReq(case_a_id="a", case_b_id="b"))
        self.assertIn("Section 10 of CPC", result["analysis"]["common_sections"])
