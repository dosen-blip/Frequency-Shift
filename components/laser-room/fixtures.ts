import type { FixtureName } from "./rooms";
import type { Fixture, FixtureRoom } from "./scene";

// What hangs in a room besides its neon (see rooms.ts `fixture`), each a module of its own that only the pages
// with one load: on the static site a file of its own beside laser-room.js, fetched when such a page is opened or
// got ready for the camera to travel to (travel.ts), so the other pages never pay for it.

type Make = (room: FixtureRoom, page: HTMLElement) => Fixture;

const LOADERS: Record<FixtureName, () => Promise<Make>> = {
  "mirror-ball": () => import("./disco-ball").then((m) => m.mirrorBall),
};
const loading = new Map<FixtureName, Promise<Make>>();

/** start fetching a fixture's module (a page with one is about to be shown) */
export function warmFixture(name: FixtureName): Promise<Make> {
  let p = loading.get(name);
  if (!p) {
    p = LOADERS[name]();
    loading.set(name, p);
    // a failed fetch can be tried again later
    p.catch(() => loading.delete(name));
  }
  return p;
}

/**
 * The fixture for a bay (see scene.ts BayInit): it stands in for the real one until its module has arrived, then
 * hands everything on to it. `page` is the box on the page where it hangs (the room's mark), which takes the
 * pointer for it.
 */
export function fixtureFor(name: FixtureName, page: HTMLElement): (room: FixtureRoom) => Fixture {
  return (room) => {
    let real: Fixture | null = null;
    let gone = false;
    let placed: Parameters<Fixture["place"]>[0] | null = null;
    warmFixture(name).then(
      (make) => {
        if (gone) return;
        real = make(room, page);
        if (placed) real.place(placed);
      },
      (error) => console.warn("Room fixture unavailable:", error),
    );
    return {
      place(at) {
        placed = at;
        real?.place(at);
      },
      world(at) {
        real?.world(at);
      },
      beams(out, at) {
        real?.beams?.(out, at);
      },
      draw(camera) {
        real?.draw(camera);
      },
      dispose() {
        gone = true;
        real?.dispose();
        real = null;
      },
    };
  };
}
