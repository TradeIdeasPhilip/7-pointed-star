/**
 * `philDebug.scratch33()`, for Scratch 33 in the Shorts, and Scratch 37, a copy of it:  Lazy Star Circuits that take turns.
 * Moved here from `quick-and-dirty.ts` (2026-12-13), after it built its second Short.
 * @module
 */

import {
  displayName,
  DurationAgnosticComponent,
  type TimedKeyframe,
} from "canvas-recorder-lib";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { sum } from "phil-lib/misc";
import { groupCount } from "./fourier-panel";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { change, commit, dump } from "./quick-and-dirty-support";

// MARK: scratch33()

/**
 * Two or more LazyStarCircuit components, taking turns.
 * First the top circuit makes its first step.
 * As soon as it stops, the second one makes its first step, and so on down the list.
 * Then the top one makes its second step, and so on until every circuit is done.
 * A circuit with fewer term groups drops out when it runs out, and the others close the gap.
 *
 * This function rebuilds the following schedules of each LazyStarCircuit component, from nothing:
 * * stepSchedule, from the number of groups in Term Groups (its last keyframe)
 * * thinStarColorSchedule
 * * fatStarColorSchedule
 * * circleColorSchedule
 *
 * And the root element's duration is also set by this function.
 * Every schedule goes through `commit()`, so a problem changes nothing.
 *
 * This was also used to build scratch 37.  Its sounds are `scratch37Sounds()` in `quick-and-dirty.ts`.
 * Preconditions, still:
 * * Set each circuit by hand, and its Term Groups.
 * * The order is the order `dump()` finds them in, the Edit list's order.
 * Fill Color is still by hand:  I set it to red, green and blue, then the alpha of each to 33 in the Visual Editor.
 */
function scratch33() {
  /**
   * The Visual Editor's root component.
   *
   * I'm not calling root() because that does not know the type.
   */
  const root = dump({
    className: DurationAgnosticComponent,
    level: 0,
    assertMin: 1,
    assertMax: 1,
  })[0];
  const lazyStars = dump({ className: LazyStarCircuit, assertMin: 2 });
  /** How many steps each circuit takes, from its Term Groups. */
  const stepCounts = lazyStars.map((star) => groupCount(star));
  const empty = stepCounts.flatMap((count, index) =>
    count == 0 ? [displayName(lazyStars[index])] : [],
  );
  if (empty.length > 0) {
    throw new Error(`No term groups:  ${empty.join(", ")}`);
  }
  /**
   * I chose this exact number because I originally was making the entire
   * schedule by hand and this worked well with all round numbers.
   */
  const duration = 84_000;
  const steps = lazyStars.map((star) => ({
    keyframes: new Array<TimedKeyframe<number>>(),
    schedule: star.stepSchedule,
  }));
  const totalStepCount = sum(stepCounts);
  let totalStepsTaken = 0;
  for (let i = 0; i < Math.max(...stepCounts); i++) {
    steps.forEach((step, index) => {
      if (i >= stepCounts[index]) {
        return;
      }
      const startTime = duration * (totalStepsTaken / totalStepCount);
      totalStepsTaken++;
      const endTime = duration * (totalStepsTaken / totalStepCount);
      const last = step.keyframes.at(-1);
      if (!(last && last.time == startTime && last.value == i)) {
        // Unless this circuit just finished the step before, with no one in between.
        step.keyframes.push({ time: startTime, value: i });
      }
      step.keyframes.push({ time: endTime, value: i + 1 });
    });
  }
  const colors = lazyStars.flatMap((star) => [
    change(star.thinStarColorSchedule, myRainbow.red),
    change(star.fatStarColorSchedule, myRainbow.green),
    change(star.circleColorSchedule, myRainbow.cssBlue),
  ]);
  // commit() checks everything, then changes everything, or throws and changes nothing.
  // The duration isn't a schedule, so it changes after:  if commit() throws, nothing has changed.
  commit(...steps, ...colors);
  // A setter that tells the chapter, which updates the timeline and the next save.
  // The editor saves 5 s after the last change, so this and commit() are one undo step.
  root.minDurationScalar.value = duration;
}
philDebug.scratch33 = scratch33;
