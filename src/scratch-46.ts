import { parseTermGroups, TimedKeyframe } from "canvas-recorder-lib";
import { root } from "./console-support";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import {
  dump,
  fitSchedule,
  makeColorSchedules,
  ToCommit,
} from "./quick-and-dirty-support";
import { HalftoneShadowComponent } from "canvas-recorder-lib/src/slide-components/halftone-shadow";
import { zipper } from "canvas-recorder-lib/src/zipper";
import { allEqual } from "./utility";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { philDebug } from "canvas-recorder-lib/src/utility";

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
