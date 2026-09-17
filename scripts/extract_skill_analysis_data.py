#!/usr/bin/env python3
"""
Lift the Skill Analysis data and prose out of analysis/dashboard.html.

READ-ONLY on everything outside legible/, same boundary as the other two
import scripts. Unlike them, this is a ONE-TIME extraction, not part of
`pnpm refresh`: `DATA` and `CONTENT` are hand-embedded JS object literals
with no generator anywhere in the pipeline, so there is nothing to refresh
from. The script exists so the extraction is reproducible and auditable
rather than a pile of hand-copied JSON.

Input (read-only):
    ../analysis/dashboard.html

Outputs:
    database/harvest/skill-analysis.json      DATA, plus two computed fields
    database/content/skill-analysis/*.html    CONTENT's prose, one file per field
    database/content/skill-analysis/*.json    moves, categories, elicitation, moved-scores

Why `harvest/` for one and `content/` for the other: `DATA` is rows and
numbers, shaped like every other harvest output, and regenerable in
principle from this script. `CONTENT` is hand-authored prose with no
generator at all — the top-level plan's own reason for a git-tracked
`content/` folder that sits outside the disposable `harvest/` one.

Nothing here reimplements a prototype algorithm in Python. The one place
that needs the prototype's own logic — the deterministic scatter jitter —
runs the prototype's OWN source through node, extracted by name.
Reimplementing `hash32` in Python would be a second chance to get a hash
subtly wrong, which is the same reasoning `import_harvest.py` used for
computing `legacy_key` in Python rather than re-deriving the old JS
normalisation in TypeScript.

MEASURED, against the phase spec's own claim: `DATA` and `CONTENT` ARE
valid JSON — quoted keys, double-quoted strings (`dashboard.html:546`,
`:2484`). The spec said they were "JS object literals with unquoted keys
and single-quoted strings" and that `json.loads` could not read them; that
was a misdiagnosis of a slicing bug during planning, not a property of the
file. They are parsed with `json.loads` here precisely BECAUSE it is
stricter: if the brace matcher below ever returned a subtly wrong span, a
JSON parser fails loudly where `eval` would happily accept the fragment.

`figMoved`'s own `var rows = [...]` literal, further down, IS genuine JS
(`{ k: 'Visual craft', was: 2, ... }` — unquoted keys, single quotes), so
that one does go through node.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
LEGIBLE = HERE.parent
SRC = LEGIBLE.parent / "analysis" / "dashboard.html"
HARVEST = LEGIBLE / "database" / "harvest"
CONTENT_DIR = LEGIBLE / "database" / "content" / "skill-analysis"

# Measured against the current source; asserted, not assumed, so a changed
# document fails loudly instead of emitting a quietly different shape.
EXPECTED_ROWS = {
    "scatter": 35,
    "pareto": 18,
    "queue": 6,
    "freq": 34,
    "clusters": 6,
    "jds": 49,
    "channels": 5,
    "months": 6,
    "kills": 9,
}
EXPECTED_H3 = 3
EXPECTED_H4 = 13

# `ChecksSchema` (src/lib/db/schema.ts) accepts exactly this and nothing else.
MONTH_KEY_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")

# `CONTENT.moves` and `CONTENT.categories` are structured, not flat prose, so
# they get JSON rather than one .html file each. `elicitation` is parsed into
# rows by its own step below. Every OTHER key must be a flat prose string —
# asserted, so a new structured field cannot be silently written as "[object]".
CONTENT_STRUCTURED = {"moves", "categories", "elicitation"}


def die(msg: str) -> "NoReturn":  # type: ignore[valid-type]
    print(f"\n  FAILED: {msg}\n", file=sys.stderr)
    raise SystemExit(1)


def atomic_write_text(path: Path, body: str) -> int:
    """tmp + os.replace, same discipline as the other two import scripts."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp")
    tmp.write_text(body, encoding="utf-8")
    os.replace(tmp, path)
    return len(body.encode("utf-8"))


