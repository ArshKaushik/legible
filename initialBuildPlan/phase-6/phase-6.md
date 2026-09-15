# Phase 6 — Search

**Estimate:** 50–90K tokens · 25–45 min · two sub-phases
**Depends on:** 5a · **Unlocks:** —

## Goal

Free-text search across company, title, location **and the full job description**, without
shipping 4.8MB of descriptions to the browser.

## The measured basis

| | |
|---|---|
| Substring scan of the whole 4.6MB corpus | **~1ms** |
| Prebuilding the lowercased haystack | **9ms, once** |
| A client-side search index | 272KB gzip — **5× the entire row payload** |
| Descriptions as a share of the payload | 4.77MB of 5.85MB (**82%**) |

**Search was never slow. The cost was transport, not CPU.** So search stays where the data already
is — the server — and only the *answer* crosses the wire.

A client-side index also **silently changes semantics**: today's behaviour is `indexOf` over the
concatenation, so `"esign syst"` and `"$220"` both match. A token index cannot reproduce that.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [6a](phase-6a.md) | Server haystack + `/api/search` bitset | 25–45K | — |
| [6b](phase-6b.md) | Client hook, composed into `rowPasses` | 25–45K | 6a, 5a |

## The shape

```
GET /api/search?q=design+system  →  { n: 860, bits: "<base64 of Uint8Array(108)>" }
```

860 bits = 108 bytes ≈ 144 base64 chars. **Constant size regardless of hit count.**
