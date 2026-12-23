// I started by copying the components from scratch 48.

import {
  HandwritingEffectComponent,
  parseTermGroups,
  Showable,
} from "canvas-recorder-lib";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { allEqual } from "./utility";
import { root } from "./console-support";
import { philDebug } from "canvas-recorder-lib/src/utility";
import {
  fourierSounds,
  capped,
  kit,
  soundButtons,
  onTurns,
  sample,
  SAMPLES,
  byFrequency,
} from "./fourier-sounds";

// 3 at once.
// Start with two circuits that both have 7 way rotational symmetry.
// And one with only bilateral symmetry.
// One instrument at a time.
// One step from the first simple one,
//   then one step from the normal one,
//   then one step from the other simple one,
//   then another step from the normal one.
// Repeat until done.

function scratch51() {
  const components = dump({
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  function deComma(termGroups: string) {
    return termGroups
      .split(",")
      .map((terms) => terms.trim())
      .filter((terms) => terms != "");
  }
  const fixedTermGroups = new Array<string>();
  const toCommit = new ToCommit();
  {
    const component = components[0];
    const pieces = deComma(component.termGroupsSchedule.at(0));
    if (pieces.length != 7) {
      throw new Error("wtf");
    }
    const fixed = pieces.join(",,,,") + ",,,";
    toCommit.add(component.termGroupsSchedule, fixed);
    fixedTermGroups.push(fixed);
  }
  {
    const component = components[1];
    const pieces = deComma(component.termGroupsSchedule.at(0));
    if (pieces.length != 14) {
      throw new Error("wtf");
    }
    const fixed = "," + pieces.join(",,");
    toCommit.add(component.termGroupsSchedule, fixed);
    fixedTermGroups.push(fixed);
  }
  {
    const component = components[2];
    const pieces = deComma(component.termGroupsSchedule.at(0));
    if (pieces.length != 7) {
      throw new Error("wtf");
    }
    const fixed = ",," + pieces.join(",,,,") + ",";
    toCommit.add(component.termGroupsSchedule, fixed);
    fixedTermGroups.push(fixed);
  }

  const maxStep = allEqual(
    fixedTermGroups.map(
      (termGroups) => parseTermGroups(termGroups).groups.length,
    ),
  );
  const endTime = root().duration;
  const schedule = fitSchedule({
    maxStep,
    endTime,
    pauseAfterLast: { type: "ms", value: 1_000 },
  });
  components.forEach((component) => {
    toCommit.add(component.stepSchedule, schedule);
  });

  {
    // Draw the name of the instrument the first time each one plays.
    const handwritingEffectComponents = dump({
      className: HandwritingEffectComponent,
      assertMin: 3,
      assertMax: 3,
    });
    handwritingEffectComponents.forEach((component, index) => {
      toCommit.add(component.progressSchedule, [
        { time: schedule[index * 2].time, value: 0 },
        { time: schedule[index * 2 + 1].time, value: 1 },
      ]);
    });
  }
  toCommit.commit();
}

philDebug.scratch51 = scratch51;

// copied from scratch45
async function scratch51Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const [top, middle, bottom] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  lines.push(
    await fourierSounds(
      top,
      capped(
        byFrequency([[1, onTurns(sample(SAMPLES.crashCymbal))]], kit.drums),
      ),
      {
        chapter: scene,
        force,
      },
    ),
  );
  lines.push(
    await fourierSounds(
      middle,
      capped(
        byFrequency(
          [[1, onTurns(sample(SAMPLES.fingerCymbals))]],
          onTurns(sample(SAMPLES.bassDrum)),
        ),
      ),
      {
        chapter: scene,
        force,
      },
    ),
  );
  lines.push(
    await fourierSounds(
      bottom,
      // The gong was not actually used.
      // This circuit had very small terms with frequency ±1.
      //capped(byFrequency([[1, onTurns(sample(SAMPLES.gong))]], kit.woodblock)),
      kit.woodblock,
      {
        chapter: scene,
        force,
      },
    ),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 51" }, scratch51Sounds);
