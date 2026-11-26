#!/usr/bin/env python3
"""
One-command job refresh: discovery, harvest, build, import, with progress.

Run by `pnpm refresh` and by the rail's "Refresh jobs" button. Writes its
progress to database/refresh/status.json, which /api/refresh serves.

The pipeline in ../jobs/_work/ is RUN, never edited: this script calls its
scripts as subprocesses and imports `harvest_all.fetch` as a function. That
is what lets it fix three of the pipeline's own defects without touching
its code (bug report #192-#194):

  #192  Greenhouse boards that time out read as empty. Every board that
        returns nothing is re-fetched here at low concurrency.
  #193  refresh.sh and consolidate.py stop at board 1,200. This script
        fetches every board itself and writes the rows into the four chunk
        files consolidate.py reads, whatever the board count.
  #194  Discovery under-reports, so its hits are merged as a union: a board
        is only ever added, never removed.

Safety: database/harvest/ is written only by the final import step, which
writes atomically, meta.json last. Any failure before it leaves the app's
data exactly as it was; a failure during it restores the backup taken in
step one. state.json is never written by anything here.
"""

from __future__ import annotations

import concurrent.futures as cf
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import time
import traceback
from pathlib import Path

HERE = Path(__file__).resolve().parent
LEGIBLE = HERE.parent
ROOT = LEGIBLE.parent
WORK = ROOT / "jobs" / "_work"
HARVEST = LEGIBLE / "database" / "harvest"
RUN_DIR = LEGIBLE / "database" / "refresh"
STATUS = RUN_DIR / "status.json"
LOCK = RUN_DIR / "lock"
BACKUPS = LEGIBLE / "database" / ".harvest-backups"
KEEP_BACKUPS = 3

ATS = ("ashby", "greenhouse", "lever")
# consolidate.py reads exactly these four names; every ATS row goes into one
# of them by board index, with the last one open-ended (#193).
CHUNKS = [(0, 300), (300, 600), (600, 900), (900, 1200)]
PROBES = [
    ("probe.py", "universe-seed.json", "probe"),
    ("probe_wide.py", "universe-wide.json", "wprobe"),
    ("probe_vc.py", "universe-vc.json", "vcprobe"),
]
OTHER_SOURCES = [
    ("harvest_amazon.py", "Amazon"),
    ("harvest_meta.py", "Meta"),
    ("harvest_sr.py", "SmartRecruiters"),
    ("harvest_workday.py", "Workday"),
    ("harvest_custom.py", "custom career sites"),
]
BUILD = ["consolidate.py", "score.py", "merge.py", "gendata.py"]
DISCOVERY_COOLDOWN = 60  # seconds between discovery and the harvest (#197)

STEPS = [
    "Backing up the current harvest",
    "Looking for new job boards",
    "Scraping job boards",
    "Re-checking boards that came back empty",
    "Scraping Amazon, Meta, Workday and others",
    "Scoring and building",
    "Importing",
]


# --- pure helpers (unit-tested) ------------------------------------------


def chunk_file_for(index: int) -> str:
    """The chunk file a board's rows go in. Boards past 1,200 join the last
    file instead of falling off the end of the four names (#193)."""
    for lo, hi in CHUNKS:
        if lo <= index < hi:
            return f"all-{lo}-{hi}.json"
    lo, hi = CHUNKS[-1]
    return f"all-{lo}-{hi}.json"


def merge_boards(existing: list[dict], hits: list[dict]) -> tuple[list[dict], list[dict]]:
    """Union: every existing board keeps its place, new ones are appended.
    A hit is new only if neither its (ats, slug) nor its company name is
    already known."""
    seen = {(b["ats"], b["slug"].lower()) for b in existing}
    names = {b["name"].strip().lower() for b in existing}
    added = []
    for h in hits:
        if h.get("ats") not in ATS or not h.get("slug"):
            continue
        key = (h["ats"], h["slug"].lower())
        name = h["name"].strip().lower()
        if key in seen or name in names:
            continue
        seen.add(key)
        names.add(name)
        added.append(h)
    return existing + added, added


def summarise(prev_rows: list[dict], new_rows: list[dict], tracked: set[str]) -> dict:
    """What changed, in the terms the rail shows. `trackedClosed` counts only
    jobs you tracked that were open before this refresh and are closed now."""
    prev = {r["id"]: r for r in prev_rows}
    new = {r["id"]: r for r in new_rows}
    newly_closed = [
        i
        for i in tracked
        if i in new and new[i].get("live") == "closed" and prev.get(i, {}).get("live") != "closed"
    ]
    return {
        "total": len(new),
        "added": len(set(new) - set(prev)),
        "gone": len(set(prev) - set(new)),
        "trackedClosed": len(newly_closed),
    }


