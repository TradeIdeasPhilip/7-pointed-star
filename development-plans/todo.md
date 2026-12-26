# To do

What's left that this project can finish by itself, easiest first.  **Updated 2026-12-25.**
Each item is a line or two, with a link to the plan that has the details.  Check items off, or delete them, as they're done, and keep the date current.
Library work is in [library-issues.md](library-issues.md), and in the library's own plans.

## Done 2026-12-25

- `fourierMotionAt()` in `fourier-motion.ts`, and the Fourier Night Sky that shows it:  a flash when a step's new terms all agree.  Scratch 57.
- `copyChapter()` and `install()` in `quick-and-dirty-support.ts`:  start a slide from an old one, or merge two, from a script.  `setUp()` in `scratch-57.ts` is the example.

## Done 2026-12-21

- `following(voice)` in `fourier-sounds.ts`, the arithmetic in `motion-curve.ts`:  the small terms as the picture moves, a background and an accent on each spike.  Scratch 48.

## Done 2026-12-19

- `capped(instrument)` in `fourier-sounds.ts`, the arithmetic in `capped-terms.ts`:  every term of a step, slow ones as they are, fast ones in slots just under a cap, never more than 6 voices.  Scratch 45.

## Done 2026-12-17

- A `residue` for `fourierSounds()`:  the terms under `minShare`, a step at a time.  `noiseBins()` makes them wind; `sprinkle()` makes them a few slow voices on the same instrument.  Scratch 44.

## Done 2026-12-16

- `sirenWhistle()` in `fourier-sounds.ts`, `kit.siren`:  spins up onto each turn's end, then down until the next.

## Done 2026-12-13

- The library at `^0.8.12`.  0.8.11 fixed library-issues items 46, 49 and 50:  easings a save can name, a new clip on the timeline at once, and a save that checks only its own sounds.
  `commit()` uses the library's `canSaveEasing()`, and `hold` comes from the library.
- `ToCommit` and `fitSchedule()` moved from `scratch-38.ts` to `quick-and-dirty-support.ts`.  `Rescheduler` uses `fitSchedule()` for its arithmetic.
- `groupCount()` in `fourier-panel.ts` replaces six copies of "how many term groups".  `scratch33()` and `scratch38()` change names and durations after `commit()`, so a throw changes nothing.
- `scratch33()` moved to `scratch-33.ts`.  The `evenSteps()` example uses `fitSchedule()` and `groupCount()`.

## Done 2026-12-12

- The library at `^0.8.10`:  GUI fixes only, no API changes.
- A save waits for the `onReload` scripts, so a sound a script makes gets in (`quick-and-dirty-support.ts`, library-issues item 48).
- Sounds are files in the voiceover folder, made only when missing or forced, from Make missing sounds and Remake sounds buttons.  A clip is placed once, then it's the author's to move.
  Script buttons can be async.

## Done 2026-12-11

- `src/fourier-sounds.ts`:  sounds for Star Circuits, a box of crayons, with up and down voices for terms that turn opposite ways.  CC0 samples in `public/sounds/`.
  Examples in `quick-and-dirty.ts`, all skipped:  Scratch 35 first, then 36, then 37 once Scratch 33 is pasted into it.

## Done 2026-12-08

- `src/quick-and-dirty.ts` and `src/quick-and-dirty-support.ts`:  scripts in a file that reruns on every ⌘S, with `onReload()`, `commit()` and `addButtons()` (CLAUDE.md).
  `dump()` takes `from`, and a script panel's text box keeps its value across reloads.

## Done 2026-12-04

- The library at `^0.8.8`.  It brought ◀ ▶ by keyframe and by whole value, and named backups in the Load dialog, both waiting here.
  Every Step schedule sets `wholeValueSteps`, so Step gets the whole-value buttons.

## Done 2026-12-01

- The library at `^0.8.6`, in `package.json` and `library-issues.md`.
- `npm run fourier-analysis` also writes `data/fourier-analysis.txt`, through `tee`, with `pipefail` so a crash still fails.
  Copy Term Groups strings from that file:  the VS Code terminal drops trailing spaces on wrapped lines.
