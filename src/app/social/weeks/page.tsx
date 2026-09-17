import type { Metadata } from "next";
import { WeeksView } from "@/components/social/weeks-view";
import { getSocial, assertSocialIntegrity } from "@/server/social";

export const metadata: Metadata = { title: "Twelve weeks" };

export default async function SocialWeeksPage() {
  const data = await getSocial();
  await assertSocialIntegrity();

  // `w.big`/`w.light` reference harvest idea ids only — never a user-added
  // one — asserted at import time (`import_social.py`'s own dangling-id
  // check), so a plain lookup against the harvest's own ideas is correct
  // without needing the client-side `myIdeas` merge this page has no access
  // to anyway (it lives in `state.json`, read by the client store, not here).
  const ideaById = new Map(data.ideas.map((idea) => [idea.id, idea]));

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose">
        <h1 className="text-2xl font-semibold">Twelve weeks</h1>
        <p className="text-muted-foreground mt-2 text-base">
          Two posts a week, one substantial and one light, laid on the queue from the assessment
          so posts fall out of work you are already doing. Record what shipped. In twelve weeks
          that is your own base rate for the one channel nobody has data on.
        </p>
      </header>

      <div className="max-w-2xl">
        <WeeksView weeks={data.weeks} ideaById={ideaById} />
      </div>
    </div>
  );
}
