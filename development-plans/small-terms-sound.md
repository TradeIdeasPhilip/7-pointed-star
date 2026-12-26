# Sound for the small terms

Written 2026-12-16, after Scratch 42 (№42).

## Status, 2026-12-17

The first try is in, for Scratch 44:  `noiseBins()`, kind 3 below, passed to `fourierSounds()` as `residue`.
- The line is still `settings.minShare`, not K per step.  Everything that played before plays the same, and only the silent terms become noise.  The simplest place to start.
- Bins by `|f|`, half an octave each, touching (Q 2.9).  Each bin's pitch is what `hum` would give its middle frequency, so it follows Step's easing.  Clamped to 150 Hz to 8 kHz.
- Each bin is as loud as a hum of its share (the same RMS), by the band-pass's noise bandwidth, (π/2)(f/Q).  `level` scales it.
- Each file starts its noise somewhere else, seeded by its name:  Scratch 44's two circuits are the same circuit, at the same times.
- `fourierSounds()`'s line says how many small terms played, and in which steps.  A step with a few small terms under its big ones gets a little wind too.
- Not heard yet when written.  Knobs:  `level`, `q` (higher whistles, lower hisses), `octaves` (higher is brighter), `binsPerOctave`.

The author's verdict:  "It just sounds like noise.  Almost like static or white noise.  Can we get the instruments playing much more slowly."
So, the same day, `sprinkle(instrument)`, kind 1, though not random:
- The step's small terms, sorted by `|f|`, cut into `voices` groups (3) of about the same share.  Each group is one made-up `TermEvent`, played by the real instrument.
- Its share is the group's total.  Its direction is the one with more share.  It follows the step's clock and ends with the step.
- Few turns:  the fastest group `maxTurnsPerSecond` (1), the others in proportion, at least 1, and each at least one more than the group below.
  For Scratch 44's last step, about 3 s, that's 1, 2 and 3 turns:  with an arpeggio, about 8 notes a second.
- Pitch by group, slow to fast:  `semitones`, -12, 0 and 12 by default.  Octaves can't clash.
- Not heard yet when written.  Knobs:  `voices`, `maxTurnsPerSecond`, `semitones`.  And `louder()` around the instrument, if the step sounds too loud or too soft.

The author used it in Scratch 44 (№44, published) and wasn't crazy about it:  "The frequency suddenly seemed to drop a lot for the last two steps.
I could clearly hear very low frequencies, like at the beginning of the demo.  The output frequency was discontinuous, initially going up and up then suddenly we change modes and the frequency drops by a lot."

## Status, 2026-12-19:  `capped()`, the third try

What the author heard in Scratch 45 (drums, glockenspiel ↕, marimba ↕, three circuits, 4 s steps):
- Step 16 was the most the ear could take apart:  "continuous without being rhythmic", bells and thumps, "like being in an arcade or casino and all of the machines are going off at once".
  Measured:  5 or 6 terms per circuit, `|f|` 12 to 22, up to 5.6 turns a second, 21 to 27 turns a second per circuit.
- Steps 17 to 19 sounded about the same, the drums a little quieter and more distorted.  Up to 24 terms, up to 14 turns a second, up to 190 turns a second per circuit.
- Step 20 (954 terms, every one under `minShare`) was quiet again.
- "It's tempting to freeze the sound at what I heard at step 16."

The author's rule:  "top out somewhere and use frequencies near or at the cutoff point when the actual frequencies are too high.
If I were to mix a low frequency in with a lot of high frequencies, then the low frequency should play like normal, and the high frequencies should be capped and binned and fixed."

So `capped(instrument)`, an `Ensemble`:  it hears every term of a step, small ones included, in place of an instrument.  The arithmetic is `planCapped()` in `src/capped-terms.ts`, pure, so Node can check it.
- The cap is 6 turns a second.  A term at or under it plays as it is.
- The slots are every whole number of turns from 60% of the cap to the cap:  14 to 23 in a 4 s step.
  The faster terms, fastest first, take the slots from the top down, and around again:  one fast term plays at the cap, many spread evenly.  This is the author's first idea, bins and modulo, with the order kept.
- Same rhythm and direction, one voice, shares added.  Then the smallest voice joins its nearest neighbor until there are 6.
- No pitch changes.

The first try at this pinned everything to one curve that leveled off at the cap.  On Scratch 45's step 20 that made two loud voices at 24 turns, up and down at once:  a steady pulse, not an arcade.  So the slots.

