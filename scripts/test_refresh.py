"""Unit tests for scripts/refresh.py's pure helpers.

Run: python3 -m unittest scripts/test_refresh.py
"""

import os
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from refresh import (  # noqa: E402
    chunk_file_for,
    harvest_looks_wrong,
    merge_boards,
    pid_alive,
    summarise,
    throttled_platforms,
    update_readme_figures,
)


class ChunkFile(unittest.TestCase):
    def test_boards_map_to_their_range(self):
        self.assertEqual(chunk_file_for(0), "all-0-300.json")
        self.assertEqual(chunk_file_for(299), "all-0-300.json")
        self.assertEqual(chunk_file_for(300), "all-300-600.json")
        self.assertEqual(chunk_file_for(1199), "all-900-1200.json")

    def test_boards_past_1200_are_kept_in_the_last_file(self):
        # consolidate.py reads only the four fixed names (bug #193)
        self.assertEqual(chunk_file_for(1200), "all-900-1200.json")
        self.assertEqual(chunk_file_for(5000), "all-900-1200.json")


class MergeBoards(unittest.TestCase):
    EXISTING = [
        {"name": "Figma", "ats": "greenhouse", "slug": "figma"},
        {"name": "Linear", "ats": "ashby", "slug": "linear"},
    ]

    def test_new_board_is_appended_after_existing_ones(self):
        merged, added = merge_boards(
            self.EXISTING, [{"name": "Nectar", "ats": "ashby", "slug": "nectar"}]
        )
        self.assertEqual([b["name"] for b in merged], ["Figma", "Linear", "Nectar"])
        self.assertEqual(len(added), 1)

    def test_existing_board_is_never_removed_when_not_refound(self):
        merged, added = merge_boards(self.EXISTING, [])
        self.assertEqual(merged, self.EXISTING)
        self.assertEqual(added, [])

    def test_duplicates_by_slug_case_or_company_name_are_skipped(self):
        hits = [
            {"name": "Figma Inc", "ats": "greenhouse", "slug": "FIGMA"},
            {"name": "linear", "ats": "lever", "slug": "linear-app"},
        ]
        _, added = merge_boards(self.EXISTING, hits)
        self.assertEqual(added, [])

    def test_misses_and_non_ats_hits_are_ignored(self):
        hits = [
            {"name": "Nope", "ats": None, "slug": None},
            {"name": "Odd", "ats": "workday", "slug": "odd"},
        ]
        _, added = merge_boards(self.EXISTING, hits)
        self.assertEqual(added, [])


class Summarise(unittest.TestCase):
    PREV = [
        {"id": "a", "live": "live"},
        {"id": "b", "live": "live"},
        {"id": "c", "live": "closed"},
    ]

    def test_counts_added_and_gone(self):
        new = [{"id": "a", "live": "live"}, {"id": "d", "live": "live"}]
        s = summarise(self.PREV, new, set())
        self.assertEqual((s["total"], s["added"], s["gone"]), (2, 1, 2))

    def test_tracked_closed_counts_only_jobs_that_were_open_before(self):
        new = [
            {"id": "a", "live": "closed"},  # tracked, open before: counts
            {"id": "c", "live": "closed"},  # tracked, already closed: does not
            {"id": "b", "live": "closed"},  # closed but untracked: does not
        ]
        s = summarise(self.PREV, new, {"a", "c"})
        self.assertEqual(s["trackedClosed"], 1)


class ThrottledPlatforms(unittest.TestCase):
    def boards(self, ats, n):
        return [{"ats": ats, "slug": f"{ats}{i}", "name": f"{ats}{i}"} for i in range(n)]

    def test_the_2026_11_25_run_all_ashby_empty(self):
        boards = self.boards("ashby", 737) + self.boards("greenhouse", 325)
        counts = {i: 0 for i in range(737)}  # every Ashby board returned []
        counts.update({737 + i: (5 if i % 3 else 0) for i in range(325)})  # ~67% non-empty
        self.assertEqual(throttled_platforms(boards, counts), ["ashby"])

    def test_a_normal_harvest_is_not_throttled(self):
        boards = self.boards("ashby", 100)
        counts = {i: (3 if i % 10 < 7 else 0) for i in range(100)}  # 70% non-empty
        self.assertEqual(throttled_platforms(boards, counts), [])

    def test_small_platforms_are_never_judged(self):
        boards = self.boards("lever", 10)
        self.assertEqual(throttled_platforms(boards, {}), [])


class HarvestLooksWrong(unittest.TestCase):
    def test_the_2026_11_25_drop_is_refused(self):
        self.assertTrue(harvest_looks_wrong(788, 465))

    def test_two_months_of_real_turnover_is_accepted(self):
        self.assertFalse(harvest_looks_wrong(841, 788))

    def test_tiny_or_first_harvests_are_not_judged(self):
        self.assertFalse(harvest_looks_wrong(0, 500))
        self.assertFalse(harvest_looks_wrong(50, 10))


class UpdateReadmeFigures(unittest.TestCase):
    TEXT = (
        "of 49 job descriptions, and 788 live design roles from the 2026-11-25 refresh.\n"
        "| `/jobs` | The 788-role board — virtualised (~40 DOM rows, not 788); |\n"
        "| `/funded` | 56 recently funded companies (rounds) |\n"
        "| `/companies` | 283 companies behind the board | live |\n"
        "revert path. Current harvest: **2026-11-25**, 788 roles, 772 live, 351 with\n"
        "stated pay, from 4,690 companies probed and 36,127 open jobs scanned.\n"
    )
    META = {
        "n_jobs": 812,
        "pipelineGenerated": "2026-12-09",
        "n_funded": 56,
        "n_companies": 290,
        "n_live": 800,
        "n_withcomp": 360,
        "companies_probed": 4690,
        "jobs_scanned": 37001,
    }

    def test_every_figure_is_rewritten(self):
        out = update_readme_figures(self.TEXT, self.META)
        for s in (
            "and 812 live design roles from the 2026-12-09 refresh",
            "The 812-role board",
            "not 812)",
            "| 290 companies behind the board",
            "Current harvest: **2026-12-09**, 812 roles, 800 live, 360 with\nstated pay",
            "from 4,690 companies probed and 37,001 open jobs scanned",
        ):
            self.assertIn(s, out)
        self.assertNotIn("788", out)

    def test_text_around_the_figures_is_untouched(self):
        out = update_readme_figures(self.TEXT, self.META)
        self.assertEqual(out.count("\n"), self.TEXT.count("\n"))
        self.assertIn("virtualised (~40 DOM rows", out)

    def test_same_meta_is_a_no_op(self):
        meta = {**self.META, "n_jobs": 788, "pipelineGenerated": "2026-11-25",
                "n_companies": 283, "n_live": 772, "n_withcomp": 351, "jobs_scanned": 36127}
        self.assertEqual(update_readme_figures(self.TEXT, meta), self.TEXT)

    def test_missing_pattern_or_key_is_skipped(self):
        self.assertEqual(update_readme_figures("nothing here", self.META), "nothing here")
        self.assertEqual(update_readme_figures(self.TEXT, {}), self.TEXT)


class PidAlive(unittest.TestCase):
    def test_own_pid_is_alive(self):
        self.assertTrue(pid_alive(os.getpid()))

    def test_finished_process_is_not(self):
        p = subprocess.Popen([sys.executable, "-c", "pass"])
        p.wait()
        self.assertFalse(pid_alive(p.pid))


if __name__ == "__main__":
    unittest.main()
