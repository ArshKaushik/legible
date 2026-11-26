import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { Caveat } from "@/components/social/caveat";
import { getSocial, assertSocialIntegrity } from "@/server/social";

export const metadata: Metadata = { title: "Start here" };

function Fact({ value, label }: { value: string | number; label: string }) {
  return (
    <div>
      <p className="text-2xl leading-none font-medium tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-1.5 text-xs">{label}</p>
    </div>
  );
}

function Reasons({ items }: { items: { lead: string; body: string }[] }) {
  return (
    <ul className="mt-2 flex flex-col gap-2 text-sm">
      {items.map((r) => (
        <li key={r.lead}>
          <strong className="font-medium">{r.lead} </strong>
          {r.body}
        </li>
      ))}
    </ul>
  );
}

export default async function SocialStartPage() {
  const data = await getSocial();
  await assertSocialIntegrity();
  const { meta } = data;

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose">
        <h1 className="text-3xl font-medium">Start here</h1>
        <p className="text-muted-foreground mt-2 text-base">
          What this is for, and the one thing it will not do. Read once, then live in the idea
          bank.
        </p>
      </header>

      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <Fact value={meta.n_ideas} label="ideas, each sourced from something you already have" />
          <Fact value={meta.n_repeat} label="you can run again and again" />
          <Fact value={meta.posts_needed} label="posts to fill twelve weeks at two a week" />
          <Fact value="2-3h" label="a week, which is what M6 already budgets" />
        </div>

        {/* The reasons and constraints on the left, the caveat that qualifies
            all of them kept in view beside them (2026-11-25). */}
        <Spread
          aside={
            <Caveat lead="What this will not do, on the evidence.">
              The assessment looked from three angles for data linking building in public to design
              hiring outcomes and found none. Not weak data. None. Your thesis, that a company which
              finds you will wait for May 2027, is a real mechanic and it is the one thing that
              dissolves your constraint. Nobody can tell you its base rate. So this is not funded as a
              discovery channel. The twelve-week log exists so that in twelve weeks you have your own
              number instead of a guess.
            </Caveat>
          }
        >
          <section>
            <h2 className="text-base font-medium">Three reasons this is worth the hours</h2>
            <Reasons
              items={[
                {
                  lead: "Artifact production.",
                  body: "M2, M3 and M5 are on the queue anyway. Posting is what stops them being private. A thing that closes a gap where nobody can see it is worth much less.",
                },
                {
                  lead: "Referral lubrication.",
                  body: "Referrals are 30 to 50% of US hires against roughly 1% application-to-offer. It is the only channel in the whole assessment with a measured base rate that is not terrible, and posting is what makes a warm intro easy to ask for.",
                },
                {
                  lead: "Practice for a real gap.",
                  body: "Communication scored 2 on ability, not visibility, against 41% demand. Your reasoning ran loose under direct questioning. Weekly compression drills the exact thing a portfolio review tests.",
                },
              ]}
            />
          </section>

          <section>
            <h2 className="text-base font-medium">Two standing constraints</h2>
            <Reasons
              items={[
                {
                  lead: "Never name the employer.",
                  body: "The org migration is B2B work. The method and the insight travel fine without it, and every draft in pillar C is already written that way.",
                },
                {
                  lead: "Inbound paid work is a visa problem.",
                  body: "On F-1 you cannot take freelance or contract work without authorisation, and CPT caps you at 20 hours. If this works, the first thing it produces is someone offering you paid work. Have the answer ready before it happens.",
                },
              ]}
            />
          </section>

          <section>
            <h2 className="text-base font-medium">This week</h2>
            <p className="mt-2 text-sm">
              Open the idea bank, filter to under 20 minutes, and post one. The first one is not
              meant to be good. It is meant to exist, so the second one is easier.
            </p>
          </section>
        </Spread>
      </div>
    </div>
  );
}
