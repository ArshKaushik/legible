import { describe, expect, it } from "vitest";
import type { NewGrad } from "@/lib/job";
import { StateSchema, DEFAULT_STATE } from "@/lib/db/schema";
import {
  isNewGradId,
  newGradOwnId,
  newGradRoleName,
  newGradRow,
  newGradStatusId,
} from "./newgrad";

const card = (over: Partial<NewGrad> = {}): NewGrad => ({
  company: "DoorDash",
  finding: "",
  role_type: "newgrad",
  may2027_eligible: true,
  confidence: "high",
  evidence: "",
  benchmark_req: "Product Design, Entry-Level (2027 start) (8188161)",
  eligibility_text: null,
  why_it_matters: "",
  source_url: "https://job-boards.greenhouse.io/doordashusa/jobs/8188161",
  ...over,
});

describe("New Grad 2027 statuses", () => {
  it("gives a card without an Open roles posting its own id", () => {
    expect(newGradStatusId(card(), new Map())).toBe("newgrad_doordash");
    expect(newGradOwnId("Airbnb / Spotify / Dropbox (grouped)")).toBe(
      "newgrad_airbnb-spotify-dropbox-grouped"
    );
  });

  it("shares the Open roles row's id when the card's posting is there", () => {
    const byUrl = new Map([[card().source_url, "greenhouse_8188161"]]);
    expect(newGradStatusId(card(), byUrl)).toBe("greenhouse_8188161");
  });

  it("makes ids the state schema accepts", () => {
    const id = newGradOwnId("JPMorgan Chase");
    const state = { ...DEFAULT_STATE, jobs: { [id]: { status: "applied" as const } } };
    expect(StateSchema.safeParse(state).success).toBe(true);
    expect(isNewGradId(id)).toBe(true);
    expect(isNewGradId("greenhouse_8188161")).toBe(false);
  });

  it("names the role from the requisition, without its number", () => {
    expect(newGradRoleName(card())).toBe("Product Design, Entry-Level (2027 start)");
    expect(newGradRoleName(card({ benchmark_req: null }))).toBe("New grad program");
  });

  it("builds a Pipeline row with no score, comp or date", () => {
    const row = newGradRow(card(), 7);
    expect(row).toMatchObject({
      id: "newgrad_doordash",
      i: 7,
      co: "DoorDash",
      t: "Product Design, Entry-Level (2027 start)",
      fit: 0,
      lo: null,
      days: null,
      url: card().source_url,
    });
  });
});
