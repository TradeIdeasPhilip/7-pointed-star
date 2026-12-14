# Console Momentum

Making the JavaScript console feel like the shell, Tcl or a Lisp REPL:  less thinking, more trying.

**Status (2026-12-01):**  ideas from a brainstorm.  Nothing built.
**2026-12-08:**  the author chose idea 5, the editor as the console:  `src/quick-and-dirty.ts`, rerun by ⌘S, with `src/quick-and-dirty-support.ts`.
"Whatever time I might have saved at the console by not reloading the entire program, I would have lost more trying to remember syntax that Visual Code would have helped me with."
No script GUI inside the Visual Editor:  the file is the master.  `commit()` covers part of transactions:  all or nothing, nothing saved when nothing changed, and the old keyframes printed as code to paste back.
Related:
- [type-info-for-javascript.md](type-info-for-javascript.md):  `philDebug.globalImport()`, typed JSDoc, the up-arrow example, `getStartTime(n)`.
- `dump()` and `Rescheduler` in `src/delayed-start-each.ts`, and [library-issues.md](library-issues.md) items 35 and 42.
- In canvas-recorder-lib:  `load-history.md` (named backups) and `multi-window-sync.md` ("A lab window", Scripts).

## The problem

The tools are powerful.  That isn't what's missing.  Small obstacles break the momentum of trying one variation after another.
Four things made the shell, Tcl and Lisp feel good, and the console falls short on each:

1. **A retry replaced the last try.**  The shell iterated mostly on reads, adding the write once at the end.  Lisp replaced a function when you redefined it.
   Here every try writes into live schedules, so tries pile up.  Undoing one means the Load window, which broke momentum more than anything.
2. **Names lasted.**  Modules hide every name not on `philDebug`, and a reload (most `.ts` saves) wipes `const first = …`.
   A restore orphans held components too (library-issues item 42).
3. **Discovery from inside the tool:**  Tab, `--help`, `info args`, `describe`.
   The console completes property names, but shows no parameters, types or docs.  The vocabulary is big, new and renamed often, so it can't live in memory.
4. **Output you could read at a glance.**  A search prints `(8) [StarCircuit, …]`, collapsed, and nothing lights up on the canvas, timeline or Edit list.

On top of that, the ceremony:  `saveOutsideChanges()` after every write, `schedule.length = 0` before a push, a calculator for when Step 2 starts, "Not enough results." without the counts.

## What others do

