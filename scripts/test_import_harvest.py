"""Unit tests for the closed-job rule in import_harvest.py.

Run: python3 -m unittest scripts/test_import_harvest.py
"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from import_harvest import carry_forward, tracked_ids  # noqa: E402

PREV = [
    {"id": "ashby_a", "co": "Acme", "t": "Product Designer", "live": "live", "i": 0},
    {"id": "ashby_b", "co": "Beta", "t": "UX Designer", "live": "live", "i": 1},
    {
        "id": "lever_c",
        "co": "Gamma",
        "t": "Design Lead",
        "live": "closed",
        "lastSeen": "2026-08-01",
        "i": 2,
    },
]
DESC = {"ashby_a": "desc a", "ashby_b": "desc b", "lever_c": "desc c"}


class CarryForward(unittest.TestCase):
    def test_tracked_job_that_closed_is_kept_as_closed(self):
        rows, desc, lost = carry_forward(
            {"ashby_b"}, PREV, DESC, {"ashby_a"}, "2026-09-15"
        )
        self.assertEqual([r["id"] for r in rows], ["ashby_a"])
        self.assertEqual(rows[0]["live"], "closed")
        self.assertEqual(rows[0]["lastSeen"], "2026-09-15")
        self.assertEqual(rows[0]["co"], "Acme")
        self.assertNotIn("i", rows[0])
        self.assertEqual(desc, {"ashby_a": "desc a"})
        self.assertEqual(lost, [])

    def test_untracked_job_that_closed_is_dropped(self):
        rows, _, _ = carry_forward(set(), PREV, DESC, set(), "2026-09-15")
        self.assertEqual(rows, [])

    def test_tracked_job_still_listed_is_not_duplicated(self):
        rows, _, _ = carry_forward({"ashby_a"}, PREV, DESC, {"ashby_a"}, "2026-09-15")
        self.assertEqual(rows, [])

    def test_last_seen_does_not_drift_across_refreshes(self):
        rows, _, _ = carry_forward(set(), PREV, DESC, {"lever_c"}, "2026-11-25")
        self.assertEqual(rows[0]["lastSeen"], "2026-08-01")

    def test_tracked_job_absent_from_both_harvests_is_reported(self):
        rows, _, lost = carry_forward(set(), PREV, DESC, {"ashby_zzz"}, "2026-09-15")
        self.assertEqual(rows, [])
        self.assertEqual(lost, ["ashby_zzz"])

    def test_does_not_mutate_previous_rows(self):
        carry_forward(set(), PREV, DESC, {"ashby_a"}, "2026-09-15")
        self.assertEqual(PREV[0]["live"], "live")
        self.assertIn("i", PREV[0])


class TrackedIds(unittest.TestCase):
    def test_reads_job_keys(self):
        state = {"jobs": {"ashby_a": {"status": "applied"}, "lever_c": {"note": "x"}}}
        self.assertEqual(tracked_ids(state), {"ashby_a", "lever_c"})

    def test_missing_jobs_is_empty(self):
        self.assertEqual(tracked_ids({}), set())


if __name__ == "__main__":
    unittest.main()
