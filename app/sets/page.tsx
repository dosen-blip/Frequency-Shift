import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { RoomStage } from "@/components/room-stage";
import { SetPlayer } from "@/components/set-player";
import { sets } from "@/content/sets";

export const metadata: Metadata = {
  title: "Sets",
  description: "Full recordings of the sets from Frequency Shift nights.",
};

// Recorded sets from our nights (content/sets.ts): the newest large at the top, the rest in a grid under it.
export default function SetsPage() {
  const [latest, ...earlier] = sets;
  return (
    <div className="page-shell sets-page">
      <RoomStage room="sets" />
      <PageHeader
        title="Sets"
        intro="Full recordings of the sets from our nights. More are on the way."
        motion={false}
      />
      {latest ? <SetPlayer set={latest} lead /> : null}
      {earlier.length ? (
        <section className="sets-more" aria-labelledby="sets-more-title">
          <h2 id="sets-more-title" className="past-events__title">
            More sets
          </h2>
          <div className="sets-more__grid">
            {earlier.map((set) => (
              <SetPlayer key={set.slug} set={set} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
