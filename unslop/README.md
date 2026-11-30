# Unslop runs

One folder per screen, named after its route, holding everything a run of the
[unslop](https://x.com/heydamir) skill produced for it: the audit and direction,
before and after screenshots, the story file and the rendered video. The code
changes themselves live in `src/` like any other change; this folder is the
record of why they were made.

| Route | Date | Mode | Record |
|---|---|---|---|
| `/jobs` | 2026-11-25 | polish, black as the accent | [jobs/](jobs/README.md) |
| `/` | 2026-11-26 | polish, close to no slop | [home/](home/README.md) |
| `/social/start` | 2026-11-26 | polish, close to no slop | [social/start/](social/start/README.md) |
| `/social/ideas` | 2026-11-26 | polish, close to no slop | [social/ideas/](social/ideas/README.md) |
| `/social/books` | 2026-11-26 | polish, close to no slop | [social/books/](social/books/README.md) |
| `/social/weeks` | 2026-11-26 | polish, close to no slop | [social/weeks/](social/weeks/README.md) |
| `/social/play` | 2026-11-26 | polish, no slop | [social/play/](social/play/README.md) |
| `/pipeline` | 2026-11-26 | polish, close to no slop | [pipeline/](pipeline/README.md) |
| `/funded` | 2026-11-26 | polish, close to no slop | [funded/](funded/README.md) |
| `/newgrad` | 2026-11-26 | polish, close to no slop | [newgrad/](newgrad/README.md) |
| `/companies` | 2026-11-26 | polish, close to no slop | [companies/](companies/README.md) |
| `/skill-analysis/now` | 2026-11-26 | polish, close to no slop | [skill-analysis/now/](skill-analysis/now/README.md) |
| `/skill-analysis/queue` | 2026-11-26 | polish, close to no slop | [skill-analysis/queue/](skill-analysis/queue/README.md) |
| `/skill-analysis/moves` | 2026-11-26 | polish, light slop | [skill-analysis/moves/](skill-analysis/moves/README.md) |
| `/skill-analysis/findings` | 2026-11-26 | polish, close to no slop | [skill-analysis/findings/](skill-analysis/findings/README.md) |
| `/skill-analysis/gaps` | 2026-11-26 | polish, close to no slop | [skill-analysis/gaps/](skill-analysis/gaps/README.md) |
| `/skill-analysis/channels` | 2026-11-26 | polish, light slop | [skill-analysis/channels/](skill-analysis/channels/README.md) |
| `/skill-analysis/plan` | 2026-11-26 | polish, close to no slop | [skill-analysis/plan/](skill-analysis/plan/README.md) |
| `/skill-analysis/score` | 2026-11-26 | polish, close to no slop | [skill-analysis/score/](skill-analysis/score/README.md) |
| `/skill-analysis/elicit` | 2026-11-26 | polish, close to no slop | [skill-analysis/elicit/](skill-analysis/elicit/README.md) |
| `/skill-analysis/corpus` | 2026-11-26 | polish, light slop | [skill-analysis/corpus/](skill-analysis/corpus/README.md) |
| `/skill-analysis/market` | 2026-11-26 | polish, light slop | [skill-analysis/market/](skill-analysis/market/README.md) |
| `/skill-analysis/cuts` | 2026-11-26 | polish, close to no slop | [skill-analysis/cuts/](skill-analysis/cuts/README.md) |
| `/skill-analysis/method` | 2026-11-26 | polish, no slop | [skill-analysis/method/](skill-analysis/method/README.md) |
| `/method` | 2026-11-26 | polish, close to no slop | [method/](method/README.md) |
| `/system` | 2026-11-26 | polish, close to no slop | [system/](system/README.md) |
| `/import` | 2026-11-26 | polish, close to no slop | [import/](import/README.md) |

## Direction

Set on the `/jobs` run and reused for every page from 2026-11-26, at the user's choice:

- **Product:** a personal workbench for a design job search: find roles, plan the skill gap,
  track applications and posts
- **Character:** exact, unhurried, a little editorial
- **World:** a ruled ledger
- **Accent:** black (`--primary`); the palette stays grayscale (DESIGN.md › Colour)
- **Moments:** each page's main chart or table
- **Signature:** decided per page within those rules

Runs from 2026-11-26 are polish mode: each fixes what its audit found; layout changes and new
visuals go into the page's README as suggestions. Nested routes get nested folders
(`social/ideas/`, `skill-analysis/gaps/`); `/` is `home/`.

Each folder follows the same layout:

```
<route>/
├── README.md         audit, direction, what changed per pass, what was left alone
├── screenshots/      before-*.png and after-*.png, light and dark
├── original.html     static snapshot of the screen before the run
├── story.html        the before/after story source (square crop)
├── story-wide.html   same story, 16:9 crop
├── story.mp4         rendered square video
└── story-wide.mp4    rendered 16:9 video
```

To re-render a video: `node <unslop skill>/scripts/story.mjs unslop/<route>/story.html out.mp4`
(add `--wide` for 16:9). Needs Playwright and ffmpeg.

unslop is by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0.
