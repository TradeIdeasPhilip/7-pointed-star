import { LazyStarCircuit } from "./lazy-star-circuit";
import { groupCount, TermRow, termsTable } from "./fourier-panel";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import {
  type ComponentOptions,
  DurationAgnosticComponent,
  hold,
  NumberScheduleInfo,
  PointScheduleInfo,
  Showable,
  type ShowOptions,
  type TimedKeyframe,
} from "canvas-recorder-lib";
import { Wheel } from "./wheel";
import { saveOutsideChanges } from "./console-support";
import { zipper } from "canvas-recorder-lib/src/zipper";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { FULL_CIRCLE, only } from "phil-lib/misc";
import { StarCircuit } from "./star-circuit";
import { fourierSounds, capped, byFrequency, onTurns, sample, SAMPLES, kit, soundButtons } from "./fourier-sounds";

/**
 * Steps:
 *
 * * All four wheels are rotating on their own, like they are now.
 *
 * * The one on the top right (#2) is on top of and connected to the one on the top left (#1)
 * * The one on the bottom right (#4) is on top of and connected to the one on the bottom left (#3)
 *
 * * All four are connected.
 *
 * Mostly stay in one of those steps, but with natural animation between them.
 *
 * For simplicity require exactly 4 entries in the table.
 * The values should be 0, 1, 1, 2
 * This says when each of the transitions starts and ends.
 *
 * Centers: A center property for each of the four wheels.
 * Note that some of these wheels will get moved on top of other wheels, so depending on the step we might ignore this property for some wheels.
 * Note that the position of some wheels will be computed to move during the transitions.
 * The start position will be their requested center at the time the transition starts,
 * and the end position will be computed based on what they are stacked on, including the handle position, at the end of the transition.
 *
 * Children: The wheels are all fixed children.
 * Replaceable children are disallowed.
 * The wheels each have their own rotation properties that can be set and saved like normal properties.
 * The wheels' center properties will be computed by this class according to the rules above, and will be hidden from the Visual Editor.
 * I think these all need unique names for the save and restore to work.
 *
 * Initialization: scratch60() mixes two types of properties.
 * Some are hard coded in that function.
 * Others are copied from a LazyStarCircuit.
 * We need to split that up.
 * The constructor sets some reasonable values, but an explicit function will copy values that need to be copied.
 * That function will only called in development, and anything it needs for later must be saved as properties.
 */

class Scratch60 extends DurationAgnosticComponent {
  /** Set by the base class, from the constructor's options.  `declare`, because a real field would overwrite it. */
  declare readonly registryKey: string;
  /** Which of the steps described above.  The wheels are updated from this. */
  readonly stepSchedule = new NumberScheduleInfo("Step", 0);
  /** Where each wheel wants to be.  Some are ignored in some steps, when a wheel is stacked on another. */
  readonly centerSchedules = [
    new PointScheduleInfo("Center #1", { x: 2, y: 11 }),
    new PointScheduleInfo("Center #2", { x: 5, y: 11 }),
    new PointScheduleInfo("Center #3", { x: 3, y: 14 }),
    new PointScheduleInfo("Center #4", { x: 6, y: 14 }),
  ] as const;
  /** Fixed children, so each needs its own name for save and restore. */
  readonly wheels = this.centerSchedules.map(
    (_, index) => new Wheel({ description: `Wheel #${index + 1}` }),
  );

  // The wheels are all we draw.  Fixed children still work.
  override readonly replaceableComponents = undefined;

  constructor(initialValues: ComponentOptions = {}) {
    // A subclass with its own registry entry passes its own key.
    const registryKey = initialValues.registryKey ?? "Scratch60";
    super({
      registryKey,
      description: initialValues.description ?? registryKey,
    });
    this.schedules.push(this.stepSchedule, ...this.centerSchedules);
    this.wheels.forEach((wheel) => {
      this.add(wheel);
      // This class computes the centers, so they can't be set in the Visual Editor.
      wheel.hideSchedule(wheel.centerSchedule);
    });
  }

  override show(options: ShowOptions): void {
    // TODO update children
    super.show(options);
  }

  /**
   * Make a Scratch60 move in time with a lazy star circuit.
   * Copy the first four terms completely and copy the timing of the star's steps.
   * @param wheelHolder What object to update.
   * Defaults to the only Scratch60 on the screen.
   * @param source What object to copy from.
   * Defaults to the only lazy star circuit on the screen.
   */
  static update(wheelHolder?: Scratch60, source?: StarCircuit) {
    if (!wheelHolder) {
      [wheelHolder] = dump({
        className: Scratch60,
        assertMin: 1,
        assertMax: 1,
      });
    }
    wheelHolder.update(source);
  }
  update(source?: StarCircuit) {
    if (!source) {
      [source] = dump({
        className: LazyStarCircuit,
        assertMin: 1,
        assertMax: 1,
      });
    }
  }
}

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
    defaultShowTime: { type: "ms", value: 4_000 },
    defaultPauseBefore: { type: "ms", value: 1_000 },
  });
  toCommit.add(circuit.stepSchedule, stepSchedule);
  const wheels = dump({ className: Wheel, assertMax: 4 });
  while (wheels.length < 4) {
    const wheel = new Wheel();
    root.replaceableComponents!.push(wheel);
    wheels.push(wheel);
  }
  {
    const colorSchedule0 = new Array<TimedKeyframe<string>>();
    const colorSchedule1 = new Array<TimedKeyframe<string>>();
    stepSchedule.forEach((keyframe, index) => {
      function add(color0: string, color1: string) {
        colorSchedule0.push({ time: keyframe.time, value: color0 });
        colorSchedule1.push({ time: keyframe.time, value: color1 });
      }
      const step = keyframe.value - (index % 2);
      if (step < wheels.length) {
        const color = only(wheels[step].handleColorSchedule.schedule).value;
        add(color, color);
      } else if (step < 7) {
        const color = "yellow";
        add(color, color);
      } else {
        add("yellow", "cyan");
      }
    });
    toCommit.add(circuit.thinStarColorSchedule, colorSchedule0);
    toCommit.add(circuit.fatStarColorSchedule, colorSchedule1);
  }
  const centers = [
    { x: 2, y: 11 },
    { x: 5, y: 11 },
    { x: 3.5, y: 14 },
    { x: 6.5, y: 14 },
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
  root.minDurationScalar.value = stepSchedule.at(-1)!.time;
}
philDebug.scratch60 = scratch60;


async function scratch60Sounds(scene: Showable, force: boolean) {
  const [component] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 1,
  });
  return [
    await fourierSounds(
      component,
      capped(
        byFrequency(
          [
            [1, onTurns(sample(SAMPLES.crashCymbal))],
            [2, onTurns(sample(SAMPLES.tubularBell))],
            [3, kit.siren],
            [5, kit.glide],
            [7, kit.woodblock],
            [9, onTurns(sample(SAMPLES.fingerCymbals))],
            [11, kit.drums],
            [13, kit.bells],
            [15, kit.marimba],
            [17, onTurns(sample(SAMPLES.bassDrum))],
          ],
          onTurns(sample(SAMPLES.triangle)),
        ),
      ),
      { name: "multiple", force },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 60" }, scratch60Sounds);
