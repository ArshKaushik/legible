#!/usr/bin/env python3
"""
Reshape the existing Python pipeline's output into legible/database/harvest/.

READ-ONLY on everything outside legible/. This script exists instead of
editing jobs/_work/gendata.py, because the three static HTML dashboards are
kept as a working proof of concept and their pipeline must stay untouched.

Inputs  (read-only):
    ../jobs/_work/jobs-data.json   the 860 abbreviated rows + sidecars + facets
    ../jobs/_work/final.json       same 860 rows, but carries `job_id`

Outputs (legible/database/harvest/ only):
    jobs.json          slim rows, stable `id`, NO desc          (~490 KB)
    descriptions.json  { id: desc }                             (~4.8 MB)
    companies.json  funded.json  newgrad.json
    oldkeys.json       legacy localStorage key -> [id]  (the 44 collisions)
    meta.json          written LAST, carries buildId

Why the join: `job_id` is the ATS requisition id and is unique across all 860
even without a prefix, but gendata.py strips it. final.json keeps it, and a
positional join between the two files is exact (verified: 0 URL mismatches).
We assert that rather than trusting it.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sys
import datetime as dt
from pathlib import Path

HERE = Path(__file__).resolve().parent
LEGIBLE = HERE.parent
SRC = LEGIBLE.parent / "jobs" / "_work"
OUT = LEGIBLE / "database" / "harvest"

ID_RE = re.compile(r"^[a-z]+_[A-Za-z0-9._:-]+$")
WS_RE = re.compile(r"\s+")

# `wp` carries 12 distinct spellings across 860 rows, including four rows
# where the EMPLOYMENT TYPE leaked into the workplace field. `kind` already
# covers employment type, so those resolve to unknown rather than being
# forced into a workplace bucket.
WORKPLACE = {
    "onsite": "onsite",
    "on-site": "onsite",
    "hybrid": "hybrid",
    "remote": "remote",
}
WORKPLACE_NOISE = {
    "full time",
    "full-time",
    "full-time employee",
    "unstated",
    "",
}


def die(msg: str) -> "NoReturn":  # type: ignore[valid-type]
    print(f"\n  FAILED: {msg}\n", file=sys.stderr)
    raise SystemExit(1)


def atomic_write(name: str, obj: object) -> int:
    """tmp + os.replace, so a crash or a mid-write read never sees a
    truncated file. The parent-name assert is requirement 5 enforced
    mechanically: this script physically cannot write to state.json."""
    out = OUT / name
    assert out.parent.name == "harvest", out
    tmp = out.with_name(f".{name}.tmp")
    body = json.dumps(obj, separators=(",", ":"), ensure_ascii=False)
    tmp.write_text(body, encoding="utf-8")
    os.replace(tmp, out)
    return len(body)


def norm_posted(v: object) -> str | None:
    """826 rows are ISO strings, 11 are epoch MILLISECONDS, 23 are null.
    jobs.html did String(v).slice(0,10) and printed `1786723394` for the
    integer rows."""
    if v is None or v == "":
        return None
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        secs = float(v) / 1000.0 if float(v) > 1e11 else float(v)
        try:
            return dt.datetime.fromtimestamp(secs, dt.timezone.utc).date().isoformat()
        except (OverflowError, OSError, ValueError):
            return None
    return str(v)[:10] or None


def norm_workplace(wp: object) -> str | None:
    """`remote` (the boolean) is dropped entirely rather than normalised: it
    is derived only from the capitalised `wp` variants, so 15 rows disagree
    with their own lowercase twins, and `Hybrid -> remote: true` is wrong on
    another 116 regardless."""
    if wp is None:
        return None
    key = str(wp).strip().lower()
    if key in WORKPLACE_NOISE:
        return None
    return WORKPLACE.get(key)


def team_label(c: dict) -> str | None:
    """companies[] carries BOTH `team` (number, 102 rows) and `team_size`
    (string, 19 rows). One field out."""
    ts = c.get("team_size")
    if ts not in (None, ""):
        return str(ts)
    t = c.get("team")
    return str(t) if t not in (None, "") else None


def legacy_key(co: str, title: str) -> str:
    """Reproduces analysis/jobs.html:1065 exactly, so the migration can map
    old localStorage keys forward. Computed here rather than in TypeScript
    because JS and Python differ on Unicode \\s and this is the one place
    getting it subtly wrong would silently misfile real progress."""
    return WS_RE.sub(" ", f"{co}|{title}".lower()).strip()


def main() -> None:
    harvest_date = os.environ.get("HARVEST_DATE") or dt.date.today().isoformat()

    for f in ("jobs-data.json", "final.json"):
        if not (SRC / f).exists():
            die(f"missing input {SRC / f}")

    data = json.loads((SRC / "jobs-data.json").read_text(encoding="utf-8"))
    final = json.loads((SRC / "final.json").read_text(encoding="utf-8"))
    final_rows = final["jobs"] if isinstance(final, dict) else final

    rows = data["jobs"]
    if len(rows) != len(final_rows):
        die(f"row count differs: jobs-data {len(rows)} vs final {len(final_rows)}")

    # --- the join, asserted not assumed --------------------------------
    mismatched = [
        i
        for i, (a, b) in enumerate(zip(rows, final_rows))
        if (a.get("url") or "") != (b.get("url") or "")
    ]
    if mismatched:
        die(
            f"positional join is not safe: {len(mismatched)} url mismatches "
            f"(first at index {mismatched[0]})"
        )

    # --- stable ids -----------------------------------------------------
    ids: list[str] = []
    for src in final_rows:
        ats, jid = src.get("ats"), src.get("job_id")
        if not ats or not jid:
            die(f"row missing ats/job_id: {src.get('company')} / {src.get('title')}")
        ids.append(f"{ats}_{jid}")

    if len(set(ids)) != len(ids):
        dupes = {i for i in ids if ids.count(i) > 1}
        die(f"duplicate stable ids would silently merge state: {sorted(dupes)[:5]}")
    bad = [i for i in ids if not ID_RE.match(i)]
    if bad:
        die(f"unsafe stable ids (not URL/filename/JSON-key safe): {bad[:5]}")

    # --- build slim rows ------------------------------------------------
    slim: list[dict] = []
    descriptions: dict[str, str] = {}
    oldkeys: dict[str, list[str]] = {}

    for jid, row, src in zip(ids, rows, final_rows):
        r = {k: v for k, v in row.items() if k not in ("desc", "remote", "wp", "posted", "i")}
        r["id"] = jid
        r["postedISO"] = norm_posted(row.get("posted"))
        r["workplace"] = norm_workplace(row.get("wp"))
        r["legacyKey"] = legacy_key(row.get("co") or "", row.get("t") or "")
        slim.append(r)
        descriptions[jid] = row.get("desc") or ""
        oldkeys.setdefault(r["legacyKey"], []).append(jid)

    # Pre-sort by fit desc ONCE, here, then index. Array.prototype.sort is
    # stable (ES2019), so this reproduces jobs.html's final `b.fit - a.fit`
    # tiebreaker for free on the client, with no comparator config. And `i`
    # then matches the order the search bitset is built in, so the two never
    # drift.
    slim.sort(key=lambda r: -(r.get("fit") or 0))
    for pos, r in enumerate(slim):
        r["i"] = pos

    # --- companies ------------------------------------------------------
    companies = []
    for c in data.get("companies", []):
        c2 = {k: v for k, v in c.items() if k not in ("team", "team_size")}
        c2["teamLabel"] = team_label(c)
        companies.append(c2)

    # --- emit; meta LAST ------------------------------------------------
    payloads = {
        "jobs.json": {"jobs": slim, "facets": data.get("facets", {})},
        "descriptions.json": descriptions,
        "companies.json": companies,
        "funded.json": data.get("funded", []),
        "newgrad.json": data.get("newgrad", []),
        "oldkeys.json": oldkeys,
    }

    sizes = {}
    hasher = hashlib.sha256()
    for name in sorted(payloads):
        sizes[name] = atomic_write(name, payloads[name])
        hasher.update(
            json.dumps(payloads[name], separators=(",", ":"), sort_keys=True).encode()
        )
    build_id = hasher.hexdigest()[:16]

    upstream = dict(data.get("meta", {}))
    meta = {
        **upstream,
        "buildId": build_id,
        "importedAt": harvest_date,
        "pipelineGenerated": upstream.get("generated"),
        "n_jobs": len(slim),
        "n_companies": len(companies),
    }
    sizes["meta.json"] = atomic_write("meta.json", meta)

    collisions = {k: v for k, v in oldkeys.items() if len(v) > 1}
    wp_counts: dict[str, int] = {}
    for r in slim:
        key = r["workplace"] or "unknown"
        wp_counts[key] = wp_counts.get(key, 0) + 1

    print(f"\n  buildId {build_id}   pipeline generated {upstream.get('generated')}")
    print(f"  {len(slim)} rows, {len(set(ids))} unique ids, 0 url mismatches\n")
    for name in sorted(sizes):
        print(f"    {name:<22} {sizes[name]:>10,} bytes")
    print(f"\n  workplace normalised: {wp_counts}")
    print(
        f"  posted normalised:    "
        f"{sum(1 for r in slim if r['postedISO'])} dated, "
        f"{sum(1 for r in slim if not r['postedISO'])} null"
    )
    print(
        f"  legacy key collisions: {len(collisions)} keys covering "
        f"{sum(len(v) for v in collisions.values())} rows "
        f"-> database/harvest/oldkeys.json\n"
    )


if __name__ == "__main__":
    main()
