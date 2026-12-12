/**
 * Quick and dirty scripts.  The file is the master:  edit, ⌘S, and the page reloads and runs them again.
 *
 * `setup.ts` imports this last, in both videos, so everything here runs on every reload.
 * The tools are in `quick-and-dirty-support.ts`.
 * Clean up later, after the muse is done:  a script that earns a place moves to its own file, like `scratch-28.ts`.
 * @module
 */

// Some imports are unused on purpose, ready for the next script.  So don't run Organize Imports here.
import {
  displayName,
  DurationAgnosticComponent,
  ease,
  easeIn,
  easeOut,
  NumberScheduleInfo,
  parseTermGroups,
  type Showable,
  type TimedKeyframe,
  wholeValueTimes,
} from "canvas-recorder-lib";
import { philDebug } from "canvas-recorder-lib/src/utility";
import {
  initializedArray,
  lerp,
  makeBoundedLinear,
  makeLinear,
  only,
  positiveModulo,
  sum,
  zip,
} from "phil-lib/misc";
import { root } from "./console-support";
import { NAMED_CIRCUITS_7, parseCircuit7 } from "./euler-circuits";
import {
  addButtons,
  Change,
  change,
  chapter,
  commit,
  dump,
  hold,
  keyframesToCode,
  onReload,
  wholeVideo,
} from "./quick-and-dirty-support";
import { StarCircuit } from "./star-circuit";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import {
  arpeggio,
  auto,
  bell,
  both,
  byFrequency,
  byStep,
  chip,
  clearSounds,
  firstRanks,
  firstSteps,
  fourierSounds,
  glide,
  hum,
  kit,
  louder,
  octave,
  onTurns,
  sample,
  SAMPLES,
  settings,
  shepard,
  silent,
  termEvents,
  tone,
  whoosh,
} from "./fourier-sounds";

// MARK: Checklists

// A script that runs on every reload
//   1. onReload({ video: "shorts", chapter: "Scratch 28" }, (scene) => { … }).  It waits for the Visual Editor.
//   2. Constants at the top.  Say which side is the master of each property, this file or the Visual Editor.
//   3. Find things with dump({ from: scene, className: StarCircuit, assertMin: 3, assertMax: 3 }).
//   4. Build every new schedule first.  Then commit(change(schedule, keyframes), …):  it checks them all, then changes them all.
//      Nothing new, nothing saved.  A save is one undo step, but the next reload runs the script again.
//   5. Report with console.table().
//   6. Done for now?  onReload.skip(…):  it stays type-checked, and doesn't run.
//
// A console command
//   philDebug.qd_name = (…) => script(root(), …).  root() is the chapter chosen in the Edit list.
//   The qd_ prefix lists them all when you type philDebug.qd_ on the console.
//
// A button, with a text box
//   addButtons({ video: "shorts", chapter: "Scratch 28" }, { title, buttons: [{ label, argument: { initial: "0.2" }, run(scene, text) { … } }] }).
//   Choose the chapter in the Edit list to see it.  Return a string for the result line, like return commit(…).  Throw for an error.
//   The text box keeps what you type across reloads.
//
// A quick and dirty component
//   1. A new file, then the newComponent snippet.
//   2. Add its import to setup.ts.
//   3. Insert it from the Visual Editor.
//
// A sound (fourier-sounds.ts)
//   1. Pick an instrument:  kit.marimbaUpDown, or build one:  firstRanks(2, onTurns(arpeggio(SAMPLES.marimba)), kit.bells).
//   2. await fourierSounds(circuit, instrument, "a label"), in onReload():  the sound lives in memory, so every reload makes it again.
//      The same sound saves nothing.  A second label adds a second layer.
//   3. Done with it?  clearSounds(scene), or philDebug.qd_sounds.clear() for the chapter chosen in the Edit list.
//      Never skip the script and keep its clips:  they show ⚠, and every save stops, in any chapter (library-issues item 50).
//   On the console, select a Star Circuit:  philDebug.qd_sounds.events() for when its terms turn, play(kit.chip) to try one.
//
// Starting values
//   A schedule's 🖥️ → 📋 button copies its keyframes as code:  paste after `const steps = `.
//   commit() prints the old keyframes the same way, so a paste can put them back.
//
// Worth copying
//   scratch-28.ts:  the file is the master of Circuit, Term Groups and Step.  Three circuits in phase.
//   scratch-30.ts:  two circuits whose new terms turn together.  A report that the author acts on by hand.
//   scratch-27.ts:  a Slide's zoom follows a Star Circuit's Step.
//   eight-pack.ts, four-plus-four.ts:  a panel of buttons for one template.

