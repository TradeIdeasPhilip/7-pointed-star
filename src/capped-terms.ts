/**
 * The arithmetic for `capped()` in `fourier-sounds.ts`:  a step's terms, with the ones too fast to hear moved to a band of slots just under a cap, then gathered into a few voices.
 * Pure, with no browser imports, so Node can check it on real circuits.
 *
 * The author's rules (2026-12-19, after Scratch 44 and 45):
 * - A term slow enough to hear plays as it is.  A low frequency mixed in with a lot of high ones still plays like normal.
 * - A term too fast tops out near the cap, never drops to something slow.  So the rhythm keeps rising, then levels off.
 *   (`sprinkle()`, in Scratch 44, slowed everything to a turn or two, and the sudden drop was easy to hear.)
 * - Every term counts, the small ones too.  Terms that land on the same rhythm add their shares, so the power is the same.
 * - Past a few voices it all sounds alike.  In Scratch 45, step 16 (5 or 6 terms, up to 5.6 turns a second) was as busy as the ear could follow,
 *   and steps 17 to 19 (up to 24 terms, up to 14 turns a second) sounded about the same.  So freeze it there.
 * - Step 16 sounded continuous, not rhythmic:  bells and thumps, like an arcade.  Its terms turned 12, 14, 19, 21 times:  different rhythms.
 *   So the fast terms are spread over several rhythms, never piled onto one.
 * @module
 */

/** For {@link planCapped}.  Everything is optional. */
export type CapOptions = {
  /** No term plays faster than this, in turns per second.  Terms at or under it play as they are. */
  readonly maxTurnsPerSecond?: number;
  /**
   * The slots for the faster terms run from this share of the cap up to the cap.
   * 0.6 with a cap of 6:  3.6 to 6 turns a second, 14 to 24 turns in a 4 s step.
   */
  readonly bandFrom?: number;
  /** The most voices a step gets.  The smallest voices join their nearest neighbor until there are this many. */
  readonly maxVoices?: number;
};

/** The defaults, from Scratch 45. */
export const CAP_DEFAULTS = {
  maxTurnsPerSecond: 6,
  bandFrom: 0.6,
  maxVoices: 6,
} as const;

/** What a term needs, for {@link planCapped}. */
export type CappableTerm = {
  /** `|f|`, how many times it turns in its step. */
  readonly turns: number;
  readonly down: boolean;
  /** Its share of the total amplitude, 0 to 1. */
  readonly share: number;
};

/** One voice:  a rhythm, a direction, and the terms that play as it. */
export type CappedVoice<T extends CappableTerm> = {
  /** How many times it turns in the step. */
  readonly turns: number;
  readonly down: boolean;
  /** The sum of its terms' shares. */
  share: number;
  readonly terms: T[];
};

/**
 * A step's terms as a few voices.
 * 1. The slots are every whole number of turns from `bandFrom × cap` to the cap, for this step's length.
 * 2. A term at or under the cap keeps its turns.
 *    The faster ones, by `|f|`, fastest first:  the first gets the top slot, the next the one below, and so on, around again from the top when they run out.
 *    So one fast term plays at the cap, and many are spread evenly over the band.  The same `|f|` both ways shares a slot.
 * 3. Terms with the same turns and direction are one voice, and their shares add.
 * 4. While there are more than `maxVoices`, the voice with the least share joins the nearest one in speed (log turns):
 *    the same speed the other way first, and the same direction on a tie.
 *    It takes that voice's turns and direction.
 * @param sweepSeconds How long the step's terms take to turn, from the start of the first turn to the end of the last.
 * @returns The voices, slowest first.
 */
export function planCapped<T extends CappableTerm>(
  terms: readonly T[],
  sweepSeconds: number,
  options: CapOptions = {},
): CappedVoice<T>[] {
  const maxTurnsPerSecond =
    options.maxTurnsPerSecond ?? CAP_DEFAULTS.maxTurnsPerSecond;
  const bandFrom = options.bandFrom ?? CAP_DEFAULTS.bandFrom;
  const maxVoices = Math.max(1, options.maxVoices ?? CAP_DEFAULTS.maxVoices);
  const top = Math.max(1, Math.floor(maxTurnsPerSecond * sweepSeconds));
  const bottom = Math.min(
    top,
    Math.max(1, Math.ceil(bandFrom * maxTurnsPerSecond * sweepSeconds)),
  );
  const slotCount = top - bottom + 1;
  const fast = [
    ...new Set(
      terms.filter((term) => term.turns > top).map((term) => term.turns),
    ),
  ].sort((a, b) => b - a);
  const slotOf = new Map(
    fast.map((turns, index) => [turns, top - (index % slotCount)]),
  );
  const byKey = new Map<string, CappedVoice<T>>();
  for (const term of terms) {
    const turns = slotOf.get(term.turns) ?? term.turns;
    const key = `${turns} ${term.down}`;
    const voice = byKey.get(key);
    if (voice) {
      voice.share += term.share;
      voice.terms.push(term);
    } else {
      byKey.set(key, {
        turns,
        down: term.down,
        share: term.share,
        terms: [term],
      });
    }
  }
  const voices = [...byKey.values()];
  while (voices.length > maxVoices) {
    let smallest = 0;
    voices.forEach((voice, index) => {
      if (voice.share < voices[smallest].share) {
        smallest = index;
      }
    });
    const [small] = voices.splice(smallest, 1);
    const distance = (voice: CappedVoice<T>) =>
      Math.abs(Math.log2(voice.turns / small.turns)) +
      (voice.down == small.down ? 0 : 1e-9);
    let nearest = voices[0];
    for (const voice of voices) {
      if (distance(voice) < distance(nearest)) {
        nearest = voice;
      }
    }
    nearest.share += small.share;
    nearest.terms.push(...small.terms);
  }
  return voices.sort((a, b) => a.turns - b.turns);
}
