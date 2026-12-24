import { parseTermGroups, Showable } from "canvas-recorder-lib";
import {
  fourierSounds,
  capped,
  byFrequency,
  kit,
  soundButtons,
} from "./fourier-sounds";
import {
  dump,
  fitSchedule,
  makeColorSchedules,
  ToCommit,
} from "./quick-and-dirty-support";
import { StarCircuit } from "./star-circuit";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { root } from "./console-support";
import { allEqual } from "./utility";

/**
 * Time after the last step, with nothing moving, so the instruments can ring out.
 * That's the "decay" or "release" tail of the last notes.
 */
const RINGDOWN_MS = 3_000;

function scratch55() {
  const components = dump({
    className: StarCircuit,
    assertMin: 1,
  });
  const maxStep = allEqual(
    components.map(
      (component) =>
        parseTermGroups(component.termGroupsSchedule.at(0)).groups.length,
    ),
  );
  const endTime = root().duration;
  const stepSchedule = fitSchedule({
    maxStep,
    endTime,
    pauseAfterLast: { type: "ms", value: RINGDOWN_MS },
    defaultPauseBefore: 0.2,
  });
  const toCommit = new ToCommit();
  components.forEach((component) =>
    toCommit.add(component.stepSchedule, stepSchedule),
  );
  const [fillColorSchedule, strokeColorSchedule] = makeColorSchedules({
    count: 2,
    keyframeDuration: 1_250,
  });
  const [toFill, toStroke] = components;
  if (toFill.userEditableDescription !== "Filled") {
    throw new Error("wtf");
  }
  if (toStroke.userEditableDescription !== "Stroked") {
    throw new Error("wtf");
  }
  toCommit.add(toFill.fillColorSchedule, fillColorSchedule);
  toCommit.add(toStroke.circleColorSchedule, strokeColorSchedule);
  toCommit.add(toStroke.fatStarColorSchedule, strokeColorSchedule);
  toCommit.add(toStroke.thinStarColorSchedule, strokeColorSchedule);
  toCommit.commit();
}
philDebug.scratch55 = scratch55;

async function scratch55Sounds(scene: Showable, force: boolean) {
  const [component] = dump({
    from: scene,
    className: StarCircuit,
    assertMin: 1,
  });
  return [
    await fourierSounds(
      component,
      capped(byFrequency([[1, kit.siren]], kit.tubularBell)),
      {
        chapter: scene,
        name: "Siren",
        force,
      },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 55" }, scratch55Sounds);
