// Scratch 52:  two Lazy Star Circuits take turns, one term group each, with Freaky Dots centered on whichever is moving.
//
// Run philDebug.scratch52() with the chapter chosen in the Edit list.
//
// Reads:
//   * root().duration
//   * Two Lazy Star Circuits, in dump() order:  Term Groups and Fourier Rect.  The second has one more group than the first.
//   * At least one Freaky Dots.
// Overwrites:
//   * Both circuits' Term Groups (safe to run again) and Step.
//   * Every Freaky Dots' Center.
// The "Make missing sounds" and "Remake sounds" buttons write sound files and place their clips.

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

/**
 * Time after the last step, with nothing moving, so the instruments can ring out.
 * That's the "decay" or "release" tail of the last notes.
 */
const RINGDOWN_MS = 1_000;

function scratch52() {
  const circuits = dump({
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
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
  const [shorter, longer] = circuits.map((circuit) =>
    deComma(circuit.termGroupsSchedule.at(0)),
  );
  if (longer.length != shorter.length + 1) {
    throw new Error("wtf");
  }
  // Zipper them:  longer, shorter, longer, shorter, … longer.
  // An empty group means "wait while the other one moves."
  const longerTermGroups = longer.join(",,");
  const shorterTermGroups = "," + shorter.join(",,") + ",";
  toCommit.add(circuits[0].termGroupsSchedule, shorterTermGroups);
  toCommit.add(circuits[1].termGroupsSchedule, longerTermGroups);

  // MARK: Step

  const stepCount = shorter.length + longer.length;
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
  // This assumes the circuits strictly alternate, starting with the longer one, circuits[1].
  // The dots jump when a step starts moving.  No easing:  moving the dots quickly just looks like noise.
  const centerSchedule = Array.from({ length: stepCount }, (_, step) => ({
    time: stepSchedule[step * 2].time,
    value: centers[step % 2 == 0 ? 1 : 0],
    easeAfter: hold,
  }));
  freakyDots.forEach((dots) => {
    toCommit.add(dots.centerSchedule, centerSchedule);
  });

  return toCommit.commit();
}

philDebug.scratch52 = scratch52;

// MARK: Sounds

// Copied from scratch51, without the drums.
async function scratch52Sounds(scene: Showable, force: boolean) {
  const [first, second] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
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
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 52" }, scratch52Sounds);
