# CLAUDE.md

A video of Fourier decompositions of Euler circuits on a 7 pointed star, built on canvas-recorder-lib.
The author makes math videos for a 3b1b / SoME audience.

## The star

7 vertices on the unit circle, every pair connected:  21 edges, 6 at each vertex.

- Step 1 (neighbors):  arcs of the circle.  Default color `myRainbow.red`.
- Step 2:  the fat star {7/2}, short chords.  Default `myRainbow.myBlue`.
- Step 3:  the thin star {7/3}, long chords.  Default `"white"`.

Vertices are only where the lines meet the circle, never where chords cross.
A path is an Euler circuit:  every edge exactly once.
Canonical form:  start at 0, go to 1 first, end at 0.  That names each loop once, whatever its start or direction.

How many there are (`npm run count-circuits`, about 50 seconds):
64,988,160 circuits; 9,284,028 after removing rotations; 4,642,014 after also removing mirror images.
Too many to keep in memory or in a `Set` (V8 caps a Set at 2^24 entries).  Generate them, and filter with `makeCanonicalTest()`.

The idea came from random-svg-tests/src/fourier-smackdown.ts:  `Edge`, `Progress` (DFS, `getUnique()`), `ShapeMaker5`, `ShapeMaker6`.
That code did the pentagram (132 circuits, 28 unique) and the hexagram (372, 66), and the count script reproduces those numbers.

## Commands

```bash
npm run dev             # Vite dev server on http://localhost:5178 (fixed port; the editor's saved state is per origin).  Opens a menu of the videos.
npm run build           # tsc + vite build → dist/ (gitignored)
npm run count-circuits  # Count the Euler circuits for 5, 6 and 7 points.  Plain Node, no browser.
npm run find-vertex-types  # How common each vertex pairing is, and pairs of circuits that show every kind.  About 25 seconds.
npm run pick-circuits   # Some circuits picked at random, the same ones each time.  About 25 seconds.
npm run fourier-analysis  # Research:  symmetries of the named circuits, then groups of 3 or 4 sampled circuits that start with the same frequencies.  About 1.5 minutes.  Also saved to data/fourier-analysis.txt (tee), to copy from without the terminal's wrapping.
npm run sample-circuits  # 10,000 random circuits and their top 40 terms → data/circuit-sample.json (gitignored).  About 35 seconds.
npm run lazy-circuits   # Every lazy circuit (two parts, the third still), three lists of 92, top 40 terms → data/lazy-circuits.json (gitignored).  About a second.
```

No test runner, no linter.  TypeScript errors surface in the IDE and on `npm run build`.

## Publishing

Every push to `master` builds the site and publishes it to GitHub Pages:  https://tradeideasphilip.github.io/7-pointed-star/
That's the menu.  Add `?toShow=7-pointed-star` or `?toShow=7-pointed-star-shorts` to go straight to a video.
The workflow is `.github/workflows/deploy.yml`, copied from riemann-surfaces-3d.
`dist/` is never committed.  To redeploy without a new commit:  Actions → Deploy to GitHub Pages → Run workflow.

One-time setup, in the GitHub repo:  Settings → Pages → Build and deployment → Source:  GitHub Actions.

`npm run build` runs `tsc` first, so a type error fails the deploy, and the live site keeps the last good version.
Each deploy also writes https://tradeideasphilip.github.io/7-pointed-star/build-info.txt:  the live commit's URL, date and title, one per line.
If its first line isn't the newest commit on `master`, the last deploy failed.  git-all-status checks this.
`npm ci` on GitHub uses the published library, so don't deploy code that needs an unpublished library change.

## Layout

- `src/main.ts`:  chooses the video.  `?toShow=` names one; without it, the page shows a menu.  Each video's code loads only when it's chosen.
  A video's key is also the `name` given to `canvasRecorder.start()`, so it names the saved work and the files in `properties/`.  Don't change one.
  Menu links open new tabs.  That started because the player's sessionStorage wasn't kept per video, fixed in library 0.8.4.
