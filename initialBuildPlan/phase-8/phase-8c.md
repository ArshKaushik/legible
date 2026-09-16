# Phase 8c — The company tab

**Depends on:** 8a · **Unlocks:** —
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

Looks up `companies.json` by name, falling back to `{name, tier:"light"}`.

`<dl>`: Company, What they build, HQ, Founded, Batch/stage, Industry, Team size, Backed by, then
when `funding` exists: Latest round, Raised, Lead investor, Total raised. Then open design roles.

> **Not `company.n_roles`.** `gendata.py:59` sums every row ever harvested for that company —
> live or closed — with no `live` filter, so it is an all-time count, not an open one. Built
> instead by filtering the full job board (a new `jobs` prop, threaded `JobsPage` → `JobsView` →
> `RoleSheet` → `CompanyTab`) to `co === job.co && live === "live"`, and listing the real titles.
> Logged as bug-report #93.
>
> **`companies.json` is eagerly loaded, not lazy.** 75KB raw for all 304 companies — nothing like
> `desc`'s 4.8MB problem in 8a — so it is fetched once in `JobsPage` alongside `getJobs()`/
> `getFacets()` and passed down as a plain prop, no new route, no skeleton. Logged as #94.

**Contact box** (only when `contact.email || contact.careers`) with the email and — critically —
a badge reading **"inferred pattern, not verified"** when `email_inferred`. Sending to a guessed
address and being wrong is worse than knowing it was a guess.

**Founders**: one `Card` per person — name, title, LinkedIn, X. This is the one place stock `Card`
is right, because these are genuinely boxed content.

## Sparse data is the point

Only **45 of 304** companies are `tier: "deep"`. The rest have `what`, `n_roles` and little else.
The panel must show **"not researched yet"** rather than an empty section, so you can tell the
difference between "no funding" and "nobody looked".

Use the `teamLabel` field — `import_harvest.py` already reconciled the `team` (number) /
`team_size` (string) split that the prototype re-derived at the call site.

## Done means

- a deep-tier company (try OpenAI or Stripe) shows founders and funding
- a light-tier company shows "not researched yet", not blanks
- no founder link is ever fabricated — `linkedin: null` renders as a name with no link

## Verify

```bash
node -e "const c=require('./database/harvest/companies.json');
console.log('deep:', c.filter(x=>x.tier==='deep').length, 'of', c.length)"
```
