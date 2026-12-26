# canvas-recorder-lib issues

Things this project ran into with canvas-recorder-lib.  It's on 0.8.12 now (installed 2026-12-13).
None of the open ones block this project.

Fixed in 0.6.0, and removed from this list:  1, 2, 4, 5, 6, 9, 12, 14, 16, 17, 18 and 19.
Fixed in 0.7.2, and removed:  10, `samplesFromParametric()` repeating the first point.  The "circle" source is now exactly one term.
Fixed in 0.7.3, and removed:
* 15, a project's own Visual Editor panel.  Now `Showable.editorPanel`, and `canvasRecorder.addEditorPanel()` for any component, the library's included.
* 23, a panel's change wasn't saved.  Now `refreshGUI("properties")` saves, and so does the new `EditorPanelAPI.propertyChanged()`.
* 25, a click on a timeline block didn't call `selectionChanged()`.
Fixed in 0.7.4, and removed:  30, a reload during startup saved the TypeScript defaults over your work.
The page now saves nothing until it has finished loading, and keeps the last session's backup until then.
Fixed in 0.8.0, and removed:  31, a group that's only the frequency 0 term threw on every frame.
`samplesToFourier()` now leaves that term out unless asked with `{ keepCenter: true }`, and a step with only that term slides the curve over.
Here:  Tunneled Fourier dropped its own centering, and Star Circuit keeps the term (`coloredSource()`), so its numbering and saved Term Groups don't change.
`getFrameRules()` got the same one-line fix as `getAnimationRules()`, so a Star Circuit can't throw there either.
Fixed in the library after 0.8.1 (commit 2edfe99, 2026-11-14), not published yet, and removed:  27, a warning for every empty term group.
Empty groups are still a warning, but one line now covers them all:  "Groups 2, 3, 4, 5, 6, 7 and 4 more are empty, so those steps add nothing."
Fixed in 0.8.4, and removed (the library's `development-plans/philip-needs-to-review.md` has the details):
* 7, saved state lost when the root is renamed or wrapped.  No code change, as decided:  the README says so now.
* 21, sessionStorage per video.  This project's menu still opens each video in a new tab.
* 22, the Paste tooltips' names.
* 24, the library loads in plain Node.  `scripts/node-dom.ts` is deleted.
* 26, Fourier Line Width 0.  Star Circuit's own `setLineWidth()` stays:  it draws for itself.
* 28, console saving:  `philDebug.VisualEditor.refreshGUI()`.  `saveOutsideChanges()` uses it, and `addScene()`'s invisible root panels are gone.
* 29, the showcase's Freaky Dots, now a copy of ours.
* 32, Term Groups `8-` for "the rest".  Our components pass the source's term count to `parseTermGroups()`.
* 33, Step 0's dot, now a line 1e-4 long.  Star Circuit's copy (`getFrameRules()`) got the same fix here.
* 34, `PathShape.ellipse()`.  `makeEllipse()` is deleted.
* 36, the text effect hook's `placed`, the effect markers inside a Slide, and `TEXT_EFFECT` from the main entry.  `PathWarpEffect`'s fallback for 0.8.3 is deleted.  `philDebug.textWarpsToSlideUnits()` stays, for anything saved before 2026-11-25.
  Save Diffs' Text Span code compiles now:  every component takes `description` in its options.
* 37, the wheel changing a focused number.
* 38, Boldness 0 hanging the tab.
Also in 0.8.4:  `Keyframe` is now `TimedKeyframe`.  The old name is a deprecated alias until 1.0.  This project uses the new one everywhere.
Fixed in 0.8.7, and removed (the author will check both in the next video with a voiceover):
* 39, two half sentences joined in the subtitles, like "…where it's all Just one big pile."  Commit 92aedf6:  a chapter's subtitles started with the last words of the chapter before.
  A caption held on screen past the start of the saved range was clamped to 0:00.  Now the range only uses the words that start inside it.
* 41, hyphenated words split in the subtitles ("AI -generated").  A word that starts with a hyphen now joins the one before it.
Also in 0.8.7:  the Slide has Clip and Clip Rect, a rectangular window, for zooming into part of a Star Circuit without taking over the screen.
Fixed in 0.8.8, and removed:  40, speech hidden inside a kept word, like "Again" heard as "again you kin".
A word is now flagged when the letter model heard more words in its time, and at least 3 more letters.  Not checked here yet.
Also in 0.8.8, things this project asked for (the author will try them in the next videos):
* ◀ ▶ on every schedule, by keyframe, and by whole value on a number schedule that sets `wholeValueSteps`.
  All six of our Step schedules set it now (Star Circuit, Circuit Grid, Puzzle Pieces, and the three Tunneled ones), as the library's Fourier does.
  For scripts:  `nextKeyframeTime()`, `nextWholeValueTime()` and `wholeValueTimes()`, from `canvas-recorder-lib/src/schedule-helper`.
* Named backups in the Load dialog (🏷 Name…, or double-click).  A named one is never thrown away.
  A way for a script to make or name one was wanted for console transactions.  **Revoked 2026-12-13, not wanted at any priority:**  see item 52.
* Glitch-free paths:  one warning for the worst path so far, not a stream, from zooming in on a Fourier (Scratch 27).  `philDebug.glitchWarnings`:  "new high", "all" or "off".
* A Path component, with many colors along the path (`strokeColors()`).  Not used here yet.
Fixed in 0.8.9, and removed:  44, the timeline reading every audio sample on every frame, which made the top of the Shorts video crawl.
Waveforms read a min / max summary now, so the cost follows the pixels (library commit 085e920).  The author's quick test passed.
0.8.10 (2026-12-12):  GUI nits the author ran into here, none on this list.  Insert puts a new Multi Text at the top middle, on screen at 9 × 16 too.
  Insert's search prefers a name match, so "multi text" picks Multi Text, not Text.  The timeline's blank strip at the bottom is taller, and a click there seeks even under a sound clip.
  The split dialog's Keep marks (✔ and ✖) look the same in every font.
Fixed in 0.8.11, and removed (library commits 688ef6c, b2da5d4, 62e70f0):
* 46, a save turned an easing it didn't know into "hold" without a word.  Now `NAMED_EASINGS` (with `easeAndBack` and `hold`), `canSaveEasing()`, and a console warning.
  `commit()` uses `canSaveEasing()` now, and `hold` comes from the library, not `quick-and-dirty-support.ts`.
* 49, a clip a script added didn't show on the timeline.  `refreshGUI("sound")` and `("structure")` redraw it.
* 50, one unreadable sound stopped every save.  Now only a sound that plays in the part being saved does.
0.8.12:  the ← → jump buttons land on a fractional keyframe and move on from it.  Changing an easing refreshes the whole-value times.

What's next for our panels:  the top of `editor-panels.md`.
The numbers aren't reused, so `circuit-editor.md`'s "item 15" still means the same thing.

## API

8. **FourierComponent can only draw into its own Dest Rect.**
   The Circuit Grid draws 4 Fourier animations into the cells of a Lattice, so it repeats about 30 lines of FourierComponent:
   `samplesToFourier()`, `parseTermGroups()`, `orderTerms()`, and the Step arithmetic.
   A function that takes a source, Term Groups, Step and a rectangle, and returns the path, would let any component do this.
13. **A multi-color Fourier needs copies of two library functions.**
   `src/colored-fourier.ts` draws each frame in pieces by `t`, each piece in its own color.  That needs two things the library computes but doesn't return:
   * Where each command's samples start.  `samplesFromPath()` knows, but only returns the samples.  The copy is `samplesWithStarts()`.
   * Each frame as a function of `t`, not a finished PathShape.  `getAnimationRules()` builds that function and turns it into a path right away.  The copy is `getFrameRules()`.
   Both copies are faithful, so the curves, timing and segment counts match the library's.
   Keep them that way when the library changes:  0.8.0's fix for a step with only the frequency 0 term (`|| 1`) is in `getFrameRules()` too, and so is 0.8.4's Step 0 dot (a line 1e-4 long).
   `src/tunneled-fourier.ts` has two more copies, of these and of `drawColoredFrame()`, on purpose for now.
   `makeEasing()` is private in fourier-shared.ts, so it's copied too.
   If the library returned these, `FourierComponent.drawPath()` could offer a hook for coloring by `t`.
20. **A project with more than one video has to write its own menu.**
   canvas-recorder had `?toShow=` and a list of links built in.  In this library, `canvasRecorder.start()` takes one Showable, so this project's `src/main.ts` does it, in about 30 lines.
   That part is fine, and it's a good pattern to copy.  Maybe something like `canvasRecorder.startMenu()`, and a section in the README.
   The player has no link back to the menu.  This project's menu opens each video in a new tab instead.
35. **A search for quick scripts.**  Wanted.  A prototype since 2026-11-16:  `dump()` in `src/delayed-start-each.ts`, `philDebug.ve_dump`.
   Its TODO:  move it into the library as `philDebug.VisualEditor.dump`.
   Before this, quick and dirty scripts were hard to write:  each one walked the tree by hand.  `dump()` searches by level, Name and class, and asserts how many it found.
   The author likes `assertMin` and `assertMax` as a pattern:  a script aimed at one layout fails loudly on the wrong chapter.
   Not ready yet.  Use it in a few more scripts first.  The test:  can it replace `find()` in `eight-pack.ts` and `four-plus-four.ts`?  What's left:
   * **Where to start.**  It always starts at what's chosen in the Edit list.  A button's script gets its scene as an argument, so it needs an optional starting node.
     Done here 2026-12-08:  `from`.  The scripts in `quick-and-dirty.ts` need it:  they run on every reload, whatever chapter is chosen.
   * **Where each match is.**  It returns the components, but not their parents or their time.
     `staggeredWithin()` sets keyframes in the chapter's time, and can't check that a Star Circuit isn't inside something that shifts time.
   * **The names you see.**  The console matches the JavaScript class name, `"StarCircuit"`.  The Insert menu says "Star Circuit", the `registryKey`.  Maybe match either.
   * **The error says why.**  "Not enough results." goes on a button's result line without the counts, which only went to `console.error()`.
     Done here 2026-12-08:  "Not enough results:  found 2, wanted at least 3."
   * **Two jobs.**  With no arguments it prints a summary; with any, it searches.  Maybe two functions in the library.
   * It uses `Map.getOrInsertComputed()`, which is very new.  Check that every browser the library supports has it.
     The library uses it too (Multi Text's formats).  Chrome 158 has it; the headless Chrome 138 used for tests doesn't, so tests add a stand-in.
42. **A restore leaves the console holding dead components.**  Cmd+Z, Load and Revert apply a saved tree with `applyTree()`.
   Fixed children are updated in place, but every replaceable child is rebuilt:  `replaceableComponents.replace(buildComponents(…))` in `src/snapshot.ts`.
   So a `const c = …` from before the restore points at a component that's no longer in the tree.  Changing it changes nothing on screen, with no error, and the next save leaves the change out.
   This project prefers replaceable children, so most of what a script touches is rebuilt.  Found reading the code on 2026-12-01, while planning console transactions ([console-momentum.md](console-momentum.md)).  Not seen in the browser yet.
   Options:  keep the live object when the saved child matches it (same registry key and description), give the console addresses instead of objects (console-momentum.md's `_`), or mark a dropped component so using it warns.
43. **Easing with parameters, for a zoom.**  Already planned in the library:  `development-plans/easing-functions.md`, under "When there's room" in its `priorities.md`.
   A new use case and test case, 2026-12-02:  Scratch 27 in the Shorts, and `philDebug.scratch27()` (`src/scratch-27.ts`).
   A Slide zooms out by a factor of 2 in each pause between term groups (20000, 10000, 5000, 2500), and Fourier Line Width doubles to match, so the line looks the same width.
   Both change in a straight line, so halfway through each zoom the line looks about 12% too wide, and the zoom runs twice as fast at the end as at the start.
   An exponential easing fixes both exactly.  With `k = ln(end / start)` on each schedule, the zoom is `a · (b/a)^t`, the width is `w · (a/b)^t`, and their product never changes.
   Good enough for now.  When the easing exists, `scratch27()` can put it on every keyframe it writes or moves.
   The author gave it a small bump in the library's priorities:  these daily Shorts are mostly for testing the library.
   2026-12-05:  Star Circuit has its own Zoom now, and the line width doesn't change with it, so the 12% goes away there.
   The zoom still runs twice as fast at the end of each factor of 2 as at the start, so the easing is still wanted.
   For now the author uses ease-out on the zoom, to limit the effect.
   Use cases, test cases and examples for the exponential easing:  Scratch 27 and Scratch 25 in the Shorts (portrait).
   A design question they raise:  the author had assumed an easing always goes from 0 to 1, with one parameter for the shape of the curve.
   For a zoom, the easing could read the keyframes' two values instead, and need no parameter:  `a · (b/a)^t` is fixed by `a` and `b`.
   Maybe not always the right model, but maybe a common one.
45. **A script can't tell when the Visual Editor is ready, or show a place in it.**  Wanted 2026-12-08, for `src/quick-and-dirty.ts`, whose scripts run on every reload.
   `canvasRecorder.start()` resolves before the saved state is in.  `initFromDB()` puts it back later, then `restorePlace()` puts back the chapter and the playhead, in a `.then()` nothing outside can wait on.
   A script that changes something sooner loses the change, or holds components the restore rebuilds (item 42).
   The author's idea:  "a simple promise that will resolve to the visual editor after it has been initialized."  After `restorePlace()`, maybe resolving to the `VisualEditorAPI`.
   Then, on that object, a way to show a place:  choose a chapter, select a component, scroll its properties to one schedule.  `findChapter()` already finds a chapter by its path.
   Then a script can open the editor where its results are, and the GUI needn't save that place itself.
   The stopgap here:  `editorReady()` in `src/quick-and-dirty-support.ts` waits for the "Loading…" sign (`#canvasLoading`) to be hidden, then 100 ms more.  Delete it when this exists.
52. **A script can't say which Load history entry its change became.**  Wanted 2026-12-13, **high priority**, for `commit()` in `src/quick-and-dirty-support.ts`.
   - `commit()` saves with `refreshGUI("properties")`, which only marks the video changed (`markDirty()`).  The editor saves 5 s after the last change, as one new entry in the Load window (Cmd+Z).
     A later change within those 5 s restarts the timer and joins the same entry.  The entry is labeled by its timestamp, `toLocaleString()`.
   - The author wants that label in the console, with the rest of `commit()`'s report, to look up in the Load window.  Nothing public says when the save happens or what it's called.
   - Wanted:  a way to save now and learn the entry, like `await philDebug.VisualEditor.saveNow()` returning `{ timestamp, label }`, the label as the Load window shows it.
     `undefined` when nothing changed, so nothing was saved.  Or a promise from `refreshGUI()` with the same.
   - **Not wanted, at any priority (revoked 2026-12-13):**  a way for a script to name or rename a Load history entry.  The author renames one in the Load window when needed, and a label printed on the console does the same job.

## Performance

Found 2026-12-16 in Shorts Scratch 43:  the GUI froze for a few seconds at a time.  The author caught one in a Performance trace:  a major GC, 3.5 s, almost all of it marking Blink's C++ heap.
It started because global memory (V8 plus Blink) reached its 7.2 GB limit, while V8's old generation held only 158 MB.  What the rest of the 7.2 GB is isn't known yet.

Not a blocker:  the author moved on to other slides.  A good stress test to pick up some day.

**What the author saw (2026-12-16 to 12-18).**  That tab had been through a lot, so none of this is a controlled result.  Replicate it first.
- The freezes seemed to need two things at once:  DevTools open, and one of Scratch 43's inside-out, zoomed-in Star Circuits selected in the Visual Editor.  Neither alone, as far as the author noticed.
- The same session had a lot of console work, and a saved Performance trace.  DevTools itself used over 1 GB.  Closing it didn't change the page's memory.
- The tab's renderer used 3.8 GB.  It stayed there after a refresh, and on a simple slide.
- Then that tab stopped pausing at all:  breakpoints, `debugger;`, and pause on exceptions were all ignored, even `debugger` typed on the console.
  Deactivate breakpoints was off, and closing and reopening DevTools didn't help.  The same video in a new tab paused fine.  The old tab was closed, so it can't be examined.
- Possibly related, possibly not:  item 54 (fixed here), item 55, and DevTools itself (the console keeps everything logged alive, and async stack traces are recorded every frame).

**To replicate,** each in a fresh tab, with Chrome's Task Manager showing the tab's memory:
1. Scratch 43, playing, nothing selected, DevTools closed.  Then with DevTools open.  Then with a Star Circuit selected.  Then both.
2. Repeat at the commit before the item 54 fix, to see how much of it that was.
3. With DevTools open, a Performance recording with Memory checked, while the freeze happens.
4. The Shorts alone vs. the menu page:  how much of the 3.8 GB is just loading the video?  The suspect is the decoded sound, every source kept as 48 kHz float, about 650 MB or more for an hour of chapters.
5. After a freeze, check that `debugger` on the console still pauses.

54. **The cache inside `termsToParametricFunction()` never forgets.**  Each function it returns keeps a `Map` from `t` to a point, and never removes anything.
   - `fourier-shared.ts` says so:  while a dot grows into the first curve, `t` is scaled by how far it has grown, which changes every frame, so every frame adds new entries.
   - Our copy, `getFrameRules()` in `src/colored-fourier.ts`, keeps its functions until Term Groups changes.  In Scratch 43, step 0 added 2,500 entries a frame, about 85 MB each time that step played, for each Star Circuit.
     After a few times through, the author saw "Map maximum size exceeded" (2^24 entries).
   - Fixed here (2026-12-16):  the dot's step makes fresh functions every frame, so each frame's cache goes with it.  The heap stays at 25 MB over 8 times through, and a frame is a little faster.
     That made a big first step slow:  180 ms a frame in Scratch 58, where the bottom circuit adds 647 terms from nothing.
     Since 2026-12-26 the color runs that are finished growing keep their points again (`remembered`), since they ask for the same `t` every frame.  Only the run still growing starts over.
   - The library's own Fourier component has the same step.  Its caches are freed when it replaces its animation cache, so it may be fine, but nothing bounds them in between.
   - Wanted:  a cache that can't grow without bound, or one that lives for one frame.  Its hits are mostly within a frame anyway, from `getDirection()`'s `t ± ε`.
55. **Every Go To button makes a new DOM node every frame.**  `updateGoTo()` in `dev/canvas-recorder.ts` sets `goToBtn.textContent` for each keyframe row of every schedule shown, every frame, while playing.
   - Each `textContent` replaces the button's text node with a new one, so the old one is garbage that only a major GC frees.
   - In Scratch 43, with a Star Circuit selected (Zoom and Step have dozens of keyframes each), the trace's node count grew 7,000 a second, about 117 a frame.
   - Setting the existing text node's `data` instead would make no garbage.  Skipping rows that are scrolled out of view would also save the work.
   - Not proven to cause the freeze.  It's the steadiest source of new Blink objects in the trace, and the freeze was in Blink's heap.
56. **High frequencies are drawn with too few segments.**  Found 2026-12-26.  The count is `8 * Math.min(maxFrequency, 110) + 7` in `fourier-shared.ts`, copied into our `getFrameRules()`.
   - So 8 segments a turn up to frequency 110, then fewer:  3.8 at 232, 3 at 300, 1.7 at 512, where a circle can't look like one.
   - Measured on one term at a time, the typical distance from the true curve, as a share of its radius:  0.2% at 110, 0.7% at 150, 4% at 232, 16% at 300.
   - Invisible when those terms are tiny corrections to a big curve.  Plain to see when they're alone and zoomed in, like the backwards episodes (Shorts Scratch 27 and 29).
   - Wanted:  a higher cap, or one the component can choose.  The cost is points times terms, so it's cheap with a few terms.

## Sound

47. **Everything is mono, and a clip has no volume or pan.**  Recorded 2026-12-11, for `src/fourier-sounds.ts`.  On purpose so far (`dev/audio-builder.ts` says why), and no rush.  The author calls this a good test case for stereo.
   - Live:  each clip plays through its own `AudioBufferSourceNode`, but the buffer is the decoded copy, which `#decode()` in `dev/soundtrack.ts` has averaged to one channel.
   - Saved:  `AudioBuilder` makes one channel.  The encoder would take more:  it reads the buffer's `numberOfChannels`.
   - `Soundtrack.provide()` asks for mono, and the waveforms read one channel.
   - So stereo would touch decoding, `AudioBuilder`, `provide()`, the waveforms, and maybe a pan and a gain on `SoundClip` (today `{ source, startMsIntoScene, startMsIntoClip?, lengthMs?, notes? }`).
     Live and saved have to change together, or the preview and the file would sound different.
   - **The test case:**  a low-frequency term panned by its x, as it turns.  Stereo samples would also stop being averaged, which halves a sound panned hard to one side.
   - Meanwhile, volume and pitch are baked into the samples a script renders, and `sampleClips()` plays every hit at full volume.
48. **A sound a script makes can only get in through the console object, and shows ⚠ after every reload until the script runs.**  Recorded 2026-12-11.
   - **No longer hit here (2026-12-12):**  the sounds are files in the voiceover folder now, read like the voice-overs.  Still wanted for a start with no clicks, for a new user.
   - `fourierSounds()` renders a buffer and calls `philDebug.soundtrack.provide("generated:<name>?<hash>", buffer)`.  That works:  the editor plays it, draws its waveform, and the Save dialog mixes it in.
   - But `Soundtrack` is reached through `philDebug`, typed `any`, with `provide()` documented for files the page just wrote.
   - **After a reload,** the clip comes back from the saved state.  The soundtrack tries to fetch `generated:…` itself, fails, and marks the clip ⚠ until the script provides it again.
     If the script is skipped, the ⚠ stays, and a Save stops:  "Can't play generated:…".  `clearSounds()` removes such clips.
   - **A save doesn't wait for the script,** so a save soon after a reload stops the same way.  `getFramePromises()` can't help:  the save mixes the soundtrack before it draws the first frame.
     Workaround (2026-12-12):  `quick-and-dirty-support.ts` wraps `philDebug.soundtrack.ready()`, the first thing a save awaits, so it waits for the `onReload` scripts.
   - Wanted:  a typed export, and a way to say "a script will provide this URL", such as a scheme the soundtrack waits for instead of fetching, shown as "waiting for a script" rather than ⚠.
     `ready()` would wait for it too, and the workaround could go.
   - Why not blob URLs:  a new one on every reload would save a new state each time, filling the Load history and `properties/`.
   - **Console noise:**  every reload logs Chrome's "Fetch API cannot load generated:…  URL scheme "generated" is not supported." once per clip, before the script provides it.
     Harmless, and the same fix ends it:  the soundtrack wouldn't fetch a URL a script will provide.
51. **A script that writes sound files reaches into the library's internals.**  Recorded 2026-12-12, for `soundFile()` in `src/fourier-sounds.ts`.
   - The folder:  `rememberedFolder()` and `canWrite()` from `dev/voice/folder.ts`, by path.  Read each time, so a folder changed in the voice panel is used at once.
   - The file:  a copy of `wavHeader()` from `dev/voice/voice-recorder.ts`, which isn't exported.
   - Wanted:  a typed way to get the voiceover folder with permission, and `writeWav(handle, buffer)`.  Maybe `saveSound(name, buffer)`, which returns the `local:` URL and provides the buffer, like a take.

## Transcripts

New in 0.8.4.  Notes from the first try, 2026-11-30:  the Puzzle Pieces voiceover, three recordings with cuts.
YouTube and QuickTime ignore the subtitle track inside the MP4.  0.8.5 added the Save dialog's Save .vtt…, the same subtitles as a file of their own.
39, 40 and 41 are fixed (above).

53. **Sound effects are transcribed as speech.**  Recorded 2026-12-13, from the WAV files `fourierSounds()` writes.  **High priority before the first video that mixes sound effects and a voiceover.**
   - Every clip's file goes through Whisper (`dev/transcripts.ts`).  Its "words" go into the transcript view, `properties/…-transcripts.json` and the subtitles (`subtitleWords()`), in among the voiceover's.
     Mildly funny now.  Garbage in the real subtitles later.  Not seen with a voiceover yet:  no video has had both.
   - The only fix is `editTranscript()`, after Whisper has run, and a remade file (a new fingerprint) starts over.  Internal, so not used here.
   - The author's idea, kept simple:  a fixed caption in place of a transcript, "[sound effects]" by default for a script's sound, with a simple override from code.  "" for no caption.  No Whisper for that file.
   - Maybe a field on `SoundClip`, like `caption?: string`, saved with the clip, so it survives a reload, a copy and a remake.  `placeSound()` would set it.  Or per file, since transcripts are per file.
   - Not wanted yet:  captions with their own times inside a sound.  Wait for a use case.
## Build

11. **A warning in every production build:**  `"use restrict"` in `node_modules/bit-twiddle`, a MODULE_LEVEL_DIRECTIVE warning.
   It comes from `fft-js`, which the library uses for the Fourier transforms.
   Harmless, but it shows up in every project's `npm run build`.