def throttled_platforms(boards: list[dict], counts: dict[int, int]) -> list[str]:
    """Platforms whose boards came back almost all empty.

    A rate-limited platform does not error: Ashby answers a throttled
    request with an empty job list, which reads exactly like a board with
    no openings. On 2026-11-25 all 737 Ashby boards returned `[]` in one run
    and the import would have dropped ~330 live roles (bug #197). A normal
    harvest has ~70% of boards non-empty, so under 25% across 20+ boards is
    not a quiet week, it is the platform refusing us."""
    total: dict[str, int] = {}
    nonempty: dict[str, int] = {}
    for i, b in enumerate(boards):
        ats = b.get("ats")
        total[ats] = total.get(ats, 0) + 1
        if counts.get(i, 0) > 0:
            nonempty[ats] = nonempty.get(ats, 0) + 1
    return sorted(
        a for a, n in total.items() if n >= 20 and nonempty.get(a, 0) / n < 0.25
    )


def harvest_looks_wrong(prev_total: int, new_total: int) -> bool:
    """The last line of defence before import: a refresh that loses over 40%
    of the board at once is far more likely a failed scrape than a market
    event. Two months of real turnover (2026-09-15 -> 11-25) moved the total
    from 841 to 788."""
    return prev_total >= 100 and new_total < 0.6 * prev_total


# The figures the README quotes from meta.json. The first eleven mirror
# audit check 28's CLAIMS (scripts/audit.mjs) one for one, so after any
# refresh the check still holds; each pattern's single group is the value.
README_FIGURES = [
    (r"and ([\d,]+) live design roles", "n_jobs"),
    (r"live design roles from the ([\d-]+) refresh", "pipelineGenerated"),
    (r"The ([\d,]+)-role board", "n_jobs"),
    (r"\(~40 DOM rows, not ([\d,]+)\)", "n_jobs"),
    (r"\| ([\d,]+) recently funded companies", "n_funded"),
    (r"\| ([\d,]+) companies behind the board", "n_companies"),
    (r"Current harvest: \*\*([\d-]+)\*\*", "pipelineGenerated"),
    (r"Current harvest: \*\*[\d-]+\*\*, ([\d,]+) roles", "n_jobs"),
    (r"([\d,]+) live, [\d,]+ with\s*\n?\s*stated pay", "n_live"),
    (r"([\d,]+) with\s*\n?\s*stated pay", "n_withcomp"),
    (r"from ([\d,]+) companies probed", "companies_probed"),
    (r"and ([\d,]+) open jobs scanned", "jobs_scanned"),
]


def update_readme_figures(text: str, meta: dict) -> str:
    """Rewrite the README's harvest figures from meta.json. Only the number
    or date inside each pattern changes; a pattern the README no longer
    contains is skipped, and audit check 28 reports that rewording on its
    own. Numbers of 1,000 and over get thousands separators, as written."""
    import re

    for pattern, key in README_FIGURES:
        value = meta.get(key)
        if value is None:
            continue
        shown = f"{value:,}" if isinstance(value, int) and value >= 1000 else str(value)
        m = re.search(pattern, text)
        if m:
            text = text[: m.start(1)] + shown + text[m.end(1) :]
    return text


def pid_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


# --- status and lock ------------------------------------------------------


class Run:
    def __init__(self) -> None:
        self.status: dict = {}

    def write(self, **fields: object) -> None:
        self.status.update(fields)
        self.status["updatedAt"] = now()
        RUN_DIR.mkdir(parents=True, exist_ok=True)
        tmp = STATUS.with_name(".status.json.tmp")
        tmp.write_text(json.dumps(self.status, indent=1))
        os.replace(tmp, STATUS)

    def step(self, n: int, detail: str = "") -> None:
        self.write(step=n + 1, stepLabel=STEPS[n], detail=detail, done=None, of=None)
        log(f"[{n + 1}/{len(STEPS)}] {STEPS[n]}")

    def progress(self, done: int, of: int, detail: str = "") -> None:
        self.write(done=done, of=of, detail=detail)


def now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def log(msg: str) -> None:
    print(msg, flush=True)


def acquire_lock() -> bool:
    RUN_DIR.mkdir(parents=True, exist_ok=True)
    for _ in range(2):
        try:
            fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        except FileExistsError:
            try:
                pid = int(LOCK.read_text().split()[0])
            except (ValueError, IndexError, OSError):
                pid = -1
            if pid > 0 and pid_alive(pid):
                return False
            LOCK.unlink(missing_ok=True)  # stale: the process that held it is gone
            continue
        with os.fdopen(fd, "w") as f:
            f.write(f"{os.getpid()} {now()}\n")
        return True
    return False


def release_lock() -> None:
    try:
        if LOCK.read_text().split()[0] == str(os.getpid()):
            LOCK.unlink()
    except (OSError, IndexError):
        pass