def atomic_write_json(path: Path, obj: object) -> int:
    return atomic_write_text(path, json.dumps(obj, separators=(",", ":"), ensure_ascii=False))


def balanced_span(text: str, start: int, open_ch: str, close_ch: str) -> str:
    """
    The exact `{...}` / `[...]` span beginning at the first `open_ch` at or
    after `start`, counting depth while IGNORING braces inside string
    literals (and escapes inside those).

    A regex cannot do this: `DATA` is 1.9MB of nested objects whose string
    values contain braces and quotes, and the naive "first line that is just
    `};`" heuristic matches a nested closer, not the outer one. That failure
    is what this function exists to avoid.
    """
    i = text.index(open_ch, start)
    depth = 0
    j = i
    in_str = False
    quote = ""
    esc = False
    while j < len(text):
        c = text[j]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == quote:
                in_str = False
        else:
            if c in "\"'":
                in_str = True
                quote = c
            elif c == open_ch:
                depth += 1
            elif c == close_ch:
                depth -= 1
                if depth == 0:
                    return text[i : j + 1]
        j += 1
    die(f"unbalanced {open_ch}{close_ch} starting at offset {i}")


def js_function_source(text: str, name: str) -> str:
    """The full `function name(...) { ... }` source, brace-matched."""
    marker = f"function {name}("
    at = text.find(marker)
    if at < 0:
        die(f"{name}() not found in {SRC.name} — the source has moved")
    body = balanced_span(text, at, "{", "}")
    header = text[at : text.index("{", at)]
    return header + body


def load_json_literal(text: str, decl: str) -> dict:
    """The `{...}` after `decl`, parsed strictly. See the module doc for why
    strict JSON rather than a JS eval: it is the only thing that catches a
    subtly wrong span instead of silently accepting it."""
    span = balanced_span(text, text.index(decl), "{", "}")
    try:
        obj = json.loads(span)
    except json.JSONDecodeError as err:
        die(f"{decl.strip()} span is not valid JSON ({err}) — the brace matcher or the source moved")
    if not isinstance(obj, dict):
        die(f"{decl.strip()} did not parse to an object")
    return obj


def eval_js(expr: str, prelude: str = "") -> object:
    """
    Evaluate JS and read back JSON, for the two places where the source
    genuinely is JS rather than JSON: `figMoved`'s unquoted-key row literal,
    and running the prototype's own `scatterLayout`.
    """
    script = prelude + "\nprocess.stdout.write(JSON.stringify(" + expr + "));"
    done = subprocess.run(
        ["node", "-e", script], capture_output=True, text=True, cwd=str(LEGIBLE)
    )
    if done.returncode != 0:
        die(f"node failed evaluating JS:\n{done.stderr.strip()[:1500]}")
    return json.loads(done.stdout)


def kebab(key: str) -> str:
    """`gap_method` -> `gap-method`, `typeA` -> `type-a`, `corpus_2027` -> `corpus-2027`."""
    s = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "-", key)
    return s.replace("_", "-").lower()


def month_key(label: str) -> str:
    """`Sep 2026` -> `2026-09`.

    The label is the ABBREVIATED month (`Sep`, not `September`) — measured,
    and the exact example the top-level plan uses for the key format that
    must NOT reach `state.json`. Normalised once, here, so no view re-derives
    it and `check.set` can never be handed a display label.
    """
    try:
        return dt.datetime.strptime(label.strip(), "%b %Y").strftime("%Y-%m")
    except ValueError:
        die(f"month label {label!r} is not `<abbrev> <year>` — cannot normalise to YYYY-MM")


def strip_tags(html: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html)).strip()


