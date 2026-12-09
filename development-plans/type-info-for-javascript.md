# Type Info for JavaScript

I want to make more _quick and dirty_ scripts.

I want the advantages of TypeScript types, like in the normal `*.ts` source code.
And I also want the advantages of running code in the JavaScript console.

See temp-console.ts and delayed-start-each.ts for lots of examples.
eight-pack.ts and four-pack.ts started like these but evolved into something more serious.

Currently I write some code in a `*.ts` file to help me with my syntax.
This is almost required for anything that's more than a couple of lines long and I might have to redo a few times.
"Redo" is _not_ a bad word here, just the opposite, I'm interested in lots of quick iterations.
(Less thinking, more trying!)

## Issues

My current approach has two major problems.

### JavaScript Only

I'm often writing TypesScript code in VS Code and JavaScript code in the console.
So it's hard to copy code back and forth.
It's not terribly hard, but it slows me down and breaks my rhythm.

I still want to use VS Code to check my syntax and make suggestions as I type.
The short version: temp-console.ts and delayed-start-each.ts should be `*.js` files rather than `*.ts` files.

### Need types for `philDebug.*` and local functions and variables

I might add some type information in the documentation comments.
VS Code (with the help of the LSP) can give me most of the advantages of TypeScript if I use these.
And if I copy and paste to the console that type information will be ignored.
This mostly applies to the functions, variables and classes that I create in the quick and dirty JavaScript files.

I also need to add type information for several things in philDebug.
I don't need everything, only the functions, variables and classes that I'm planning to use with these quick and dirty scripts.
Some things in philDebug are only used very quickly, not in the iterative fashion that I'm describing here.
And some things in philDebug are rarely used.
And I should be able to add things to philDebug quickly and easily, only adding documentation comments with type info if and when I find it convenient.

I'm not certain how to do the latter.
In some cases the local `*.js` file may need to document something that already exists in philDebug.
Ideally some things can export the a copy of the existing TypeScript type of the object that we are adding to philDebug, so we only have one copy of the definition.

## My Ideal Process

I can imagine copying code back and forth between the console and the `*.js` file many times, continuously.
That should be fast and easy and it should require no planning.

Some items might be run from philDebug and others directly from the console.
I might add small helper functions to philDebug while the interesting parts run from the console.
I might leave an exact copy of what I ran at the console in the `*.js` file, _not_ in a way that it will run automatically, just so it gets preserved in git.

Notice the real sample in delayed-start-each.ts.

```
/*
"3-way rotational symmetry"
for "7 pointed stars №20"
const c = philDebug.ve_dump({className: "SlideComponent", assertMin: 1, assertMax: 1})[0];
const schedule = c.placeA.schedule;
const working = [{time:4000, value:0}, {time:8000, value:120}, {time:8000, value:0}, ];
schedule.length = 0;schedule.push(...working);philDebug.ve_saveOutsideChanges();
let toAdd = 0;
toAdd+= 8000;working.forEach(keyframe => schedule.push({...keyframe, time:keyframe.time+toAdd}));philDebug.ve_saveOutsideChanges();
toAdd+= 8000;working.forEach(keyframe => schedule.push({...keyframe, time:keyframe.time+toAdd}));philDebug.ve_saveOutsideChanges();
toAdd+= 8000;working.forEach(keyframe => schedule.push({...keyframe, time:keyframe.time+toAdd}));philDebug.ve_saveOutsideChanges();
toAdd+= 8000;working.forEach(keyframe => schedule.push({...keyframe, time:keyframe.time+toAdd}));philDebug.ve_saveOutsideChanges();
toAdd+= 8000;working.forEach(keyframe => schedule.push({...keyframe, time:keyframe.time+toAdd}));philDebug.ve_saveOutsideChanges();
toAdd+= 8000;working.forEach(keyframe => schedule.push({...keyframe, time:keyframe.time+toAdd}));philDebug.ve_saveOutsideChanges();
toAdd+= 8000;working.forEach(keyframe => schedule.push({...keyframe, time:keyframe.time+toAdd}));philDebug.ve_saveOutsideChanges();
*/
```

I had to comment this out to keep it from running.
`if (false)` might have been better.
Notice how it calls `ve_saveOutsideChanges` over and over.
That doesn't make sense if you read the code out of context.
In practice I hit the up arrow on the console to repeat this step until I had the results that I wanted.

(2026-12-01) What came out of this example:  transactions, so each retry replaces the last, and `_`, names that survive a reload.  See [console-momentum.md](console-momentum.md).

(2026-12-08) The author chose TypeScript files instead:  `src/quick-and-dirty.ts` reruns its scripts on every ⌘S, with VS Code's help as you type.
`globalImport()` is still of interest for pure console work, but not a priority.