- The step panel ([editor-panels.md](editor-panels.md), "Next round of small improvements"):  Make Step end works while playing, and a Terms → console button.
- Bridges are **tunnels** now.  Tunneled Fourier, Tunneled Path, Tunneled Morph and Tunnel Color, by `label`, so the save files keep the old names.
  The code and the docs say tunnel everywhere else.  See CLAUDE.md, "The multi-color Fourier".
- `src/text-list-morph.ts` links to the library's `seamless-transitions.md`, which was `bridges.md`.

## Small

- Sound for the small terms ([small-terms-sound.md](small-terms-sound.md)):  `noiseBins()` sounded like static, `sprinkle()` dropped to slow rhythms, `capped()` worked in №45.  `following()` is in Scratch 48.
  Next, after the visuals in Scratch 57:  one clip repeated at `capped()`'s top rate, with `fourierMotionAt()` as its envelope (the plan's 2026-12-25 status).
- `scratch39Sounds()` in `scratch-39.ts` (2026-12-14):  it searches for "Top Fourier", "Middle Fourier" and "Bottom Fourier" as `StarCircuit`, but `scratch39()` works on Lazy Star Circuits.
  If they all have the default name, as in Scratch 37, the search throws.  Name them, or do as `scratch37Sounds()` does:  find all three, and give each sound a `name`.
  Its 250 ms comment about Top's woodblock is left over from Scratch 36.
  Credit for №39:  whoosh, glide and drums are all synthesized, hum included, so "Sounds were created using the Web Audio API."  No VCSL line unless a sample instrument is added.

## Medium

1. **Quick-script ergonomics** ([type-info-for-javascript.md](type-info-for-javascript.md)).
   Prototype `philDebug.globalImport()`, and typed JSDoc for the `philDebug` commands used most, so code copies between a `.js` file and the console.
   Not a priority since 2026-12-08:  scripts live in `quick-and-dirty.ts` now.  Still of interest for pure console work.
2. **Console names that last** ([console-momentum.md](console-momentum.md), "First steps").  Prototype `_`:  plain values and component addresses that survive a reload, and the selection history with it.
   Its transactions, where each retry replaces the last, needed named backups a script can make.  That request is revoked (2026-12-13, library-issues item 52):  the author names an entry in the Load window when needed.
3. **Frequencies in Term Groups,** like `f-6`, turned into ranks inside Star Circuit before the library's parser sees them ([term-ordering.md](term-ordering.md), "Later").
   Then one string means the same thing for every circuit, and keeps working when the circuit changes.
4. **Merge the multi-color Fourier copies.**  `colored-fourier.ts` and `tunneled-fourier.ts` each have copies of the library's sampling and drawing.
   One version, colored by ranges of `t` (CLAUDE.md, "The multi-color Fourier"; library-issues item 13).
5. **`Rescheduler`,** in `src/delayed-start-each.ts`.  Its doc comment lists what's left:  more than the chosen component, and any number schedule, not only Step.
   A prototype here; if it settles, a library candidate.

## Big

6. **The circuit editor** ([circuit-editor.md](circuit-editor.md)):  point at a vertex, pick one of its 15 pairings.  Its first step needs no panel.
7. **Every circuit's terms, searchable** ([enumerate-all-circuits.md](enumerate-all-circuits.md)).  The 10,000 sample is done; next is all 4,642,014.
8. **The 3D reference image, and projecting paths** ([3d-euler-circuits.md](3d-euler-circuits.md), [3d-projection.md](3d-projection.md)).  Far future.

## Waiting on the library

- `commit()` printing which Load window entry it made:  library-issues item 52, high priority.  (Naming an entry from a script is revoked, not wanted.)
- Sound effects transcribed as speech:  library-issues item 53, high priority before the first video with both sound effects and a voiceover.
- A promise for when the Visual Editor is ready, and a way for a script to show a place in it:  library-issues item 45.  Then delete the stopgap `editorReady()`.
- library-issues items 8, 13, 20, 42 and 43.
- Stereo, and a typed way for a script to provide or save a sound:  library-issues items 47, 48 and 51.