- **Blender:**  `C.active_object` and `C.selected_objects`.  Right-click any field to copy its Python path.  The Info log shows every GUI action as the Python call that does it.
- **Maya** echoes every GUI action as a command.  People learn the language by clicking, then copy the lines into scripts.
- **Chrome:**  `$0` is the element chosen in the Elements panel, `$1` to `$4` the ones before.  Custom formatters print any object however you like.
- **ManimGL** (3b1b's "How I animate 3Blue1Brown"):  a key sends the selected code from the editor to the running scene, and resending a block first puts the scene back the way it was before that block.  A retry replaces the last try.
- The code-animation tools (Manim CE, Motion Canvas, Theatre.js) mostly have no console.  We're ahead of them and behind Blender and Maya, and the gap is specific.

## Ideas, biggest payoff first

1. **Selection history,** like `$0`:  what's chosen now and the one before, stored by address so it survives a reload.  Could be names in `_`, below.
2. **Transactions,** below:  each retry replaces the last.
3. **Results where you're looking.**
   - Components print readably:  Name, chapter, time range.
   - The current result lights up on the canvas, timeline and Edit list.
   - Maybe a live search box:  a search changes nothing, so it can rerun on every keystroke.
4. **`dump()` as a jQuery-style collection.**  An Array, so `filter` and `slice` work, plus words about the tree ("inside", "not inside") and about time (`getStartTime(n)`).
5. **The editor as the console.**  A scratch file in VS Code, with types and completions, rerun when saved (`import.meta.hot.accept()`), with a transaction so each run replaces the last.
   `globalImport()` makes the console more like a file; this makes a file act like the console.  The library's lab plan has the same open question about reloads.
6. **Echo,** Maya style, later:  a GUI change shows the console line that does the same thing.

**A friction log** would rank these by evidence instead of memory.  Each time the console makes you stop and think, add one line at the bottom of this file:  what you were doing, and what stopped you.

## Transactions

Like SQL's `begin`, at the top of a snippet:  `begin("spread")`.

- **The first run** saves a named history entry, "Before spread", and prints the line that restores it:  `philDebug.loadSnapshot("Before spread")`.
  Copy and run it, or paste it above the snippet so it comes along next time.  The name is easy to find in the Load window too.
- **A rerun with the same name** restores that entry first, then runs.  Up arrow, change one number, Enter, and the last try is gone.  That's ManimGL's checkpoint.
- **A different name** starts a new transaction and keeps what the last one did.
- **No `end`.**  A snippet typed at the console runs in one piece, so `begin` can schedule the save for right after it.  That replaces `saveOutsideChanges()`, and each try is one undo step.
- **An error halfway through doesn't matter.**  The next try starts from the snapshot anyway.
- **Tries replace each other in the history,** so twenty tries don't push out the twenty real autosaves.
- **The guard:**  a GUI change between tries would be thrown away by the next restore.
  So the transaction remembers the state its last try left.  If the video doesn't match it, don't restore:  say why, and print both choices (restore anyway, or start fresh here).  The trees are small, so comparing is cheap.
- **Names, not timestamps.**  "11/29/2026" reads as 29 November in much of the world, and two saves can share a second.  Put the time in a comment.
- **It needs named backups** in the library:  `load-history.md`, "First step:  name a backup", decided 2026-11-14 for before 1.0, about half a day.
  **In library 0.8.8** (2026-12-04):  🏷 Name… in the Load dialog, or double-click an entry.  Only from the dialog:  no function a script can call yet (`dev/canvas-recorder.ts`, commit 9acf488).
  Transactions need one, to save and name a snapshot, and to find it again by name.
  Named entries aren't trimmed by the newest-20 rule.  That plan already lists "a script run:  the script's description" as a label.  This would be its first user.
  The same file's "Your own names" is the author's earlier wish to rename versions and keep them.
  **Revoked 2026-12-13, not wanted at any priority:**  an API for a script to make or name a Load history entry.  The author renames one in the Load window when needed.
  Printing the entry's label on the console does the same job, and is wanted instead (library-issues item 52).
- **The hazard:**  a restore rebuilds every replaceable child (library-issues item 42).  A reference held from before it points at an orphan, and writing to it does nothing, silently.
  So a snippet looks things up after `begin`, or holds addresses (`_`), never objects.

## `_`:  names that last

A store for the console's own variables, like a shell's, or a Lisp image.  `_.a = "hello"`.

- **Plain values,** by value, as JSON:  numbers, strings, keyframe arrays.
- **Components,** by address, looked up again on every read.
  - The chapter, then each level's Name, with position and class to break ties.  The editor matches saved state the same way, sibling by sibling (`findSerializedNode()`).
  - So `_.first` survives a reload, a restore, Cmd+Z and Load.
  - Gone or ambiguous:  `undefined`, and a warning saying what it looked for.  A mistake is a state, not an error.
- **Schedules,** the same way:  a component's address plus the property's name.
- **The selection:**  `_.first = ` what's chosen, or a "Remember as…" button in the GUI.  The pseudocode's `whatIveCurrentlySelected()`, twice, becomes two clicks.
- **Functions,** kept as their source and evaluated again after a reload, so console helpers pile up instead of vanishing.  A closure loses what it captured, but console helpers rarely capture anything.
  The life of a helper:  typed at the console, kept in `_`, moved into a `.ts` file once it's earned it.  An alias growing into a script.
- **Proxy or plain object?**  A Proxy saves the moment you assign, and looks up addresses on each read.
  Check early whether Chrome's autocomplete lists a Proxy's names; listing them runs our code, so it might not.  If not, an ordinary object with a getter per name does the same job.
- **sessionStorage,** for the main store:  one tab, survives reloads, gone when the tab closes.  A shell session.
  Both videos share the dev server's origin, so each address records its video, as the library's own session values have since 0.8.4 (`sessionKey()`).
  The library removes only its own keys at startup.  (Its `load-history.md` still says `sessionStorage.clear()`, which is out of date.)
- **To keep something for days,** mark it, and it goes to localStorage, or to a file in git:  a `.bashrc` for the console.

## The panel

Like the TI-99/4's equation calculator (1979):  `let a = 7`, and "a=7" appears in a box at the top with the other variables.

- It appears only when something is stored.
- One row per name.  A value shows as it is, a component as its address, and a click selects it.  A stale one is grayed out, with the reason.
- The open transaction:  "spread, 3 tries, since 04:32", with Restore and Keep buttons and the restore line ready to copy.
- Click to name something, then use the name at the console.  Type a name, and see it in the GUI.
- Today's panels belong to the selected component.  This one belongs to the session, so it may need a new place in the library.

## How they fit

- A restore puts back the video, never `_`.  `git checkout` doesn't touch shell variables either.  That's why `_` holds addresses.
- The transaction's record lives in `_`'s store:  its name, its entry, and what its last try left.  So a retry works after a reload.
- "Every other one, no, every third one starting from -1" becomes:  `begin("spread")`;  `_.first` and `_.second`, set by clicking;  a `dump()` minus what's inside `_.first`;  the `forEach`.
  Up arrow, one number, Enter.

## First steps

1. **`_`** with plain values and component addresses, a prototype in this project like `dump()`.  The selection history comes with it.
2. **`begin()`** needs the library:  named entries, and loading one by name.
   A prototype here could keep its own snapshot with `serializeTree()` and `applyTree()` (`canvas-recorder-lib/src/snapshot.ts`), then `refreshGUI("properties")`.
   Untested:  the Load dialog does more than that after applying a tree.

## The project as a whole

From the same brainstorm, for the record.

- One tool does both jobs:  the unusual animations, and the everyday editing (cuts, voiceover on the audio clock, transcripts, subtitles).  CapCut and QuickTime are gone.
- Every property is a schedule, in a GUI, with the saved state and a diff against the code's defaults in git.  Theatre.js is the closest relative.
- DaVinci Resolve would have cut, subtitled and graded sooner, but every Fourier tweak would be a round trip between two programs.  For a short a day, one tool wins.  Don't rebuild what Resolve is great at and rarely needed here, like color grading.
- To watch:  nobody else has tried it yet (one outside user would teach the most);  the headless checks written in sessions are thrown away, and could start a regression suite;
  and the code changes faster than anyone could memorize it, which is why discovery at the console matters so much.

## Friction log

One line each:  the date, what you were doing, what stopped you.
