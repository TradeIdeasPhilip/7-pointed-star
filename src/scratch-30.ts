/**
 * Scratch 30 in the Shorts:  two Star Circuits whose new terms turn together, even when their frequencies differ.
 *
 * On the console, with the chapter chosen in the Edit list:
 * ```
 * philDebug.scratch30();
 * ```
 * This rewrites both Star Circuits' Step, and nothing else.
 * Circuit and Term Groups are the GUI's, read again on each run (their values at 0 ms).
 *
 * **Together.**  A step where each circuit adds one term, both turning the same way:
 * the term with the frequency farther from 0 takes the whole step.  The other runs faster, starting later and ending sooner,
 * so the two new terms turn at the same speed, pointing the same way.  The same frequency:  the same speed, and one starts later, as in Scratch 28.
 * Any other step:  both start and end together.
 *
 * A step turns its new term `|f| + 0.4` times, not `|f|`:  the sweep runs from `t = -r` to `1 + r`, with `r = 0.2 / |f|` (`getFrameRules()`).
 * So with frequencies 2 and 3, the 2 runs 2.4 / 3.4 of the step, about 71%, not 2/3.
 * @module
 */

import {
  interpolateColor,
  orderTerms,
  parseTermGroups,
  TimedKeyframe,
} from "canvas-recorder-lib";
import type { FourierTerm } from "canvas-recorder-lib/src/peano-fourier/fourier-shared";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { initializedArray, positiveModulo, sum, zip } from "phil-lib/misc";
import { saveOutsideChanges } from "./console-support";
import { dump } from "./quick-and-dirty-support";
import { StarCircuit } from "./star-circuit";

// MARK: Settings

/** The whole chapter, in ms.  Only for timing the steps:  this doesn't change the chapter's Min Duration. */
const duration = 90_000;
/** Each step is some work, then a pause, in these proportions. */
const work = 0.8;
const pause = 0.2;
/** After the last step, in the same units. */
const pauseAtEnd = 0.2;
/** Fill Color, as an alpha from 0 to 100 on the Circle Color.  Most of the time. */
const fillAlpha = 25;
/** Fill Color while this circuit waits and the other one moves. */
const waitingAlpha = 50;

/**
 * Add alpha to the base color to make it more transparent.
 *
 * If baseColor is already partially transparent, this will make it more transparent.
 * @param baseColor Mix this with transparent.
 * @param alpha 0 - 100 (to match the way it's written in css and our dialog boxes)
 * 0 means to return transparent.
 * 100 means to return the baseColor.
 * @returns the new color
 */
function addAlpha(baseColor: string, alpha: number) {
  return interpolateColor(alpha / 100, "transparent", baseColor);
}

// MARK: Timing

/** When a circuit runs its part of a step, as fractions of the step's work time. */
type Timing = { readonly start: number; readonly length: number };
const together: Timing = { start: 0, length: 1 };

/** A term, and its number in Term Groups:  its place in the source's list, biggest amplitude first. */
type RankedTerm = FourierTerm & { readonly rank: number };

/** Each term group's terms, in the order Step adds them. */
function termGroups(starCircuit: StarCircuit) {
  const terms = starCircuit.fourierTermsAt(0);
  if (typeof terms == "string") {
    throw new Error(terms);
  }
  const { terms: ordered, keyframes } = orderTerms(
    terms,
    parseTermGroups(starCircuit.termGroupsSchedule.at(0), terms.length).groups,
  );
  // orderTerms() returns the same objects, only reordered, so indexOf() finds each one's rank.
  return initializedArray(keyframes.length - 1, (index) =>
    ordered
      .slice(keyframes[index], keyframes[index + 1])
      .map((term): RankedTerm => ({ ...term, rank: terms.indexOf(term) })),
  );
}

/**
 * When each circuit runs in one step.
 * @param groups Each circuit's terms in this step, or `undefined` when it has no such step.
 * @param table For the console.  Gets a row, starting with the step, when both add one term.
 * Its last column, skip, is there only for a step that keeps the normal timing:
 * "😀" for step 0, which is never changed:  only a circle, where turning together did little and was a bit distracting.
 * "0" for a frequency or an amplitude of 0, "+/-" for terms turning opposite ways.
 */
function stepTimings(
  step: number,
  groups: readonly (readonly RankedTerm[] | undefined)[],
  table: object[],
): (Timing | undefined)[] {
  const normal = groups.map((group) => (group ? together : undefined));
  if (!groups.every((group) => group?.length == 1)) {
    return normal;
  }
  const [a, b] = groups.map((group) => group![0]);
  const row = {
    step,
    "rank 1": a.rank,
    "frequency 1": a.frequency,
    "amplitude 1": Number(a.amplitude.toPrecision(3)),
    "rank 2": b.rank,
    "frequency 2": b.frequency,
    "amplitude 2": Number(b.amplitude.toPrecision(3)),
  };
  const skip =
    step == 0
      ? "😀"
      : [a.amplitude, b.amplitude, a.frequency, b.frequency].includes(0)
        ? "0"
        : a.frequency * b.frequency < 0
          ? "+/-"
          : undefined;
  // No skip property at all, so the console shows a blank cell, not "undefined".
  table.push(skip ? { ...row, skip } : row);
  if (skip) {
    return normal;
  }

  const aIsFast = Math.abs(a.frequency) >= Math.abs(b.frequency);
  const [fast, slow] = aIsFast ? [a, b] : [b, a];
  /** How many times each term turns during its step. */
  const turns = (term: FourierTerm) => Math.abs(term.frequency) + 0.4;
  /** The fast term's speed, in radians per work time, with its sign. */
  const speed = 2 * Math.PI * Math.sign(fast.frequency) * turns(fast);
  /** One turn, in work time. */
  const period = 1 / turns(fast);
  /** When slow starts minus when fast starts, give or take a period, to point the same way. */
  const offset = positiveModulo((slow.phase - fast.phase) / speed, period);
  let fastTiming: Timing;
  let slowTiming: Timing;
  if (fast.frequency == slow.frequency) {
    // The same speed.  The one behind starts later, by less than half a turn.  The step gets that much longer.
    const lead = offset > period / 2 ? offset - period : offset;
    fastTiming = { start: Math.max(0, -lead), length: 1 };
    slowTiming = { start: Math.max(0, lead), length: 1 };
  } else {
    // Slow runs faster, centered in the step, then moved to the nearest start that's in phase.
    // Their turns differ by at least 1, so the room left over is at least a period, and that start is inside the step.
    const length = turns(slow) / turns(fast);
    const start =
      offset + period * Math.round(((1 - length) / 2 - offset) / period);
    fastTiming = together;
    slowTiming = { start, length };
  }
  return aIsFast ? [fastTiming, slowTiming] : [slowTiming, fastTiming];
}