Checked in Node on Scratch 45's real terms (the table is in the conversation of 2026-12-19, not saved):
- Steps 0 to 16 are exactly as before.
- Steps 17 to 20 are 6 voices each, at different rhythms between 15 and 23 turns, about 28 turns a second per circuit.  Step 20 is about 1% per voice, louder than step 16's 0.6%, as its motion is bigger.
- Two low terms mixed with 300 high ones:  the low ones play as they are, and the high ones become four voices from 16 to 22 turns.
Not heard yet when written.  Knobs:  `maxTurnsPerSecond`, `bandFrom`, `maxVoices`.

The author's verdict, №45:  "That worked exactly as described.  It was nice."

## Status, 2026-12-21:  `following()`, the fourth try

The author went back to `sprinkle()` for №47 and Scratch 48:  "interesting, especially in 47 where I was already working with several different instruments."
But "it makes some obvious discrete sounds, and they seem to come at randomish times."  The question:  can the sound be more *accurate*, and match what the eye sees?

The author's idea (2026-12-19):  late in a star's animation most of the path stays still, and specific parts, the corners, change a lot.
Like a beat, but with hundreds of frequencies:  many terms in phase at a corner, cancelling everywhere else.
Compute the size of the new terms' sum (the complex magnitude, so no direction is favored), smooth it, and use it as the loudness.
Whole notes, one volume each, so no 250 ms sample gets chopped.  And catch the big spikes with a second sound on top.

Measured on Scratch 45, then 48 (lazy circuits, 14 corners each, a corner every 260 ms in a 4 s step):
- The last step's motion spikes at the corners, 2 to 5 times the median, mostly 20 to 75 ms wide at half height.
  Steps before that move more evenly.
- Sampling once at the start of each note would land in a spike's top half only 15 to 35% of the time.  But the render is offline:  the whole step is known first.
- The smoothing is the animation's own.  The sweep changes a band of `t`, ±r around its center, with the library's `ease()`, so the motion at a moment is |Δ| averaged over that band.

So `following(voice)`, a residue.  The arithmetic is `motionCurve()` and `planMotion()` in `src/motion-curve.ts`, pure, so Node can check it.
- The motion curve is the small terms' only.  The big terms are the instrument's, as before, and so are the steps without small terms.
- Background:  6 notes a second on the step's clock, each as loud as one term moving as much as the median over 1 s.  A term's share is how far it moves, and it plays at √share, so one term is unchanged.
- Accents:  one more note on each peak that's the largest within 120 ms on each side and at least twice that median.  As loud as the peak above the median.
  The background note nearest an accent joins it, shares added, so they don't flam.
- A voice, not an instrument:  each note has its own volume.  `accent` can be another voice.  `backgroundLevel` and `accentLevel` scale each.
- `TermEvent` has `sweepHalfWidth`, the r, for this.  A residue may return a few words, which go in the console line:  "step 20:  12 notes + 12 accents".

Checked in Node on Scratch 48's real terms:
- The last step:  34 of the 42 corners get an accent, and 1 accent lands elsewhere.  The weakest corners stand only 1.3 to 1.5 times above the median.
- A 0.5 s neighborhood often held two corners, which raised the median.  Prominence 2.5 or 3 missed half the corners.
- Accents from every term of the step, not just the small ones, were tried first:  in Top step 19, where 19 big terms play as themselves, they were louder than any of them.
- Much quieter than `sprinkle()` in the last step (gains about 0.02 to 0.045, against 0.05 to 0.067):  many small terms mostly cancel, so they move the picture less than their shares add up to.
  About as loud as the big terms' hits in step 19.  Use the levels if it's too quiet.
Not heard yet when written.  Knobs:  `notesPerSecond`, `prominence`, `neighborhoodSeconds`, `accentSpacingSeconds`, `accent`, `backgroundLevel`, `accentLevel`.

## Status, 2026-12-25:  pictures first, then a roll with an envelope

The author's revision of the envelope idea:  "A realistic simulation would never lead to one single drum beat or cymbal crash each time the path is making a big change.
You'd hear noise the whole time, but the noise would get louder and quieter."
So repeat one clip over and over at `capped()`'s top rate, and use |the sum of the new terms| as its envelope, sampled about 60 times a second.
First, show that number on the screen, in Scratch 57:  the Fourier Night Sky.  Not seen by the author yet when written.

