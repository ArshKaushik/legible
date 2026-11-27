// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PageHeader, sideBySide } from "./page-header";

afterEach(cleanup);

describe("PageHeader", () => {
  it("puts short titles beside their helper text and keeps long ones stacked", () => {
    expect(sideBySide("Recently funded")).toBe(true);
    expect(sideBySide("Resolve imported records")).toBe(false);
    expect(sideBySide("Your problem is visibility, not skill.")).toBe(false);
  });

  it("only a short title gets the side-by-side classes", () => {
    render(<PageHeader title="Pipeline" lede="Every role you have touched." />);
    expect(screen.getByRole("heading").parentElement).toHaveClass("@3xl:flex-row");
    cleanup();
    render(<PageHeader title="Cut on market relevance" lede="Nine things to stop." />);
    expect(screen.getByRole("heading").parentElement).not.toHaveClass("@3xl:flex-row");
  });

  it("takes helper text with markup as children", () => {
    render(
      <PageHeader title="Home">
        Today <strong>bold</strong>
      </PageHeader>
    );
    expect(screen.getByText("bold")).toBeInTheDocument();
  });
});
