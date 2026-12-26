import {
  hold,
  orderTerms,
  parseTermGroups,
  Showable,
  TermGroups,
  TextFormatComponent,
  TimedKeyframe,
} from "canvas-recorder-lib";
import { formatTerms } from "./fourier-panel";
import {
  dump,
  fitSchedule,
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
  kit,
  soundButtons,
  onTurns,
  sample,
  SAMPLES,
} from "./fourier-sounds";
import { StarCircuit } from "./star-circuit";

/**
 * A wrapper around {@link termGroups}() that removes duplicated.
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

/**
 * Time after the last step, with nothing moving, so the instruments can ring out.
 * That's the "decay" or "release" tail of the last notes.
 */
const RINGDOWN_MS = 3_000;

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
  toCommit.add(full.circleColorSchedule, schedules[1]);
  toCommit.add(diffs.thinStarColorSchedule, schedules[2]);
  toCommit.add(diffs.circleColorSchedule, schedules[2]);
  toCommit.add(textFormat.colorSchedule, schedules[2]);
  toCommit.commit();
}

// TODO I manually adjusted the time of the handwriting effect to line up with the second step
// of the top star.  This is the first step that the second star participates line.
// If we make any other changes, be sure to do that, too.
// Also, this should all be done in one function.

philDebug.scratch56 = { updateDiffs, updateFull, updateColors };

async function scratch56Sounds(scene: Showable, force: boolean) {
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
          [[1, onTurns(sample(SAMPLES.gong))]],
          onTurns(sample(SAMPLES.bassDrum)),
        ),
      ),
      { name: "gong", force },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 56" }, scratch56Sounds);
