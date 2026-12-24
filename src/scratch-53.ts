// Scratch 53:  two or more Lazy Star Circuits take turns, one term group each, with Freaky Dots centered on whichever is moving.
//
// Run philDebug.scratch53() with the chapter chosen in the Edit list.
//
// Reads:
//   * root().duration
//   * Two or more Lazy Star Circuits, in dump() order:  Term Groups and Fourier Rect.  All have the same number of groups.
//   * At least one Freaky Dots.
// Overwrites:
//   * Every circuit's Term Groups (safe to run again) and Step.
//   * Every Freaky Dots' Center.
// The "Make missing sounds" and "Remake sounds" buttons write sound files and place their clips.
// The sounds expect exactly three circuits.

import { hold, Showable } from "canvas-recorder-lib";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { only } from "phil-lib/misc";
import { root } from "./console-support";
import { FreakyDots } from "./freaky-dots";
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
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { allEqual } from "./utility";

/**
 * Time after the last step, with nothing moving, so the instruments can ring out.
 * That's the "decay" or "release" tail of the last notes.
 */
const RINGDOWN_MS = 1_000;

function scratch53() {
  const circuits = dump({
    className: LazyStarCircuit,
    assertMin: 2,
  });
  const freakyDots = dump({ className: FreakyDots, assertMin: 1 });
  const toCommit = new ToCommit();

  // MARK: Term Groups

  /** The term groups, without any empty ones from an earlier run. */
  function deComma(termGroups: string) {
    return termGroups
      .split(",")
      .map((terms) => terms.trim())
      .filter((terms) => terms != "");
  }
  const pieces = circuits.map((circuit) =>
    deComma(circuit.termGroupsSchedule.at(0)),
  );
  const groupsEach = allEqual(pieces.map((groups) => groups.length));
  // Zipper them:  first, second, third, …, first, second, third, …
  // An empty group means "wait while the others move."
  circuits.forEach((circuit, index) => {
    const before = ",".repeat(index);
    const between = ",".repeat(circuits.length);
    const after = ",".repeat(circuits.length - 1 - index);
    toCommit.add(
      circuit.termGroupsSchedule,
      before + pieces[index].join(between) + after,
    );
  });

  // MARK: Step

  const stepCount = groupsEach * circuits.length;
  const stepSchedule = fitSchedule({
    maxStep: stepCount,
    endTime: root().duration,
    pauseAfterLast: { type: "ms", value: RINGDOWN_MS },
    defaultPauseBefore: 0,
  });
  circuits.forEach((circuit) => {
    toCommit.add(circuit.stepSchedule, stepSchedule);
  });

  // MARK: Freaky Dots

  /** The middle of each circuit's Fourier Rect.  only() asserts that the rectangle doesn't move. */
  const centers = circuits.map((circuit) => {
    const rect = only(circuit.fourierRectSchedule.schedule).value;
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
  // This assumes the circuits strictly alternate, in order, starting with circuits[0].
  // The dots jump when a step starts moving.  No easing:  moving the dots quickly just looks like noise.
  const centerSchedule = Array.from({ length: stepCount }, (_, step) => ({
    time: stepSchedule[step * 2].time,
    value: centers[step % circuits.length],
    easeAfter: hold,
  }));
  freakyDots.forEach((dots) => {
    toCommit.add(dots.centerSchedule, centerSchedule);
  });

  return toCommit.commit();
}

philDebug.scratch53 = scratch53;

// MARK: Sounds

// The first two are copied from scratch52.
async function scratch53Sounds(scene: Showable, force: boolean) {
  const [first, second, third] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  return [
    await fourierSounds(
      first,
      capped(
        byFrequency(
          [[1, onTurns(sample(SAMPLES.fingerCymbals))]],
          onTurns(sample(SAMPLES.bassDrum)),
        ),
      ),
      { chapter: scene, name: "Circuit 1", force },
    ),
    await fourierSounds(
      second,
      capped(byFrequency([[1, onTurns(sample(SAMPLES.gong))]], kit.woodblock)),
      {
        chapter: scene,
        name: "Circuit 2",
        force,
      },
    ),
    await fourierSounds(
      third,
      capped(
        byFrequency(
          [[1, onTurns(sample(SAMPLES.crashCymbal))]],
          onTurns(sample(SAMPLES.triangle)),
        ),
      ),
      { chapter: scene, name: "Circuit 3", force },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 53" }, scratch53Sounds);
