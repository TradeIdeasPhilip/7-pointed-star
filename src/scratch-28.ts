/**
 * Scratch 28 in the Shorts:  three Star Circuits that draw the same frequencies at the same time,
 * each one turning the same way as the others.
 *
 * On the console, with the chapter chosen in the Edit list:
 * ```
 * philDebug.scratch28();
 * ```
 * This file is the master for each Star Circuit's Circuit, Term Groups and Step, and the chapter's Min Duration.
 * Changes made to them in the GUI are overwritten.  Any chapter with three Star Circuits works.
 *
 * **In phase.**  A step sweeps its new term in along the curve, `t` from 0 to 1.
 * Where the sweep has reached, the new term points at `2π·f·t + phase`, so it turns `f` times during the step.
 * Three circuits with the same frequency turn at the same speed, but each points its own way:  its phase.
 * So in each shared step, each circuit starts a little sooner or later, until all three point the same way.
 * They sweep at the same speed, so they stay that way for the whole step.
 * The head start is less than one turn, `1/|f|` of the sweep, so less for the higher frequencies.
 * @module
 */

import {
  DurationAgnosticComponent,
  orderTerms,
  parseTermGroups,
  TimedKeyframe,
} from "canvas-recorder-lib";
import type { FourierTerm } from "canvas-recorder-lib/src/peano-fourier/fourier-shared";
import { philDebug } from "canvas-recorder-lib/src/utility";
import {
  assertClass,
  initializedArray,
  positiveModulo,
  sum,
  zip,
} from "phil-lib/misc";
import { coloredSource } from "./colored-fourier";
import { root, saveOutsideChanges } from "./console-support";
import { dump } from "./quick-and-dirty-support";
import { parseCircuit7 } from "./euler-circuits";
import { StarCircuit } from "./star-circuit";

// MARK: Settings

/** The whole chapter, in ms. */
const duration = 90_000;

/**
 * Each step is some work, then a pause, in these proportions.
 * A step that lines up its phases gets more work time, so the last one can start after the first.
 * The pause starts when all three are done.
 */
const work = 0.8;
const pause = 0.2;
/** The pause after the last shared step, in the same units.  In place of the two empty term groups. */
const pauseAfterShared = 2;

type Instructions = { notes?: string; circuit: string; termGroups: string };

// MARK: Phase

/**
 * The first term of each step.  It sets the step's speed, as in `getFrameRules()` in `colored-fourier.ts`.
 * @returns One for each term group.  `undefined` for an empty group.
 */
function firstTerms({ circuit, termGroups }: Instructions) {
  const parsed = parseCircuit7(circuit);
  if (typeof parsed == "string") {
    throw new Error(parsed);
  }
  const { terms } = coloredSource(parsed);
  const ordered = orderTerms(
    terms,
    parseTermGroups(termGroups, terms.length).groups,
  );
  return ordered.keyframes
    .slice(0, -1)
    .map((count, index): FourierTerm | undefined =>
      count < ordered.keyframes[index + 1] ? ordered.terms[count] : undefined,
    );
}

/**
 * The head start each circuit needs in one step, so their new terms point the same way.
 * @param terms Each circuit's first term in this step.
 * @returns For each circuit, a fraction of the step's work time.  The smallest is 0.
 * `undefined` unless every circuit adds the same frequency, and not 0.
 */
function headStarts(terms: readonly (FourierTerm | undefined)[]) {
  const frequency = terms[0]?.frequency;
  if (!frequency || terms.some((term) => term?.frequency !== frequency)) {
    return undefined;
  }
  /** One turn of the new term, in `t`. */
  const period = 1 / Math.abs(frequency);
  /** In `t`, give or take a whole turn:  `2π·f·ahead + phase` is 0 for every circuit. */
  const ahead = terms.map((term) =>
    positiveModulo(-term!.phase / (2 * Math.PI * frequency), period),
  );
  // The one after the biggest gap goes last, so they spread out as little as possible.
  const sorted = ahead.toSorted((a, b) => a - b);
  let last = sorted[0];
  let biggestGap = sorted[0] + period - sorted.at(-1)!;
  for (let index = 1; index < sorted.length; index++) {
    if (sorted[index] - sorted[index - 1] > biggestGap) {
      biggestGap = sorted[index] - sorted[index - 1];
      last = sorted[index];
    }
  }
  /** The sweep runs from `t = -r` to `1 + r`, with `r = 0.2 / |f|`, as in `getFrameRules()`. */
  const sweep = 1 + 0.4 / Math.abs(frequency);
  return ahead.map((value) => positiveModulo(value - last, period) / sweep);
}

// MARK: common()

