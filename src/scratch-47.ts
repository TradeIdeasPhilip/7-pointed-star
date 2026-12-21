import { HalftoneShadowComponent } from "canvas-recorder-lib/src/slide-components/halftone-shadow";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { Random } from "phil-lib/misc";
import { parseTermGroups, Showable } from "canvas-recorder-lib";
import { philDebug } from "canvas-recorder-lib/src/utility";
import {
  arpeggio,
  byFrequency,
  capped,
  fourierSounds,
  kit,
  onTurns,
  sample,
  SAMPLES,
  soundButtons,
  sprinkle,
} from "./fourier-sounds";

function scratch47() {
  const halftones = dump({
    className: HalftoneShadowComponent,
    assertMin: 3,
    assertMax: 3,
  });
  const stars = dump({
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  const random = Random.anyStringToSeed("dump()");
  const maxStep = parseTermGroups(stars[0].termGroupsSchedule.at(0)).groups
    .length;
  const newStepSchedule = fitSchedule({
    endTime: -Infinity,
    maxStep,
    defaultPauseBefore: { type: "ms", value: 3_000 / 4 },
    defaultShowTime: { type: "ms", value: 3_000 },
  });
  const toCommit = new ToCommit();
  stars.forEach((star, index) => {
    toCommit.add(star.stepSchedule, newStepSchedule);
    if (index > 0) {
      toCommit.copy(star, stars[0], "Term Groups");
    }
  });
  toCommit.commit();
  return newStepSchedule.at(-1)!.time;
}

philDebug.scratch47 = scratch47;

async function scratch47Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const [component] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 1,
  });
  lines.push(
    await fourierSounds(
      component,
      byFrequency(
        [
          [1, onTurns(sample(SAMPLES.gong))],
          [7, onTurns(arpeggio(SAMPLES.triangle))],
          [14, kit.drums],
        ],
        kit.woodblock,
      ),
      // onTurns(arpeggio(SAMPLES.triangle)),  //  kit.tubularBell, // byFrequency([[10, kit.glockenspielUpDown]], kit.drums),
      {
        chapter: scene,
        force,
        residue: sprinkle(onTurns(sample(SAMPLES.triangle))),
      },
    ),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 47" }, scratch47Sounds);

// Grab all symmetric items and list them here.

// Grab the next one and do an 8 pack
// woodblock and marimba.
// and *sprinkle* at the end.

// 3 at once.
// The bottom two that are very symmetric
// and the next normal symmetric .
// One instrument at a time.
// One step from the first simple one, 
//   then one step from the normal one,
//   then one step from the other simple one,
//   then another step from the normal one.
// Repeat until done.

