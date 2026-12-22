import { only } from "phil-lib/misc";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { interpolateColor, parseTermGroups } from "canvas-recorder-lib";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { find8 } from "./eight-pack";
import { root } from "./console-support";
import { allEqual } from "./utility";

// Most of this was set up with philDebug.eightPack

function once() {
  // const stars =dump({ className: LazyStarCircuit, assertMin: 8, assertMax: 8 });
  const stars = find8();
  const toCommit = new ToCommit();
  stars.forEach(({ component, when }) => {
    const color =
      when[1] == "start" ? "rgb(0% 93.33% 0% / 33%)" : "transparent";
    toCommit.add(component.fatStarColorSchedule, "transparent");
    toCommit.add(component.fillColorSchedule, color);
    // Move this off screen.
    toCommit.add(component.referenceRectSchedule, {
      x: 20,
      y: 20,
      height: 1,
      width: 1,
    });
  });
  toCommit.commit();
}

function schedule() {
  const duration = root().duration;
  const starComponents = dump({
    className: LazyStarCircuit,
    assertMin: 8,
    assertMax: 8,
  });
  const maxStep = allEqual(
    starComponents.map(
      (component) =>
        parseTermGroups(component.termGroupsSchedule.at(0)).groups.length,
    ),
  );
  const stepSchedule = fitSchedule({ endTime: duration, maxStep });
  const toCommit = new ToCommit();
  starComponents.forEach((component) => {
    toCommit.add(component.stepSchedule, stepSchedule);
  });
  toCommit.commit();
}

philDebug.scratch49 = { once, schedule };