- `src/full-video.ts`:  the main video, `?toShow=7-pointed-star`.  16 × 9 units, 3840 × 2160 pixels.  The root is an InSeriesComponent of scenes.  Each scene is a fixed child with its own black background.
  1. "7 Pointed Star":  the Fourier star and the colorful star.
  2. "Vertex Pairings":  closeups of the top vertex.
  3. "Every Kind of Vertex":  two whole circuits with rounded corners, that between them show every kind of vertex.
  4. "Circuit Grid":  a Circuit Grid component, for trying layouts.
  5. "Three Circuits":  three Star Circuits, laid out like Peano vs Fourier, each in its own colors, plus a Multi Text label for each.
  6. "Like Share Subscribe":  a prototype Tunneled Fourier, cursive text where the lines between strokes fade away.  Only in this video.
  7. "Love Reason Balance":  two prototype Tunneled Morphs, Love to Reason, a pause, then Reason to Balance.  Only in this video.
     They take turns:  at 12 s the first one's Step goes to -1, hiding it, as the second one's goes from -1 to 0.  The 1 ms between those keyframes is never a frame.
  8. "Something Lead Gold":  a short demo of the progress so far, for a voiceover.  Fixed children only, at the author's request.
     Tessellating Triangles that stay still, under an In Series of two halves with a Slide Left between them.
     "Nothing to Something":  a Tunneled Fourier of "Something" from a dot.  "Lead to Gold":  a Tunneled Morph, gray to gold.
     Each half is a Duration Agnostic with a Min Duration, and its children's keyframes start at the start of that half.
  9. "Warped Paths":  three Warped Path components, a red circle, a blue fat star and a white thin star, each growing out of the center, one after another.  Ends as the finished Star Circuit.
  10. "Twisted Paths":  the same three shapes as Twisted Path components, so the stars curl as they grow.
  11. "Text Warps":  three columns of text, each a Multi Text with one of our own text effects as a child:  Zoom Into Circle, Waves: Fixed Amplitude, Waves: Fixed Frequency.
  12. "Eased Circle":  Zoom Into Circle beside Eased Circle, the same lens on the same text.  Three rounds of 4 s, one for each of Eased Circle's curves, with labels that change.
  13. "Ripples":  a page of text (Emerson's "Circles", a stand-in), and ripples spreading from the middle.  Height Mode "shrink font", so a longer text, like a whole song, still fits.
  14. "Puzzle Pieces":  a Puzzle Pieces, 30 s.  The thumbnail of Mathologer's "Epicycles, complex Fourier series and Homer Simpson's orbit", which inspired this work, cut into 16 × 9 pieces, pinned to "Blank Stare".
     The picture and the path each fill the screen.  The thumbnail says "Mathologer", giving credit.  The author may crop it for a Short.
  15. "Scratch 1" to "Scratch 13":  only a background.  The author fills these from the Visual Editor.
  The editor matches saved state by description, starting at the root.  Renaming or wrapping the root drops the saved state.
  The author prefers components added as replaceable children, so the Visual Editor can change, copy or delete them, and labels separate from what they label.
  The author's plan:  a few template slides that always match the TypeScript defaults, so the diff file says nothing about them.  Copy a template, or part of one, from the GUI to a blank slide, in either video.
  A replaceable child's constructor `description` is lost when the editor reloads it from the registry.  `named()` sets `userEditableDescription`, which is saved.
- `src/shorts.ts`:  every portrait video, `?toShow=7-pointed-star-shorts`, for YouTube Shorts.  9 × 16 units, 1080 × 1920 pixels, size locked.  Previews of the main video, one or more scenes each.
  1. "Portrait Template":  one Star Circuit and a label, laid out for a phone.
  2. "Pan and Scan Template":  an empty Slide that moves slowly across a 16 × 9 picture.  Paste a whole slide from the main video into it.
  3. "Scratch 1" to "Scratch 13":  only a background.  Except Scratch 4:  eight copies of one circuit, from `fillEightPack()`.
     Scratch 4 and 5 have buttons for their scripts, with the scene's properties:  choose the scene in the Edit list.
- `src/scenes.ts`:  `addScene()` and `named()`, shared by the videos.  Set `canvasRecorder.size` before `addScene()`, because the background fills the canvas.
  It imports `editor-messages.ts` for its side effect.
- `src/editor-messages.ts`:  the selected component's warnings, in a box called "Checks", bottom right with its properties (`canvasRecorder.addEditorPanel()`).
  Any component with an `editorMessages()` method gets one.  After the component's own panel, if it has one.
  The components only import its types, and the build leaves out a module imported only for types.  So `scenes.ts` imports it for its side effect.
  Our panels, their priorities and the reasons:  the top of `development-plans/editor-panels.md`.
- `src/setup.ts`:  everything the videos set up when they load, only imports:  components, Fourier sources and console commands.  Like `main.C` in a C++ project.
  Both videos import it, so any video can insert or paste any component, and the console commands work in both.  Add each new component, source or command here.  It was `all-components.ts`.
- `.vscode/components.code-snippets`:  type `newComponent` in a `.ts` file for a new registered component (2026-12-06):  a DurationAgnosticComponent, children allowed, one number schedule, `show()`, the registry entry.
  Type the registry key once, and the class name follows.  The key goes to `super({ registryKey, description })`, as the library's README says, so a subclass can pass its own.  Update it when the library's conventions change.
- `src/quick-and-dirty.ts`:  the author's scratch file for quick and dirty scripts (2026-12-08).  The file is the master:  edit, ⌘S, and the page reloads and runs them again.  No GUI for scripts:  VS Code is the editor.
  `setup.ts` imports it last, in both videos.  It starts with the imports, short checklists, and examples kept as `onReload.skip(…)`, so VS Code still type-checks them.
  Three ways to run a script:  on every reload (`onReload()`), from the console (`philDebug.qd_name`), or from a button (`addButtons()`).  Clean it up after the muse is done:  a script that earns a place gets its own file.
  Two jobs (the author, 2026-12-13):  a temporary home for code that has no place yet (which video, or whether it becomes shared), and a store of samples and checklists, like "Pieces to reuse".
  When a slide's code is split between this file and another, like Scratch 36's sounds here and `scratch36()` in `scratch-28.ts`, each half points to the other.
- `src/quick-and-dirty-support.ts`:  the tools for that file.  Small on purpose; grow them after real use.
  `onReload({ video, chapter?, label? }, script)`:  after every reload, once the Visual Editor is ready.  `video` is required, "main", "shorts" or "any":  both videos have "Scratch 1" to "Scratch 13", and a script for one must never change the other.
  A save waits for every `onReload` script (up to 30 s):  it wraps `philDebug.soundtrack.ready()`, since `getFramePromises()` comes after the sound is mixed (library-issues item 48).  Made for sounds kept in memory, which are files now.
  `videoKey()`:  this video's `?toShow=` key, which names the voiceover and sound files.
  `editorReady()` is a stopgap until the library says when it's ready (library-issues item 45):  it waits for the "Loading…" sign to go, then 100 ms.
  `chapter(name)`, by the name in the Edit list, anywhere in the video.  `wholeVideo()`.  `addButtons({ video, chapter }, …)`, a script panel on a chapter, by name.
  `commit(change(schedule, keyframes), …)`:  checks everything, then changes everything, all or nothing.  A table of problems, then a throw.
  The checks:  the schedule is in the video now (item 42), not twice, not empty, finite times in order, the right kind of value (no NaN), and an easing a save keeps (the library's `canSaveEasing()`, 0.8.11).
  Keyframes already the same aren't touched, and with nothing new nothing is saved, so a script on every reload doesn't fill the Load history.  It prints the old and new keyframes as code (`keyframesToCode()`), so a paste puts them back.  `hold` comes from the library since 0.8.11.
  `ToCommit` collects changes in a loop:  `add()` takes what `change()` takes, and `commit()` returns `commit()`'s summary.  From `scratch-38.ts` (2026-12-13).
  `fitSchedule({ startTime, endTime, maxStep, pauseBefore, showTime, … })`:  Step keyframes from 0 to `maxStep`, fit between two times, a pause before each step.  Pure.
  Each length is a share of the time left over, or a fixed `{ type: "ms", value }`.  The defaults:  90% moving, 10% paused, no pause before the first step.  `Rescheduler` is its console front end.
  `dump()` (`philDebug.ve_dump`) searches the chosen chapter by level, Name and class.  With no arguments it prints ready-to-paste searches.  Moved here from `delayed-start-each.ts` (2026-12-10).
  `from` starts somewhere else, like the chapter a script was given.  An assertion's error has the counts.
  The author's pattern for scripts aimed at one layout:  search with `assertMin` and `assertMax`, so the wrong chapter fails loudly.
  A prototype for the library (`library-issues.md`, item 35).
  In code, pass the class, `dump({ className: StarCircuit })`, and the result is typed.  On the console, its name as a string.
  `withSchedule(name, type, filters = {})` (`philDebug.withSchedule`):  the components `dump(filters)` finds with that schedule, each with the schedule, typed by `type`.
  `copyChapter("Scratch 56")`:  a copy of a slide that isn't in the video, a draft (2026-12-25).  Search it with `dump({ from: draft, … })`, change it with `schedule.set()`, not `commit()`.
  `install(draft)` replaces everything in the chosen chapter, its Min Duration and own sound clips included, and saves.  Inputs, changes, output, like a commit.
  To merge slides, copy both, and move values from one copy to the other.  It copies replaceable components only, all a scene has.  The copy is deep:  rebuilt components alone would share rectangles and points with the original.
  `dumpSchedules(filters = {})` (`philDebug.dumpSchedules`) prints a ready-to-paste `withSchedule()` line for each kind of schedule, with counts.
- `src/fourier-sounds.ts`:  a prototype, a box of crayons (2026-12-11).  Sound for Star Circuits, added by scripts after the fact, never by the components.  `quick-and-dirty.ts` imports it.
  `termEvents(circuit)`:  each term each step adds, with `msAtTurn(x)`, the time `x` turns in.  Turn `k` ends when the sweep's front reaches `t = k/|f|` (`getFrameRules()`), found by bisecting Step, so sounds follow Step's easing.
  Phase is ignored, frequency 0 skipped.  Checked headless against `ColoredAnimations.frameAt()`.  Works on Lazy Star Circuits too.
  Voices make one sound per turn, at its end:  `sample()`, `bell`, `drum`, `cymbal808`, `sirenWhistle()` (spins up onto each turn's end, then down until the next:  no dead air, `kit.siren`).  ↕ voices have an up and a down version:  `arpeggio()`, `glide`, `whoosh`, `chip`, `shepard`.
  `settings.downWhen`, f > 0 by the author's choice, picks "down".  f > 0 turns clockwise on screen, the way 0 → 1 goes.
  Terms under `settings.minShare` (0.1%) are silent, unless `fourierSounds()` gets a `residue`:  it hears a whole step's small terms at once.  `sprinkle(instrument)` (Scratch 44) slowed them to a few voices, and the drop was easy to hear.  `noiseBins()` sounded like static.
  Better:  `capped(instrument)`, an `Ensemble`, passed in place of the instrument.  It hears every term of a step, so no residue and no `minShare`.  Terms up to 6 turns a second play as they are; faster ones take slots just under the cap; never more than 6 voices (Scratch 45, 2026-12-19).
  `following(voice)` (Scratch 48, 2026-12-21), a residue that matches the picture:  how far the small terms move it, moment by moment.  A steady background as loud as that motion, and an accent on each spike, the corners in the last step.
  It takes a voice, not an instrument, since each note has its own volume.  `TermEvent.sweepHalfWidth` is the sweep's r, for this.  A residue may return a few words for the console line.
  Instruments pick voices:  `onTurns()`, `hum`, `tone()`, and choosers `byFrequency`, `byStep`, `firstSteps`, `firstRanks`, `auto`, `both`, `octave`, `louder`.  `kit` has ready-made ones.
  Sounds are files in the voiceover folder (2026-12-12), 32-bit float mono WAV like a take:  `<video key> [<chapter>] <name>.wav` (`soundFileName()`).  Pass `chapter: scene`, so a copied script makes its own files.
  `soundFile(fileName, force, make)` makes a file only if it's missing, or when forced, then `addLocalFile()` (`local:` URL) and `provide()`, so a remade file plays at once.
  `placeSound()` places a clip once:  if the chapter has a clip of that file anywhere, it's left alone, to move, trim or copy like a voiceover.  It moved the old `generated:` clips to their files, keeping their timing.
  `fourierSounds(circuit, instrument, { chapter, name, force, offsetMs })` is the two together, rendered offline (`OfflineAudioContext`).  Two circuits with the same name in one chapter need a `name`.
  Writing asks permission once a session, which needs a click, so scripts run from buttons:  `soundButtons(target, scratchNNSounds)` gives Make missing sounds and Remake sounds (force).
  The folder comes from the library's `dev/voice/folder.ts` (`rememberedFolder()`, `canWrite()`).  After a reload the clips are ⚠ until 🔓.  Since library 0.8.11 that only stops a save of the part where they play.
  Every clip a script adds has notes starting "♪ fourier-sounds".  `clearSounds()` removes only those, never the voiceover, and leaves the files.  `philDebug.qd_sounds` on the console:  `events()`, `play()` (after a button press), `clear()`, `kit`, `settings`.
  Everything is mono (item 47), so no panning yet.
- `src/capped-terms.ts`:  `planCapped()`, the arithmetic for `capped()`, pure so Node can check it on real circuits.  The author's rules for busy steps are at its top:  freeze at about Scratch 45's step 16.
- `src/motion-curve.ts`:  the arithmetic for `following()`, pure, no imports, so Node can check it.  `motionCurve()`:  |the sum of a step's terms| at each point, averaged over the band the sweep is changing.  `planMotion()`:  the background notes and the accents.
  `fourier-sounds.ts` itself doesn't load in Node (its imports leave off `.ts`), so keep arithmetic like this in its own file.
- `src/euler-circuits.ts`:  graph math only, no imports, so Node can run it.  Hand picked circuits (`GROUPED_7`, `INTERLEAVED_7`), the search, the duplicate filter.
  Node only strips types, so this file (and `scripts/`) can't use enums or constructor parameter properties.  `erasableSyntaxOnly` in tsconfig enforces that.
- `src/star-path.ts`:  circuit → `PathShape`, plus a record of which commands came from which edge.  Those records say where each color starts and stops.
- `src/star-sources.ts`:  registers the circuits as `FourierComponent.sources`.  Import it before constructing any FourierComponent.
- `src/svg-sources.ts`:  Fourier sources converted by hand from SVG.  "Blank Stare" is `face.html`, one piece per SVG element, in order.
  A `<circle>` or `<ellipse>` is the library's `PathShape.ellipse()` (0.8.4), which came from this file's `makeEllipse()`.
  "Hilbert 1 wide" to "Hilbert 6 wide" and "Peano 1 wide" to "Peano 3 wide":  Wikipedia's space filling curves, stretched from a square to 16 × 9 for Puzzle Pieces.
  Numbered by order:  Hilbert 1 is 2 × 2 cells, Peano 1 is 3 × 3.  ("Will It Fourier" called them "Hilbert, First Order" and "Peano Curve #0".)
  Every command, and the tunnel, gets at least one sample, so every corner is exact:  a power of 2, 4096 for Hilbert 6 and 1024 for the rest.
  A Hilbert curve's tunnel runs along the bottom.  A Peano curve's is the long diagonal, as in Peano vs Fourier.
- `src/space-filling-curves.ts`:  those curves' path strings, copied from random-svg-tests' `fourier-samples.ts`, with its attribution.  Their own file, because the strings are huge.
- `src/colorful-star.ts`:  the finished picture in three colors, not animated.  Registered as "Colorful Star".
- `src/vertex-corners.ts`:  the rounded corners at one vertex.  Shared by the next two.
  Each pair of edges gets a level:  how many pairs in its way (surrounding it, or crossing it and wider) stay closer to the vertex.
  The cut back along each edge is Corner Size × (Rounding + level × Rounding Step).  For reference images only, never mixed with a Fourier animation.
- `src/vertex-pairings.ts`:  all 15 ways to pair off the 6 edges at the top vertex, in a 5 × 3 grid, numbered 1 to 15 by rows.  Registered as "Vertex Pairings".
  The numbers are `VERTEX_PAIRINGS_7` in `euler-circuits.ts`.  Mirror images:  2 and 6, 3 and 11, 4 and 12, 9 and 13.  So 11 kinds.
- `src/rounded-star.ts`:  one whole circuit with every corner rounded, and each vertex's pairing number.  The Circuit field picks from a short list.  Registered as "Rounded Star".
  `drawRoundedCircuit()` draws a reference image into any rectangle.
- `src/colored-fourier.ts`:  the multi-color Fourier.  Each frame is drawn in pieces, by `t`, each piece the color of the edges it becomes.
  Sample i is at t = i / N, and each edge starts with a sample at its first vertex, so each run of same colored edges covers a known range of `t`.
  `samplesWithStarts()` and `getFrameRules()` are copies of the library's `samplesFromPath()` and `getAnimationRules()`, changed to expose that.
  Circle, then fat star, then thin star, with round caps, like the reference images.  Round caps leave no notch at the sharp corners of the last steps.
  `ColoredAnimations` is the animation cache each component keeps:  by circuit, thrown away when Term Groups changes.
  `coloredSource()` passes `{ keepCenter: true }` to `samplesToFourier()`, so the stars keep their frequency 0 term and the numbering from before library 0.8.0:  up to 1024 terms.
  That term is only sampling error, under a pixel, but it ranks between 98 and 502.  Leaving it out changes nothing you'd see, only the numbers after it, and many saved Term Groups in the Shorts end at 1023.
  The library's own Fourier component (slide 1's Star Fourier) leaves it out:  1023 terms.
  Step 0's dot is a line 1e-4 long, as in library 0.8.4, since Chrome skips a line of length 0.  Only the first color run, so it's the color the curve starts with.
  Every `parseTermGroups()` that knows its source passes `terms.length`, so `8-` ends at the source's last term (library 0.8.4).
- `src/tunneled-fourier.ts`:  a prototype, quick and dirty on purpose.  The multi-color Fourier for any path:  the lines that close the gaps are **tunnels**, in their own color.  Registered as "Bridged Fourier", its name before 2026-12-01, and shown as "Tunneled Fourier" (a registry `label`).
  The path is the Text field, in the cursive font.  The default is "Like / share / and / subscribe", every other line backwards so the jumps between lines are short.
  Step 0's dot is a filled circle.  Library 0.8.4 and Star Circuit draw a line 1e-4 long instead; either works.
  Fields like the library's Fourier, with Content Color (`myRainbow.yellow`) and Tunnel Color (`"transparent"`, saved as "Bridge Color") in place of Stroke Color.  A visible Tunnel Color shows every tunnel.
  `samplesWithTunnels()` and `drawTunneledFrame()` are copies of `samplesWithStarts()` and `drawColoredFrame()`; `getFrameRules()` is shared.
  A gap under 1e-6 is welded:  touching letters can be a rounding error apart, and a tunnel there would leave a hole.
  `samplesToFourier()` leaves out the frequency 0 term (library 0.8.0):  1023 terms, 0 to 1022, and the curve is centered on the average of the samples.  Bounds are moved the same way, as in the library's Fourier component.
  In the Visual Editor, the step panel from `fourier-panel.ts`, then Checks.
  `pathToTunneledSource()` turns any PathShape into terms, runs and bounds.  `tunneledSource()` is the cursive text on top of it.
  It was kept out of the Shorts at first.  Since Tunneled Path imports it, it's registered in both videos.
- `src/tunneled-path.ts`:  a prototype, quick and dirty on purpose.  Tunneled Fourier for any path, picked by name.  Registered as "Bridged Path", its name before 2026-12-01, and shown as "Tunneled Path" (a registry `label`).
  Source is a name from `FourierComponent.sources`, the library Fourier's registry, so one registration serves both.  Its suggestions are the sources with a `path`.
  The default is "Blank Stare", a face registered in `svg-sources.ts`.  A parametric or `terms` source has no gaps, so Checks says to use the Fourier component.
  The class is a copy of `TunneledFourier`, with Source in place of Text.  The sampling and drawing come from `tunneled-fourier.ts`.
  The default Dest Rect, 8 × 8 at (0.5, 0.5), fits on both videos.
- `src/tunneled-morph.ts`:  a prototype, quick and dirty on purpose.  A Fourier morph from one word to another, in the cursive font, typed into Before and After.  Registered as "Bridged Morph", its name before 2026-12-01, and shown as "Tunneled Morph" (a registry `label`).
  Each word is sampled by `samplesWithTunnels()`, 1024 samples, so sample i of one goes to sample i of the other:  matched by length, tunnels included.
  The morph is Before plus the terms of After − Before (`keepCenter`, so it ends exactly at After), with the Fourier component's sweep.  The showcase's Fourier Morph does the same with closed shapes.
  Each piece between two samples is one of four kinds:  content, tunnel, fade out (content in Before only), fade in (content in After only).  Corners are samples, so the kind only changes at a sample.
  The fades follow the RMS distance still to go (Parseval, from the terms' amplitudes), not Step, so most of the fading happens in the first steps, with the big terms.
  It draws straight lines between samples, not a smooth curve:  the ends are then exactly the words.
  Dest Rect's height is one line of the font, and the words are centered side to side, so two morphs with the same Dest Rect put a word in the same place.
  Only `full-video.ts` imports it, like Tunneled Fourier.
- `src/warped-path.ts`:  a prototype, a strawman.  Any path with every point moved by a function, to make interesting animations.  Registered as "Warped Path".
  Path is an SVG path string, read by `PathShape.fromRawString()`, so arcs work since library 0.8.3.  `CIRCLE_PATH` is two half circle arcs, and `starPath(2 | 3)` is `makePolygon()` as in `star-sources.ts`, as a string.
  Cut into its connected pieces by `cutIntoPieces()` from `path-warp-effect.ts`, about Samples points in all (1024), every corner included.  `piecesToPath2D()` strokes each piece on its own.
  `polarWarp(offset, angle)`:  radius becomes `Math.max(0, radius - offset)`, angle gets the angle added.  Offset 0 and angle 0 return the point itself, so the finished state is exactly the path.
  Fields:  Path, Radius Offset (path units, 1 → 0), Angle in degrees (not clamped), Samples, Source Rect, Dest Rect, Color, Line Width.
  Source Rect is the part of the path's own coordinates that fits in Dest Rect, the unit circle's square by default.  So the circle and both stars, with different bounds, line up.
  Any number of pieces, open or closed.  Nothing joins one piece to the next or an end to its start:  it isn't a Fourier path.  (Before 2026-11-28 it was sampled like one, with a warning.)
  Override `makeWarp()` to try another function.  Before the start of Radius Offset's first keyframe the circle shows a dot:  its cubics are 0.03% outside the unit circle, so some radius is left, and a round cap fills in.  The stars don't.
  A DurationAgnosticComponent, like Star Circuit.  Only `full-video.ts` uses it, but it's registered in both videos.
- `src/twisted-path.ts`:  a prototype, the second version of Warped Path, a subclass so the first (used in Scratch 15 of the Shorts) is untouched.  Registered as "Twisted Path".
  After Radius Offset and Angle, the point turns by Twist × `(1 - r / Effect Radius) ** Falloff Power`, where `r` is the distance after the offset.  The center gets all of Twist, and Effect Radius and beyond get none.  So lines become spirals.
  "The rim leads, the inside lags" is Angle = A and Twist = -A;  "the center leads" is Twist alone.  They differ by one rigid turn.  Twist 0 is the identity.
  Effect Radius is in the path's units, 1 by default.  It isn't taken from Source Rect, which is only the window.  Checks notes how far the path reaches.
  `WarpedPath.registryKey` is typed `string`, not the literal, so a subclass can have its own.  The scene is "Twisted Paths" in the landscape video, at 4096 samples.
- `src/puzzle-pieces.ts`:  a prototype.  A picture cut into pieces, each pinned to a point on a Fourier path.  Registered as "Puzzle Pieces".
  The picture is the component's replaceable child, anything at all:  a Test Pattern to start, or the constructor's `picture`.  Try a Static Image (a file in `public/images/`, a local file, or an https image the server allows with CORS), a drawing, an animation.
  Each piece is drawn by setting a clip and a transform, then `super.show()`, which draws the children at their own times.  `getFramePromises()` already covers them.
  Path is a name from `FourierComponent.sources` or an SVG path string.  Tunnels as in Tunneled Path; a piece is pinned to the nearest sample on the path itself, never a tunnel.
  A piece the path never reaches still gets the nearest one:  a sheet of clear acetate extends it.  Checks says how far the farthest piece is from its pin.
  The pin's `t` never changes.  The piece moves with the point and turns with the path's direction there (`pinAt()`, one sample before to one after).
  Where every piece is home is the last step at progress 1, the frame the animation ends on, so the picture is exactly whole at the end.
  Pieces that are home are drawn together, under one clip, so there are no seams.  Pieces on the move go on top, in reading order.
  Two Term Groups keyframes, both starting with the pile, a few small terms (`pileRange()`):  break apart (Step 2 down to 1), then build (1 up to the end).
  Step is 1 when Term Groups changes, so the switch can't be seen.  A negative Step hides the picture too.
  The Make Term Groups button, below Checks, remakes both keyframes for a new path, and ends Step at the new count.  `scriptPanel()` from `script-panel.ts`, one for each Puzzle Pieces.
  Its text box takes three shares of the total amplitude, "0.001 0.01 0.03":  the pile's largest term, the pile's total, and each build group's least (Rebuild's Minimum, 3%).  The third is optional.
  Use it, not the step panel's Rebuild Term Groups, which knows nothing of the pile:  it would make the switch at 5.5 s jump.
  Columns and Rows make a grid.  Override `makePieces()` for other shapes, like a jigsaw's.  Not based on Star Circuit, and it changes no existing class.
- `src/wheel.ts`:  a wooden wheel:  a washer cut from `public/images/wood-grain.jpg`, an axle filling the hole, and a handle on the rim.  Registered as "Wheel".
  Rotations are full turns, clockwise on screen, with the handle at 3 o'clock at 0.  `handleAt(timeInMs)` gives `{ x, y, r }`, the one place it's computed, so other components can attach to it.
- `src/test-pattern.ts`:  a picture for testing, made for Puzzle Pieces.  A rainbow, white toward the top and black toward the bottom, with a circle, both diagonals and a border.  Registered as "Test Pattern".
- `src/path-warp-effect.ts`:  a prototype.  The base class for Multi Text effects that move every point of the text by a function, `PathWarpEffect`.
  The first text effects made outside the library.  An effect is a direct child of a Multi Text, registered with `isTextEffect` and `hiddenByDefault`, as the library's Handwriting Effect is.  `registerPathWarp()` does that.
  Each letter is split into its connected pieces and cut into short segments (Max Segment, cached by letter), each piece warped on its own, so N pieces in give N pieces out.  No requirement that the text be one piece.
  The function works in the **Multi Text's own coordinates**, the ones Position and the Visual Editor's point markers use, not the paragraph's.  `makePlacement()` converts, from the `placed` argument the hook gets (library 0.8.4).
  Tested with all four rotations and a scaled text.  From 2026-11-25 until the upgrade to 0.8.4, it asked its `parent`, the Multi Text, with `layoutAt()` instead.
  Before 2026-11-25, with 0.8.3, the fields were in the paragraph's units.  `philDebug.textWarpsToSlideUnits()` converts a chapter's effects once (Shorts Scratch 19):  no argument to preview, `true` to change and save.
  It uses each subclass's `fieldUnits()`:  which fields are points, ys, lengths and per-lengths.
  Subclasses write `makeWarp(timeInMs)` (a `PointFunction`) and `parameterMessages()`.  A mistake in a field is a Checks warning, and the effect draws what it can.
- `src/text-warps.ts`:  the three effects, registered as "Zoom Into Circle", "Waves: Fixed Amplitude" and "Waves: Fixed Frequency".  Also `erf()`, `bell()` and the pure `zoomWarp()`.  The scene is "Text Warps" in the landscape video.
  Zoom Into Circle:  Center (a point) and three radii, Zoom Input ≤ Zoom Output ≤ Copy Verbatim.  Inside the input radius, scaled by output / input about Center.  The ring out to Copy Verbatim is a straight line in radius, squeezed to fit.  Outside, copied.
  Waves: Fixed Amplitude:  `x += A · sin(phase + π · cycles · erf((y - centerY) / σ√2))`.  The wave is tightest at Center Y because erf is steepest there.  Far away the rows all shift together by `A · sin(phase ± π · cycles)`, which is 0 only for whole Cycles at Phase 0.
  Waves: Fixed Frequency:  `x += A · bell(y) · sin(phase + 2π · frequency · (y - centerY))`.  The bell is the normal density (peak 1), not erf:  erf is an S curve, and would flip the wave's direction across Center Y instead of fading it.
  Center Y is the mean μ and Standard Deviation is σ of the bell.  The `√2` is because erf's own bell, `exp(-x²)`, has σ = 1/√2.
- `src/radial-warps.ts`:  two more text effects on `PathWarpEffect`, both radial:  a point keeps its angle around Center and only its distance changes (`radialWarp()`).
  Eased Circle:  Center, Effect Radius, Curve and Strength.  Inside Effect Radius R, r → R · f(r / R), with `f(t) = t + Strength · (g(t) - t)`.  Strength 0 is the identity, 1 is the curve itself.
  Curves:  "smooth", `t + t(1 - t)²` (center 2× at Strength 1, no crease at the edge, folds above Strength 3), "ease out" (`easeOut()`, 1.57×, crushes the text at the edge),
  "ease in out" (`ease()`, crushes the center and the edge:  a donut).  Checks gives the center's magnification, any crease, and the Strength range that doesn't fold.
  Ripples:  r → r + A · envelope(r) · front(r) · sin(2πr / Wavelength - Phase).  Radial, because what bends the picture under water is the slope of the surface.
  The envelope is 0 at Center (so no sharp point there, only breathing), 1 at Peak Radius, then ∝ r^-Falloff Power.  0.5 is a pond:  the energy spreads around the circle, so height ∝ 1/√r.
  Increasing Phase moves the crests out, one Wavelength per 360°.  Reach is the leading edge, still water beyond it:  grow it from 0 to drop the pebble.
  Too much Amplitude folds the text over itself at the crests.  `maxSafeAmplitude()` finds the limit exactly, over every phase, and Checks reports it.
- `src/fourier-panel.ts`:  Visual Editor tools for anything with Term Groups and Step, a `SteppedFourier`.  Star Circuit, Tunneled Fourier, Tunneled Path and Tunneled Morph are.
  `fourierStepPanel()`, a component's own `editorPanel`:  at the playhead, Step, the terms in and coming in, and a table of how many terms and how much of the amplitude are in, adding and left, like "Will it Fourier?".
  When Step's last keyframe isn't the number of groups, a button fixes it, with `propertyChanged()`, so it saves and undoes like any edit.
  That button has its own area, rebuilt only when the fix changes:  the report above it changes every frame while playing, and a button rebuilt every frame never gets a click.
  Under it, Terms → console:  `console.table()` of every term at the playhead (`termsTable()`).  The row number is the rank; each row has frequency, amplitude, share, group and phase.
  Then Rebuild Term Groups, with a minimum, 3% to start:  `termGroupsBySize()` replaces the Term Groups keyframe at the playhead.
  From the largest term down, a term that big gets its own group, and smaller ones are gathered until the group is that big.  The last group gets what's left.
  A starting point to edit by hand.  It doesn't touch Step:  the Make Step end button appears when the count changes.  Meant for the library's Fourier panel too, once it settles.
  `fourierMessages()`:  the library's `checkTermGroups()` and `checkStepRange()`, for `editorMessages()`.
  `{ sourceErrors: false }` when the component already says why there are no terms, as Star Circuit's Circuit line does.
  `analyzeStep()`, `describeStep()`, `formatTerms()`, `stepFix()` and `termsTable()` are pure.
  `groupCount(component, timeInMs?)`:  how many steps, the number of groups in Term Groups, by default at its last keyframe.  Scripts use it; don't copy it again (2026-12-13).
- `src/circuit-grid.ts`:  a Lattice of circles:  Fourier, reference, Fourier, reference, in reading order.  Registered as "Circuit Grid".
  A quick tool for trying layouts.  New work goes into Star Circuit instead.
- `src/star-circuit.ts`:  one circuit, as a Fourier animation and a reference image, each in its own rectangle, in one set of colors.  Registered as "Star Circuit".
  It extends `DurationAgnosticComponent`, like the library's FourierComponent.  That gives it Min Duration, 0 by default.
  So by default it takes no room on the timeline, and the scene sets the length.  The default Step ends at 22 s, so the scene needs at least that.
  Above 0, it gets a block on the timeline.  The timeline only shows children that are a `DurationAgnosticComponent`, a `PaddingComponent`, or have `setDuration()`.  A plain `implements Showable` gets no block.
  With a duration, it's also in the Edit list on its own.
  In the Visual Editor, the step panel from `fourier-panel.ts`, then Checks:  whether each Circuit keyframe parses, then `fourierMessages()`.
  A class meant to be extended:  override `drawFourier()` or `drawReference()` for variations, like the 3D reference image in `development-plans/3d-euler-circuits.md`.
  The Circuit field takes a name from `NAMED_CIRCUITS_7` (offered as suggestions) or the vertices in order, read by `parseCircuit7()`.
  A line width of 0 turns that part off, at no cost, unless Fill Color is set.  (The canvas ignores a `lineWidth` of 0, so it's handled in `setLineWidth()`.)
  Zoom (added 2026-12-05, default 1) scales the Fourier about the star's center, folded into the fit matrix.  The line width stays the same, so no Slide and no line width schedule to keep in step, as Scratch 27 needed.
  Only the Fourier, and nothing clips it.
- `src/lazy-star-circuit.ts`:  a prototype, Lazy Star Circuit, a subclass of Star Circuit (its `registryKey` is typed `string` for this).  Registered as "Lazy Star Circuit".
  Two of the three parts travel, and the third stays still:  drawn whole, behind everything, the fill included, in both rectangles.  The simpler 5 and 6 pointed stars sometimes worked better.
  Every property is Star Circuit's, so a copied layout can change its registry key and keep its colors and rectangles.  Only Circuit changes:  15 vertices, no names.
  `parseLazyCircuit7()` works out which part is left out, and Checks says so, or says what's wrong.  The reference image is a copy of `drawRoundedCircuit()` for 2 pairs at each vertex:  no pairing numbers.
  The circuits:  `npm run lazy-circuits`.
- `src/script-panel.ts`:  quick and dirty panels:  plain buttons that run a script on one scene, HyperCard style.  `addScriptPanel(scene, { title, status, buttons })`.
  Shown with that scene's properties, and only that scene's:  a pasted copy doesn't get the panel.  A button may throw; the message goes on the result line.
  A button may return a promise (2026-12-12):  "working…" until it settles, and other clicks are ignored.  A result line can have several lines.
  After a button, `refreshGUI("properties")`:  it saves, redraws, keeps the selection, and makes one undo step.  So buttons change values only, never add or remove components.
  That rebuild restarts the panel, so the result line and the text boxes' values live in the panel object.
  A text box also keeps its value across reloads, in sessionStorage, until the code's `initial` changes (2026-12-08):  every ⌘S reloads the page.
- `src/eight-pack.ts`:  eight copies of one circuit, like ✶37.  Each holds its first, second and third term groups for the end, or not:  2 × 2 × 2.
  Bright or dark circle, fat star and thin star show the three choices.  Empty term groups keep them in step, so all eight share one plain Step.
  `fillEightPack()` builds one in a scene (Scratch 4 in the Shorts), and `addEightPackPanel()` gives it buttons:  Set Term Groups, Set Steps, Set Circuit.
  The console commands are the same functions, on whatever is chosen in the Edit list:  `philDebug.eightPack`:  `find()`, `setTermGroups()`, `setSteps()`, `setCircuit()`.
  The author copies and pastes this layout, so the commands find the eight by position among the scene's Star Circuits, not by name.
- `src/four-plus-four.ts`:  scripts for Scratch 5 in the Shorts, four Star Circuits.  Buttons from `addFourPlusFourPanel()`, and `philDebug.fourPlusFour` on the console.
  Set End Time (`setEndTime()`) moves the last Step keyframe of the four, and a two-keyframe Night Sky's Bottom Color, to the end of the scene.
  Show Intro (`showIntro()`) rounds the corners from 2 s to 13 s and starts every Step at 15 s.
  This file and `eight-pack.ts` are quick, rough scripts for one template each.
- `src/scratch-27.ts`:  `philDebug.scratch27()`, for Scratch 27 in the Shorts:  a Star Circuit in a Slide, zoomed far in, zooming out in each pause between term groups.
  The Star Circuit's Step is the master.  `philDebug.scratch27(lineWidthAtZoom1 = 0.075)` gives the Slide's 𝓐 two rows for each hold in Step (two or more keyframes in a row with the same value), at its start and end.
  A function, not a class like `Rescheduler`:  one setting, so nothing to keep between runs.
  Only 𝓐's times change; its values are the author's.  Missing rows are added at zoom 1.  Extra rows, and a zoom that changes while Step moves, are console warnings.
  Fourier Line Width is rewritten each time:  `lineWidthAtZoom1` (0.075) / 𝓐 at each of 𝓐's rows.  Any chapter with one Slide and one Star Circuit.  It imports `dump()` from `quick-and-dirty-support.ts`.
- `src/scratch-28.ts`:  `philDebug.scratch28()`, for Scratch 28 in the Shorts:  three Star Circuits from `npm run fourier-analysis` ("Shared frequencies") that draw the same frequency at the same time.
  The file is the master for their Circuit, Term Groups and Step, and the chapter's Min Duration (`duration`, 90 s).  Edits to those in the GUI are overwritten.
  In each shared step, each circuit gets a head start, so all three new terms point the same way.  Less than one turn of the term:  `1/|f|` of the sweep, whose length comes from `getFrameRules()` (`r = 0.2 / |f|`).
  Measured with `frameAt()`:  within 3°, where starting together was off by 123° on average.  Step has no easing:  the circuits must sweep at the same speed.
  Each step is `work`, then `pause` (80% and 20%), plus the head starts.  `pauseAfterShared` replaces the analysis's two empty term groups.
  `philDebug.scratch31()`, in the same file, does the same for Scratch 31, with four circuits, and `philDebug.scratch36()` for Scratch 36, with the search's Group 3.  Each function holds its own circuits and passes them to `common()`.
- `src/scratch-30.ts`:  `philDebug.scratch30()`, for Scratch 30 in the Shorts:  two Star Circuits whose new terms turn together when their frequencies differ.  It writes only Step.
  In a step where each adds one term, turning the same way, the one farther from 0 takes the whole step, and the other runs faster, starting later and ending sooner, in phase.
  A step turns its term `|f| + 0.4` times (the sweep's margins), so 2 against 3 runs 2.4 / 3.4 of the step, not 2/3.  Within 1° in the real animation.
  The same frequency works as in Scratch 28.  Any other step starts and ends together.  One `console.table()`, a row for each step where both add one term.  Skip is blank, or why that step keeps the normal timing:  "😀" (step 0, only a circle, where it was a bit distracting), "0" (a frequency or amplitude of 0) or "+/-" (opposite directions).
- `src/scratch-33.ts`:  `philDebug.scratch33()`, for Scratch 33 and its copy, Scratch 37, in the Shorts:  two or more Lazy Star Circuits that take turns, one step each, down the list and around again.
  It rebuilds Step and the three part colors from nothing, and sets the chapter's Min Duration (84 s).  Circuits, Term Groups and Fill Color are by hand.  Scratch 37's sounds are `scratch37Sounds()` in `quick-and-dirty.ts`.
  It was in `quick-and-dirty.ts` until 2026-12-13.
- `src/delayed-start-each.ts`:  console commands for any chapter, no panel yet.  `dump()` was here until 2026-12-10.
  `staggeredWithin(numberOfSteps, staggerInSteps = 0.1)` (`philDebug.staggeredWithin`) rewrites every Star Circuit's Step.
  Each of the first `numberOfSteps` steps is staggered:  the circuits start it one after another, and all finish it, plus one more delay, before any starts the next.
  Then the rest run together to the end of the chapter.  Every step takes the same time.  The delay is a fraction of a step.
  `philDebug.Rescheduler`:  a class for the console, which refits the selected Star Circuit's Step to the chapter.  The arithmetic is `fitSchedule()`; override a getter to change one input.
- `src/scratch-38.ts`:  `philDebug.scratch38()`, for Scratch 38 in the Shorts:  an assembly line.  Lazy Star Circuits on a diagonal, all the same circuit, each a fixed time ahead of the next.
  A slide moves each one up a place while the last pauses, so it loops.  The first circuit is the master for Circuit and Term Groups.  It uses `ToCommit` and `fitSchedule()`.
  The model for changes `commit()` can't check (Names, Min Duration):  after `commit()`, so a throw changes nothing, then `saveOutsideChanges()`, with comments on what each one notifies.
- `src/scratch-57.ts`:  `philDebug.scratch57`, for Scratch 57 in the Shorts:  Scratch 56 with a Fourier Night Sky.  `setUp()` once, then `updateAll()` after any change.
  `setUp()` is the model for starting a slide from an old one:  `copyChapter("Scratch 56")`, change the draft, `install()` it.  It refuses to run on Scratch 56, and replaces everything in whatever else is chosen.
  `updateAll()` runs the parts in order, since two of them read Full's new Step.
  Its sound is Scratch 56's, sharing its file, until its options say otherwise (the comment there).  Scratch 56 is finished; don't change `scratch-56.ts`.
- `src/console-support.ts`:  for console commands.  `root()`, what's chosen in the Edit list, and `saveOutsideChanges()`, which saves what a command changed.
  It saves with the library's `philDebug.VisualEditor.refreshGUI("properties")` (0.8.4), which keeps the selection, in any chapter.  `philDebug.ve_saveOutsideChanges` is the same, for old snippets.
  Before 0.8.4 the console had no way to save, so `addScene()` gave each scene an invisible root panel to borrow one.  Buttons don't need this:  they save through their own panel.
- `src/tessellating-triangles.ts`:  a background of equilateral triangles in two colors.  Registered as "Tessellating Triangles".
  The fields say "▲ Color" and "▼ Color"; the code says `upColor` and `downColor`.
- `src/night-sky.ts`:  a background, a gradient from Top Color to Bottom Color with glowing stars.  Registered as "Night Sky".
  Copied from the hexagram videos (random-svg-tests 0707534, ✶39); the defaults are the old values, except Seed (it was "Good Night 🌛").  The default Rect is the whole canvas.
  Star i is the same whatever Number of Stars is, and a fraction fades in the next one.  `Random.fromString()` logs, so it keeps one generator per seed.
  Like Tessellating Triangles, a plain Showable with duration 0:  not on the timeline, and the same at any time.
- `src/fourier-night-sky.ts`:  a prototype (2026-12-25), for Scratch 57 of the Shorts.  A Night Sky whose colors follow a Fourier animation beside it.  Registered as "Fourier Night Sky".
  Night Sky's `colorsAt()` is `protected` for this, and its `registryKey` is typed `string`.  Top Color and Bottom Color are gone; Follow is new, the Name of a sibling ("Full" by default).
  It finds the sibling with `parent` on every frame, and reads its fields, not what was drawn.  So it can be drawn first, with no parent component to coordinate.
  The number becomes a color through `SKY`, at the top of the file, with a 150 ms afterglow for a flash.  Checks lists each step's biggest change.
  Its brightest color stays under 10% luminance on purpose:  the last step flashes 13 times in 3.8 s, over the web's limit of 3 a second for photosensitive viewers.
- `src/fourier-motion.ts`:  the number behind it, and no drawing.  `fourierMotionAt(component, timeInMs)`:  |the sum of the step's new terms| at the center of the sweep, compared to normal.
  Normal is √(the sum of the squares of the amplitudes), exactly the RMS of |Δ| over the curve.  So the scale needs no script and no samples.  Over 2 is rare by chance (2%).
  `undefined` is neutral:  0 or 1 new terms, Step holding still, or the sweep's center off the end of the curve (`0.2 / |f|` of the step's *first* term, 17 to 548 ms in Scratch 56).
  It takes the largest value the center passes during the frame:  a corner's spike lasts about 9 ms, half a frame.
  Not averaged over the sweep's width like `motion-curve.ts`, which flattens the spikes.  No DOM, so Node can check it.
- `src/freaky-dots.ts`:  a background, three copies of one sheet of random dots, each turned a little around Center, so the dots swirl around it.  Registered as "Freaky Dots".
  From the hexagram videos (random-svg-tests bf4e80a, ✶36), where SVG turbulence filters made 4K slow and hot.  Here each dot is an ellipse in a Path2D, turned by the canvas transform.
  The circles (a Glass pattern) only appear because the three sheets are the same dots.  The library's abandoned try, `test-project/src/showcase/freaky-dots.ts`, used three different sets, and no `moveTo()` before each `ellipse()`.
  A duration of 0, but not the same at any time:  the wiggle and any keyframes use the scene's time.
  Each 1 × 1 cell's dots come from the Seed and the cell, so they never move, and Rect is only a window.  The paths are rebuilt only when a dot setting changes, or a sheet needs dots it doesn't have.
  About 1.5 ms a frame at 4K on the author's M1, about what Night Sky costs.
  To time canvas drawing headless:  a `getImageData()` every frame moves the canvas off the GPU (31 ms here), and a full-canvas `clearRect()` lets Chrome skip the frame before it.
- `scripts/count-circuits.ts`:  the counts above.
- `scripts/find-vertex-types.ts`:  every pairing is equally common (K7 minus a vertex is K6, so the graph can't tell the pairings apart).
  At most 7 kinds fit in one circuit.  `EVERY_KIND_A_7` and `EVERY_KIND_B_7` are the first pair it found that shows all 11.
- `scripts/pick-circuits.ts`:  random circuits, with a fixed seed.  `RANDOM_7` came from here.
- `scripts/fourier-analysis.ts`:  the author's research script, in plain Node, no tsx.  Its terms come from `circuit-terms.ts`, so each term's `rank` is the number Term Groups takes.
  Term Groups only picks terms by rank, biggest amplitude first.  This research is about choosing them by frequency too.
  "Shared frequencies" reads `data/circuit-sample.json` and prints the best few groups from three searches, each circuit with its Circuit and Term Groups, ready to type in.
  Constants at the top turn each part off.
- `scripts/circuit-terms.ts`:  `decompose()`, a circuit's terms as Star Circuit animates them (the library's `samplesFromPath()` and `samplesToFourier()`, with `keepCenter`).
  Each amplitude is its share of the circuit's total, like the step panel, not a radius.  `decomposeWithTotal()` also returns the total.
- `scripts/sample-circuits.ts`:  10,000 circuits picked at random (reservoir sampling, like `pick-circuits.ts`, fixed seed), as one JSON file, one circuit per line.
  Each has its `index` in search order (a stable ID), its vertices (they paste into the Circuit field), its pairing numbers, its total amplitude, and its top 40 terms as `[frequency, share]`.
  JSON goes to stdout and progress to stderr:  `scripts/` has no Node types, so no `node:fs`.  The npm script writes to a temporary file first, so a crash keeps the last good one.
  A first step toward `enumerate-all-circuits.md`.  Read it with a dynamic `import()`, never a static one:  `data/` isn't in git, so `tsc` would fail on GitHub.
- `scripts/lazy-circuits.ts`:  every lazy circuit (Lazy Star Circuit), in three lists by the part left out, like `sample-circuits.ts` but all of them:  92 each, after rotations and mirror images.
  Records have `fixed`, `index`, `circuit` (15 vertices), `total` and `terms`, no pairings.  The three graphs are isomorphic:  vertex v → 2v mod 7 turns circle + fat star into fat star + thin star, and so on around.
  That's how the list without the circle is made, since the search needs an edge from 0 to 1.  The same 1052 circuits from 0 to 1, 152 without rotations, 92 without mirror images too, for each.
- The library loads in plain Node since 0.8.4, so `scripts/` needs no browser shim.  (`scripts/node-dom.ts` was one, until then.)
  `src/star-path.ts` runs in Node too, so it imports types with `type`.  Node only strips types, so a plain import of a type fails there.
- `public/images/`:  pictures, like `homer-simpson-mathologer.jpg`.  Refer to one as `"./images/name.jpg"`, as the library's README says for sound files.
  With `base: "./"`, that works in `npm run dev` and on GitHub Pages.  A Static Image's URL field takes the same string.
- `public/sounds/`:  CC0 samples from VCSL, mono 48 kHz FLAC, trimmed so each hit starts within 2 ms.  `SAMPLES` in `fourier-sounds.ts` names them.  Its `README.md` has each file's source, pitch and a short on-screen credit.
  Everything in `public/` is published, in git and on GitHub Pages, so only CC0 or freely redistributable files go there.  The author always credits sources:  the README, and a line on screen.
- `properties/`:  the editor's saved state, written there so it's in git.  See `properties/README.md`.
  `7-pointed-star-transcripts.json` is a copy of the voiceover transcripts, for review.  Fix words in the editor (✎ on a sound clip), never in the file.
  YouTube and QuickTime ignore the subtitle track inside the MP4.  The Save dialog's Save .vtt… (library 0.8.5) writes the file to upload:  YouTube Studio → Subtitles → Upload file → With timing.
- `development-plans/`:  plans and notes, written for the author and for future sessions.
  - `todo.md`:  what's left that this project can do by itself, easiest first, each item linking to its plan.  Start here.
  - `library-issues.md`:  problems found in canvas-recorder-lib.  Add to it; don't stop to fix the library unless it's urgent.
  - `console-momentum.md`:  making the console feel like the shell or a Lisp REPL.  Transactions (each retry replaces the last), `_` (names that survive a reload), a panel that shows them.  Ideas only.
    2026-12-08:  the author chose idea 5, the editor as the console:  `src/quick-and-dirty.ts`.
  - `enumerate-all-circuits.md`:  options for computing every circuit's Fourier terms and storing them to search.  Not started.
  - `3d-euler-circuits.md`:  the author's idea for a 3D reference image.  Far in the future.
  - `3d-projection.md`:  projecting paths and wireframes as vectors, never a rendered texture.  Camera, clipping, hidden parts, surfaces, and a flat earth that rolls up into a globe.  Discussion only, no code yet.
  - `circuit-editor.md`:  choosing a circuit one vertex at a time, and what to draw when the result is several loops.  Not started.  Nothing blocks it since library 0.7.3.
  - `editor-panels.md`:  our own tools in the Visual Editor.  Starts with what exists, what we want in priority order, and why.  Then the library brainstorm.
  - `small-terms-sound.md`:  sound for the many small terms that `settings.minShare` silences, like Scratch 42's last step.  `noiseBins()` sounded like static, `sprinkle()` dropped to slow rhythms, `capped()` worked (№45), `following()` follows the picture (Scratch 48).
  - `term-ordering.md`:  the author's tricks for ordering Fourier terms, from the hexagram videos in random-svg-tests, with commits and videos.
    Which ones Term Groups can already say, and what the others need.

## User errors

The author's rule, for every component:  a mistake in the Visual Editor is a state, not an error.
- Show a warning, in the editor or on the canvas.  Never throw, and never a dialog box.
- Save it like any other state.  Editing between two good states often passes through bad ones.
- Draw as much as still makes sense.  Values in worse shape can come back from IndexedDB or a file, so fail gracefully and make them easy to fix.
- The library's "throw when saving a file" is only for external failures, like an image or video that doesn't load.
- Assertions are still fine for the programmer's own mistakes, like the hand picked circuits checked at load time.
- `showError()` (the library's red text on the canvas) lays its text out as wide as the canvas, since library 0.8.3, and centers it.  It used to assume 16 units.
  So a component that draws it inside a rectangle scales by `rect.width / canvasRecorder.width`, never `/ 16`.  Star Circuit and Tessellating Triangles do.  Night Sky and Freaky Dots draw it across the whole canvas, with no scaling.
  Test it in the Shorts (9 wide):  a bad circuit in a Star Circuit should show centered text, as wide as the Fourier rectangle.

## The multi-color Fourier

Working in Circuit Grid and Star Circuit (`src/colored-fourier.ts`).  Slide 1's Star Fourier is still the library's one color FourierComponent.

**Tunnels** are the lines that close the gaps between a path's pieces, so it can be one closed loop, usually hidden.  Tunneled, tunneling.  They were called bridges until 2026-12-01.
The save files keep the old word:  the registry keys "Bridged Fourier", "Bridged Path" and "Bridged Morph", and the field "Bridge Color".  Never rename those, or saved work won't load.  A `label` shows the new name.
The library's "bridges" were something else, an animation from one thing to another, now "seamless transitions".

- Where the curve crosses itself, the layer drawn last wins.  In the first steps the biggest circle is traced several times over, so it looks mostly white.
- The same idea lets a Fourier of several open pieces skip, or fade, the connecting lines that close it.
  The author wants this for things like Peano vs Fourier's long diagonal:  thinner or less opaque, starting normal and fading as the animation goes on.
  The first try is `src/tunneled-fourier.ts`, on cursive text.  Tunnel Color starts the same as the text, so the first circles look closed, then fades to transparent.
  So keep `colored-fourier.ts` general enough to reuse.  If the prototype holds up, its copies and `colored-fourier.ts` become one version, colored by ranges of `t`.
- The second try is `src/tunneled-morph.ts`, a morph between two paths.  Each has its own tunnels, so a piece can be content in one and a tunnel in the other, and fade.
  Matching the pieces by length is the simple start.  Ideas for later, from the author:  nudge the samples so nearby tunnels line up exactly, and avoid a fade when a small change would match the content.
  Careful with big changes to the spacing:  tunnels of only two samples once made a horrible (and fun) ringing.

## The library

`package.json` depends on the published `canvas-recorder-lib` from npm.  Never `file:../canvas-recorder-lib`:  GitHub's build machine has no `../`.
The source is at `../canvas-recorder-lib`, the master copy of the tooling.  Its CLAUDE.md and README explain the library.
To try a library change here, `npm link ../canvas-recorder-lib`, and keep `npm run watch` running in the library.
Any `npm install` or `npm ci` puts the published copy back.  `npm ls canvas-recorder-lib` shows which one is in use.

Import the main object and common components from `canvas-recorder-lib`; anything else by path,
e.g. `canvas-recorder-lib/src/glib/path-shape` or `canvas-recorder-lib/src/glib/transforms`.

## Comments

The user likes JSDoc style comments and VS Code's "MARK:" style comments.
