import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { JobWithStatus } from "@/lib/columns";
import {
  AiValue,
  CompValue,
  CompanyValue,
  FitValue,
  LocationValue,
  PlatformValue,
  PostedValue,
  PriorityValue,
  RoleValue,
  SeniorityValue,
  fitClass,
} from "./cells";

/**
 * `renderToStaticMarkup`, not jsdom: the spec's own "Done means" is that
 * every cell renders without throwing, and server rendering is where these
 * cells actually run first — the table shell built in 3c is an RSC. jsdom
 * would test a browser these cells do not need to pass through.
 */
const html = (el: React.ReactElement) => renderToStaticMarkup(el);

/**
 * A minimal row with every optional field null/undefined. The spec's central
 * requirement is that all twelve cells survive this without throwing — a
 * cell reading `job.loc.length` or `job.tsen.toUpperCase()` would not.
 */
const NULL_ROW: JobWithStatus = {
  id: "x_1", i: 0, co: "Acme", t: "Designer", fam: "", arch: "A",
  sen: "unspecified", tsen: "unspecified", yoe: null, loc: null, workplace: null,
  lo: null, hi: null, plat: "greenhouse", ats: "greenhouse", fric: "low",
  ai: "no", aitool: "no", code: "", spons: "", fit: 0, fitc: {}, pri: 3,
  pric: {}, live: "live", kind: "", origin: "", postedISO: null, days: null,
  stale: null, dl: null, dlk: null, start: null, startx: null, url: null,
  src: "", alsocorpus: false, legacyKey: "", status: undefined,
};

const CELLS: [string, (props: { job: JobWithStatus }) => React.ReactElement | null][] = [
  ["Priority", PriorityValue],
  ["AI-facing", AiValue],
  ["Company", CompanyValue],
  ["Role", RoleValue],
  ["Seniority", SeniorityValue],
  ["Location", LocationValue],
  ["Comp", CompValue],
  ["Platform", PlatformValue],
  ["Posted", PostedValue],
  ["Fit", FitValue],
];

describe("every cell renders against the all-null fixture without throwing", () => {
  it.each(CELLS)("%s", (_name, Cell) => {
    expect(() => html(<Cell job={NULL_ROW} />)).not.toThrow();
  });
});

describe("Priority", () => {
  it("renders the number", () => {
    expect(html(<PriorityValue job={{ ...NULL_ROW, pri: 1 }} />)).toContain("1");
  });
});

describe("Posted", () => {
  it("stacks the days above the note instead of joining them with a dot", () => {
    const out = html(<PostedValue job={{ ...NULL_ROW, days: 27, stale: "aging" }} />);
    expect(out).toContain("<span>27d</span>");
    expect(out).toMatch(/<span class="text-muted-foreground text-xs">aging<\/span>/);
    expect(out).not.toContain("·");
  });

  it("puts a closed posting in the note line", () => {
    const out = html(<PostedValue job={{ ...NULL_ROW, days: 62, stale: "very-stale", live: "closed" }} />);
    expect(out).toContain(">closed<");
  });
});

describe("Location codes", () => {
  it("shows a workplace code stored as the location as its label, once", () => {
    const out = html(<LocationValue job={{ ...NULL_ROW, loc: "onsite", workplace: "onsite" }} />);
    expect(out).toContain(">On-site<");
    expect(out).not.toContain(">onsite<");
    expect(out.match(/On-site/g)).toHaveLength(2); // the text and its title
  });
});


describe("Company", () => {
  it("renders plain text when there is no url", () => {
    const out = html(<CompanyValue job={{ ...NULL_ROW, co: "Acme", url: null }} />);
    expect(out).toContain("Acme");
    expect(out).not.toContain("<a ");
  });

  it("renders a link when a url exists", () => {
    const out = html(
      <CompanyValue job={{ ...NULL_ROW, co: "Acme", url: "https://acme.example/jobs/1" }} />
    );
    expect(out).toContain('href="https://acme.example/jobs/1"');
    expect(out).toContain('target="_blank"');
    expect(out).toContain('rel="noopener"');
  });
});

describe("Role", () => {
  it("no longer carries an AI tag; AI-facing has its own column", () => {
    expect(html(<RoleValue job={{ ...NULL_ROW, ai: "yes" }} />)).not.toContain(">AI<");
  });

  it("AI-facing reads Yes, a quiet No, or a dash when unknown", () => {
    expect(html(<AiValue job={{ ...NULL_ROW, ai: "yes" }} />)).toBe("<span>Yes</span>");
    expect(html(<AiValue job={{ ...NULL_ROW, ai: "no" }} />)).toContain("text-muted-foreground");
    expect(html(<AiValue job={{ ...NULL_ROW, ai: null as never }} />)).toContain("—");
  });
});

