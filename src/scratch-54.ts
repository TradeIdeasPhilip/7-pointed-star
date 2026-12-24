import { parseTermGroups, Showable } from "canvas-recorder-lib";
import { root } from "./console-support";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { allEqual } from "./utility";
import { StarCircuit } from "./star-circuit";
import { philDebug } from "canvas-recorder-lib/src/utility";
import {
  byFrequency,
  capped,
  fourierSounds,
  kit,
  onTurns,
  sample,
  SAMPLES,
  soundButtons,
} from "./fourier-sounds";

/**
 * Time after the last step, with nothing moving, so the instruments can ring out.
 * That's the "decay" or "release" tail of the last notes.
 */
const RINGDOWN_MS = 3_000;

function scratch54() {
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
  const schedule = fitSchedule({
    maxStep,
    endTime,
    pauseAfterLast: { type: "ms", value: RINGDOWN_MS },
  });
  const toCommit = new ToCommit();
  components.forEach((component) =>
    toCommit.add(component.stepSchedule, schedule),
  );
  toCommit.commit();
}
philDebug.scratch54 = scratch54;

async function scratch54Sounds(scene: Showable, force: boolean) {
  const [component] = dump({
    from: scene,
    className: StarCircuit,
    assertMin: 1,
  });
  return [
    await fourierSounds(
      component,
      capped(byFrequency([[1, onTurns(sample(SAMPLES.gong))]], kit.bells)),
      {
        chapter: scene,
        name: "Bells",
        force,
      },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 54" }, scratch54Sounds);
