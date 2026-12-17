import { root } from "./console-support";
import { groupCount } from "./fourier-panel";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { zipper } from "canvas-recorder-lib/src/zipper";
import { BinarySearcher } from "canvas-recorder-lib/src/binary-search";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { StarCircuit } from "./star-circuit";

function allEqual<T>(items: readonly T[]) {
  if (items.length == 0) {
    throw new Error("wtf");
  }
  const result = items[0];
  items.forEach((value) => {
    if (value !== result) {
      throw new Error("wtf");
    }
  });
  return result;
}

// "Terms → console" button then use the context menu to save the result to a global variable.
// Create temp2 to preserve the rank after filtering.
// The rank is what's used in the GUI to select a term.
// temp2 = temp1.map((x,rank) => ({...x,rank}))
// I started searching from the smallest term in groups of 20.
// Most of these were too wild for the component to draw them properly.
// We can get away with a lot in some explosions, but these are supposed to be symmetric, so the glitches are obvious.
// temp2.filter(x => (x.frequency+1)%5 == 0).reverse().slice(160, 180).map(x=>x.rank).join()
// This was the first group that looked good.
// temp2.filter(x => (x.frequency+1)%5 == 0).reverse().slice(180, 200).map(x=>x.rank).join()
// I removed the upper bound to grab some additional terms with even higher amplitudes.
// This is the final list that I used.
// temp2.filter(x => (x.frequency+1)%5 == 0).reverse().slice(180).map(x=>x.rank).join()

/**
 * This is like a call to Rescheduler.schedule().
 * I sped up 4 frames, and the pause after each of them.
 * I call this on both of the circuits.
 * And I check that they both required the same number of steps.
 */
function adjustTimes() {
  const components = dump({ className: StarCircuit });
  function getTimes() {
    const rootComponent = root();
    const endTime = rootComponent.duration;
    const maxStep = allEqual(
      components.map((component) => groupCount(component)),
    );
    const defaultPauseBefore = 0.25;
    const smallerPauseBefore = defaultPauseBefore / 2;
    const pauseBefore = new Array<number>();
    pauseBefore[0] = 0;
    pauseBefore[26] = smallerPauseBefore;
    pauseBefore[27] = smallerPauseBefore;
    pauseBefore[28] = smallerPauseBefore;
    pauseBefore[29] = smallerPauseBefore;
    const defaultShowTime = 0.75;
    const smallerShowTime = defaultShowTime / 2;
    const showTime = new Array<number>();
    showTime[25] = smallerShowTime;
    showTime[26] = smallerShowTime;
    showTime[27] = smallerShowTime;
    showTime[28] = smallerShowTime;
    const times = fitSchedule({
      endTime,
      maxStep,
      defaultPauseBefore,
      defaultShowTime,
      pauseBefore,
      showTime,
    });
    return times;
  }
  const times = getTimes();
  const toCommit = new ToCommit();
  components.forEach((component) => {
    const schedule = component.stepSchedule;
    const newValues = zipper([schedule.schedule, times])
      .map(([{ value }, keyframe]) => ({ ...keyframe, value }))
      .toArray();
    toCommit.add(schedule, newValues);
  });
  toCommit.commit();
}

/**
 * I manually adjusted the zoom schedule so its keyframes would line up with keyframes from the step schedule.
 * That caused problems when I change the step schedule's timing.
 * (See {@link adjustTimes}())
 *
 * This function assumes that every time in zoom keyframe will also be a time in a step keyframe.
 * If we can't find an exact match (which happens when you update from the GUI) we assume it's round-off error and look for the closest match.
 *
 * This function records the index in the step schedule corresponding to each index in the zoom schedule.
 * Call this first.
 * Then make changes to the step schedule's times.
 * Then call {@link restoreIndices}() to copy the new times from the step schedule back to the zoom schedule.
 * @returns Results, status and internals.
 * Aimed at the console.
 */
function saveIndices() {
  const [circuit] = dump({ className: StarCircuit, assertMin: 1 });
  const knownTimes = new BinarySearcher(
    circuit.stepSchedule.schedule.map(({ time }, index) => ({ time, index })),
    ({ time }) => time,
  );
  const errors = new Array<number>();
  const indices = new Array<number>();
  circuit.zoomSchedule.schedule.forEach((zoomKeyframe, index) => {
    let bestIndex: number;
    const indexBefore = knownTimes.lastBeforeOrMatch(zoomKeyframe.time);
    const indexAfter = indexBefore + 1;
    if (indexBefore === -1) {
      if (indexAfter === knownTimes.array.length) {
        throw new Error("neither is valid");
      } else {
        // Nothing before so look at the beginning.
        bestIndex = indexAfter;
      }
    } else {
      if (indexAfter === knownTimes.array.length) {
        // Nothing after so look at the end.
        bestIndex = indexBefore;
      } else {
        // Both are possible, check which is best.
        const firstError = Math.abs(
          knownTimes.array[indexBefore].time - zoomKeyframe.time,
        );
        const secondError = Math.abs(
          knownTimes.array[indexAfter].time - zoomKeyframe.time,
        );
        bestIndex = firstError < secondError ? indexBefore : indexAfter;
      }
    }
    errors.push(knownTimes.array[bestIndex].time - zoomKeyframe.time);
    indices.push(bestIndex);
  });
  return { errors, knownTimes, indices };
}

/**
 * From a recent call to {@link saveIndices}.
 * Manually copied from the console back to here.
 */
const savedIndices = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17, 18, 21, 22, 25, 26, 29, 30,
  31, 32, 33, 34, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 51,
];

/**
 * See {@link savedIndices}
 */
function restoreIndices() {
  const [circuit] = dump({ className: StarCircuit, assertMin: 1 });
  const stepSchedule = circuit.stepSchedule.schedule;
  const zoomSchedule = circuit.zoomSchedule;
  const newZoomSchedule = zipper([zoomSchedule.schedule, savedIndices])
    .map(([originalKeyframe, stepScheduleIndex]) => {
      const time = stepSchedule[stepScheduleIndex].time;
      return { ...originalKeyframe, time };
    })
    .toArray();
  const toCommit = new ToCommit();
  toCommit.add(zoomSchedule, newZoomSchedule);
  toCommit.commit();
}

philDebug.scratch43 = { adjustTimes, saveIndices, restoreIndices };
