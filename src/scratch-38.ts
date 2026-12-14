import {
  canvasRecorder,
  DurationAgnosticComponent,
  NumberScheduleInfo,
  parseTermGroups,
  TimedKeyframe,
} from "canvas-recorder-lib";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { Change, commit, dump } from "./quick-and-dirty-support";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { root, saveOutsideChanges } from "./console-support";
import { assertClass } from "phil-lib/misc";

// MARK: Commit

type Schedule<T> = {
  readonly description: string;
  readonly type: string;
  readonly schedule: TimedKeyframe<T>[];
};

/**
 * A wrapper around commit().
 *
 * This makes things more type safe.
 * And that helps the code suggestions.
 */
class ToCommit {
  #changes: Change[] = [];
  add<T>(
    schedule: Schedule<T>,
    overwriteWith: T | readonly TimedKeyframe<T>[],
  ) {
    if (!(overwriteWith instanceof Array)) {
      overwriteWith = [{ time: 0, value: overwriteWith }];
    }
    this.#changes.push({ schedule, keyframes: overwriteWith });
    return this;
  }
  commit() {
    commit(...this.#changes);
  }
}

// MARK: fitSchedule()

type FixedRequest =
  | { type: "ms"; value: number }
  | { type: "remainder"; value: number };
type SimpleRequest = number | FixedRequest;

function fixRequest(input: SimpleRequest): FixedRequest {
  if (typeof input === "number") {
    return { type: "remainder", value: input };
  } else {
    return input;
  }
}

type FitScheduleInputs = {
  /**
   * Defaults to 0.
   */
  readonly startTime?: number;
  /**
   * If you provide an object with a duration, then its duration is used.
   */
  readonly endTime: number | { readonly duration: number };
  /**
   * This will count from 0 to maxStep.
   * There will be a total of maxStep transitions.
   */
  readonly maxStep: number;
  /**
   * Request a specific time to pause before each step begins.
   * Defaults to [0], to say no time before the first item and use the default for all other items.
   */
  readonly pauseBefore?: readonly (SimpleRequest | undefined)[];
  /**
   * Used for values of {@link pauseBefore} which are empty or `undefined`.
   * Defaults to 0.1.
   */
  readonly defaultPauseBefore?: SimpleRequest;
  /**
   * How long to pause after the last step.
   * Defaults to 0.
   */
  readonly pauseAfterLast?: SimpleRequest;
  /**
   * How long each transition should be.
   * Defaults to [].
   */
  readonly showTime?: (SimpleRequest | undefined)[];
  /**
   * Defaults to 0.9
   */
  readonly defaultShowTime?: SimpleRequest;
};

/**
 * This contains the computations from Rescheduler.
 *
 * That class knew a lot of things about a lot of things.
 * It was easy to use at the console.
 * This does not directly modify anything.
 * It returns a value that you are expected to commit().
 */
function fitSchedule(inputs: FitScheduleInputs) {
  const stepCount: number = inputs.maxStep;
  const startTime: number = inputs.startTime ?? 0;
  const endTime: number =
    typeof inputs.endTime == "number"
      ? inputs.endTime
      : inputs.endTime.duration;
  const duration = endTime - startTime;
  const pauseBefore = inputs.pauseBefore ?? [0];
  const defaultPauseBefore = inputs.defaultPauseBefore ?? 0.1;
  const showTime = inputs.showTime ?? [];
  const defaultShowTime: SimpleRequest = inputs.defaultShowTime ?? 0.9;
  const pauseAfterLast: SimpleRequest = inputs.pauseAfterLast ?? 0;
  let msRequested = 0;
  let remainderRequested = 0;
  function add(additional: SimpleRequest) {
    additional = fixRequest(additional);
    if (!(isFinite(additional.value) && additional.value >= 0)) {
      console.error(additional);
      throw new Error(`invalid value`);
    }
    if (additional.type == "ms") {
      msRequested += additional.value;
    } else {
      remainderRequested += additional.value;
    }
  }
  for (let step = 0; step < stepCount; step++) {
    add(pauseBefore[step] ?? defaultPauseBefore);
    add(showTime[step] ?? defaultShowTime);
  }
  add(fixRequest(pauseAfterLast));
  const totalRemainder = duration - msRequested;
  if (totalRemainder < 0) {
    throw new Error("wtf");
  }
  const msPer = totalRemainder / remainderRequested;
  let time = startTime;
  function advance(by: SimpleRequest) {
    by = fixRequest(by);
    const ms = by.type == "ms" ? by.value : by.value * msPer;
    time += ms;
  }
  const result = new Array<TimedKeyframe<number>>();
  for (let step = 0; step < stepCount; step++) {
    advance(pauseBefore[step] ?? defaultPauseBefore);
    result.push({ time, value: step });
    advance(showTime[step] ?? defaultShowTime);
    result.push({ time, value: step + 1 });
  }
  return result;
}

// MARK: scratch38

/**
 * An assembly line.
 * 
 * Several components all showing the same thing.
 * But each is running a little ahead of the next.
 * So you see the whole transition all at once.
 * 
 * This starts and ends at identical spots.
 * So you can let it run in a loop.
 */
function scratch38() {
  const starCircuits = dump({ className: LazyStarCircuit });
  const pageWidth = canvasRecorder.width;
  const pageHeight = canvasRecorder.height;
  const paddingBetween = 1;
  const paddingEdge = paddingBetween / 2;
  const reserveCount = 1;
  const liveCount = starCircuits.length - reserveCount;
  if (liveCount < 1) {
    throw new Error(`liveCount = ${liveCount} < 1!`);
  }
  const verticalPeriod = pageHeight / liveCount;
  const height = verticalPeriod - paddingBetween;
  if (height <= 0) {
    throw new Error(`height = ${height} <= 0`);
  }
  if (height + paddingEdge > pageWidth) {
    throw new Error(
      `height (${height}) + paddingEdge (${paddingEdge}) > pageWidth (${pageWidth})`,
    );
  }
  const width = height;
  const horizontalPeriod =
    (pageWidth - paddingBetween - width) / (liveCount - 1);
  const slideStartTime = 5000;
  const slideEndTime = 7000;
  const fullDuration = 60_000;
  const delayBetweenAdjacentComponents = fullDuration / liveCount;
  const toCommit = new ToCommit();
  function getStepCount(star: LazyStarCircuit) {
    // TODO I've copied this function way too many times.
    // It should be somewhere where is can be reused.
    const termGroups = star.termGroupsSchedule.schedule.at(-1)?.value ?? "";
    return parseTermGroups(termGroups).groups.length;
  }
  const stepCount = getStepCount(starCircuits[0]);
  starCircuits.forEach((starCircuit, index) => {
    {
      const top = paddingEdge + index * verticalPeriod;
      const left = paddingEdge + index * horizontalPeriod;
      toCommit.add(starCircuit.fourierRectSchedule, [
        {
          time: slideStartTime,
          value: {
            x: left,
            y: top,
            width,
            height,
          },
        },
        {
          time: slideEndTime,
          value: {
            x: left - horizontalPeriod,
            y: top - verticalPeriod,
            width,
            height,
          },
        },
      ]);
    }
    {
      /**
       * The first component should end at slideEndTime.
       */
      const startTime =
        index * delayBetweenAdjacentComponents - fullDuration + slideEndTime;
      const schedule = fitSchedule({
        startTime,
        endTime: startTime + fullDuration,
        maxStep: stepCount,
        pauseAfterLast: { type: "ms", value: slideEndTime - slideStartTime },
      });
      toCommit.add(starCircuit.stepSchedule, schedule);
    }
    if (index != 0) {
      toCommit.add(
        starCircuit.circuitSchedule,
        starCircuits[0].circuitSchedule.schedule,
      );
      toCommit.add(
        starCircuit.termGroupsSchedule,
        starCircuits[0].termGroupsSchedule.schedule,
      );
    }
    // Note that this does not immediately update the GUI.
    // I suspect the problem is that commit() only notifies the GUI if it directly changed something.
    starCircuit.userEditableDescription = `Star #${index + 1}`;
  });
  toCommit.commit();
  // Note:  This does not immediately update the GUI.
  // I thought that the `value` property was a setter method which calls the right notification functions.
  assertClass(root(), DurationAgnosticComponent).minDurationScalar.value =
    delayBetweenAdjacentComponents;
  // Because of the cases I noted above.
  saveOutsideChanges();
}
philDebug.scratch38 = scratch38;