The number is ready to reuse:  `fourierMotionAt()` in `src/fourier-motion.ts`.  What it settles for the sound:
- **The scale.**  Normal is √(the sum of the squares of the step's amplitudes), so there's nothing to measure ahead of time.
  In Scratch 56's last step, normal frames are about 1 and the sharp corners are 3.4 to 6.6:  11 to 16 dB louder.
- **When.**  The sweep's center is only on the curve part of the time.  Outside that, silence, or the neutral level.
- **How often.**  60 times a second is enough, but take the largest value in each 1/60 s, not one point:  a corner's spike lasts about 9 ms.

Ideas for the first try (Claude's):
- One hit every 167 ms (6 a second) leaves gaps.  A corner between two hits would only turn up the tail of the last one.
  Overlap 3 or 4 copies, evenly offset, so there's always something ringing.  A drum roll is the same idea.
- Give each spike a release of 100 to 150 ms, like the sky's afterglow.  9 ms of any instrument is only a click.
- Start with something that rings:  crash cymbal or gong.  Woodblock and marimba decay between hits.
- An envelope with 0 or 1 new terms is flat.  Let the real instrument play those steps, as `capped()` does, and use this only for steps with many terms.
- Corner 0 is at both ends of the curve, so it sounds twice, once at the start of the sweep and once at the end.

## The problem

`settings.minShare` in `src/fourier-sounds.ts` is 0.001:  a term with less than 0.1% of the total amplitude makes no sound.
In Scratch 42 the last term group held 4% of the amplitude, more than most groups, but every term in it was under 0.05%.  So that step was silent while the picture was still moving.
Frequency had nothing to do with it.  21 turns isn't fast; it was the cutoff.

## The requirements (the author's)

- Volume should roughly follow the amount of motion on screen.  A step's motion is its group's share of the amplitude.
- No silence while something moves.
- Ideally a listener can't tell where the real terms stop and the fake ones start.  It might even sound better than real, since we can leave out anything that sounds bad.
- Keep the character of the instrument.
- How the author makes Term Groups:  Rebuild at a minimum share (3%), join the last two groups so the last isn't smaller, and join groups where there's not enough action.
  So the last group is usually the biggest by share, and has by far the most terms.

## The key fact:  loudness already adds up right

Each term plays at `masterGain × √share`, so its power is proportional to its share.
Many small terms at unrelated times add by power, not by amplitude.  So if no term is dropped, a step's total power is proportional to its group's share:  loudness follows motion.
The problem is only the cutoff.  Fold the small terms in; never round them off one at a time.

## The plan:  the K biggest terms are real, the rest is a residue

For each step:
1. The K largest terms (K about 6 to 10) play with the chosen instrument, as now.
   Ears follow maybe 3 to 5 lines at once; beyond that it's texture.  The loudest sounds in every step are real, so there's no switch to hear.
2. Every other term goes in a bin, adding its share to the bin.  A bin plays at √(its total share), so power is conserved.
   `minShare` can go away, or drop to something tiny.

### Bins

- By log frequency:  octaves, or thirds of an octave, as vocoders and equalizers do.  Each term goes to its nearest bin.
  (The author's first idea was modulo for terms without an exact bin.  Nearest by log keeps the shape:  high stays high, low stays low.)
- Clamped to the range worth playing:  terms beyond it go to the end bin.  Few bins, however many terms.
- Separate bins for positive and negative frequencies, so ↕ voices keep their direction.
- The author's listening test sets the range:  play each voice at different rates and find where it stops being recognizable.
  That also gives each instrument its own hum threshold, instead of one global `humFromTurnsPerSecond` (15).  Around 15 to 20 hits a second, hits blur into a pitch anyway.  A woodblock stays clear faster than a tubular bell.

### What a bin sounds like, closest to real first

1. **A sprinkle of the same instrument.**  Random hits (phil-lib's repeatable random, seeded by circuit and step), at the bin's total turn rate, capped, each hit's gain set to keep the power.
   More small terms, a denser rain of marimba.  Best for keeping the character and hiding the switch.
2. **A few detuned sines per bin**, following Step's easing like `hum`.  A shimmer or chorus.
3. **Band-pass filtered noise** at the bin's pitch:  wind or rain.  Cheapest, and honest, since that's what thousands of tiny things sound like, but the most obviously different.

Try 1 first.  Keep 3 as a crayon.

## How it fits the code

An `Instrument` sees one `TermEvent` at a time.  A residue has to see every term in a step together.
So it's a wrapper, the way `auto()` and `firstRanks()` are:  something like `residue(k, real, texture)`.
It needs a hook where `fourierSounds()` has all of a step's events, before they're rendered one by one.  `termEvents()` already makes them all, with `step` and `rank`.
No existing voice changes.

## Questions to settle when we start

- K fixed, or "real until the real terms hold some share of the step"?  (The first try uses `minShare` as the line.)
- Does a step with only a few terms get a residue at all?  (Probably no bins at all, and nothing changes.)
- The pause after a step:  does the residue stop with the motion, like everything else?  Probably.
- Check it on Scratch 42's circuits, whose last group was silent.