# --- steps ----------------------------------------------------------------


def run_py(script: str, *args: str, cwd: Path = WORK) -> str:
    r = subprocess.run(
        [sys.executable, script, *args], cwd=cwd, capture_output=True, text=True
    )
    if r.returncode != 0:
        tail = (r.stderr or r.stdout).strip().splitlines()[-5:]
        raise RuntimeError(f"{script} failed: " + " | ".join(tail))
    return r.stdout


def backup() -> Path:
    stamp = dt.datetime.now().strftime("%Y-%m-%dT%H-%M-%S")
    dest = BACKUPS / stamp
    dest.mkdir(parents=True)
    for f in HARVEST.glob("*.json"):
        shutil.copy2(f, dest / f.name)
    for old in sorted(p for p in BACKUPS.iterdir() if p.is_dir())[:-KEEP_BACKUPS]:
        shutil.rmtree(old, ignore_errors=True)
    return dest


def restore(src: Path) -> None:
    for f in src.glob("*.json"):
        shutil.copy2(f, HARVEST / f.name)


def discover(run: Run) -> int:
    procs = []
    for script, universe, _ in PROBES:
        n = len(json.loads((WORK / universe).read_text()))
        procs.append(
            subprocess.Popen(
                [sys.executable, script, "0", str(n)],
                cwd=WORK,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
            )
        )
    for i, p in enumerate(procs, 1):
        _, err = p.communicate()
        if p.returncode != 0:
            raise RuntimeError(f"{PROBES[i - 1][0]} failed: {err.strip()[-300:]}")
        run.progress(i, len(procs), "company lists probed")
    hits = []
    for _, universe, prefix in PROBES:
        n = len(json.loads((WORK / universe).read_text()))
        hits += json.loads((WORK / f"{prefix}-0-{n}.json").read_text())
    existing = json.loads((WORK / "resolved-all.json").read_text())
    merged, added = merge_boards(existing, hits)
    (WORK / "resolved-all.json").write_text(json.dumps(merged, indent=1))
    return len(added)


def harvest(run: Run, fetch) -> tuple[dict[int, list], dict[int, int]]:
    boards = json.loads((WORK / "resolved-all.json").read_text())
    rows: dict[int, list] = {}
    counts: dict[int, int] = {}
    total = len(boards)
    with cf.ThreadPoolExecutor(max_workers=14) as ex:
        futures = {ex.submit(fetch, b): i for i, b in enumerate(boards)}
        for k, fut in enumerate(cf.as_completed(futures), 1):
            i = futures[fut]
            _, n, keep = fut.result()
            rows[i] = keep
            counts[i] = n
            if k % 20 == 0 or k == total:
                run.progress(k, total)
    return rows, counts


RECHECK_WAITS = (0, 90, 180)  # seconds before each slow pass


def recheck(run: Run, fetch, rows: dict[int, list], counts: dict[int, int]) -> int:
    """Slow passes over every board that returned nothing (#192), waiting
    out a rate limit first when a whole platform looks throttled (#197).
    Raises if a platform is still refusing after the last pass, so the run
    fails with the app's data untouched instead of importing a harvest with
    a platform missing."""
    boards = json.loads((WORK / "resolved-all.json").read_text())
    recovered = 0
    for attempt, wait in enumerate(RECHECK_WAITS):
        empty = [i for i in range(len(boards)) if counts.get(i, 0) == 0]
        throttled = throttled_platforms(boards, counts)
        if attempt > 0 and not throttled:
            break
        if wait and throttled:
            names = ", ".join(t.capitalize() for t in throttled)
            for s in range(wait, 0, -5):
                run.progress(wait - s, wait, f"{names} is rate-limiting; waiting {s}s")
                time.sleep(5)
        with cf.ThreadPoolExecutor(max_workers=3) as ex:
            futures = {ex.submit(fetch, boards[i]): i for i in empty}
            for k, fut in enumerate(cf.as_completed(futures), 1):
                i = futures[fut]
                _, n, keep = fut.result()
                counts[i] = n
                if keep:
                    rows[i] = keep
                    recovered += len(keep)
                if k % 10 == 0 or k == len(empty):
                    run.progress(k, len(empty), f"pass {attempt + 1}: {recovered} roles recovered")
    still = throttled_platforms(boards, counts)
    if still:
        names = ", ".join(t.capitalize() for t in still)
        raise RuntimeError(
            f"{names} returned no jobs from almost every board, which means it is "
            f"rate-limiting this machine. Nothing was changed; try again in 10–15 minutes."
        )
    return recovered


def write_chunks(rows: dict[int, list]) -> None:
    files: dict[str, list] = {f"all-{lo}-{hi}.json": [] for lo, hi in CHUNKS}
    for i in sorted(rows):
        files[chunk_file_for(i)] += rows[i]
    for name, body in files.items():
        (WORK / name).write_text(json.dumps(body, indent=1))


