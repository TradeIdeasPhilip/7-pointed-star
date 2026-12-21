import { Showable } from "canvas-recorder-lib";
import {
  fourierSounds,
  capped,
  kit,
  soundButtons,
  sprinkle,
} from "./fourier-sounds";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump } from "./quick-and-dirty-support";

// Layout and sound functions copied from scratch 45
// This video shows one of each of the three types of lazy star.
// All three example have bilateral symmetry, and it's across the same angle.

// In the audio I replaced capped() with reside / sprinkle.
// This is a newer algorithm for dealing with hundreds of tiny terms.

async function scratch48Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const [top, middle, bottom] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  lines.push(
    await fourierSounds(top, kit.drums, {
      chapter: scene,
      force,
      residue: sprinkle(kit.drums),
    }),
  );
  lines.push(
    await fourierSounds(middle, kit.glockenspielUpDown, {
      chapter: scene,
      force,
      residue: sprinkle(kit.glockenspiel),
    }),
  );
  lines.push(
    await fourierSounds(bottom, kit.marimbaUpDown, {
      chapter: scene,
      force,
      residue: sprinkle(kit.marimba),
    }),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 48" }, scratch48Sounds);
