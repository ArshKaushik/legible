import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { JobWithStatus } from "@/lib/columns";
import {
  CompValue,
  CompanyValue,
  FitValue,
  LiveValue,
  LocationValue,
  PlatformValue,
  PostedValue,
  PriorityValue,
  RoleValue,
  SeniorityValue,
  StatusValue,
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
  ["Status", StatusValue],
  ["Company", CompanyValue],
  ["Role", RoleValue],
  ["Seniority", SeniorityValue],
  ["Location", LocationValue],
  ["Comp", CompValue],
  ["Platform", PlatformValue],
  ["Posted", PostedValue],
  ["Fit", FitValue],
  ["Live", LiveValue],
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

describe("Status", () => {
  it("shows 'untouched' for an unset status", () => {
    expect(html(<StatusValue job={NULL_ROW} />)).toContain("untouched");
  });

  it("shows the real label for a set status", () => {
    expect(html(<StatusValue job={{ ...NULL_ROW, status: "applied" }} />)).toContain("applied");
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
  it("shows an AI badge only when ai is yes", () => {
    expect(html(<RoleValue job={{ ...NULL_ROW, ai: "yes" }} />)).toContain(">AI<");
    expect(html(<RoleValue job={{ ...NULL_ROW, ai: "no" }} />)).not.toContain(">AI<");
  });
});

describe("Seniority", () => {
  it("shows the mismatch line only when the title makes a claim that disagrees", () => {
    // 91 of 841 rows are exactly this: titled senior, derived mid.
    const titledSenior = html(
      <SeniorityValue job={{ ...NULL_ROW, sen: "mid", tsen: "senior" }} />
    );
    expect(titledSenior).toContain("titled senior");
  });

  it("does not show a mismatch line when the title says nothing", () => {
    // tsen: "unspecified" disagreeing with sen is not a real claim to flag —
    // 222 of the 419 raw mismatches are exactly this non-case.
    const noClaim = html(<SeniorityValue job={{ ...NULL_ROW, sen: "mid", tsen: "unspecified" }} />);
    expect(noClaim).not.toContain("titled");
  });

  it("does not show a mismatch line when the title agrees", () => {
    const agrees = html(<SeniorityValue job={{ ...NULL_ROW, sen: "senior", tsen: "senior" }} />);
    expect(agrees).not.toContain("titled");
  });

  it("shows a years chip only when yoe is known", () => {
    expect(html(<SeniorityValue job={{ ...NULL_ROW, yoe: 5 }} />)).toContain("5y+");
    expect(html(<SeniorityValue job={{ ...NULL_ROW, yoe: null }} />)).not.toContain("y+");
  });
});

describe("Location", () => {
  it("shows the workplace under the location when known", () => {
    const out = html(<LocationValue job={{ ...NULL_ROW, loc: "Remote", workplace: "remote" }} />);
    expect(out).toContain("Remote");
    expect(out).toContain("remote");
  });

  it("shows an em dash with no workplace line when loc is null", () => {
    const out = html(<LocationValue job={{ ...NULL_ROW, loc: null, workplace: null }} />);
    expect(out).toContain("—");
  });
});

describe("Comp", () => {
  it("shows 'unstated' rather than blank when neither bound is known", () => {
    expect(html(<CompValue job={{ ...NULL_ROW, lo: null, hi: null }} />)).toContain("unstated");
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
    expect(out).toContain("ashby");
    expect(out).not.toContain("rounded-full");
  });

  it("steps up emphasis with friction: low muted, medium plain, high bold", () => {
    const low = html(<PlatformValue job={{ ...NULL_ROW, fric: "low" }} />);
    const med = html(<PlatformValue job={{ ...NULL_ROW, fric: "medium" }} />);
    const high = html(<PlatformValue job={{ ...NULL_ROW, fric: "high" }} />);
    expect(low).toContain("text-muted-foreground");
    expect(med).toContain("text-foreground");
    expect(med).not.toContain("font-semibold");
    expect(high).toContain("font-semibold");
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
    expect(out).toContain("due 2026-10-01");
    expect(out).not.toContain("stale");
  });
});

describe("Fit", () => {
  it("renders the number and a meter matching it exactly", () => {
    const out = html(<FitValue job={{ ...NULL_ROW, fit: 73 }} />);
    expect(out).toContain(">73<");
    expect(out).toContain("width:73%");
  });

  it("clamps to [0, 100] rather than trusting the input blindly", () => {
    expect(html(<FitValue job={{ ...NULL_ROW, fit: 140 }} />)).toContain("width:100%");
    expect(html(<FitValue job={{ ...NULL_ROW, fit: -5 }} />)).toContain("width:0%");
  });
});

describe("Live", () => {
  it("renders nothing for the ~98% common case", () => {
    expect(html(<LiveValue job={{ ...NULL_ROW, live: "live" }} />)).toBe("");
  });

  it("shows a struck-through label for closed", () => {
    const out = html(<LiveValue job={{ ...NULL_ROW, live: "closed" }} />);
    expect(out).toContain("closed");
    expect(out).toContain("line-through");
  });

  it("shows a help glyph for unverified", () => {
    const out = html(<LiveValue job={{ ...NULL_ROW, live: "unverified" }} />);
    expect(out).toContain("svg");
  });
});