def other_sources(run: Run) -> None:
    for k, (script, label) in enumerate(OTHER_SOURCES, 1):
        run.progress(k - 1, len(OTHER_SOURCES), label)
        run_py(script)
    run.progress(len(OTHER_SOURCES), len(OTHER_SOURCES), "done")


def build(run: Run) -> None:
    for k, script in enumerate(BUILD, 1):
        run.progress(k - 1, len(BUILD), script)
        run_py(str(WORK / script), cwd=ROOT)
    run.progress(len(BUILD), len(BUILD), "done")


def read_json(path: Path, default):
    return json.loads(path.read_text()) if path.exists() else default


# --- main -----------------------------------------------------------------


def main() -> int:
    if not WORK.is_dir():
        log(f"pipeline not found at {WORK}; nothing to refresh")
        return 2
    if not acquire_lock():
        log("a refresh is already running")
        return 3

    run = Run()
    started = time.time()
    run.status = {}
    run.write(
        state="running",
        startedAt=now(),
        finishedAt=None,
        pid=os.getpid(),
        steps=len(STEPS),
        summary=None,
        error=None,
    )
    snapshot: Path | None = None
    importing = False
    try:
        run.step(0)
        snapshot = backup()
        prev_rows = read_json(HARVEST / "jobs.json", {"jobs": []})["jobs"]

        run.step(1)
        new_boards = discover(run)
        log(f"  {new_boards} new boards")
        # Discovery sends ~30k requests to the same APIs the harvest is about
        # to hit; let their rate limits settle first (#197).
        for s in range(DISCOVERY_COOLDOWN, 0, -5):
            run.progress(DISCOVERY_COOLDOWN - s, DISCOVERY_COOLDOWN, f"pausing {s}s before scraping")
            time.sleep(5)

        sys.path.insert(0, str(WORK))
        from harvest_all import fetch  # noqa: E402  the pipeline's own fetcher

        run.step(2)
        rows, counts = harvest(run, fetch)
        empty_before = sum(1 for n in counts.values() if n == 0)

        run.step(3)
        recovered = recheck(run, fetch, rows, counts)
        write_chunks(rows)
        log(f"  {recovered} roles recovered from {empty_before} empty boards")

        run.step(4)
        other_sources(run)

        run.step(5)
        build(run)
        final = read_json(WORK / "final.json", [])
        new_total = len(final["jobs"] if isinstance(final, dict) else final)
        if harvest_looks_wrong(len(prev_rows), new_total):
            raise RuntimeError(
                f"The new harvest has {new_total} roles against {len(prev_rows)} before. "
                f"A drop that large is a failed scrape, not the market, so it was not "
                f"imported. Nothing was changed; try again in 10–15 minutes."
            )

        run.step(6)
        importing = True
        env = {**os.environ, "HARVEST_DATE": dt.date.today().isoformat()}
        r = subprocess.run(
            [sys.executable, str(HERE / "import_harvest.py")],
            cwd=LEGIBLE,
            env=env,
            capture_output=True,
            text=True,
        )
        if r.returncode != 0:
            raise RuntimeError("import failed: " + (r.stderr or r.stdout).strip()[-300:])
        importing = False

        # Keep the README's quoted figures true. Best-effort: the refresh has
        # already succeeded, so a README problem is logged, not a failure.
        try:
            readme = LEGIBLE / "README.md"
            meta = read_json(HARVEST / "meta.json", {})
            before = readme.read_text(encoding="utf-8")
            after = update_readme_figures(before, meta)
            if after != before:
                tmp = readme.with_name(".README.md.tmp")
                tmp.write_text(after, encoding="utf-8")
                os.replace(tmp, readme)
                log("  README figures updated")
        except Exception as e:  # noqa: BLE001
            log(f"  WARNING: README figures not updated: {e}")

        state = read_json(LEGIBLE / "database" / "state.json", {"jobs": {}})
        new_rows = read_json(HARVEST / "jobs.json", {"jobs": []})["jobs"]
        summary = summarise(prev_rows, new_rows, set((state.get("jobs") or {}).keys()))
        summary["newBoards"] = new_boards
        summary["recovered"] = recovered
        summary["seconds"] = round(time.time() - started)
        run.write(state="done", finishedAt=now(), summary=summary, detail="")
        log(f"done: {summary}")
        return 0
    except Exception as e:  # noqa: BLE001  any failure must land in status.json
        if importing and snapshot is not None:
            restore(snapshot)
        run.write(
            state="failed",
            finishedAt=now(),
            error=f"{e}",
            restored=bool(importing and snapshot is not None),
        )
        traceback.print_exc()
        return 1
    finally:
        release_lock()


if __name__ == "__main__":
    raise SystemExit(main())
