import { parseTermGroups, TimedKeyframe } from "canvas-recorder-lib";
import { root } from "./console-support";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { initializedArray } from "phil-lib/misc";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { HalftoneShadowComponent } from "canvas-recorder-lib/src/slide-components/halftone-shadow";
import { zipper } from "canvas-recorder-lib/src/zipper";
import { allEqual } from "./utility";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { philDebug } from "canvas-recorder-lib/src/utility";

function makeColorSchedules(settings: {
  keyframeDuration?: number;
  count?: number;
  duration?: number;
  colors?: readonly string[];
}) {
  const keyframeDuration = settings.keyframeDuration ?? 3500 / 3;
  const count = settings.count ?? 1;
  const duration = settings.duration ?? root().duration;
  const colors: readonly string[] = settings.colors ?? myRainbow;
  const result: TimedKeyframe<string>[][] = initializedArray(
    count,
    (i): TimedKeyframe<string>[] => {
      const phaseOffset = i / count;
      const result: TimedKeyframe<string>[] = [];
      /**
       * Initially 0 or less.
       */
      let time = -phaseOffset * keyframeDuration * colors.length;
      let colorIndex = 0;
      do {
        result.push({ time, value: colors[colorIndex] });
        colorIndex = (colorIndex + 1) % colors.length;
        time += keyframeDuration;
      } while (time <= duration);
      return result;
    },
  );
  return result;
}

function scratch46() {
  const rootComponent = root();
  const duration = rootComponent.duration;
  const shadows = dump({
    className: HalftoneShadowComponent,
    assertMin: 2,
    assertMax: 2,
  });
  const colorSchedules = makeColorSchedules({
    count: shadows.length,
    duration,
    keyframeDuration: 750,
    colors: myRainbow.filter(
      (color) =>
        color != myRainbow.myBlue &&
        color != myRainbow.cssBlue &&
        color != myRainbow.violet,
    ),
  });
  const toCommit = new ToCommit();
  zipper([shadows, colorSchedules]).forEach(([component, newSchedule]) => {
    toCommit.add(component.dotColorSchedule, newSchedule);
  });
  const starComponents = dump({
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
  });
  const maxStep = allEqual(
    starComponents.map(
      (component) =>
        parseTermGroups(component.termGroupsSchedule.at(0)).groups.length,
    ),
  );
  const stepSchedule = fitSchedule({ endTime: duration, maxStep });
  starComponents.forEach((component) => {
    toCommit.add(component.stepSchedule, stepSchedule);
  });
  toCommit.commit();
}

philDebug.scratch46 = scratch46;
