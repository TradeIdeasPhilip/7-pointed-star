# Sound for the small terms

Written 2026-12-16, after Scratch 42 (№42).  Not started.  The author wants to come back to this soon.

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

- K fixed, or "real until the real terms hold some share of the step"?
- Does a step with only a few terms get a residue at all?  (Probably no bins at all, and nothing changes.)
- The pause after a step:  does the residue stop with the motion, like everything else?  Probably.
- Check it on Scratch 42's circuits, whose last group was silent.
