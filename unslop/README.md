# Unslop runs

One folder per screen, named after its route, holding everything a run of the
[unslop](https://x.com/heydamir) skill produced for it: the audit and direction,
before and after screenshots, the story file and the rendered video. The code
changes themselves live in `src/` like any other change; this folder is the
record of why they were made.

| Route | Date | Mode | Record |
|---|---|---|---|
| `/jobs` (also what `/` redirects to) | 2026-11-25 | polish, black as the accent | [jobs/](jobs/README.md) |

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