function common(circuits: readonly Instructions[]) {
  // Find and check everything before changing anything.
  const scene = assertClass(root(), DurationAgnosticComponent);
  const starCircuits = dump({
    className: StarCircuit,
    assertMin: circuits.length,
    assertMax: circuits.length,
  });
  const firsts = circuits.map(firstTerms);
  const stepCount = firsts[0].length;
  if (firsts.some((terms) => terms.length != stepCount)) {
    throw new Error(
      `Different numbers of term groups:  ${firsts.map((terms) => terms.length).join(", ")}.`,
    );
  }
  const allHeadStarts = initializedArray(stepCount, (step) =>
    headStarts(firsts.map((terms) => terms[step])),
  );
  const firstUnshared = allHeadStarts.findIndex((starts) => !starts);
  /** How many steps share their frequencies.  They come first. */
  const sharedSteps = firstUnshared < 0 ? stepCount : firstUnshared;
  const pauseAfter = (step: number) =>
    step == sharedSteps - 1 ? pauseAfterShared : pause;
  /** How much longer than {@link work} each step's work takes, so the last can start after the first. */
  const spreads = allHeadStarts.map((starts) => Math.max(0, ...(starts ?? [])));

  /** ms for each unit of {@link work} and {@link pause}. */
  const unit =
    duration /
    sum(spreads.map((spread, step) => work * (1 + spread) + pauseAfter(step)));
  /** Whole ms, and the same for every circuit, so they sweep at exactly the same speed. */
  const workMs = Math.round(work * unit);
  const steps = circuits.map(() => new Array<TimedKeyframe<number>>());
  /** For the console:  each step's shared frequency, and when each circuit starts it. */
  const table = new Array<{ frequency?: number }>();
  let time = 0;
  spreads.forEach((spread, step) => {
    const starts = steps.map((keyframes, index) => {
      const headStart = allHeadStarts[step]?.[index] ?? 0;
      const last = keyframes.at(-1);
      // Never before the end of the last step, even by a rounding error.
      const start = Math.max(
        last?.time ?? 0,
        Math.round(time + (spread - headStart) * work * unit),
      );
      // With no pause, the last step's end is already this step's start.
      if (last?.time !== start) {
        keyframes.push({ time: start, value: step });
      }
      keyframes.push({ time: start + workMs, value: step + 1 });
      return start;
    });
    table.push({
      frequency: allHeadStarts[step] ? firsts[0][step]?.frequency : undefined,
      ...starts,
    });
    time += (work * (1 + spread) + pauseAfter(step)) * unit;
  });

  zip(circuits, starCircuits, steps).forEach(
    ([{ circuit, termGroups }, starCircuit, keyframes]) => {
      starCircuit.circuitSchedule.set(circuit);
      starCircuit.termGroupsSchedule.set(termGroups);
      starCircuit.stepSchedule.set(keyframes);
    },
  );
  scene.minDurationScalar.value = duration;
  if (!saveOutsideChanges()) {
    console.warn("Not saved:  the Visual Editor isn't open.");
  }
  console.log(
    `${sharedSteps} shared steps.  Each step is ${workMs} ms, plus up to ${Math.round(Math.max(...spreads) * workMs)} ms to line up the phases.`,
  );
  console.table(table);
  return table;
}

// MARK: scratch28()

/**
 * Set every Star Circuit's Circuit, Term Groups and Step, and the chapter's Min Duration.  Then save.
 * See the module's comment.
 *
 * Step has no easing.  Every circuit must sweep at the same steady speed, or their phases drift apart.
 * @returns Each step's frequency, if shared, and each circuit's start time in ms.  The same goes to the console.
 * @throws If the chosen chapter doesn't have exactly three Star Circuits.
 */
