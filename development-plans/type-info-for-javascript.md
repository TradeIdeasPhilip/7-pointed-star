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
