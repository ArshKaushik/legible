import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { Caveat } from "@/components/social/caveat";
import { BookCard } from "@/components/social/book-card";
import { getSocial, assertSocialIntegrity } from "@/server/social";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Book track" };

function Fact({ value, label }: { value: string | number; label: string }) {
  return (
    <div>
      <p className="text-2xl leading-none font-medium tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-1.5 text-xs">{label}</p>
    </div>
  );
}

const DRAFT_SHAPE = [
  "[The chapter claim, one sentence, in your words not theirs]",
  "",
  "[Where you agree, and the concrete thing from your own work that made you agree]",
  "",
  "Where I think it is incomplete:",
  "",
  "[The disagreement. Name the case the book does not cover, or the assumption that has aged.]",
  "",
  "[What you would do instead, or the question you are left with]",
  "",
  "From [book], chapter [n].",
].join("\n");

export default async function SocialBooksPage() {
  const data = await getSocial();
  await assertSocialIntegrity();
  const { book_facts, books, meta, stats } = data;

  // Anchored to the assessment's own date, not `new Date().getFullYear()` —
  // `meta.as_of` is the frame every other figure on this page is measured
  // against, and this is a fixed historical harvest, not a live feed. Using
  // wall-clock time here would make this one number silently disagree with
  // the "years old" figures on every book card below it as real time passes.
  const asOfYear = new Date(meta.as_of).getFullYear();
  const aiFacePct = stats.ai_face_pct as number;

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader title="Book track" className="mb-6">
        Five books, in the order worth reading them. This is the repeatable spine of the plan
        and it is not filler: it closes the one high-demand capability gap you can build your
        way out of.
      </PageHeader>

      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <Fact value={book_facts.n} label="books on the shelf" />
          <Fact
            value={book_facts.newest}
            label="the newest one, so every book here predates language models"
          />
          <Fact
            value={asOfYear - book_facts.oldest}
            label="years old, the oldest, and it may be the one that aged best"
          />
          <Fact value={book_facts.chapters} label="chapters, which is more posts than twelve weeks needs" />
        </div>

        {/* The reasoning on the left; the rule and the post template it implies
            beside it; then the books as a grid (2026-11-25). */}
        <Spread
          aside={
            <>
              <Caveat lead="The rule.">
                Every post contains something you found wrong, incomplete, or different in production. A
                summary competes with every other summary of that book. A disagreement competes with
                nothing.
              </Caveat>

              <section>
                <h2 className="text-base font-medium">The shape of one post</h2>
                <pre className="bg-muted mt-2 rounded-md p-3 text-sm whitespace-pre-wrap">
                  {DRAFT_SHAPE}
                </pre>
                <p className="text-muted-foreground mt-1.5 text-sm">
                  Four moves. Claim, agreement, disagreement, consequence. About twenty minutes once the
                  chapter is read. The three book posts in the idea bank are worked examples of it.
                </p>
              </section>
            </>
          }
        >
          <section>
            <h2 className="text-base font-medium">The spine of the series</h2>
            <p className="mt-2 text-sm">
              The newest of these is from {book_facts.newest}. Not one was written after large
              language models. Most people treat that as a reason to skip them. It is the reason to
              read them: back then the constraints were visible, speech recognition failed loudly,
              bots only did what you scripted, and nobody could hide behind fluency. That is the
              exact problem that came back, and we have lost the habit of designing for it.
            </p>
          </section>

          <section>
            <h2 className="text-base font-medium">Why this closes a real gap</h2>
            <p className="mt-2 text-sm">
              Designing AI-facing surfaces scored 2 against a required 3, on {aiFacePct}% demand. It
              is the only high-demand capability gap you can build out of, and it is what M3 is for.
              Reading these and publishing the arguments is M3 preparation that happens to be
              postable.
            </p>
          </section>
        </Spread>

        <section>
          <h2 className="text-base font-medium">Reading order</h2>
          {/* Said once here, not under each of the five cards (2026-11-26 unslop). */}
          <p className="text-muted-foreground mt-2 text-sm">
            Chapter counts are a starting guess. Correct one if the book disagrees.
          </p>
          <div className="mt-3 grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {books
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
          </div>
        </section>
      </div>
    </div>
  );
}