describe("Seniority", () => {
  // The "titled X" mismatch line (sen vs tsen) was removed after looking at
  // the rendered board: the Role column a few cells over already shows the
  // literal title, so restating "titled senior" there is the same word
  // twice, not new information. The underlying `sen`/`tsen` disagreement is
  // still real data — it's just not a second line on this cell any more.
  it("never shows a 'titled X' line, even when sen and tsen disagree", () => {
    const mismatch = html(<SeniorityValue job={{ ...NULL_ROW, sen: "mid", tsen: "senior" }} />);
    expect(mismatch).not.toContain("titled");
    const agrees = html(<SeniorityValue job={{ ...NULL_ROW, sen: "senior", tsen: "senior" }} />);
    expect(agrees).not.toContain("titled");
  });

  it("shows years on their own line only when yoe is known — matching Location's convention", () => {
    expect(html(<SeniorityValue job={{ ...NULL_ROW, yoe: 5 }} />)).toContain("5+ yrs");
    expect(html(<SeniorityValue job={{ ...NULL_ROW, yoe: null }} />)).not.toContain("y+");
  });
});

describe("Location", () => {
  it("shows the workplace under the location when known", () => {
    const out = html(<LocationValue job={{ ...NULL_ROW, loc: "Austin, TX", workplace: "hybrid" }} />);
    expect(out).toContain("Austin, TX");
    expect(out).toContain("Hybrid");
  });

  it("drops the workplace line when it only repeats the location", () => {
    const out = html(<LocationValue job={{ ...NULL_ROW, loc: "Remote", workplace: "remote" }} />);
    // Counted as rendered text; the hover `title` attribute repeats it by design.
    expect(out.match(/>Remote</g)).toHaveLength(1);
  });

  it("shows an em dash with no workplace line when loc is null", () => {
    const out = html(<LocationValue job={{ ...NULL_ROW, loc: null, workplace: null }} />);
    expect(out).toContain("—");
  });
});

describe("Comp", () => {
  it("shows 'Not stated' rather than blank when neither bound is known", () => {
    expect(html(<CompValue job={{ ...NULL_ROW, lo: null, hi: null }} />)).toContain("Not stated");
  });

  it("shows the range when both bounds are known", () => {
    expect(html(<CompValue job={{ ...NULL_ROW, lo: 180_000, hi: 280_000 }} />)).toContain(
      "$180K–$280K"
    );
  });
});

describe("Platform", () => {
  it("is text, never a chip — no badge/rounded-full markup", () => {
    const out = html(<PlatformValue job={{ ...NULL_ROW, plat: "ashby", fric: "high" }} />);
    expect(out).toContain("Ashby");
    expect(out).not.toContain("rounded-full");
  });

  it("steps up emphasis with friction: low muted, medium plain, high bold", () => {
    const low = html(<PlatformValue job={{ ...NULL_ROW, fric: "low" }} />);
    const med = html(<PlatformValue job={{ ...NULL_ROW, fric: "medium" }} />);
    const high = html(<PlatformValue job={{ ...NULL_ROW, fric: "high" }} />);
    expect(low).toContain("text-muted-foreground");
    expect(med).toContain("text-foreground");
    expect(med).not.toContain("font-medium");
    expect(high).toContain("font-medium");
  });
});

describe("Posted", () => {
  // Formerly split across Posted and Deadline; merged during 3c after
  // looking at the rendered table showed Deadline repeating the exact same
  // staleness word Posted already carried (dl non-null on 0 of 841 rows).
  it("shows days and the staleness word — the common case", () => {
    expect(html(<PostedValue job={{ ...NULL_ROW, days: 62, stale: "stale", dl: null }} />)).toContain(
      "62d"
    );
    expect(html(<PostedValue job={{ ...NULL_ROW, days: 62, stale: "stale", dl: null }} />)).toContain(
      "stale"
    );
  });

  it("prefers a real deadline over the staleness word when one exists", () => {
    const out = html(
      <PostedValue job={{ ...NULL_ROW, days: 62, stale: "stale", dl: "2026-10-01" }} />
    );
    expect(out).toContain("due Oct 1");
    expect(out).not.toContain("stale");
  });
});

describe("Fit", () => {
  it("renders the number, clamped to [0, 100] rather than trusting the input blindly", () => {
    expect(html(<FitValue job={{ ...NULL_ROW, fit: 73 }} />)).toContain(">73<");
    expect(html(<FitValue job={{ ...NULL_ROW, fit: 140 }} />)).toContain(">100<");
    expect(html(<FitValue job={{ ...NULL_ROW, fit: -5 }} />)).toContain(">0<");
  });

  // No bar any more — a 3px meter under the number was found to add little
  // at this size. `fitClass` carries the "how good" signal via weight/
  // opacity on the number itself instead (never colour: see its own doc
  // comment for why a green/red ramp was rejected here).
  it("never renders a meter bar", () => {
    expect(html(<FitValue job={{ ...NULL_ROW, fit: 73 }} />)).not.toContain("rounded-full");
  });

  it("steps up presence with the score: bold when strong, fading toward weak", () => {
    expect(fitClass(85)).toBe("text-foreground font-medium");
    expect(fitClass(60)).toBe("text-foreground");
    expect(fitClass(45)).toBe("text-muted-foreground");
    expect(fitClass(10)).toBe("text-muted-foreground/70");
  });

  it("uses 60 as the boundary between solid and below-target — the app's own default filter threshold, not an arbitrary cut", () => {
    expect(fitClass(59)).toBe("text-muted-foreground");
    expect(fitClass(60)).toBe("text-foreground");
  });
});

