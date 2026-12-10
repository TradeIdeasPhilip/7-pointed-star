/**
 * Scripts for Scratch 27 in the Shorts:  a Star Circuit inside a Slide, zoomed far in on the smallest terms.
 * Step pauses between term groups, and the Slide zooms out during each pause.
 *
 * The Star Circuit's Step is the master.  Edit it in the Visual Editor, then on the console:
 * ```
 * philDebug.scratch27();      // The line looks 0.075 wide.
 * philDebug.scratch27(0.05);  // Thinner.
 * ```
 * Run it again after each change to Step, or to the zoom's values.
 * A function, not a class like `Rescheduler`, because it has only one setting.  Nothing to keep between runs, or to lose in a reload.
 *
 * It gives the other two schedules Step's times:
 * * The Slide's 𝓐, the zoom (`Transform Template`:  `… scale(𝓐)`).  Two rows for each hold in Step, at its start and end.
 *   Only the times change.  The values are yours, to fiddle with in the Visual Editor.
 *   Missing rows are added at zoom 1.  Extra rows, and any change in zoom while Step is moving, get a warning.
 * * The Star Circuit's Fourier Line Width, rewritten from scratch:  `lineWidthAtZoom1` / 𝓐 at each of 𝓐's rows,
 *   so the line looks the same width at every zoom.
 *
 * A **hold** is two or more Step keyframes in a row with the same value, at different times:  a pause between term groups.
 *
 * Like the other quick and dirty scripts, it works on whatever is chosen in the Edit list,
 * so any chapter laid out the same way works:  one Slide and one Star Circuit.
 * @module
 */

import { SlideComponent, TimedKeyframe } from "canvas-recorder-lib";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { saveOutsideChanges } from "./console-support";
import { dump } from "./quick-and-dirty-support";
import { StarCircuit } from "./star-circuit";

// MARK: Pure

/** A pause in Step:  two or more keyframes in a row with the same value, at different times. */
type Hold = { start: number; end: number; step: number };

/**
 * @param keyframes Step's keyframes, in order of time.
 * @returns Every hold, in order.  Three or more keyframes in a row with the same value make one hold.
 */
function findHolds(keyframes: readonly TimedKeyframe<number>[]): Hold[] {
  const result: Hold[] = [];
  for (let index = 1; index < keyframes.length; index++) {
    const previous = keyframes[index - 1];
    const keyframe = keyframes[index];
    if (previous.value === keyframe.value && keyframe.time > previous.time) {
      const last = result.at(-1);
      if (last?.end === previous.time && last.step === keyframe.value) {
        last.end = keyframe.time;
      } else {
        result.push({
          start: previous.time,
          end: keyframe.time,
          step: keyframe.value,
        });
      }
    }
  }
  return result;
}

/**
 * Give the zoom's rows Step's times, two for each hold:  its start and its end.
 * Only the times change, so each row keeps its value and easing.
 *
 * Missing rows are added at zoom 1.
 * Extra rows keep their times, but never go before the row above them.
 * @param rows The zoom's keyframes, changed in place.
 * @returns How many rows were added, and warnings for the console.
 */
function retime(rows: TimedKeyframe<number>[], holds: readonly Hold[]) {
  const warnings: string[] = [];
  const needed = holds.length * 2;
  const added = Math.max(0, needed - rows.length);
  while (rows.length < needed) {
    // The time is set below.
    rows.push({ time: 0, value: 1 });
  }
  holds.forEach((hold, index) => {
    rows[2 * index].time = hold.start;
    rows[2 * index + 1].time = hold.end;
  });
  if (rows.length > needed) {
    warnings.push(
      `𝓐 has ${rows.length} rows, but Step's ${holds.length} holds need only ${needed}.  The last ${rows.length - needed} kept their times.`,
    );
    for (let index = Math.max(1, needed); index < rows.length; index++) {
      rows[index].time = Math.max(rows[index].time, rows[index - 1].time);
    }
  }
  return { added, warnings };
}

/**
 * The zoom should only change while Step holds still.
 * @returns A warning for each pair of rows in a row with different values, unless one hold covers them both.
 */