## Global Import

Old idea.
Maybe it will help here.
I've never tried it before but it seems simple enough and it should complement the rest of this plan.

```ts
philDebug.globalImport(`import {
  componentRegistry,
  DurationAgnosticComponent,
  Keyframe,
  NumberScheduleInfo,
  PointScheduleInfo,
  ShowOptions,
} from "canvas-recorder-lib";
import { makeLineFont } from "canvas-recorder-lib/src/glib/line-font";
import { ParagraphLayout } from "canvas-recorder-lib/src/glib/paragraph-layout";
import { PathShape, Point } from "canvas-recorder-lib/src/glib/path-shape";
import { PathShapeSplitter } from "canvas-recorder-lib/src/glib/path-shape-splitter";
import {
  fixCorners,
  matchShapes,
} from "canvas-recorder-lib/src/morph-animation";`);
```

I give it a list of imports.
Maybe it's an exact copy and paste from the imports at the top of the file, but maybe something similar.
This will dynamically import each file, then as each await finishes, it will copy the named items from the promise into global variables.
That will make Chrome's JavaScript console work more like a normal JavaScript file.

That's useful for quick things, like I want to access some random class that is exported using the normal module `export` syntax, but not exported to philDebug.

And it would be very useful when copying back and forth between the console and a file.

philDebug.globalImport() will send messages to the console to tell you when things are ready.
We can probably focus on one single "done" message.
These are asynchronous, but they should be fast.
They will all come from the local vite dev server.
That's all you're allowed to access in normal TypeScript, so we don't have to worry about file permissions or slow external websites.

And, of course, good diagnostics on failure.
But on success, probably just say "done."

### Syntax and Other Details

```ts
declare philDebug.globalImport(filename : string, ...symbols : [string, ...string[]]) : Promise<void>;
declare philDebug.globalImport(fullDeclaration : string) : Promise<void>;
```

Focus on the command and relevant cases.
Don't worry about type imports, or css or json imports, or default imports.
If the parser notices something like that, reject with a readable error message.

We should be able to read from the local project, e.g. `import { myVideo } from "./my-video.ts";`, and from installed packages, e.g. `import { makeLineFont } from "canvas-recorder-lib/src/glib/line-font";`.

We might have to deal with file extensions.
My code is a little inconsistent.
I mostly use what VS Code autocompletes for me, and that's a little inconsistent.
I don't know what we should actually request from the browser.
`.ts` would definitely be wrong.
It would have to be `.js` or no extension at all.

We can limit the user some, if necessary.
But the idea is to make this tool pretty simple and flexible and easy to use.

## Complicated Timeline Connections

I've always wanted a more powerful way to link things on the timeline.
I imagined each component having multiple "handles" that are visible in the timeline.
And I'd have to ability to snap any two handles together.
The details never completely materialized, but I could see that this might get complicated.

It seems like this might be a better job for quick and dirty scripts, like we're working on in this document.
Each component could have any number of functions and properties exposing interesting times.
These could be standard for a component.
Or they could be added in by the custom code.
Then these scripts could say things like, “Find the average of the the start and end of the alpha transition for component A, and find the start of the word ‘now’ in the voiceover for component B, and move component B so they two line up.”

That example is an old idea.
Here's a newer example that I'm running into a lot:
I want to coordinate a Handwriting Effect Component with a Star Circuit Component.
I want the handwriting to start at the same time as the second step of the star starts and to end when the third step of the star starts.
And in a moment I'm going to duplicate both of those components and make that handwriting effect coincide with the third step.
Currently I'm using a calculator to compute those times!
It's a little little awkward to do it by hand.
It's not terrible to do once or twice.
It's a question of how often I'm going to make small changes.
See "scratch 22" in the portrait video in this project.

It would make a lot of sense for the star circuit component or its Step schedule to offer this as an API call.
I.e `star1.stepSchedule.getStartTime(2)`.
If that fails for any reason -- maybe there's only one step or maybe the schedule's easing function is too complicated to use this way -- it throws an Error.
These are the sorts of features that the library can build up as we need them.

(2026-12-01) The library's "Next and previous" (`saturday-afternoon.md` in canvas-recorder-lib) needs the same function, to jump the playhead to a whole Step.
So `getStartTime(n)` belongs in the library with it, for any number schedule.
(2026-12-04) Library 0.8.8 has it, as plain functions, not a method:  `wholeValueTimes(star1.stepSchedule.schedule)` lists, for each whole value, when it arrives (`from`) and leaves (`to`).
`nextWholeValueTime()` and `nextKeyframeTime()` step from a time.  All three are in `canvas-recorder-lib/src/schedule-helper`, so not on the console yet.