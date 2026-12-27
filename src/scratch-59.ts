// The layout was copied from scratch 48.
// That's mostly a different video but it has 3 lazy star circuits.
// I even moved those stars slightly to make them fit better based on this specific circuit.

import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { root } from "./console-support";
import {
  dump,
  fitSchedule,
  makeColorSchedules,
  ToCommit,
} from "./quick-and-dirty-support";
import {
  interpolateColor,
  parseTermGroups,
  Showable,
} from "canvas-recorder-lib";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { zipper } from "canvas-recorder-lib/src/zipper";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { allEqual } from "./utility";
import { groupCount } from "./fourier-panel";
import { HalftoneShadowComponent } from "canvas-recorder-lib/src/slide-components/halftone-shadow";
import {
  fourierSounds,
  capped,
  byFrequency,
  kit,
  onTurns,
  sample,
  SAMPLES,
  soundButtons,
} from "./fourier-sounds";

function scratch59() {
  const duration = root().duration;
  const count = 3;
  const stars = dump({
    className: LazyStarCircuit,
    assertMin: count,
    assertMax: count,
  });
  const shadows = dump({
    className: HalftoneShadowComponent,
    assertMin: count,
    assertMax: count,
  });
  const fillColors = myRainbow.map((original) =>
    interpolateColor(1 / 3, "transparent", original),
  );
  const dotColors = myRainbow.map((original) =>
    interpolateColor(4 / 5, "black", original),
  );
  const keyframeDuration = 2_379;
  const fillColorSchedules = makeColorSchedules({
    count,
    keyframeDuration,
    duration,
    colors: fillColors,
  });
  const dotColorSchedules = makeColorSchedules({
    count,
    keyframeDuration,
    duration,
    colors: dotColors,
  });
  const circleColor = "black";
  const fatStarColor = "black";
  const thinStarColor = "transparent";
  const maxStep = allEqual(stars.map((star) => groupCount(star)));
  const stepSchedule = fitSchedule({
    endTime: duration,
    maxStep,
    defaultPauseBefore: 0.2,
    defaultShowTime: 0.8,
  });
  const toCommit = new ToCommit();
  zipper([stars, fillColorSchedules, shadows, dotColorSchedules]).forEach(
    ([star, fillColorSchedule, shadow, dotColorSchedule]) => {
      toCommit.add(star.fillColorSchedule, fillColorSchedule);
      toCommit.add(shadow.dotColorSchedule, dotColorSchedule);
      toCommit.add(star.circleColorSchedule, circleColor);
      toCommit.add(star.fatStarColorSchedule, fatStarColor);
      toCommit.add(star.thinStarColorSchedule, thinStarColor);
      toCommit.add(star.stepSchedule, stepSchedule);
      toCommit.add(star.referenceRectSchedule, {
        height: 1,
        width: 1,
        x: 20,
        y: 20,
      });
    },
  );
  toCommit.commit();
}

philDebug.scratch59 = scratch59;

async function scratch59Sounds(scene: Showable, force: boolean) {
  const [component] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 1,
  });
  const parsed = parseTermGroups(component.termGroupsSchedule.at(0));
  if (parsed.errors.length > 0) {
    console.error(parsed);
    throw new Error("wtf");
  }
  /**
   * At each step each component either shows these frequencies or it does nothing.
   * Some components do some steps at the beginning, while others will defer the same step to the end.
   */
  const completeTermGroups = [...parsed.groups];
  for (let i = 0; i < 3; i++) {
    completeTermGroups[i] =
      completeTermGroups[completeTermGroups.length - 3 + i];
  }

  return [
    await fourierSounds(
      component,
      capped(
        byFrequency(
          [
            [1, kit.whoosh],
            [3, kit.glockenspielUpDown],
            [5, kit.marimbaUpDown],
            [7, kit.woodblock],
            [9, onTurns(sample(SAMPLES.fingerCymbals))],
            [11, kit.drums],
            [13, kit.bells],
            [16, onTurns(sample(SAMPLES.bassDrum))],
          ],
          kit.marimba,
        ),
      ),
      {
        name: "multiple",
        force,
        chapter: scene,
        termGroups: completeTermGroups,
      },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 59" }, scratch59Sounds);