// MARK: Example:  even steps

/**
 * Every Star Circuit in `scene` takes the same time for each term group:  it moves, then pauses.
 * The script is the master of Step.  A change in the Visual Editor lasts until the script runs again.
 * @param pauseShare How much of each step is the pause, from 0 to 1.
 */
function evenSteps(scene: Showable, pauseShare = 0.2): string {
  const circuits = dump({ from: scene, className: StarCircuit, assertMin: 1 });
  const { duration } = scene;
  return commit(
    ...circuits.map((circuit) => {
      const groups = parseTermGroups(circuit.termGroupsSchedule.at(duration))
        .groups.length;
      const period = duration / groups;
      const keyframes: TimedKeyframe<number>[] = [];
      for (let step = 0; step < groups; step++) {
        const start = Math.round(step * period);
        keyframes.push(
          { time: start, value: step },
          {
            time: Math.round(start + period * (1 - pauseShare)),
            value: step + 1,
          },
        );
      }
      return change(circuit.stepSchedule, keyframes);
    }),
  );
}

// The same script, three ways to run it.
onReload.skip(
  { video: "shorts", chapter: "Scratch 28", label: "even steps" },
  (scene) => evenSteps(scene),
);
philDebug.qd_evenSteps = (pauseShare?: number) => evenSteps(root(), pauseShare);
addButtons.skip(
  { video: "shorts", chapter: "Scratch 28" },
  {
    title: "Quick and dirty",
    buttons: [
      {
        label: "Even steps",
        title:
          "Every Star Circuit:  the same time for each term group, then a pause.",
        argument: { initial: "0.2", placeholder: "the pause, 0 to 1" },
        // Number("x") is NaN, and commit() says so.  Nothing changes.
        run: (scene, text) => evenSteps(scene, Number(text)),
      },
    ],
  },
);

// MARK: Example:  an info dump

onReload.skip(
  { video: "shorts", chapter: "Scratch 28", label: "circuits" },
  (scene) => {
    console.table(
      dump({ from: scene, className: StarCircuit }).map((circuit) => ({
        name: displayName(circuit),
        circuit: circuit.circuitSchedule.at(0),
        termGroups: circuit.termGroupsSchedule.at(0),
        steps: keyframesToCode(circuit.stepSchedule.schedule),
      })),
    );
  },
);

// MARK: Example:  a test

onReload.skip({ video: "any", label: "every named circuit parses" }, () => {
  for (const name of NAMED_CIRCUITS_7.keys()) {
    const circuit = parseCircuit7(name);
    console.assert(typeof circuit != "string", name, circuit);
  }
});

// MARK: Example:  sounds

/**
 * Scratch 35, the first test:  three Lazy Star Circuits on one circuit, each adding its terms in a different order.
 * Its two largest terms are a matched pair, +4 and -4, so they get the up and down sounds:  four notes per turn, down or up.
 * The other terms get marimba hits, or a hum where they turn too fast to count.
 * Top is an octave up and Bottom an octave down, like their places on screen.
 *
 * Philip says these are very happy sounds and this made me smile.
 *
 * Keep this on while Scratch 35 has its sounds:  a skipped sound script stops every save, in any chapter (library-issues item 50).
 */
onReload(
  { video: "shorts", chapter: "Scratch 35", label: "sounds" },
  async (scene) => {
    const instrument = firstRanks(
      2,
      onTurns(arpeggio(SAMPLES.marimba)),
      kit.marimba,
    );
    const places = [
      ["Top Fourier", 1],
      ["Middle Fourier", 0],
      ["Bottom Fourier", -1],
    ] as const;
    for (const [name, octaves] of places) {
      const [circuit] = dump({
        from: scene,
        name,
        className: LazyStarCircuit,
        assertMin: 1,
        assertMax: 1,
      });
      console.log(
        await fourierSounds(circuit, octave(octaves, instrument), "scratch 35"),
      );
    }
  },
);

