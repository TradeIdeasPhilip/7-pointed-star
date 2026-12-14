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
  hold,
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
  soundButtons,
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
//   0. Once:  choose the voice folder (🎙 Record, Change…).  The sounds go there, with the voiceovers, as WAV files.
//   1. Pick an instrument:  kit.marimbaUpDown, or build one:  firstRanks(2, onTurns(arpeggio(SAMPLES.marimba)), kit.bells).
//   2. A function named for the slide, scratchNNSounds(scene, force), returning await fourierSounds(circuit, instrument, { chapter: scene, force }) for each.
//      Then soundButtons({ video: "shorts", chapter: "Scratch NN" }, scratchNNSounds):  Make missing sounds, and Remake sounds.
//   3. Press a button.  The first press in a session asks to write to the folder.
//   4. A clip is placed once, then it's yours:  move, trim, copy or delete it like a voiceover.  Remake sounds after changing an instrument.
//   5. Done with it?  clearSounds(scene), or philDebug.qd_sounds.clear() for the chapter chosen in the Edit list.  Delete the files in the Finder.
//   After a reload the clips are ⚠ until 🔓, like the voiceovers.  Until then, a save of the part where they play stops (since library 0.8.11).
//   On the console, select a Star Circuit:  philDebug.qd_sounds.events() for when its terms turn, play(kit.chip) to try one (after a button press).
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
 */
async function scratch35Sounds(scene: Showable, force: boolean) {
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
  const lines: string[] = [];
  for (const [name, octaves] of places) {
    const [circuit] = dump({
      from: scene,
      name,
      className: LazyStarCircuit,
      assertMin: 1,
      assertMax: 1,
    });
    lines.push(
      await fourierSounds(circuit, octave(octaves, instrument), {
        chapter: scene,
        force,
      }),
    );
  }
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 35" }, scratch35Sounds);

/**
 * Scratch 36, the author's copy of Scratch 28:  three circuits that share frequencies, each with its own instrument.
 * Where they share a frequency, their rhythms line up.
 */
async function scratch36Sounds(scene: Showable, force: boolean) {
  /** Name, instrument, and where a new clip goes:  Top's woodblock 250 ms early, so the louder sounds don't cover it. */
  const instruments = [
    ["Top Fourier", kit.woodblock, -250],
    ["Middle Fourier", kit.marimba, 0],
    ["Bottom Fourier", auto(onTurns(chip())), 0],
  ] as const;
  const lines: string[] = [];
  for (const [name, instrument, offsetMs] of instruments) {
    const [circuit] = dump({
      from: scene,
      name,
      className: StarCircuit,
      assertMin: 1,
      assertMax: 1,
    });
    lines.push(
      await fourierSounds(circuit, instrument, {
        chapter: scene,
        force,
        offsetMs,
      }),
    );
  }
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 36" }, scratch36Sounds);

/**
 * Scratch 37, after pasting Scratch 33 into it:  three Lazy Star Circuits that take turns (`scratch33()`, below).
 * Call and response:  only one moves at a time, so each has its own voice.
 * They all have the same name, "Lazy Star Circuit", so each sound gets a name of its own.
 */
async function scratch37Sounds(scene: Showable, force: boolean) {
  const circuits = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  const instruments = [kit.glockenspiel, kit.marimba, kit.tubularBell];
  const lines: string[] = [];
  for (const [index, [circuit, instrument]] of [
    ...zip(circuits, instruments),
  ].entries()) {
    lines.push(
      await fourierSounds(circuit, instrument, {
        chapter: scene,
        name: `Circuit ${index + 1}`,
        force,
      }),
    );
  }
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 37" }, scratch37Sounds);

// MARK: Scripts

// New scripts go here.

/**
 * Two or more LazyStarCircuit components, taking turns.
 * First the top circuit makes its first step.
 * As soon as it stops, the second one makes its first step, and so on down the list.
 * Then the top one makes its second step, and so on until every circuit is done.
 * A circuit with fewer term groups drops out when it runs out, and the others close the gap.
 *
 * This function rebuilds the following schedules of each LazyStarCircuit component, from nothing:
 * * stepSchedule, from the number of groups in Term Groups (its last keyframe)
 * * thinStarColorSchedule
 * * fatStarColorSchedule
 * * circleColorSchedule
 *
 * And the root element's duration is also set by this function.
 * Every schedule goes through `commit()`, so a problem changes nothing.
 *
 * This was also used to build scratch 37.
 * Preconditions, still:
 * * Set each circuit by hand, and its Term Groups.
 * * The order is the order `dump()` finds them in, the Edit list's order.
 * Fill Color is still by hand:  I set it to red, green and blue, then the alpha of each to 33 in the Visual Editor.
 */
function scratch33() {
  /**
   * The Visual Editor's root component.
   *
   * I'm not calling root() because that does not know the type.
   */
  const root = dump({
    className: DurationAgnosticComponent,
    level: 0,
    assertMin: 1,
    assertMax: 1,
  })[0];
  const lazyStars = dump({ className: LazyStarCircuit, assertMin: 2 });
  /**
   * How many steps this circuit takes:  the number of groups in its Term Groups.
   * Its last keyframe, as the step panel's Make Step end button reads it.
   */
  function getStepCount(star: LazyStarCircuit) {
    const termGroups = star.termGroupsSchedule.schedule.at(-1)?.value ?? "";
    return parseTermGroups(termGroups).groups.length;
  }
  const stepCounts = lazyStars.map(getStepCount);
  const empty = stepCounts.flatMap((count, index) =>
    count == 0 ? [displayName(lazyStars[index])] : [],
  );
  if (empty.length > 0) {
    throw new Error(`No term groups:  ${empty.join(", ")}`);
  }
  /**
   * I chose this exact number because I originally was making the entire
   * schedule by hand and this worked well with all round numbers.
   */
  const duration = 84_000;
  const steps = lazyStars.map((star) => ({
    keyframes: new Array<TimedKeyframe<number>>(),
    schedule: star.stepSchedule,
  }));
  const totalStepCount = sum(stepCounts);
  let totalStepsTaken = 0;
  for (let i = 0; i < Math.max(...stepCounts); i++) {
    steps.forEach((step, index) => {
      if (i >= stepCounts[index]) {
        return;
      }
      const startTime = duration * (totalStepsTaken / totalStepCount);
      totalStepsTaken++;
      const endTime = duration * (totalStepsTaken / totalStepCount);
      const last = step.keyframes.at(-1);
      if (!(last && last.time == startTime && last.value == i)) {
        // Unless this circuit just finished the step before, with no one in between.
        step.keyframes.push({ time: startTime, value: i });
      }
      step.keyframes.push({ time: endTime, value: i + 1 });
    });
  }
  const colors = lazyStars.flatMap((star) => [
    change(star.thinStarColorSchedule, myRainbow.red),
    change(star.fatStarColorSchedule, myRainbow.green),
    change(star.circleColorSchedule, myRainbow.cssBlue),
  ]);
  root.minDurationScalar.value = duration;
  commit(...steps, ...colors);
}
philDebug.scratch33 = scratch33;