// MARK: scratch30()

/**
 * Set both Star Circuits' Step, then save.  See the module's comment.
 *
 * Step has no easing:  the in-phase timing assumes each sweep runs at a steady speed.
 * @returns Each circuit's new Step keyframes.
 * @throws If the chosen chapter doesn't have exactly two Star Circuits, or a Circuit doesn't parse.
 */
function scratch30() {
  const starCircuits = dump({
    className: StarCircuit,
    assertMin: 2,
    assertMax: 2,
  });
  const allGroups = starCircuits.map(termGroups);
  const counts = allGroups.map((groups) => groups.length);
  const stepCount = Math.max(...counts);
  if (counts[0] != counts[1]) {
    console.warn(
      `Steps:  ${counts.join(" and ")}.  The one with fewer ends sooner.`,
    );
  }
  const table: { step: number; skip?: string }[] = [];
  const plan = initializedArray(stepCount, (step) =>
    stepTimings(
      step,
      allGroups.map((groups) => groups[step]),
      table,
    ),
  );
  /** Each step's work time, in units of {@link work}.  More than 1 when one circuit starts later. */
  const spans = plan.map((timings) =>
    Math.max(
      ...timings.map((timing) => (timing ? timing.start + timing.length : 0)),
    ),
  );
  const pauseAfter = (step: number) =>
    step == stepCount - 1 ? pauseAtEnd : pause;
  /** ms for each unit of {@link work} and {@link pause}. */
  const unit =
    duration / sum(spans.map((span, step) => work * span + pauseAfter(step)));

  const steps = starCircuits.map(() => new Array<TimedKeyframe<number>>());
  let time = 0;
  plan.forEach((timings, step) => {
    zip(timings, steps).forEach(([timing, keyframes]) => {
      if (!timing) {
        return;
      }
      const last = keyframes.at(-1);
      // Never before the end of the last step, even by a rounding error.
      const start = Math.max(
        last?.time ?? 0,
        Math.round(time + timing.start * work * unit),
      );
      // With no pause, the last step's end is already this step's start.
      if (last?.time !== start) {
        keyframes.push({ time: start, value: step });
      }
      keyframes.push({
        time: Math.round(time + (timing.start + timing.length) * work * unit),
        value: step + 1,
      });
    });
    time += (work * spans[step] + pauseAfter(step)) * unit;
  });

  zip(starCircuits, steps).forEach(([starCircuit, keyframes]) =>
    starCircuit.stepSchedule.set(keyframes),
  );

  // MARK: Fill Color
  // Note:  When I originally did this for scratch30, the colors became more
  // opaque when each one was running.
  // I've changed this starting with scratch 34.
  // Now a circuit only flashes when it is paused but its partner is moving.

  /** Every Step keyframe time, from both.  Between two of these, each Step is one straight line:  moving the whole time, or still. */
  const times = [...new Set(steps.flat().map(({ time }) => time))].sort(
    (a, b) => a - b,
  );
  /** `moving[circuit][i]`:  does that circuit's Step change between `times[i]` and `times[i + 1]`? */
  const moving = starCircuits.map(({ stepSchedule }) =>
    times
      .slice(0, -1)
      .map((time, i) => stepSchedule.at(time) != stepSchedule.at(times[i + 1])),
  );
  starCircuits.forEach((starCircuit, index) => {
    const baseColor = starCircuit.circleColorSchedule.at(0);
    const newSchedule: TimedKeyframe<string>[] = [];
    times.forEach((time, i) => {
      // Waiting:  this one is still while the other one moves.  Nothing moves after the last time.
      const waiting =
        moving[index][i] === false &&
        moving.some((other, otherIndex) => otherIndex != index && other[i]);
      const value = addAlpha(baseColor, waiting ? waitingAlpha : fillAlpha);
      // A keyframe only where the color changes.
      if (newSchedule.at(-1)?.value !== value) {
        newSchedule.push({ time, value, easeAfter: (t) => (t < 1 ? 0 : 1) });
      }
    });
    // Do this at the end just in case of an exception.
    // I'd hate to set the schedule to the empty list, which would cause problems later.
    // This is a simple transaction, an all or nothing change.
    starCircuit.fillColorSchedule.schedule.splice(
      0,
      Number.MAX_SAFE_INTEGER,
      ...newSchedule,
    );
  });

  if (!saveOutsideChanges()) {
    console.warn("Not saved:  the Visual Editor isn't open.");
  }
  console.table(table);
  console.log(
    `${stepCount} steps.  Each is ${Math.round(work * unit)} ms of work, plus ${Math.round(pause * unit)} ms of pause.`,
  );
  return steps;
}

philDebug.scratch30 = scratch30;
