// Scratch 58:  which terms of a circuit fit which rotational symmetry.
//
// Run philDebug.scratch58.showSymmetries() with the chapter chosen in the Edit list.
//
// Reads:
//   * The first Lazy Star Circuit, from dump():  its Circuit.
// Overwrites:
//   * Nothing.  It prints a table.

import { philDebug } from "canvas-recorder-lib/src/utility";
import {
  assertClass,
  assertNonNullable,
  positiveModulo,
  sum,
} from "phil-lib/misc";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump, ToCommit } from "./quick-and-dirty-support";
import {
  Showable,
  TextSpanComponent,
  TimedKeyframe,
  timedKeyframes,
} from "canvas-recorder-lib";
import {
  fourierSounds,
  capped,
  byFrequency,
  onTurns,
  sample,
  SAMPLES,
  kit,
  soundButtons,
} from "./fourier-sounds";

/** Look for symmetries from 2 up to this. */
const LARGEST_SYMMETRY = 7;

/**
 * Keep only the frequencies that are n * k + 1, for any integer k, and the curve has n-way rotational symmetry.
 * The same is true of n * k - 1, turning the other way.
 * @param shareCutoff Skip smaller terms.  A share of the total amplitude:  1 is everything.
 */
function showSymmetries(shareCutoff = 0.001) {
  const [circuit] = dump({ className: LazyStarCircuit, assertMin: 1 });
  const terms = circuit.fourierTermsAt(0);
  if (typeof terms == "string") {
    throw new Error(terms);
  }
  const total = sum(terms.map((term) => term.amplitude));
  /** The rank is the number that Term Groups takes. */
  const bigEnough = terms
    .map(({ frequency, amplitude }, rank) => ({
      frequency,
      share: amplitude / total,
      rank,
    }))
    .filter((term) => term.share >= shareCutoff);

  const rows: { symmetry: string; terms: string }[] = [];
  function addRow(symmetry: string, n: number, start: 1 | -1) {
    const ranks = bigEnough
      .filter((term) => positiveModulo(term.frequency - start, n) == 0)
      .map((term) => term.rank);
    if (ranks.length > 1) {
      rows.push({ symmetry, terms: ranks.join(" ") });
    }
  }
  // For 2, +1 and -1 are the same terms:  the odd frequencies.
  addRow("2", 2, 1);
  for (let n = 3; n <= LARGEST_SYMMETRY; n++) {
    addRow(`${n}+1`, n, 1);
    addRow(`${n}-1`, n, -1);
  }
  console.table(rows);
}

function updateScale() {
  const step: { scale: number; width: number }[] = [
    { scale: 4, width: 0.1 },
    { scale: 3, width: 0.1 },
    { scale: 2, width: 0.1 },
    { scale: 5, width: 0.1 },
    { scale: 5, width: 0.1 },
    { scale: 4, width: 0.0333 },
    { scale: 9, width: 0.0333 },
    { scale: 5, width: 0.0333 },
    { scale: 5, width: 0.0333 },
    { scale: 5, width: 0.0333 },
    { scale: 7, width: 0.0333 },
    { scale: 25, width: 0.0333 },
    { scale: 45, width: 0.0333 },
    { scale: 30, width: 0.025 },
  ];
  const [full, diffs] = dump({
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
  });
  const [textContent] = dump({
    className: TextSpanComponent,
    assertMin: 1,
    assertMax: 1,
  });
  const newZoomSchedule = new Array<TimedKeyframe<number>>();
  const newWidthSchedule = new Array<TimedKeyframe<number>>();
  const newTextSchedule = new Array<TimedKeyframe<string>>();
  full.stepSchedule.schedule.forEach((keyframe, index, array) => {
    const nextKeyframe = array[index - 3];
    if (nextKeyframe) {
      const instructions = step[nextKeyframe.value];
      if (instructions) {
        newZoomSchedule.push({
          time: keyframe.time,
          value: instructions.scale,
        });
        newWidthSchedule.push({
          time: keyframe.time,
          value: instructions.width,
        });
        newTextSchedule.push({
          time: keyframe.time,
          value: `Changes @ ${instructions.scale}× scale.`,
        });
      }
    }
  });
  new ToCommit()
    .add(diffs.zoomSchedule, newZoomSchedule)
    .add(diffs.fourierLineWidthSchedule, newWidthSchedule)
    .add(textContent.contentSchedule, newTextSchedule)
    .commit();
}

const updateAll57 = assertNonNullable(philDebug.scratch57.updateAll);
function updateAll() {
  updateAll57();
  updateScale();
}

philDebug.scratch58 = { updateAll, showSymmetries, updateScale };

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
            [1, kit.whoosh],
            [3, kit.glockenspielUpDown],
            [5, kit.marimbaUpDown],
            [7, kit.woodblock],
            [9, onTurns(sample(SAMPLES.fingerCymbals))],
            [11, kit.drums],
            [13, kit.bells],
            [16, onTurns(sample(SAMPLES.bassDrum))],
          ],
          kit.marimba,
        ),
      ),
      { name: "multiple", force, chapter: scene },
    ),
  ];
}
soundButtons({ video: "shorts", chapter: "Scratch 58" }, scratch57Sounds);
