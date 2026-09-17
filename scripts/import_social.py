#!/usr/bin/env python3
"""
Copy the existing social pipeline's output into legible/database/harvest/.

READ-ONLY on everything outside legible/, same boundary as import_harvest.py.

Input  (read-only):
    ../social/_work/social-data.json   books, book_facts, meta, stats, pillars,
                                        ideas, weeks — already a finished,
                                        clean artifact; nothing here reshapes it,
                                        unlike jobs-data.json/final.json which
                                        need a join and id derivation first.

Output (legible/database/harvest/ only):
    social.json   the same object, copied through with light integrity asserts
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
LEGIBLE = HERE.parent
SRC = LEGIBLE.parent / "social" / "_work" / "social-data.json"
OUT = LEGIBLE / "database" / "harvest"

REQUIRED_TOP_KEYS = {"books", "book_facts", "meta", "stats", "pillars", "ideas", "weeks"}


def die(msg: str) -> "NoReturn":  # type: ignore[valid-type]
    print(f"\n  FAILED: {msg}\n", file=sys.stderr)
    raise SystemExit(1)


def atomic_write(name: str, obj: object) -> int:
    """tmp + os.replace, so a crash or a mid-write read never sees a
    truncated file — same discipline as import_harvest.py."""
    out = OUT / name
    assert out.parent.name == "harvest", out
    tmp = out.with_name(f".{name}.tmp")
    body = json.dumps(obj, separators=(",", ":"), ensure_ascii=False)
    tmp.write_text(body, encoding="utf-8")
    os.replace(tmp, out)
    return len(body)


def main() -> None:
    if not SRC.exists():
        die(f"missing input {SRC}")

    data = json.loads(SRC.read_text(encoding="utf-8"))

    missing = REQUIRED_TOP_KEYS - data.keys()
    if missing:
        die(f"social-data.json is missing top-level keys: {sorted(missing)}")

    meta = data["meta"]
    for count_key, array_key in (
        ("n_ideas", "ideas"),
        ("n_weeks", "weeks"),
    ):
        expected = meta.get(count_key)
        actual = len(data[array_key])
        if expected != actual:
            die(
                f"meta.{count_key} says {expected} but {array_key} has {actual} rows — "
                "the harvest disagrees with its own count"
            )

    book_n = data["book_facts"].get("n")
    if book_n != len(data["books"]):
        die(f"book_facts.n says {book_n} but books has {len(data['books'])} rows")

    ids = [b.get("id") for b in data["books"]]
    if len(set(ids)) != len(ids) or not all(ids):
        die(f"book ids are not unique and non-empty: {ids}")

    idea_ids = [i.get("id") for i in data["ideas"]]
    if len(set(idea_ids)) != len(idea_ids) or not all(idea_ids):
        die(f"idea ids are not unique and non-empty: {idea_ids}")

    # Phase 14d's weeks view looks an idea up by `big`/`light` and renders
    # nothing if the lookup misses — silently, since a missing post button is
    # not a crash. Catching a broken reference here, at import time, is the
    # only place it is loud.
    idea_id_set = set(idea_ids)
    referenced = {w.get("big") for w in data["weeks"]} | {w.get("light") for w in data["weeks"]}
    dangling = sorted(referenced - idea_id_set)
    if dangling:
        die(f"weeks reference idea ids that don't exist: {dangling}")

    size = atomic_write("social.json", data)

    print(f"\n  social.json   {size:>10,} bytes")
    print(
        f"  {len(data['ideas'])} ideas, {len(data['weeks'])} weeks, "
        f"{len(data['books'])} books, {len(data['pillars'])} pillars\n"
    )


if __name__ == "__main__":
    main()
