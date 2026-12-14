import {
  canvasRecorder,
  DurationAgnosticComponent,
  parseTermGroups,
} from "canvas-recorder-lib";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { root, saveOutsideChanges } from "./console-support";
import { assertClass } from "phil-lib/misc";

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
