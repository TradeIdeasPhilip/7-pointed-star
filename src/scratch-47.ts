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

// Grab all symmetric items and list them to /data/lazy-circuit-bilateral.txt.

// Find the one with a really big term with frequency 1 and do an 8 pack
// Defer that one big step as long as possible
// Zoom in because the shapes will be small.
// Zoom out when we display the big term.

// 3 at once.
// The bottom two that are very symmetric
// and the next normal symmetric .
// One instrument at a time.
// One step from the first simple one, 
//   then one step from the normal one,
//   then one step from the other simple one,
//   then another step from the normal one.
// Repeat until done.

// Show the changes next to the full one.
// the changes show the same term groups but reordered.
// Whatever step the main one is going up to
// the other one should go from 0 terms to exactly the terms in that group.
// I'm not sure if we need to zoom.
// Mostly I want to show the places where something big changed.

// Maybe a line graph showing the same thing, just not wound up in a circle.

// Can I make the background color flash with the size of the change in progress?
// Aimed at the end where nothing happens for a while then a lot comes in bursts.
// I'm not sure how to scale it.
// There might be some small rhythm, then a few huge pops.

// Top and bottom are the same, but top has no fill and bottom has no stroke.
// Semi-transparent as always, 33% is standard.
// It can be confusing on it's own, but together they might make sense.