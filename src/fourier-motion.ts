/**
 * How big a change a Fourier animation is making right now, compared to normal for that step.  One number for each moment.
 * This file only computes the number.  What to do with it, a color, a size, a volume, is up to the caller.  The first one is `fourier-night-sky.ts`.
 *
 * The author's idea:  when hundreds of tiny terms all agree for a moment, something interesting happens on the screen, usually at a corner.  Highlight that.
 *
 * - **The change.**  A step adds some terms.  Δ(t) is their sum at the point `t` on the curve, and |Δ(t)| is how far that point moves.
 *   Large when the terms agree, small when they cancel.
 * - **Where.**  The library sweeps the change along the curve.  This follows the center of the sweep, where a point is moving fastest.
 * - **When.**  The sweep starts and stops a little off the curve, by `0.2 / |f|`, where `f` is the frequency of the step's *first* term.
 *   In Scratch 56 that's 548 ms at each end for a term that turns once, and 17 ms in the last step.
 *   So there's only a number while the center is really on the curve, from t = 0 to t = 1.
 * - **Normal.**  The root mean square of |Δ(t)| over the whole curve is exactly √(the sum of the squares of the amplitudes) (Parseval's theorem).
 *   So the scale comes straight from the terms:  no script to run first, no samples to read, nothing to copy into the code.
 *   When the terms are unrelated, like random walks, |Δ| is over twice normal only 2% of the time, and over three times normal 0.01% of the time.
 *   So those are the outliers.
 *
 * In Scratch 56's last step (954 terms, 14 corners), every sharp corner is 3.4 to 6.6 times normal, and nothing else gets past 1.5.
 * The two corners between two arcs of the circle, which hardly bend, are 1.4.
 * The same for all 276 lazy circuits, adding terms 67 and up:  3,368 of the 3,448 sharp corners are over twice normal, and none of the 416 between two arcs.
 * 43 of the circuits also pass twice normal somewhere else, never more than 2.9.
 *
 * Unlike `motion-curve.ts`, made for `following()`, this doesn't average over the sweep's width.
 * That's closer to what the whole picture is doing, but it flattens the spikes:  6.6 becomes 2.9, and 3.8 becomes 1.2.
 *
 * It reads a component's fields at a given time, never anything that was drawn, so it doesn't matter who draws first.
 * No DOM, so Node can check it on real circuits.
 * @module
 */

import { orderTerms, parseTermGroups } from "canvas-recorder-lib";
import type { FourierTerm } from "canvas-recorder-lib/src/peano-fourier/fourier-shared";
import type { SteppedFourier } from "./fourier-panel.ts";

// MARK: One step

/**
 * How many pieces to cut the curve into.
 * The spikes in Scratch 56's last step are about 0.0024 wide at half their height, so about 20 of these.
 */
const RESOLUTION = 8192;

/** One step of an animation:  the terms it adds. */
export class StepMotion {
  /** How far past each end of the curve the sweep's center goes.  The same as `r` in `getFrameRules()`. */
  readonly overshoot: number;
  /** The root mean square of |Δ|, in the source's units.  For a star, the circle's radius is 1. */
  readonly normal: number;
  readonly terms: readonly FourierTerm[];
  /** @param terms Only the terms this step adds, in the order they're added. */
  constructor(terms: readonly FourierTerm[]) {
    this.terms = terms;
    this.overshoot =
      terms.length == 0 ? 0 : 0.2 / (Math.abs(terms[0].frequency) || 1);
    this.normal = Math.hypot(...terms.map(({ amplitude }) => amplitude));
  }

  /**
   * With 0 or 1 new terms there's nothing to see.
   * One term by itself moves every point by the same amount, so any difference would only be rounding error.
   */
  get isNeutral(): boolean {
    return this.terms.length < 2 || !(this.normal > 0);
  }

  #sizes: Float64Array | undefined;
  /** |Δ| at t = i / {@link RESOLUTION}, both ends included.  Computed the first time, about 10 ms for 1,000 terms. */
  get sizes(): Float64Array {
    if (!this.#sizes) {
      const count = RESOLUTION + 1;
      const re = new Float64Array(count);
      const im = new Float64Array(count);
      for (const { frequency, amplitude, phase } of this.terms) {
        // Turn a little at a time:  no trig in the inner loop.
        const angle = (2 * Math.PI * frequency) / RESOLUTION;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        let x = amplitude * Math.cos(phase);
        let y = amplitude * Math.sin(phase);
        for (let i = 0; i < count; i++) {
          re[i] += x;
          im[i] += y;
          const next = x * cosine - y * sine;
          y = x * sine + y * cosine;
          x = next;
        }
      }
      this.#sizes = re.map((x, i) => Math.hypot(x, im[i]));
    }
    return this.#sizes;
  }

