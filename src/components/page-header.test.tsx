// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PageHeader } from "./page-header";

afterEach(cleanup);

describe("PageHeader", () => {
  it("stacks the helper text under the title, whatever the title's length", () => {
    for (const title of ["Pipeline", "Cut on market relevance"]) {
      render(<PageHeader title={title} lede="Helper text." />);
      const header = screen.getByRole("heading").parentElement!;
      expect(header).toHaveClass("flex-col");
      expect(header.className).not.toMatch(/flex-row/);
      cleanup();
    }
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
