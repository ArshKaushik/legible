import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { Caveat } from "@/components/social/caveat";

export const metadata: Metadata = { title: "Playbook" };

/**
 * Entirely hand-authored prose, no per-item data binding at all
 * (`social.html:1237–1273`) — matching `/method`'s own precedent, this lives
 * as plain JSX in the page rather than a separate `database/content/` file.
 * The `content/` folder is for material with no generator that a mechanical
 * process could otherwise mistake for disposable (dashboard.html's `CONTENT`
 * blob, phase 15's problem); this is ordinary static copy, the same kind
 * `/method` and `/system` already write directly into their own page files.
 */
export default function SocialPlaybookPage() {
  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose">
        <h1 className="text-3xl font-medium">Playbook</h1>
        <p className="text-muted-foreground mt-2 text-base">
          Two platforms, one idea, two cuts. Plus the list of things that lose credibility faster
          than posting nothing.
        </p>
      </header>

      <div className="flex flex-col gap-8">
        {/* How to write it on the left; what never to post, and the one line
            that can cost you something, beside it (2026-11-25). */}
        <Spread
          aside={
            <>
              <section>
                <h2 className="text-base font-medium">Do not post</h2>
                <ul className="mt-2 flex flex-col gap-2 text-sm">
                  <li>
                    <strong className="font-medium">Engagement bait. </strong>
                    No &ldquo;thoughts?&rdquo;, no &ldquo;agree?&rdquo;, no polls you do not care about.
                    It reads as someone with nothing to say.
                  </li>
                  <li>
                    <strong className="font-medium">Anyone else&rsquo;s chart as your insight. </strong>
                    Yours is measured. Post yours.
                  </li>
                  <li>
                    <strong className="font-medium">Your employer, by name. </strong>
                    B2B work. The method travels, the company does not. Every pillar C draft is already
                    written this way.
                  </li>
                  <li>
                    <strong className="font-medium">Client UI in a screenshot. </strong>
                    Including blurred. Rebuild the example if you need one.
                  </li>
                  <li>
                    <strong className="font-medium">
                      A company you have a live application with.{" "}
                    </strong>
                    Naming a specific employer&rsquo;s pay or a stale req and then applying there is an
                    avoidable own goal. Check the job board before you post a company name.
                  </li>
                  <li>
                    <strong className="font-medium">Certainty you do not have. </strong>
                    The replication post is strong precisely because it says the first answer was wrong.
                    Hedge where you are genuinely unsure and be blunt where you are not.
                  </li>
                </ul>
              </section>

              <Caveat lead="If this works, the first thing it produces is an offer of paid work.">
                On F-1 you cannot take freelance or contract work without authorisation, and CPT caps
                you at 20 hours. Decide the answer now rather than improvising it in a DM. This is the
                only line on this page that can actually cost you something.
              </Caveat>
            </>
          }
        >
          <section>
            <h2 className="text-base font-medium">The same idea, cut twice</h2>
            <dl className="mt-2 grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2 text-sm">
              <dt className="font-medium">LinkedIn</dt>
              <dd className="text-muted-foreground">
                Longer. Put the finding in the first two lines, because that is all that shows
                before the fold. Method note at the bottom earns the claim. No link in the post body
                if you can avoid it.
              </dd>
              <dt className="font-medium">X</dt>
              <dd className="text-muted-foreground">
                Under 280 or it is a thread. The number goes first. Cut every sentence that is
                context rather than claim. A thread only if each post stands alone.
              </dd>
              <dt className="font-medium">Both</dt>
              <dd className="text-muted-foreground">
                Write the LinkedIn version first, then cut it to X. Cutting is the compression drill,
                and compression is the capability you scored 2 on.
              </dd>
            </dl>
          </section>

          <section>
            <h2 className="text-base font-medium">Where the canonical copy lives</h2>
            <p className="mt-2 text-sm">
              LinkedIn articles are not yours and an X thread is unreadable a week later. The queue
              already specifies a /writing route on your portfolio, Next.js and MDX, as part of M2.
              Until that exists the copy here is canonical. Once it exists, post there first and
              link to it.
            </p>
          </section>

          <section>
            <h2 className="text-base font-medium">Method notes are not optional</h2>
            <p className="mt-2 text-sm">
              Every data post ends with the sample, the date and how it was measured. It costs one
              line and it is the difference between a claim and a number. It also means that when
              someone argues, you win.
            </p>
          </section>
        </Spread>
      </div>
    </div>
  );
}
