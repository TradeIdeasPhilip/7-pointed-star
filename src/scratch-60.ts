import { LazyStarCircuit } from "./lazy-star-circuit";
import { groupCount, TermRow, termsTable } from "./fourier-panel";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { DurationAgnosticComponent, hold, TimedKeyframe } from "canvas-recorder-lib";
import { Wheel } from "./wheel";
import { saveOutsideChanges } from "./console-support";
import { zipper } from "canvas-recorder-lib/src/zipper";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { FULL_CIRCLE, only } from "phil-lib/misc";
import { numberOfFourierSamples } from "canvas-recorder-lib/src/peano-fourier/fourier-shared";

// TODO The colors for the circuit
// For the first 4 steps copy the color from the four wheels' axels.
// For the next several steps use one new color.
// At the start of step 7 switch to two colors.

function scratch60() {
  const [circuit] = dump({
    className: LazyStarCircuit,
    assertMin: 1,
    assertMax: 1,
  });
  // The same as the "Terms → console" button, at a time you choose.
  const timeInMs = 0;
  const terms = circuit.fourierTermsAt(timeInMs);
  if (typeof terms == "string") {
    // A string is the reason there are no terms.
    throw new Error(terms);
  }
  const termGroups = circuit.termGroupsSchedule.at(timeInMs);
  // Largest first.  The row number is the rank, the number Term Groups uses.
  const groupedTerms = termsTable(terms, termGroups);
  //console.table(groupedTerms.slice(0, 40));
  const interestingTerms = (groupedTerms as (TermRow & { group: number })[])
    .toSorted((a, b) => {
      return a.group - b.group;
    })
    .slice(0, 4);
  const [root] = dump({
    className: DurationAgnosticComponent,
    level: 0,
    assertMin: 1,
    assertMax: 1,
  });
  const toCommit = new ToCommit();
  const stepSchedule = fitSchedule({
    endTime: -Infinity,
    maxStep: groupCount(circuit),
    defaultShowTime:{type:"ms",value:4_000},defaultPauseBefore:{type:"ms",value:1_000}
  });
  toCommit.add(circuit.stepSchedule, stepSchedule);
  const wheels = dump({ className: Wheel, assertMax: 4 });
  while (wheels.length < 4) {
    const wheel = new Wheel();
    root.replaceableComponents!.push(wheel);
    wheels.push(wheel);
  }
  {
    const colorSchedule0= new Array <TimedKeyframe<string>>()
    const colorSchedule1= new Array <TimedKeyframe<string>>()
    stepSchedule.forEach((keyframe, index) => {
    function add(color0:string,color1:string) {
        colorSchedule0.push({time:keyframe.time, value: color0})
        colorSchedule1.push({time:keyframe.time, value: color1})     
    }
    const step = keyframe.value - (index % 2);
      if (step < wheels.length) {
        const color = only(wheels[step].handleColorSchedule.schedule).value
        add(color,color);
      } else if (step < 7) {
        const color = "yellow";
        add(color,color)
      } else {
        add ("yellow","cyan")
      }
    })
    toCommit.add(circuit.thinStarColorSchedule, colorSchedule0);
    toCommit.add(circuit.fatStarColorSchedule, colorSchedule1);
  }
  const centers = [
    { x: 2, y: 11 },
    { x: 5, y: 11 },
    { x: 2, y: 14 },
    { x: 5, y: 14 },
  ];
  zipper([wheels, centers, interestingTerms]).forEach(
    ([wheel, center, term]) => {
      toCommit.add(wheel.centerSchedule, center);
      toCommit.add(
        wheel.rotationsSchedule,
        stepSchedule.map((keyframe, index) => {
          if (index % 2 == 0) {
            return { time: keyframe.time, value: term.phase / FULL_CIRCLE };
          } else {
            return {
              time: keyframe.time,
              value: term.phase / FULL_CIRCLE + term.frequency,
              easeAfter: hold,
            };
          }
        }),
      );
      toCommit.add(wheel.wheelRadiusSchedule, term.amplitude * 3);
      toCommit.add(wheel.axleRadiusSchedule, 0.2);
      toCommit.add(wheel.axleColorSchedule, "transparent");
      toCommit.add(wheel.handleRadiusSchedule, 0.2);
    },
  );
  // New components were added outside of the transaction.
  saveOutsideChanges();
  toCommit.commit();
  root.minDurationScalar.value=stepSchedule.at(-1)!.time;
}
philDebug.scratch60 = scratch60;
