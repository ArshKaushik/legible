import { anchoredBlocks, elicitationStats, type AnchoredBlock } from "@/lib/elicitation";
import type { Elicitation } from "@/lib/skill-analysis";
import { Prose } from "./prose";

/**
 * The elicitation record, rendered as structured blocks.
 *
 * The prototype does not do this: `viewElicit` renders
 * `proseBlock('elicitation')` (`dashboard.html:4390`), which is one
 * `innerHTML` of a 22KB string. 15a parsed it into `{preamble, sections[]}`
 * precisely so this view could address each block, and the phase spec asks
 * for "structured blocks rather than a single dangerouslySetInnerHTML of the
 * whole blob" — a deliberate improvement on the source, not a port of it.
 *
 * **Designed for the block that has only a heading and prose.** Measured
 * across the 13 blocks: 10 have a `questionId`, 8 a `score`, 4 a verbatim
 * answer, and only 2 a capability with a demand percentage. A layout that
 * assumed the richest block would render eleven mostly-empty cards — the
 * failure mode 15a's bug #147 was logged for.
 *
 * What the ragged metadata is actually FOR turned out to be structure rather
 * than display; see `Block` immediately below.
 */

/**
 * A block renders as its heading and its body, and nothing else.
 *
 * The first version surfaced the parsed metadata as visible chrome — a
 * `questionId` badge, a capability/demand/self-score list, the `score` as a
 * verdict line, a "quotes your answer verbatim" footnote. Every one of those
 * DUPLICATED text already on screen, which measuring showed rather than
 * reading did:
 *
 *   - all 8 `score` strings still appear verbatim inside `html` (the 15a
 *     extraction is non-destructive — that is exactly what makes its
 *     lossless-reassembly guard possible)
 *   - `capability`, `demandPct` and `selfScore` are parsed OUT of the
 *     heading, which still says "Q1 — Visual & UI craft (71% hard demand…).
 *     Self-scored 3."
 *   - all 10 `questionId`s are the first thing in their own heading
 *   - `hasVerbatimAnswer` is derived from a `<blockquote>` that the body
 *     renders anyway
 *
 * So the parsed fields are STRUCTURE, not extra content: they earn the
 * anchors, the index and the summary, and they belong nowhere else. The phase
 * spec's "treat the metadata as enrichment" reads as "render it where
 * present", and doing that literally prints the document twice.
 */
function Block({ block }: { block: AnchoredBlock }) {
  return (
    <article
      id={block.anchor}
      // `scroll-mt-*` so an anchored jump does not land the heading flush
      // against the top of the viewport.
      className="scroll-mt-6 border-t pt-5"
    >
      {/* The heading's own markup, not the stripped form — 2 of 13 carry a
          `<strong>` that `heading` drops. */}
      <h3
        className="text-base font-semibold"
        dangerouslySetInnerHTML={{ __html: block.headingHtml }}
      />
      <Prose html={block.html} className="mt-3" />
    </article>
  );
}

export function ElicitationRecord({ elicitation }: { elicitation: Elicitation }) {
  const blocks = anchoredBlocks(elicitation);
  const stats = elicitationStats(elicitation);

  return (
    <div className="flex flex-col gap-6">
      <Prose html={elicitation.preamble} />

      {/* The "navigable" half of the spec's done-means: every block is a link
          target, and this is the index that reaches them. Grouped by section
          so the three narrative blocks sit in context rather than reading as
          questions that lost their number.

          This is also the one place the parsed metadata is worth SHOWING —
          it describes the shape of the record instead of repeating its text
          (see `Block`'s note). */}
      <nav aria-label="Jump to a question" className="rounded-md border p-4">
        <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
          In this record
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          {stats.blocks} entries across {stats.sections} passes.{" "}
          {stats.withVerbatimAnswer} quote your answer verbatim; {stats.withScore} record a score.
        </p>
        <div className="mt-2 flex flex-col gap-3">
          {elicitation.sections.map((section) => (
            <div key={section.heading}>
              <p className="text-sm font-medium">{section.heading}</p>
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                {blocks
                  .filter((b) => b.section === section.heading)
                  .map((b) => (
                    <li key={b.anchor}>
                      <a
                        href={`#${b.anchor}`}
                        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm text-xs underline underline-offset-2 focus-visible:ring-2 focus-visible:outline-none"
                      >
                        {b.questionId ?? b.heading}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {elicitation.sections.map((section) => (
        <section key={section.heading} className="flex flex-col gap-5">
          <div>
            <h2 className="text-lg font-semibold">{section.heading}</h2>
            {section.lead ? <Prose html={section.lead} className="mt-2" /> : null}
          </div>
          {blocks
            .filter((b) => b.section === section.heading)
            .map((b) => (
              <Block key={b.anchor} block={b} />
            ))}
        </section>
      ))}
    </div>
  );
}
