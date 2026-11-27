# Design rules

Rules learned from the user's own corrections, each with its reason. Read this before building
or changing any UI. Where a rule can be checked by matching code, `pnpm run audit` checks it
(the check number is given), so a regression fails the build instead of waiting to be noticed.

Reasons marked *approved* were proposed by Claude and accepted by the user ("write all",
2026-11-25); the rest are the user's own words.

## Layout

- **Pages fill the content width. Never cap a page or a view (`max-w-xl` … `max-w-7xl`); only
  paragraphs keep a reading width (`max-w-prose`). Long-form pages put text at a readable
  measure on the left and its figures beside it (`Spread`), and independent blocks two across
  (`Pair`), both from `src/components/layout/spread.tsx`.**
  Why: empty space on the right "makes it look like the project is either not polished or
  unfinished, or more kinda AI slop." Stretching text instead would give 150-character lines,
  so the space goes to figures. Exceptions are listed, with their reasons, in audit check 31.
  Check: audit 31.
  <!-- 2026-11-25: "The home page dashboard content should be taking up the viewport width. Why is it there left up white space on the right side?" -->

- **Every page opens with `PageHeader` (`src/components/page-header.tsx`). A title of 20
  characters or fewer sits beside its helper text on a shared baseline; a longer title keeps
  the helper text underneath. The helper text always keeps its reading width.**
  Why: short titles left the space to their right empty and pushed the page down a line;
  stretching the helper text to full width instead would give 150-character lines. Long titles
  stack so the text beside them isn't squeezed into a narrow column.
  Check: audit 35 (no hand-written `<h1>`).
  <!-- 2026-11-26: "where the titles are short, let's place the title and the secondary text side by side… a longer title… secondary text coming after the title." -->

## Colour

- **The palette is grayscale. Emphasis uses `--primary` (black in light mode, white in dark);
  no hue accents. Status colour comes only from the `--success` and `--destructive` tokens.**
  Why (*approved*): one coherent grayscale system; a hue added for emphasis would be the only
  colour on the screen and compete with status.
  Check: audit 32.
  <!-- 2026-11-25: "isn't accent color black cuz entire theme is grayscale primarily?" — then chose black over a hue. -->

## Typography

- **Every page title uses the shared style (30px, weight 500, via `PageHeader` or
  `text-3xl font-medium`); section headings are weight 500; no uppercase or letter-spaced
  labels; text in full sentences is at least 14px, and 12px is only for meta (counts, dates,
  step labels).**
  Why (*approved*): hierarchy comes from size and colour, not weight; tracked capitals and
  12px paragraphs read as a template.
  Check: audit 33 (uppercase and tracking).
  <!-- 2026-11-25: approved "one type system" (plan item 2). -->

- **One exception: the main sidebar's section headings (Job, Skill, Others) are 10px capitals
  with slight tracking. Nowhere else.**
  Why: "make those headings like 10 pixel and all caps, so they would look a bit different
  than the other actual clickable options." A heading the same size and case as its links
  read as one more link.
  Check: audit 33 exempts `src/components/rail/rail.tsx` only.
  <!-- 2026-11-26: the user chose this over keeping the rule, knowing it broke it. -->

## Copy

- **Product copy says what the product does, never what an analysis found: the rail tagline,
  page descriptions and the site metadata.**
  Why: the tagline "should have holistic tag line about what the project is supposed to be
  delivering or doing, not what project has found in its skill analysis."
  <!-- 2026-11-25: Agentation feedback on the rail's "70% of the gap was visibility". -->

- **Stored codes never reach the screen. Every value from the data (`mid`, `series-a`,
  `none-open`, `ashby`, `any`) goes through `src/lib/labels.ts`, in sentence case; counts go
  through `count()` and `plural()` so they carry thousands separators and correct singulars.**
  Why (*approved*): raw codes and "1 roles" read as unfinished.
  <!-- 2026-11-25: approved "readable labels" (plan item 1) and the break-ui fixes. -->

## Surfaces

- **Pills are for state only (job status). Other metadata is quiet muted text, joined with
  " · ".**
  Why (*approved*): a pill on every row or card is noise, and the one that means something
  stops standing out.
  <!-- 2026-11-25: approved "fewer pills" (plan item 3). -->

## Motion

- **Never `transition-all`; name the properties (Tailwind's `transition`, `transition-colors`,
  `transition-opacity`). Easing comes from the theme tokens (`--ease-out`, `--ease-in-out` in
  `globals.css`), never a stock curve. Anything opened from the keyboard appears without
  animation. Reduced motion keeps fades and drops movement.**
  Why (*approved*): Emil Kowalski's frequency rule from the installed `emil-design-eng`
  skill: motion seen tens of times a day must be near-imperceptible, and keyboard actions
  never animate.
  Check: audit 34.
  <!-- 2026-11-25: approved the motion plan (plan item 4). -->
