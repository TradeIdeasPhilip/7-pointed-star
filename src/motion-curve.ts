/**
 * How much the picture moves at each moment of a step, and notes that follow it.  The arithmetic for `following()` in `fourier-sounds.ts`.
 * Pure, with no imports, so Node can check it on real circuits.
 *
 * The author's idea (2026-12-19), first tried in Scratch 48:  make the sound match the sight.
 * Near the end of a star's animation most of the path barely moves, and the corners snap into place.
 * `sprinkle()` played those small terms as a few slow voices, at times that had nothing to do with the picture.
 * - What a step adds at point `t` is Δ(t), the sum of its terms there.  |Δ| has no direction, so a move at any angle counts.
 *   Many terms in phase at a corner make a spike, like a beat with hundreds of frequencies.
 * - A step doesn't change a point all at once.  `getFrameRules()` moves the center of the change, `c`, from -r to 1 + r,
 *   and each point eases from the old curve to the new one while it's within r of the center.
 *   So the motion at a moment is |Δ| averaged over that band, weighted by the easing's slope:  the moving average comes from the animation itself.
 * - Background:  notes at a steady rate on the step's own clock, as loud as the motion between the spikes.
 *   Each is as loud as one term that moves that much would be:  a term's share is how far it moves, and it plays at √share.
 * - Accents:  one more note on each spike that stands well above its neighborhood.  At a star's corners, in the last step.
 *   Offline, so the whole step is known first, and each accent lands on its peak.
 * - Many small terms mostly cancel, so they move the picture much less than their shares add up to.
 *   So this is quieter than `sprinkle()` and `capped()`, which play the total share.
 * @module
 */

/** What a term needs, for {@link motionCurve}. */
export type MotionTerm = {
  readonly frequency: number;
  /** Its share of the total amplitude, 0 to 1. */
  readonly share: number;
  readonly phase: number;
};

/** For {@link motionCurve}. */
export type MotionCurve = {
  /** The center of the change, `c`, at each point:  evenly spaced, from -r to 1 + r. */
  readonly centers: Float64Array;
  /**
   * How far the picture is moving there:  |Δ| averaged over the band that's changing.  In shares of the total amplitude, like a term's share.
   * 0 at both ends, where the band is off the path.
   */
  readonly motion: Float64Array;
};

/**
 * The motion across a step, at `resolution` points per unit of `t`.
 * @param halfWidth `getFrameRules()`'s r:  how much of `t` changes at once, on each side of the center of the change.
 */
export function motionCurve(
  terms: readonly MotionTerm[],
  halfWidth: number,
  resolution = 8192,
): MotionCurve {
  /** |Δ| at t = i / resolution, from 0 to 1. */
  const size = resolution + 1;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (const { frequency, share, phase } of terms) {
    // Turn a phasor one grid step at a time:  no trig in the loop.
    const angle = (2 * Math.PI * frequency) / resolution;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    let x = share * Math.cos(phase);
    let y = share * Math.sin(phase);
    for (let i = 0; i < size; i++) {
      re[i] += x;
      im[i] += y;
      const next = x * cosine - y * sine;
      y = x * sine + y * cosine;
      x = next;
    }
  }
  const magnitude = re.map((x, i) => Math.hypot(x, im[i]));
  const radius = Math.max(1, Math.round(halfWidth * resolution));
  /** The library's `ease()`, (1 - cos πu) / 2, as used by `makeEasing()`. */
  const ease = (u: number) => (1 - Math.cos(Math.PI * u)) / 2;
  const weights = Array.from(
    { length: 2 * radius },
    (_, m) => ease((m + 1) / (2 * radius)) - ease(m / (2 * radius)),
  );
  const count = resolution + 2 * radius + 1;
  const centers = new Float64Array(count);
  const motion = new Float64Array(count);
  for (let j = 0; j < count; j++) {
    centers[j] = (j - radius) / resolution;
    // The band is c - r to c + r, which is t index j - 2r to j.
    let total = 0;
    for (let m = 0; m < weights.length; m++) {
      const i = j - 2 * radius + m;
      if (i >= 0 && i < size) {
        total += weights[m] * magnitude[i];
      }
    }
    motion[j] = total;
  }
  return { centers, motion };
}

/** For {@link planMotion}.  Everything is optional. */
export type MotionOptions = {
  /** The background's notes, on the step's own clock, so they speed up and slow down with Step. */
  readonly notesPerSecond?: number;
  /** An accent needs this many times the median motion around it. */
  readonly prominence?: number;
  /** The median is over this long, centered on the note.  Longer than the gap between two spikes, so the spikes don't raise it. */
  readonly neighborhoodSeconds?: number;
  /** A peak must be the largest this far on each side, so no two accents are closer than this. */
  readonly accentSpacingSeconds?: number;
};

/**
 * The defaults, from Scratch 48, whose last step (4 s, all small terms) has 14 corners in each of three circuits.
 * They put an accent on 34 of those 42 corners, and 1 elsewhere.  The weakest corners stand only 1.3 to 1.5 times above the median.
 * Steps 18 and 19 have a few small terms beside the big ones:  1 to 6 accents in a step, as loud as the big terms' hits.
 * A 0.5 s neighborhood often held two corners (about 260 ms apart), which raised the median.  Prominence 2.5 or 3 missed half the corners.
 */