def parse_elicitation(html: str) -> dict:
    """
    Walk the 22KB elicitation blob into sections and blocks.

    THE SHAPE HERE IS NOT THE ONE THE PHASE SPEC ASSUMED, and the difference
    is the finding. Measured against the real document:

      - 3 `<h3>` sections, and only ONE is "Batch 1" — the other two are
        narrative headings ("The questions I asked closed", "Q1 and Q6
        reopened and re-answered"). There is no Batch 2 or 3, so a numbered
        `batch` field would be invented data.
      - 13 `<h4>` blocks, of which 10 are `Q`-prefixed and 3 are not.
      - Only 2 of 13 headings carry BOTH `(N% hard demand)` and
        `Self-scored M`, so `capability`/`demandPct`/`selfScore` are absent
        on 11 of 13.
      - Only 4 of 13 have a `<blockquote>` (the verbatim answer), and the
        lead-in varies: `Asked:`/`Answered:`/`You answered:`/`Gave:`.
      - A score line exists on 9 of 13, in four different phrasings.
      - Some blocks carry `<ol>`/`<ul>`/`<table>`; one is only a table.

    So every block gets `heading` + verbatim inner `html`, and the optional
    fields are populated ONLY where the source states them. Nothing is
    inferred to fill a column.

    Sliced by tag INDEX rather than a capturing regex, so inner HTML is
    preserved byte-exactly for rendering, and the h3/h4 counts are asserted
    so a structural change breaks loudly instead of mis-slicing.
    """
    if html.count("<h3>") != EXPECTED_H3 or html.count("<h4>") != EXPECTED_H4:
        die(
            f"elicitation structure changed: {html.count('<h3>')} h3 / "
            f"{html.count('<h4>')} h4, expected {EXPECTED_H3} / {EXPECTED_H4}"
        )

    def split_on(fragment: str, tag: str) -> tuple[str, list[tuple[str, str]]]:
        """(text before the first `<tag>`, [(heading, body), ...])."""
        open_t, close_t = f"<{tag}>", f"</{tag}>"
        first = fragment.find(open_t)
        if first < 0:
            return fragment, []
        lead = fragment[:first]
        out: list[tuple[str, str]] = []
        pos = first
        while pos >= 0:
            h_start = pos + len(open_t)
            h_end = fragment.index(close_t, h_start)
            heading = fragment[h_start:h_end]
            body_start = h_end + len(close_t)
            nxt = fragment.find(open_t, body_start)
            body = fragment[body_start : nxt if nxt >= 0 else len(fragment)]
            out.append((heading, body))
            pos = nxt
        return lead, out

    preamble, sections = split_on(html, "h3")

    out_sections = []
    block_total = 0
    for section_heading, section_body in sections:
        section_lead, blocks = split_on(section_body, "h4")
        out_blocks = []
        for heading_html, body in blocks:
            block_total += 1
            heading = strip_tags(heading_html)

            q = re.match(r"^(Q[0-9][A-Za-z0-9/ ]*?)\s+(?:—|-)\s*(.*)$", heading)
            demand = re.search(r"\((\d+)%\s+hard demand", heading)
            self_scored = re.search(r"Self-scored\s+(\d+)", heading)

            # The capability name is only unambiguous when the heading has the
            # `Qn — Name (N% hard demand)` shape; otherwise the tail is prose
            # ("MCP authoring. The single most consequential answer so far.")
            # and slicing it would invent a capability that is not stated.
            capability = None
            if q and demand:
                capability = q.group(2)[: q.group(2).index("(")].strip()

            score = None
            for m in re.finditer(r"<strong>([\s\S]*?)</strong>", body):
                text = strip_tags(m.group(1))
                if re.match(r"^Scores?\b", text, re.IGNORECASE):
                    score = text
                    break

            block = {
                # Both forms, because they serve different callers and the
                # plain one is lossy: 2 of the 13 headings carry `<strong>`
                # (`Q1 revisited — Visual craft: <strong>2 → 3</strong>`).
                # `heading` is what metadata parsing, list labels and
                # accessible names want; `headingHtml` is what a faithful
                # render wants. Storing only the stripped form silently
                # dropped that emphasis — caught by reassembling the parsed
                # output and diffing it against the source.
                "heading": heading,
                "headingHtml": heading_html.strip(),
                "html": body.strip(),
                "questionId": q.group(1).strip() if q else None,
                "capability": capability,
                "demandPct": int(demand.group(1)) if demand else None,
                "selfScore": int(self_scored.group(1)) if self_scored else None,
                "score": score,
                "hasVerbatimAnswer": "<blockquote>" in body,
            }
            out_blocks.append(block)

        out_sections.append(
            {
                "heading": strip_tags(section_heading),
                "lead": section_lead.strip(),
                "blocks": out_blocks,
            }
        )

    if block_total != EXPECTED_H4:
        die(f"parsed {block_total} elicitation blocks, expected {EXPECTED_H4}")

    parsed = {"preamble": preamble.strip(), "sections": out_sections}

    # The parse must be LOSSLESS: reassembling every part in order has to
    # reproduce the source. Checked here, at the only moment it can be
    # violated, rather than trusted — this is what caught the stripped
    # `<strong>` inside two headings, which no count-based assertion could
    # have seen (counts were right; 34 characters were quietly gone).
    rebuilt = parsed["preamble"]
    for section in parsed["sections"]:
        rebuilt += f"<h3>{section['heading']}</h3>" + section["lead"]
        for block in section["blocks"]:
            rebuilt += f"<h4>{block['headingHtml']}</h4>" + block["html"]
    squash = lambda s: re.sub(r"\s+", " ", s).strip()  # noqa: E731 — only the whitespace the split trims
    if squash(rebuilt) != squash(html):
        a, b = squash(rebuilt), squash(html)
        at = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
        die(
            f"elicitation parse is lossy: reassembly diverges at char {at}\n"
            f"           rebuilt: {a[at:at + 90]!r}\n"
            f"            source: {b[at:at + 90]!r}"
        )

    return parsed


