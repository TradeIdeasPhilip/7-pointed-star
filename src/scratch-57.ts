// Scratch 57:  Scratch 56, with a sky that flashes when the new terms all agree.
// One Lazy Star Circuit, "Full", builds up as usual.  Another, "Diffs", shows only what each step adds.
// The sky is a Fourier Night Sky, following Full.  See fourier-night-sky.ts, and fourier-motion.ts for the number behind it.
//
// Started as a copy of scratch-56.ts, which is finished and stays as it was.
//
// With Scratch 57 chosen in the Edit list:
//   1. philDebug.scratch57.setUp()      Once.  Replaces everything in the slide with a copy of Scratch 56, with the new sky.
//   2. philDebug.scratch57.updateAll()  After changing the circuit, Full's Term Groups or the scene's length.
//
// updateAll() reads:
//   * root().duration
//   * Full's Circuit and Term Groups.
// It overwrites:
//   * Full's Step and colors.
//   * Diffs' Circuit, Term Groups, Step and colors.
//   * The text's color, and the Handwriting Effect's Progress.

import {
  HandwritingEffectComponent,
  hold,
  parseTermGroups,
  Showable,
  TextFormatComponent,
  TimedKeyframe,
} from "canvas-recorder-lib";
import { formatTerms } from "./fourier-panel";
import { FourierNightSky } from "./fourier-night-sky";
import { NightSky } from "./night-sky";
import {
  chapter,
  copyChapter,
  dump,
  fitSchedule,
  install,
  makeColorSchedules,
  ToCommit,
} from "./quick-and-dirty-support";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { only } from "phil-lib/misc";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { root } from "./console-support";
import {
  fourierSounds,
  capped,
  byFrequency,
  soundButtons,
  onTurns,
  sample,
  SAMPLES,
  kit,
} from "./fourier-sounds";

/**
 * A wrapper around {@link parseTermGroups}() that removes duplicates.
 *
 * Normally the component will add the term to the first group that it appears in
 * and ignore any future copies of the term.
 *
 * My intention is to reorder the term groups,
 * which would change the meaning of the duplicates.
 * By removing the duplicates it will be safe for me to reorder the groups.
 * @param text A description of the term groups.
 * Something like you might add to the term groups schedule in the Visual Editor.
 * E.g. "0 3-4, 1, , 2-".
 * @param termCount The highest value so we know how to interpret a trailing hyphen.
 * @returns A list of terms.
 * @throws If there is an error parsing then we throw.
 * If there is a warning parsing, then we forward that to console.warn().
 */
function parseTermGroupsUnique(text: string, termCount?: number) {
  const base = parseTermGroups(text, termCount);
  if (base.errors.length > 0) {
    console.error({ base, text, termCount });
    throw new Error("wtf");
  }
  if (base.warnings.length > 0) {
    console.warn({ base, text, termCount });
  }
  const used = new Set<number>();
  const filteredGroups = base.groups.map((originalGroup) => {
    const filteredGroup = originalGroup.filter((rank) => !used.has(rank));
    filteredGroup.forEach((rank) => used.add(rank));
    return filteredGroup;
  });
  return filteredGroups;
}

function encodeTermGroups(termGroups: ReadonlyArray<readonly number[]>) {
  const text = termGroups
    .map((group) => (group.length == 0 ? "" : formatTerms(group)))
    .join(", ");
  return text;
}

/** Diffs' Circuit, Term Groups and Step, from Full's.  Run {@link updateFull} first. */
function updateDiffs() {
  const [full, diffs] = dump({
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
  });
  const termGroups = parseTermGroupsUnique(
    only(full.termGroupsSchedule.schedule).value,
  );
  const newTermGroupsSchedule = new Array<TimedKeyframe<string>>();
  const newStepSchedule = new Array<TimedKeyframe<number>>();
  full.stepSchedule.schedule.forEach((keyframe, index, array) => {
    const nextKeyframe = array.at(index + 1);
    if (nextKeyframe) {
      if (keyframe.value == nextKeyframe.value) {
        // Pausing
      } else if (keyframe.value + 1 == nextKeyframe.value) {
        // Transitioning
        const startTime = keyframe.time;
        const endTime = nextKeyframe.time;
        if (startTime >= endTime) {
          throw new Error("wtf");
        }
        newStepSchedule.push(
          { time: startTime, value: 0 },
          { time: endTime, value: 1, easeAfter: hold },
        );
        const termGroupThisTime = termGroups[keyframe.value];
        if (termGroupThisTime === undefined) {
          console.warn({ notFound: true, keyframe, termGroups });
          newTermGroupsSchedule.push({ time: startTime, value: "," });
        } else if (keyframe.value == 0) {
          // Skip the first one.
          // It's redundant because it would look just like the one on top.
          // More important, all of the other terms look good at scale = 5x
          newTermGroupsSchedule.push({ time: startTime, value: "," });
        } else {
          newTermGroupsSchedule.push({
            time: startTime,
            value: encodeTermGroups([termGroupThisTime]),
          });
        }
      } else {
        // Not going one step at a time.
        throw new Error("wtf");
      }
    }
  });
  const toCommit = new ToCommit();
  toCommit.add(diffs.stepSchedule, newStepSchedule);
  toCommit.add(diffs.termGroupsSchedule, newTermGroupsSchedule);
  toCommit.add(diffs.circuitSchedule, full.circuitSchedule.schedule);
  toCommit.commit();
}