  /**
   * The largest |Δ| from `from` to `to`, two values of `t`.
   * @returns undefined if none of that is on the curve.
   */
  largest(from: number, to: number): number | undefined {
    if (!(to >= 0 && from <= 1)) {
      return undefined;
    }
    const { sizes } = this;
    // Rounded outward, so there's always at least one sample.
    const first = Math.floor(Math.max(0, from) * RESOLUTION);
    const last = Math.ceil(Math.min(1, to) * RESOLUTION);
    let result = 0;
    for (let i = first; i <= last; i++) {
      result = Math.max(result, sizes[i]);
    }
    return result;
  }
}

/**
 * By the list of terms, then by Term Groups.
 * Star Circuit's list of terms is the same object every time for the same circuit (`coloredSource()`), so two stars with the same circuit share this.
 */
const cache = new WeakMap<
  readonly FourierTerm[],
  Map<string, readonly StepMotion[]>
>();

/**
 * Every step of an animation, in order.
 * @param terms Largest first, the way `samplesToFourier()` returns them.
 * @param termGroups The Term Groups field.
 */
export function stepMotions(
  terms: readonly FourierTerm[],
  termGroups: string,
): readonly StepMotion[] {
  const byGroups = cache.getOrInsertComputed(terms, () => new Map());
  return byGroups.getOrInsertComputed(termGroups, () => {
    const ordered = orderTerms(
      terms,
      parseTermGroups(termGroups, terms.length).groups,
    );
    return ordered.keyframes
      .slice(1)
      .map(
        (end, index) =>
          new StepMotion(ordered.terms.slice(ordered.keyframes[index], end)),
      );
  });
}

// MARK: One moment

/** What {@link fourierMotionAt} found. */
export type FourierMotion = {
  /** How far the curve is moving, compared to normal for this step.  1 is normal.  Over 2 or 3 is rare, unless the terms are working together. */
  readonly relative: number;
  /** How far the curve is moving, in the source's units.  For a star, the circle's radius is 1. */
  readonly distance: number;
  /** The center of the change, a value of `t` from 0 to 1. */
  readonly center: number;
};

/** One frame at 60 frames per second. */
export const FRAME_MS = 1000 / 60;

/**
 * How big a change this animation is making at this moment.
 *
 * The largest change the center of the sweep passes during the frame, not only the one it's on at `timeInMs`.
 * The spikes at the corners last about 9 ms, half a frame, so reading one point per frame would miss some of them.
 * @param timeInMs In the component's own time, the middle of the frame.
 * @param frameMs How long the frame is.
 * @returns undefined is the neutral state:  the step adds 0 or 1 terms, Step is holding still, the sweep is off the end of the curve, or there's nothing to draw.
 */
export function fourierMotionAt(
  component: SteppedFourier,
  timeInMs: number,
  frameMs = FRAME_MS,
): FourierMotion | undefined {
  const terms = component.fourierTermsAt(timeInMs);
  if (typeof terms == "string") {
    return undefined;
  }
  const steps = stepMotions(terms, component.termGroupsSchedule.at(timeInMs));
  const now = component.stepSchedule.at(timeInMs);
  if (!(now >= 0) || steps.length == 0) {
    return undefined;
  }
  // The same arithmetic as ColoredAnimations.frameAt().
  const index = Math.min(Math.floor(now), steps.length - 1);
  const step = steps[index];
  if (step.isNeutral) {
    return undefined;
  }
  const progressNow = now - index;
  const centerAt = (time: number) => {
    let progress = component.stepSchedule.at(time) - index;
    if (Math.abs(progress - progressNow) > 0.5) {
      // Step jumped, like Scratch 56's Diffs, which goes back to 0 for each new group.  That's not the sweep moving.
      progress = progressNow;
    }
    progress = Math.min(1, Math.max(0, progress));
    return progress * (1 + 2 * step.overshoot) - step.overshoot;
  };
  const before = centerAt(timeInMs - frameMs / 2);
  const after = centerAt(timeInMs + frameMs / 2);
  if (before == after) {
    return undefined;
  }
  const distance = step.largest(
    Math.min(before, after),
    Math.max(before, after),
  );
  if (distance === undefined) {
    return undefined;
  }
  return {
    relative: distance / step.normal,
    distance,
    center: Math.min(1, Math.max(0, centerAt(timeInMs))),
  };
}