export const MOTION_DEFAULTS = {
  notesPerSecond: 6,
  prominence: 2,
  neighborhoodSeconds: 1,
  accentSpacingSeconds: 0.12,
} as const;

/** One note.  It plays at `seconds`, at the end of its "turn", which started at `fromSeconds`, like a term's turn. */
export type MotionNote = {
  readonly fromSeconds: number;
  readonly seconds: number;
  /** How loud:  the share of a term that moves this much. */
  share: number;
};

/** The median of `values` from `from` to `to`, inclusive.  At most about 256 of them, evenly spaced. */
function median(values: Float64Array, from: number, to: number) {
  const stride = Math.max(1, Math.floor((to - from) / 256));
  const picked: number[] = [];
  for (let i = from; i <= to; i += stride) {
    picked.push(values[i]);
  }
  picked.sort((a, b) => a - b);
  return picked[Math.floor(picked.length / 2)];
}

/**
 * The notes for one step's {@link MotionCurve}.
 * - Accents:  each point that's the largest within `accentSpacingSeconds` on each side, and at least `prominence` times the median within `neighborhoodSeconds`.
 *   As loud as the motion above that median.  So a step that moves evenly everywhere has no accents.
 * - Background:  `notesPerSecond`, evenly spaced in `c`.  Each is as loud as the median within `neighborhoodSeconds`:  the motion between the spikes.
 * - A background note within half a background gap of an accent joins it:  its share goes to the accent, so the two don't flam.
 *
 * The curve should be only the terms nobody else plays.  An early version found the accents in every term of the step,
 * and in Scratch 48's Top step 19, where 19 big terms play as themselves, its accents were louder than any of them.
 * @param seconds When the center of the change gets to each point, in seconds.  Increasing.
 */
export function planMotion(
  curve: MotionCurve,
  seconds: ArrayLike<number>,
  options: MotionOptions = {},
): { readonly background: MotionNote[]; readonly accents: MotionNote[] } {
  const notesPerSecond =
    options.notesPerSecond ?? MOTION_DEFAULTS.notesPerSecond;
  const prominence = options.prominence ?? MOTION_DEFAULTS.prominence;
  const neighborhoodSeconds =
    options.neighborhoodSeconds ?? MOTION_DEFAULTS.neighborhoodSeconds;
  const accentSpacingSeconds =
    options.accentSpacingSeconds ?? MOTION_DEFAULTS.accentSpacingSeconds;
  const { motion } = curve;
  const n = motion.length;
  if (seconds.length != n) {
    throw new Error("wtf");
  }
  const last = n - 1;
  /** The first index at or after `time`, or the last index. */
  const indexAt = (time: number) => {
    let low = 0;
    let high = last;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (seconds[middle] < time) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return low;
  };
  const medianAround = (i: number) =>
    median(
      motion,
      indexAt(seconds[i] - neighborhoodSeconds / 2),
      indexAt(seconds[i] + neighborhoodSeconds / 2),
    );
  const gapSeconds = 1 / notesPerSecond;

  const accents: MotionNote[] = [];
  for (let i = 1; i < last; i++) {
    const value = motion[i];
    if (!(value > motion[i - 1] && value >= motion[i + 1])) {
      continue;
    }
    let largest = true;
    const to = indexAt(seconds[i] + accentSpacingSeconds);
    for (let j = indexAt(seconds[i] - accentSpacingSeconds); j <= to; j++) {
      // Strictly larger before, or as large after:  a flat top counts once, at its start.
      if (j < i ? motion[j] >= value : j > i && motion[j] > value) {
        largest = false;
        break;
      }
    }
    if (!largest) {
      continue;
    }
    const around = medianAround(i);
    if (!(value > around && value >= prominence * around)) {
      continue;
    }
    accents.push({
      fromSeconds: Math.max(
        accents.at(-1)?.seconds ?? seconds[0],
        seconds[i] - gapSeconds,
      ),
      seconds: seconds[i],
      share: value - around,
    });
  }

  const background: MotionNote[] = [];
  const noteCount = Math.max(
    1,
    Math.round(notesPerSecond * (seconds[last] - seconds[0])),
  );
  let previous: number | undefined;
  for (let k = 0; k < noteCount; k++) {
    const from = Math.floor((k * n) / noteCount);
    const to = Math.min(last, Math.floor(((k + 1) * n) / noteCount));
    const middle = Math.floor((from + to) / 2);
    const at = seconds[middle];
    const fromSeconds = previous ?? at - (seconds[to] - seconds[from]);
    previous = at;
    const share = medianAround(middle);
    if (!(share > 0)) {
      continue;
    }
    const near = accents.find(
      (accent) =>
        Math.abs(accent.seconds - at) < (seconds[to] - seconds[from]) / 2,
    );
    if (near) {
      near.share += share;
    } else {
      background.push({ fromSeconds, seconds: at, share });
    }
  }
  return { background, accents };
}