/**
 * Scratch 36, the author's copy of Scratch 28:  three circuits that share frequencies, each with its own instrument.
 * Where they share a frequency, their rhythms line up.
 */
onReload(
  { video: "shorts", chapter: "Scratch 36", label: "sounds" },
  async (scene) => {
    /** Name, instrument, and offset in ms:  Top's woodblock 250 ms early, so the louder sounds don't cover it. */
    const instruments = [
      ["Top Fourier", kit.woodblock, -250],
      ["Middle Fourier", kit.marimba, 0],
      ["Bottom Fourier", auto(onTurns(chip())), 0],
    ] as const;
    for (const [name, instrument, offsetMs] of instruments) {
      const [circuit] = dump({
        from: scene,
        name,
        className: StarCircuit,
        assertMin: 1,
        assertMax: 1,
      });
      console.log(
        await fourierSounds(circuit, instrument, "scratch 36", offsetMs),
      );
    }
  },
);

/**
 * Scratch 37, after pasting Scratch 33 into it:  three Lazy Star Circuits that take turns (`scratch33()`, below).
 * Call and response:  only one moves at a time, so each has its own voice.
 */
onReload(
  { video: "shorts", chapter: "Scratch 37", label: "sounds" },
  async (scene) => {
    const circuits = dump({
      from: scene,
      className: LazyStarCircuit,
      assertMin: 3,
      assertMax: 3,
    });
    const instruments = [kit.glockenspiel, kit.marimba, kit.tubularBell];
    for (const [circuit, instrument] of zip(circuits, instruments)) {
      console.log(await fourierSounds(circuit, instrument, "scratch 37"));
    }
  },
);

// MARK: Scripts

// New scripts go here.

/**
 * Three LazyStarCircuit components.
 * Each has the same number of steps.
 * Interleave the steps.
 * First the top circuit makes its first step.
 * As soon as it stops, the second one makes its first step.
 * As soon as that stops, the third one makes its first step.
 * Then start doing the second step and continue until done.
 *
 * This function changes the following schedules of each LazyStarCircuit component
 * * stepSchedule
 * * thinStarColorSchedule
 * * fatStarColorSchedule
 * * circleColorSchedule
 *
 * And the root element's duration is also set by this function.
 */
function scratch33() {
  const r = dump({
    className: DurationAgnosticComponent,
    level: 0,
    assertMin: 1,
    assertMax: 1,
  })[0];
  const d = dump({ className: LazyStarCircuit, assertMin: 3, assertMax: 3 });
  function getStepCount(star: LazyStarCircuit) {
    return Math.max(...star.stepSchedule.schedule.map(({ value }) => value));
  }
  const stepCount = getStepCount(d[0]);
  d.forEach((star) => {
    star.thinStarColorSchedule.set(myRainbow.red);
    star.fatStarColorSchedule.set(myRainbow.green);
    star.circleColorSchedule.set(myRainbow.cssBlue);
    if (getStepCount(star) != stepCount) {
      throw new Error("wtf");
    }
  });
  //d[0].fillColorSchedule.set(myRainbow.red);
  //d[1].fillColorSchedule.set(myRainbow.green);
  //d[2].fillColorSchedule.set(myRainbow.cssBlue);
  const duration = 84_000;
  r.minDurationScalar.value = duration;
  const allChanges = d.map((star) => {
    return {
      keyframes: new Array<TimedKeyframe<number>>(),
      schedule: star.stepSchedule,
    };
  });
  const totalStepCount = stepCount * d.length;
  let totalStepsTaken = 0;
  for (let i = 0; i < stepCount; i++) {
    allChanges.forEach((change) => {
      const startTime = duration * (totalStepsTaken / totalStepCount);
      totalStepsTaken++;
      const endTime = duration * (totalStepsTaken / totalStepCount);
      change.keyframes.push({ time: startTime, value: i });
      change.keyframes.push({ time: endTime, value: i + 1 });
    });
  }
  commit(...allChanges);
}
philDebug.scratch33 = scratch33;