function scratch28() {
  /*
3 circuits, Same start:
  Group 2:  score 58%, 33 shared steps, Step 0 to 39.
    Shared frequencies:  4, 2, -1, -8, 5, 7, -6, 8, -4, 3, -7, 1, -9, -3, 6, -5, 9, -11, 10, -10, 11, -2, -13, 12, -14, 15, 14, -15, 13, -12, 25, -24, -16
    #469924 forward, 87% in sync
      Circuit:  0 1 2 0 3 6 5 0 6 1 4 6 2 5 3 4 2 3 1 5 4 0
      Term Groups:  2, 6, 0, 5, 11, 10, 21, 4, 3, 1, 20, 15, 14, 9, 7, 8, 18, 16, 17, 12, 13, 19, 25, 24, 29, 30, 28, 23, 22, 26, 27, 32, 31, , , 33-39, 40-99, 100-299, 300-1023
    #4128017 forward, 86% in sync
      Circuit:  0 1 3 2 4 1 6 0 2 1 5 2 6 3 5 4 6 5 0 3 4 0
      Term Groups:  0, 1, 2, 8, 4, 6, 9, 10, 15, 17, 3, 7, 16, 21, 5, 11, 22, 12, 13, 18, 14, 19, 20, 27, 25, 23, 26, 24, 29, 31, 30, 32, 28, , , 33-39, 40-99, 100-299, 300-1023
    #797317 forward, 86% in sync
      Circuit:  0 1 2 0 4 3 5 4 6 3 0 5 6 1 3 2 4 1 5 2 6 0
      Term Groups:  1, 0, 8, 6, 4, 9, 2, 14, 13, 15, 11, 12, 7, 5, 26, 18, 3, 19, 16, 17, 23, 10, 20, 21, 22, 25, 24, 31, 28, 29, 30, 27, 32, , , 33-39, 40-99, 100-299, 300-1023
*/
  /**
   * This came from /scripts/fourier-analysis.ts.
   * This time I copied the data by hand.
   * If we decide to do this again, we can change fourier-analysis.ts. to output json.
   *
   * The empty term groups are gone:  {@link pauseAfterShared} does their job.
   */
  const circuits: readonly Instructions[] = [
    {
      notes: "#469924 forward",
      circuit: "0 1 2 0 3 6 5 0 6 1 4 6 2 5 3 4 2 3 1 5 4 0",
      termGroups:
        "2, 6, 0, 5, 11, 10, 21, 4, 3, 1, 20, 15, 14, 9, 7, 8, 18, 16, 17, 12, 13, 19, 25, 24, 29, 30, 28, 23, 22, 26, 27, 32, 31, 33-39, 40-99, 100-299, 300-1023",
    },
    {
      notes: "#4128017 forward",
      circuit: "0 1 3 2 4 1 6 0 2 1 5 2 6 3 5 4 6 5 0 3 4 0",
      termGroups:
        "0, 1, 2, 8, 4, 6, 9, 10, 15, 17, 3, 7, 16, 21, 5, 11, 22, 12, 13, 18, 14, 19, 20, 27, 25, 23, 26, 24, 29, 31, 30, 32, 28, 33-39, 40-99, 100-299, 300-1023",
    },
    {
      notes: "#797317 forward",
      circuit: "0 1 2 0 4 3 5 4 6 3 0 5 6 1 3 2 4 1 5 2 6 0",
      termGroups:
        "1, 0, 8, 6, 4, 9, 2, 14, 13, 15, 11, 12, 7, 5, 26, 18, 3, 19, 16, 17, 23, 10, 20, 21, 22, 25, 24, 31, 28, 29, 30, 27, 32, 33-39, 40-99, 100-299, 300-1022",
    },
  ];
  return common(circuits);
}

philDebug.scratch28 = scratch28;

// MARK: scratch36()

/**
 * Scratch 36 in the Shorts:  the same as {@link scratch28}, with Group 3 of the same search.
 * Its sounds are `scratch36Sounds()` in `quick-and-dirty.ts`, with the other sound examples.
 * @throws If the chosen chapter doesn't have exactly three Star Circuits.
 */
