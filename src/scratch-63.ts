// The layout was copied from scratch 48.
// That's mostly a different video but it has 3 lazy star circuits.
// I even moved those stars slightly to make them fit better based on this specific circuit.

import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { root } from "./console-support";
import {
  dump,
  fitSchedule,
  makeColorSchedules,
  ToCommit,
} from "./quick-and-dirty-support";
import {
  interpolateColor,
  parseTermGroups,
  Showable,
  TextSpanComponent,
} from "canvas-recorder-lib";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { zipper } from "canvas-recorder-lib/src/zipper";
import { only, philDebug, sum } from "phil-lib/misc";
import { allEqual } from "./utility";
import { groupCount } from "./fourier-panel";
import { HalftoneShadowComponent } from "canvas-recorder-lib/src/slide-components/halftone-shadow";
import {
  fourierSounds,
  capped,
  byFrequency,
  kit,
  onTurns,
  sample,
  SAMPLES,
  soundButtons,
} from "./fourier-sounds";

//class Scratch63 extends DurationAgnosticComponent

// copied from scratch59Sounds().
// Moved here so I could use it in the sounds and the main setup.
/**
 * General setup / precondition:
 * * Start with any normal lazy star circuit.
 * * Copy the first three steps as the last three.
 * * Make three copies of the component (including the original).
 * * Disable the second and third steps in the first component.
 * * Disable the first and third steps in the second component.
 * * Disable the first and second steps in the third component.
 * * Inspired by the eight pack but uses fewer components.
 * @param anyLazyStar Any of the three will do.
 * @returns All of the term groups for all of the stars.
 * Some term groups will appear more than once.
 * Each star will either do that group at the beginning or at the end.
 */
function getThreePackTermGroups(anyLazyStar: LazyStarCircuit) {
  const parsed = parseTermGroups(anyLazyStar.termGroupsSchedule.at(0));
  if (parsed.errors.length > 0) {
    console.error(parsed);
    throw new Error("wtf");
  }
  /**
   * At each step each component either shows these frequencies or it does nothing.
   * Some components do some steps at the beginning, while others will defer the same step to the end.
   */
  const completeTermGroups = [...parsed.groups];
  for (let i = 0; i < 3; i++) {
    // The end items are always filled in and are the same for all stars.
    // The fronts are different.
    // The star component will filter out the second copy.
    completeTermGroups[i] =
      completeTermGroups[completeTermGroups.length - 3 + i];
  }
  return completeTermGroups;
}

function scratch63() {
  const duration = root().duration;
  const count = 3;
  const stars = dump({
    className: LazyStarCircuit,
    assertMin: count,
    assertMax: count,
  });
  const maxStep = allEqual(stars.map((star) => groupCount(star)));
  const RINGDOWN_MS = 3_000;
  const stepSchedule = fitSchedule({
    endTime: duration,
    maxStep,
    defaultPauseBefore: 0.2,
    defaultShowTime: 0.8,
    pauseAfterLast: { type: "ms", value: RINGDOWN_MS },
  });
  const toCommit = new ToCommit();
  {
    // MARK: Stars and Shadows
    const shadows = dump({
      className: HalftoneShadowComponent,
      assertMin: count,
      assertMax: count,
    });
    const fillColors = myRainbow.map((original) =>
      interpolateColor(1 / 3, "transparent", original),
    );
    const dotColors = myRainbow.map((original) =>
      interpolateColor(3 / 5, "black", original),
    );
    const strokeColors = myRainbow;
    const keyframeDuration = 1_250;
    const fillColorSchedules = makeColorSchedules({
      count,
      keyframeDuration,
      duration,
      colors: fillColors,
    });
    const dotColorSchedules = makeColorSchedules({
      count,
      keyframeDuration,
      duration,
      colors: dotColors,
    });
    const strokeColorSchedules = makeColorSchedules({
      count,
      keyframeDuration,
      duration,
      colors: strokeColors,
    });
    const fatStarColor = "transparent";
    zipper([
      stars,
      fillColorSchedules,
      shadows,
      dotColorSchedules,
      strokeColorSchedules,
    ]).forEach(
      ([
        star,
        fillColorSchedule,
        shadow,
        dotColorSchedule,
        strokeColorSchedule,
      ]) => {
        toCommit.add(star.fillColorSchedule, fillColorSchedule);
        toCommit.add(shadow.dotColorSchedule, dotColorSchedule);
        toCommit.add(star.circleColorSchedule, strokeColorSchedule);
        toCommit.add(star.fatStarColorSchedule, fatStarColor);
        toCommit.add(star.thinStarColorSchedule, strokeColorSchedule);
        toCommit.add(star.stepSchedule, stepSchedule);
        toCommit.add(star.referenceRectSchedule, {
          height: 1,
          width: 1,
          x: 20,
          y: 20,
        });
      },
    );
  }
  {
    // MARK: Frequency Counts
    const [frequenciesTextSpan] = dump({
      name: "Frequencies",
      className: TextSpanComponent,
      assertMin: 1,
      assertMax: 1,
    });
    allEqual(
      stars.map((circuit) => only(circuit.circuitSchedule.schedule).value),
    );
    const terms = stars[0].fourierTermsAt(0);
    if (typeof terms == "string") {
      // A string is the reason there are no terms.
      throw new Error(terms);
    }
    const totalAmplitude = sum(terms.map(({ amplitude }) => amplitude));
    const ranked = terms.map((term, rank) => ({
      rank,
      share: term.amplitude / totalAmplitude,
      ...term,
    }));
    const termGroups = getThreePackTermGroups(stars[0]);
    const frequenciesSchedule = stepSchedule.map((keyframe, index, array) => {
      let showUser = "";
      // The step keyframes go: 0, 1, 1, 2, 2, 3, 3, 4, 4, ..., n-1, n-1, n
      // When a star is changing, we say what is being added.
      // When a star is paused, we morph to the next value to say what will be added next.
      // That's why we're always off by half a step.
      const step = index == 0 ? keyframe.value : array[index - 1].value;
      const termGroup = termGroups[step];
      if (termGroup) {
        let shown = 0;
        for (const termIndex of termGroup) {
          const term = terms[termIndex];
          if (term) {
            if (shown > 9) {
              showUser += ", ...";
              break;
            }
            if (shown > 0) {
              showUser += ", ";
            }
            shown++;
            showUser += term.frequency;
          }
        }
      }
      return { ...keyframe, value: showUser };
    });
    toCommit.add(frequenciesTextSpan.contentSchedule, frequenciesSchedule);
  }
  stars[0].termGroupsSchedule;
  toCommit.commit();
}

philDebug.scratch63 = scratch63;

async function scratch63Sounds(scene: Showable, force: boolean) {
  const [component] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 1,
  });

  return [
    await fourierSounds(
      component,
      // Copied from 60.
      // But I removed the bass drum.
      // That works better on some devices than others.
      // Sometimes its barely audible.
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
            [17, kit.glockenspiel],
          ],
          onTurns(sample(SAMPLES.triangle)),
        ),
      ),
      {
        name: "multiple",
        force,
        chapter: scene,
        termGroups: getThreePackTermGroups(component),
      },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 63" }, scratch63Sounds);

// TODO next
// missing fat star, missing nothing, missing thin star
//alternate moves
// the middle one gets twice as many moves
// can we find a missing none that has bilateral symmetry?  please