// MARK: The parts of updateAll()

/**
 * Time after the last step, with nothing moving, so the instruments can ring out.
 * That's the "decay" or "release" tail of the last notes.
 */
const RINGDOWN_MS = 3_000;

/** Full's Step, from its Term Groups and the length of the scene.  {@link updateDiffs} and {@link updateHandwriting} both read it. */
function updateFull() {
  const [full] = dump({
    className: LazyStarCircuit,
    assertMin: 1,
  });
  const maxStep = parseTermGroups(full.termGroupsSchedule.at(0)).groups.length;
  const endTime = root().duration;
  const stepSchedule = fitSchedule({
    maxStep,
    endTime,
    pauseAfterLast: { type: "ms", value: RINGDOWN_MS },
  });
  const toCommit = new ToCommit();
  toCommit.add(full.stepSchedule, stepSchedule);
  toCommit.commit();
}

function updateColors() {
  const [full, diffs] = dump({
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
  });
  const [textFormat] = dump({
    className: TextFormatComponent,
    assertMin: 1,
    assertMax: 1,
  });
  const schedules = makeColorSchedules({
    count: 3,
    keyframeDuration: 1_250,
  });
  const toCommit = new ToCommit();
  toCommit.add(full.thinStarColorSchedule, schedules[0]);
  toCommit.add(full.fatStarColorSchedule, schedules[1]);
  toCommit.add(diffs.thinStarColorSchedule, schedules[2]);
  toCommit.add(diffs.fatStarColorSchedule, schedules[2]);
  toCommit.add(textFormat.colorSchedule, schedules[2]);
  toCommit.commit();
}

/** The text writes itself during Full's second step, the first one that Diffs takes part in.  Run {@link updateFull} first. */
function updateHandwriting() {
  const [full] = dump({
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
  });
  const [handwriting] = dump({
    className: HandwritingEffectComponent,
    assertMin: 1,
    assertMax: 1,
  });
  const keyframes = full.stepSchedule.schedule;
  /** Where the second step starts moving:  the pause before it has the same value at both ends. */
  const start = keyframes.findIndex(
    ({ value }, index) => value == 1 && keyframes[index + 1]?.value == 2,
  );
  if (start < 0) {
    throw new Error("wtf");
  }
  const toCommit = new ToCommit();
  toCommit.add(handwriting.progressSchedule, [
    { time: keyframes[start].time, value: 0 },
    { time: keyframes[start + 1].time, value: 1 },
  ]);
  toCommit.commit();
}

/** Everything, in the right order.  Safe to run again. */
function updateAll() {
  // First, because the next two read Full's Step.
  updateFull();
  updateDiffs();
  updateHandwriting();
  updateColors();
}

// MARK: Setup

/**
 * Once.  Replaces everything in the chosen chapter with a copy of Scratch 56, with a {@link FourierNightSky} in place of its Night Sky.
 */
function setUp() {
  if (root() == chapter("Scratch 56")) {
    throw new Error("Scratch 56 is finished.  Choose Scratch 57 first.");
  }

  const draft = copyChapter("Scratch 56");

  const [nightSky] = dump({
    from: draft,
    className: NightSky,
    assertMin: 1,
    assertMax: 1,
  });
  const components = draft.replaceableComponents;
  components.replace(
    components
      .get()
      .map((component) =>
        component == nightSky ? new FourierNightSky() : component,
      ),
  );

  install(draft);
}

philDebug.scratch57 = {
  setUp,
  updateAll,
  updateFull,
  updateDiffs,
  updateHandwriting,
  updateColors,
};

// MARK: Sounds

// Copied from Scratch 56 as is, so it shares Scratch 56's file, "7-pointed-star-shorts gong.wav", and never makes a new one.
// That's the right sound only while the circuit, Term Groups and Step are the same as Scratch 56's.
// For a sound of its own, change the options to { chapter: scene, name: "gong", force }, and delete the clip that came with the copy.
async function scratch57Sounds(scene: Showable, force: boolean) {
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
            [1, onTurns(sample(SAMPLES.tubularBell))],
            [3, kit.glockenspielUpDown],
            [5, kit.marimbaUpDown],
            [7, kit.woodblock],
            [9, onTurns(sample(SAMPLES.fingerCymbals))],
            [11, kit.drums],
            [13, kit.bells],
          ],
          onTurns(sample(SAMPLES.bassDrum)),
        ),
      ),
      { name: "multiple", force },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 57" }, scratch57Sounds);
