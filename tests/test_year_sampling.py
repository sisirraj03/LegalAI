import unittest
from corpus_utils import plan_year_groups, collect_year_group, summarize_years
TEXT = ("The court considered the appeal and relevant evidence presented by all parties. "
        "The judgment discusses statutory provisions and the facts underlying the case. ") * 5

class YearSamplingTests(unittest.TestCase):
    def test_plan(self):
        plan = plan_year_groups("all", 2000)
        self.assertEqual(sum(p[2] for p in plan), 2000)
        self.assertEqual(sum(p[2] for p in plan if p[1] < 2000), 1000)
        self.assertEqual(plan[-1][:2], (2025, 2025))
        self.assertTrue(all(p[0] >= 2000 for p in plan_year_groups("from2000", 300)))

    def test_round_robin(self):
        rows = [{"entity_uid": f"{y}-{i}", "year": y, "full_text": TEXT}
                for y in [2020, 2021, 2022, 2023, 2024, 2025] for i in range(10)]
        selected, spare = collect_year_group(rows, 2020, 2024, 5)
        stats = summarize_years(selected)
        self.assertEqual(stats["years_covered"], 5)
        self.assertEqual(stats["earliest_year"], 2020)
        self.assertEqual(stats["latest_year"], 2024)
        self.assertEqual(len(selected), 5)
        self.assertTrue(all(int(d["year"]) <= 2024 for d in spare))