def main() -> None:
    if not SRC.exists():
        die(f"missing input {SRC}")
    text = SRC.read_text(encoding="utf-8")

    # ── the two embedded literals ────────────────────────────────────────
    data = load_json_literal(text, "var DATA =")
    content = load_json_literal(text, "var CONTENT =")

    for key, expected in EXPECTED_ROWS.items():
        actual = len(data.get(key, []))
        if actual != expected:
            die(f"DATA.{key} has {actual} rows, expected {expected}")

    # ── scatter jitter, computed by the prototype's OWN layout function ──
    # The top-level plan requires this precomputed in the data step and
    # "never re-derived in a render callback". The source does NOT carry
    # coordinates — `scatterLayout()` derives them at render time from
    # `hash32` — so running that exact function here is what makes the rule
    # satisfiable without a TypeScript reimplementation of a hash.
    layout_prelude = "\n".join(
        [
            "const DATA = " + json.dumps(data, ensure_ascii=False) + ";",
            js_function_source(text, "hash32"),
            js_function_source(text, "unitOf"),
            js_function_source(text, "scatterLayout"),
        ]
    )
    placed = eval_js(
        "scatterLayout().map(o => ({ capability: o.p.capability, x: o.x, y: o.y }))",
        prelude=layout_prelude,
    )
    if not isinstance(placed, list) or len(placed) != EXPECTED_ROWS["scatter"]:
        die(f"scatterLayout() returned {len(placed)} points, expected {EXPECTED_ROWS['scatter']}")

    by_capability = {p["capability"]: p for p in placed}
    if len(by_capability) != EXPECTED_ROWS["scatter"]:
        die("scatter capability names are not unique — cannot key jitter onto rows")

    scatter = []
    for row in data["scatter"]:
        point = by_capability.get(row["capability"])
        if point is None:
            die(f"no layout point for scatter row {row['capability']!r}")
        dx, dy = abs(point["x"] - row["cap"]), abs(point["y"] - row["leg"])
        # The integrity property the plan actually cares about: a jittered
        # point must never cross the 2.5 quadrant threshold, i.e. it must stay
        # strictly inside its own integer cell's half-unit.
        if dx >= 0.5 or dy >= 0.5:
            die(f"jitter for {row['capability']!r} is {dx:.3f}/{dy:.3f} — would cross a quadrant")
        scatter.append({**row, "x": point["x"], "y": point["y"]})

    # ── months get a schema-safe key ─────────────────────────────────────
    months = []
    for row in data["months"]:
        key = month_key(row["m"])
        if not MONTH_KEY_RE.match(key):
            die(f"normalised month key {key!r} does not match ChecksSchema's format")
        months.append({**row, "key": key})
    if len({m["key"] for m in months}) != len(months):
        die("normalised month keys are not unique")

    harvest = {
        **data,
        # `THRESH` is a prototype constant every quadrant reader needs
        # (`dashboard.html:2769`). Carried so no view guesses 2.5 from a label.
        "meta": {**data["meta"], "thresh": 2.5},
        "scatter": scatter,
        "months": months,
    }
    harvest_size = atomic_write_json(HARVEST / "skill-analysis.json", harvest)

    # ── CONTENT: structured to JSON, prose to .html, one file per field ───
    unexpected = [
        k
        for k, v in content.items()
        if k not in CONTENT_STRUCTURED and not isinstance(v, str)
    ]
    if unexpected:
        die(f"CONTENT fields are structured but not handled as such: {unexpected}")

    written: dict[str, int] = {}
    written["moves.json"] = atomic_write_json(CONTENT_DIR / "moves.json", content["moves"])
    written["categories.json"] = atomic_write_json(
        CONTENT_DIR / "categories.json", content["categories"]
    )
    written["elicitation.json"] = atomic_write_json(
        CONTENT_DIR / "elicitation.json", parse_elicitation(content["elicitation"])
    )
    for key, value in content.items():
        if key in CONTENT_STRUCTURED:
            continue
        name = f"{kebab(key)}.html"
        written[name] = atomic_write_text(CONTENT_DIR / name, value)

    # ── figMoved's four rows, which live in no data structure at all ──────
    # Extracted from the function body rather than transcribed: a hand-copied
    # table is exactly how a "3 versus 2" becomes wrong silently.
    fig_moved = text.find("function figMoved(")
    if fig_moved < 0:
        die("figMoved() not found — the source has moved")
    rows_at = text.index("var rows = [", fig_moved)
    moved = eval_js("(" + balanced_span(text, rows_at, "[", "]") + ")")
    if not isinstance(moved, list) or len(moved) != 4:
        die(f"figMoved's rows is {type(moved).__name__} of {len(moved)}, expected 4 rows")
    moved_scores = [
        {"capability": r["k"], "was": r["was"], "now": r["now"], "why": r["why"]} for r in moved
    ]
    written["moved-scores.json"] = atomic_write_json(
        CONTENT_DIR / "moved-scores.json", moved_scores
    )

    # ── report ───────────────────────────────────────────────────────────
    elicitation = json.loads((CONTENT_DIR / "elicitation.json").read_text(encoding="utf-8"))
    blocks = [b for s in elicitation["sections"] for b in s["blocks"]]
    print(f"\n  harvest/skill-analysis.json   {harvest_size:>9,} bytes")
    for key in EXPECTED_ROWS:
        print(f"    {key:<10} {len(harvest[key]):>3} rows")
    print(f"    jitter     precomputed for {len(scatter)} points, max |d| < 0.5")
    print(f"    months     {', '.join(m['m'] + ' -> ' + m['key'] for m in months)}")
    print(f"\n  content/skill-analysis/   {len(written)} files")
    for name in sorted(written):
        print(f"    {name:<24} {written[name]:>8,} bytes")
    print(
        f"\n  elicitation: {len(elicitation['sections'])} sections, {len(blocks)} blocks, "
        f"{sum(1 for b in blocks if b['questionId'])} with a question id, "
        f"{sum(1 for b in blocks if b['capability'])} with a stated capability, "
        f"{sum(1 for b in blocks if b['score'])} with a score line, "
        f"{sum(1 for b in blocks if b['hasVerbatimAnswer'])} with a verbatim answer\n"
    )


if __name__ == "__main__":
    main()