function changesOutsideHolds(
  rows: readonly TimedKeyframe<number>[],
  holds: readonly Hold[],
): string[] {
  const warnings: string[] = [];
  for (let index = 1; index < rows.length; index++) {
    const from = rows[index - 1];
    const to = rows[index];
    if (
      from.value !== to.value &&
      !holds.some((hold) => hold.start <= from.time && to.time <= hold.end)
    ) {
      warnings.push(
        `𝓐 goes from ${from.value} at ${from.time} ms to ${to.value} at ${to.time} ms, but Step isn't held that whole time.`,
      );
    }
  }
  return warnings;
}

/**
 * The Fourier Line Width for each of the zoom's rows, so the line looks `lineWidthAtZoom1` wide at every zoom.
 * Each keyframe copies its row's easing, so the two change together.
 *
 * In between, both are interpolated in a straight line, so the line looks a little wider than it should.
 * For a zoom by a factor of 2, about 12% wider halfway through.
 * An exponential easing on each would fix it exactly, when the library has one:  `library-issues.md`, item 43.
 * @returns The keyframes, and warnings for the console.
 */
function lineWidths(
  rows: readonly TimedKeyframe<number>[],
  lineWidthAtZoom1: number,
) {
  const keyframes: TimedKeyframe<number>[] = [];
  const warnings: string[] = [];
  rows.forEach(({ time, value: zoom, easeAfter }) => {
    // A negative zoom is flipped, not thinner.
    // 12 digits, so the Visual Editor shows 0.00000375, not 0.0000037499999999999997.
    const value = Number((lineWidthAtZoom1 / Math.abs(zoom)).toPrecision(12));
    if (!Number.isFinite(value)) {
      warnings.push(`𝓐 is ${zoom} at ${time} ms, so no line width there.`);
    } else {
      keyframes.push(easeAfter ? { time, value, easeAfter } : { time, value });
    }
  });
  return { keyframes, warnings };
}

// MARK: scratch27()

/**
 * Give the zoom Step's times, then rewrite the line width to match the zoom.  Then save.
 * See the module's comment.
 * @param lineWidthAtZoom1 The line width at zoom 1, 𝓐 = 1.  That's how wide the line looks at any zoom.
 * In the Slide's parent's units:  the chapter's, 9 × 16 in the Shorts.
 * @returns Step's holds, and the warnings, which also go to the console.
 * @throws If the chosen chapter doesn't have exactly one Slide and one Star Circuit.
 */
function scratch27(lineWidthAtZoom1 = 0.075) {
  if (!(lineWidthAtZoom1 > 0 && Number.isFinite(lineWidthAtZoom1))) {
    throw new Error("lineWidthAtZoom1 should be a positive number.");
  }
  // Find everything before changing anything.
  const [starCircuit] = dump({
    className: StarCircuit,
    assertMin: 1,
    assertMax: 1,
  });
  const [slide] = dump({
    className: SlideComponent,
    assertMin: 1,
    assertMax: 1,
  });
  /** The master. */
  const steps = [...starCircuit.stepSchedule.schedule].sort(
    (a, b) => a.time - b.time,
  );
  /** The zoom.  Only its times change. */
  const rows = slide.placeA.schedule;

  const warnings: string[] = [];
  const template = slide.transformTemplate.value;
  if (!template.includes("scale(𝓐)")) {
    warnings.push(
      `The Slide's Transform Template is "${template}".  The zoom is 𝓐, so it should say scale(𝓐).`,
    );
  }
  const holds = findHolds(steps);
  if (holds.length == 0) {
    warnings.push(
      "Step has no holds, two keyframes in a row with the same value, so the zoom has no times to follow.",
    );
  }
  const retimed = retime(rows, holds);
  warnings.push(...retimed.warnings);
  warnings.push(...changesOutsideHolds(rows, holds));
  const lineWidth = lineWidths(rows, lineWidthAtZoom1);
  warnings.push(...lineWidth.warnings);
  // Rewritten from scratch each time.
  starCircuit.fourierLineWidthSchedule.set(
    lineWidth.keyframes.length > 0 ? lineWidth.keyframes : lineWidthAtZoom1,
  );
  if (!saveOutsideChanges()) {
    warnings.push("Not saved:  the Visual Editor isn't open.");
  }

  if (retimed.added > 0) {
    console.log(`Added ${retimed.added} rows to 𝓐, at zoom 1.`);
  }
  warnings.forEach((warning) => console.warn(warning));
  return { holds, warnings };
}

philDebug.scratch27 = scratch27;