function scratch36() {
  /*
  Group 3:  score 53%, 33 shared steps, Step 0 to 39.
    Shared frequencies:  -5, -7, -3, 7, 5, -2, -6, 4, -8, 6, 2, 9, 3, 8, -4, -1, -10, 1, 11, -9, 12, -11, 10, 13, -13, -12, -25, 14, 18, 16, -15, -14, 24
    #2458346 backward, 87% in sync
      Circuit:  0 3 6 4 5 3 1 6 2 0 5 2 3 4 0 6 5 1 4 2 1 0
      Term Groups:  9, 6, 0, 4, 5, 10, 2, 8, 1, 16, 3, 7, 12, 19, 14, 23, 15, 18, 11, 21, 13, 24, 17, 20, 25, 30, 22, 29, 32, 27, 26, 31, 28, , , 33-39, 40-99, 100-299, 300-1022
    #2308128 backward, 86% in sync
      Circuit:  0 4 2 0 3 6 2 5 6 4 1 3 4 5 0 6 1 5 3 2 1 0
      Term Groups:  0, 1, 8, 5, 2, 11, 9, 3, 26, 20, 14, 10, 7, 4, 12, 16, 18, 6, 22, 15, 19, 13, 17, 23, 27, 21, 25, 24, 29, 33, 30, 28, 32, , , 31 34-39, 40-99, 100-299, 300-1023
    #1127846 forward, 86% in sync
      Circuit:  0 1 2 0 5 3 1 5 6 2 3 6 1 4 0 6 4 5 2 4 3 0
      Term Groups:  1, 4, 5, 3, 7, 2, 16, 10, 12, 0, 21, 17, 14, 15, 8, 6, 9, 24, 11, 13, 18, 19, 22, 23, 20, 32, 31, 29, 25, 26, 27, 28, 30, , , 33-39, 40-99, 100-299, 300-1023
  */

  /** The empty term groups are gone:  {@link pauseAfterShared} does their job. */
  const circuits: readonly Instructions[] = [
    {
      notes: "#2458346 backward",
      circuit: "0 3 6 4 5 3 1 6 2 0 5 2 3 4 0 6 5 1 4 2 1 0",
      termGroups:
        "9, 6, 0, 4, 5, 10, 2, 8, 1, 16, 3, 7, 12, 19, 14, 23, 15, 18, 11, 21, 13, 24, 17, 20, 25, 30, 22, 29, 32, 27, 26, 31, 28, 33-39, 40-99, 100-299, 300-1022",
    },
    {
      notes: "#2308128 backward",
      circuit: "0 4 2 0 3 6 2 5 6 4 1 3 4 5 0 6 1 5 3 2 1 0",
      termGroups:
        "0, 1, 8, 5, 2, 11, 9, 3, 26, 20, 14, 10, 7, 4, 12, 16, 18, 6, 22, 15, 19, 13, 17, 23, 27, 21, 25, 24, 29, 33, 30, 28, 32, 31 34-39, 40-99, 100-299, 300-1023",
    },
    {
      notes: "#1127846 forward",
      circuit: "0 1 2 0 5 3 1 5 6 2 3 6 1 4 0 6 4 5 2 4 3 0",
      termGroups:
        "1, 4, 5, 3, 7, 2, 16, 10, 12, 0, 21, 17, 14, 15, 8, 6, 9, 24, 11, 13, 18, 19, 22, 23, 20, 32, 31, 29, 25, 26, 27, 28, 30, 33-39, 40-99, 100-299, 300-1023",
    },
  ];
  return common(circuits);
}

philDebug.scratch36 = scratch36;

// MARK: scratch31()

/**
 * Scratch 31 in the Shorts:  the same as {@link scratch28}, with four circuits.
 * @throws If the chosen chapter doesn't have exactly four Star Circuits.
 */
function scratch31() {
  /*
    4 circuits, Same start, same order:
      Group 1:  score 41%, 6 shared steps, Step 0 to 12.
        Shared frequencies:  -5, 6, -7, 4, 8, -6
        #2701275 forward, 51% in sync
          Circuit:  0 1 2 4 5 2 0 5 3 1 5 6 2 3 0 6 4 1 6 3 4 0
          Term Groups:  0, 1, 2, 3, 4, 5, 6-9, 10-19, 20-39, 40-99, 100-299, 300-1023
        #3483026 backward, 46% in sync
          Circuit:  0 4 6 1 3 5 6 3 0 5 4 2 0 6 2 3 4 1 5 2 1 0
          Term Groups:  0, 1, 2, 3, 4, 5, 6-9, 10-19, 20-39, 40-99, 100-299, 300-1023
        #2802103 backward, 46% in sync
          Circuit:  0 4 6 0 2 5 6 3 1 5 3 2 6 1 4 3 0 5 4 2 1 0
          Term Groups:  0, 1, 2, 3, 4, 5, 6-9, 10-19, 20-39, 40-99, 100-299, 300-1023
        #2870854 backward, 43% in sync
          Circuit:  0 4 3 2 6 0 3 5 1 4 5 2 0 5 6 1 3 6 4 2 1 0
          Term Groups:  0, 1, 2, 3, 4, 5, 6-9, 10-19, 20-39, 40-99, 100-299, 300-1023
  */
  const termGroups =
    "0, 1, 2, 3, 4, 5, 6-9, 10-19, 20-39, 40-99, 100-299, 300-1023";
  const circuits: readonly Instructions[] = [
    {
      notes: "#2701275 forward",
      circuit: "0 1 2 4 5 2 0 5 3 1 5 6 2 3 0 6 4 1 6 3 4 0",
      termGroups,
    },
    {
      notes: "#3483026 backward",
      circuit: "0 4 6 1 3 5 6 3 0 5 4 2 0 6 2 3 4 1 5 2 1 0",
      termGroups,
    },
    {
      notes: "#2802103 backward",
      circuit: "0 4 6 0 2 5 6 3 1 5 3 2 6 1 4 3 0 5 4 2 1 0",
      termGroups,
    },
    {
      notes: "#2870854 backward",
      circuit: "0 4 3 2 6 0 3 5 1 4 5 2 0 5 6 1 3 6 4 2 1 0",
      termGroups,
    },
  ];
  return common(circuits);
}

philDebug.scratch31 = scratch31;
