import { parseTermGroups, Showable } from "canvas-recorder-lib";
import {
  byFrequency,
  drum,
  following,
  fourierSounds,
  kit,
  onTurns,
  sample,
  SAMPLES,
  soundButtons,
} from "./fourier-sounds";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { allEqual } from "./utility";
import { philDebug } from "canvas-recorder-lib/src/utility";

// Layout and sound functions copied from scratch 45
// This video shows one of each of the three types of lazy star.
// All three example have bilateral symmetry, and it's across the same angle.

function setTimes() {
  const components = dump({ className: LazyStarCircuit, assertMin: 1 });
  const maxStep = allEqual(
    components.map(
      (component) =>
        parseTermGroups(component.termGroupsSchedule.at(0)).groups.length,
    ),
  );
  const newSchedule = fitSchedule({
    endTime: -Infinity,
    maxStep,
    defaultPauseBefore: { type: "ms", value: 1_000 * (7 / 8) },
    defaultShowTime: { type: "ms", value: 4_000 * (7 / 8) },
    pauseBefore: [0, 0, 0],
  });
  const toCommit = new ToCommit();
  components.forEach((component) =>
    toCommit.add(component.stepSchedule, newSchedule),
  );
  toCommit.commit();
  return newSchedule.at(-1)!.time;
}
philDebug.scratch48 = setTimes;

// In the audio I replaced capped() with reside / sprinkle.
// This is a newer algorithm for dealing with hundreds of tiny terms.
// 2026-12-21:  sprinkle() played at times that had nothing to do with the picture.
// following() plays the small terms as the picture moves:  a steady background as loud as their motion,
// and an accent on each spike, the corners in the last step.  Each takes a voice, the same sound the instrument uses.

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
      residue: following(drum(), { accent: sample(SAMPLES.woodblock) }),
    }),
  );
  lines.push(
    await fourierSounds(middle, kit.glockenspielUpDown, {
      chapter: scene,
      force,
      residue: following(sample(SAMPLES.glockenspiel), {
        accent: sample(SAMPLES.woodblock),
      }),
    }),
  );
  lines.push(
    await fourierSounds(bottom, kit.marimbaUpDown, {
      chapter: scene,
      force,
      residue: following(sample(SAMPLES.marimba), {
        accent: sample(SAMPLES.woodblock),
      }),
    }),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 48" }, scratch48Sounds);
