/**
 * The tools for `quick-and-dirty.ts`, where the file is the master:  edit, ⌘S, and the page reloads and runs the scripts again.
 *
 * * {@link onReload}:  run a script after every reload, once the Visual Editor is ready, in one video, maybe on one chapter.
 * * {@link chapter}:  a chapter by the name the Edit list shows, anywhere in this video.
 * * {@link change} and {@link commit}:  check every new schedule, then change them all, save once, and print before and after.
 * * {@link ToCommit}:  collects changes in a loop, then commits them all.
 * * {@link fitSchedule}:  Step keyframes from 0 to a count, fit between two times, with pauses.  Pure.
 * * {@link addButtons}:  buttons, each with an optional text box, with one chapter's properties.
 * * {@link dump}:  search a chapter by level, Name and class.  `philDebug.ve_dump()` on the console.
 * * {@link copyChapter} and {@link install}:  start a new slide from an old one.  Copy, change the copy, then put it in the chosen chapter.
 * * {@link withSchedule} and {@link dumpSchedules}:  the components {@link dump} finds that have a schedule, by its name and type.
 *
 * Small on purpose.  Grow them after real use, not before.
 * @module
 */

import {
  canSaveEasing,
  canvasRecorder,
  displayName,
  DurationAgnosticComponent,
  easeName,
  NAMED_EASINGS,
  type ScheduleInfo,
  type Showable,
  type TimedKeyframe,
} from "canvas-recorder-lib";
import type { Soundtrack } from "canvas-recorder-lib/dev/soundtrack";
import { buildComponents } from "canvas-recorder-lib/src/slide-components/serialize";
import { serializeComponents } from "canvas-recorder-lib/src/snapshot";
import { ArrayMap, philDebug } from "canvas-recorder-lib/src/utility";
import { root, saveOutsideChanges } from "./console-support";
import { scriptPanel, type ScriptPanelOptions } from "./script-panel";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { initializedArray } from "phil-lib/misc";

// MARK: Videos

/** This project's videos, by short names, and their `?toShow=` keys:  the keys of `VIDEOS` in `main.ts`. */
const VIDEO_KEYS = {
  main: "7-pointed-star",
  shorts: "7-pointed-star-shorts",
} as const;

export type VideoName = keyof typeof VIDEO_KEYS;

/** The video on this page, or undefined for the menu. */
export function currentVideo(): VideoName | undefined {
  const key = new URLSearchParams(location.search).get("toShow");
  return (Object.keys(VIDEO_KEYS) as VideoName[]).find(
    (name) => VIDEO_KEYS[name] === key,
  );
}

/**
 * This video's `?toShow=` key, like "7-pointed-star-shorts".  The library names the voiceover files and `properties/` after it.
 * @throws On the menu, where there's no video.
 */
export function videoKey(): string {
  const video = currentVideo();
  if (!video) {
    throw new Error("No video on this page.");
  }
  return VIDEO_KEYS[video];
}

/**
 * Where a script belongs.  Both videos load this file, and both have chapters named "Scratch 1" to "Scratch 13",
 * so `video` is required:  a script for one video must never change the other.
 */
export type Target = {
  /** A script for another video is skipped without a word.  "any" for a script that works in both. */
  readonly video: VideoName | "any";
  /** A chapter's name, as the Edit list shows it, like "Scratch 28".  Leave it out for the whole video. */
  readonly chapter?: string;
  /** For the console, when one chapter has more than one script. */
  readonly label?: string;
};

function forThisVideo(target: Target): boolean {
  return target.video == "any" || target.video == currentVideo();
}

function describe(target: Target): string {
  return [target.video, target.chapter, target.label]
    .filter((part) => part !== undefined)
    .join(" › ");
}

// MARK: Ready

/** The library's chapter list, `philDebug.chapterList`, as much of it as we use. */
type Chapter = { readonly description: string; readonly selectable: Showable };

function chapterList(): readonly Chapter[] {
  return philDebug.chapterList ?? [];
}

let ready: Promise<void> | undefined;

/**
 * Resolves once the Visual Editor has put back the saved state, and your place in the video.
 * Before that, a change would be overwritten, and a component found might be rebuilt (library-issues item 42).
 *
 * A stopgap until the library says so itself (library-issues item 45):  it waits for the "Loading…" sign over the canvas to go,
 * which the library hides when the saved state is in, then a moment more for it to put back your place.
 */
export function editorReady(): Promise<void> {
  ready ??= new Promise((resolve) => {
    const check = () => {
      const loading = document.getElementById("canvasLoading");
      if (loading?.style.display == "none" && chapterList().length > 0) {
        setTimeout(resolve, 100);
      } else {
        setTimeout(check, 50);
      }
    };
    check();
  });
  return ready;
}

// MARK: Finding

/** The whole video:  the first chapter in the Edit list. */
export function wholeVideo(): Showable {
  const first = chapterList()[0];
  if (!first) {
    throw new Error(
      "The Visual Editor isn't ready.  Use onReload(), or wait for the page to load.",
    );
  }
  return first.selectable;
}

/**
 * A chapter, by the name the Edit list shows, like "Scratch 28".  Anywhere in this video, not only in the chosen chapter.
 * @throws If there isn't exactly one, or the Visual Editor isn't ready.
 */
export function chapter(name: string): Showable {
  wholeVideo();
  const matches = chapterList().filter(
    ({ description }) => description == name,
  );
  if (matches.length == 1) {
    return matches[0].selectable;
  }
  throw new Error(
    matches.length == 0
      ? `No chapter named ${JSON.stringify(name)} in this video.`
      : `${matches.length} chapters are named ${JSON.stringify(name)}.  Rename one in the Visual Editor.`,
  );
}

function find(target: Target): Showable {
  return target.chapter === undefined ? wholeVideo() : chapter(target.chapter);
}

// MARK: onReload()

/** A script for {@link onReload}.  It gets the chapter its target names, or the whole video. */
export type ReloadScript = (where: Showable) => unknown;

/** The scripts run one at a time, in order. */
let queue: Promise<void> = Promise.resolve();
/** Scripts queued or running.  A save waits while this is above 0. */
let unfinished = 0;

/**
 * Run `script` after every reload, once the Visual Editor is ready.  For info dumps, tests, and scripts that are the master of what they commit.
 *
 * Each script runs in its own console group.  An error is logged there, and the rest still run.  A script may be `async`.
 * A save waits for them all to finish:  see {@link saveWaitsForScripts}.
 * `onReload.skip(…)` keeps a script, still type-checked, without running it.
 */
export function onReload(target: Target, script: ReloadScript): void {
  if (!forThisVideo(target)) {
    return;
  }
  void editorReady().then(saveWaitsForScripts);
  unfinished++;
  queue = queue.then(async () => {
    await editorReady();
    console.group(`▶ ${describe(target)}`);
    try {
      await script(find(target));
    } catch (reason) {
      console.error(reason);
    } finally {
      console.groupEnd();
      unfinished--;
    }
  });
}

// MARK: Saving waits

/** How long a save waits for the scripts before it goes ahead anyway. */
const SAVE_WAIT_MS = 30_000;

let saveWaits = false;

/**
 * Make a save wait until every {@link onReload} script has finished.
 *
 * A script can make or change something the save needs.  Made for sounds that lived only in memory, before 2026-12-12:
 * without this, a save soon after a reload stopped with "Can't play generated:…".  Sounds are files now (`fourier-sounds.ts`), but any `onReload` script still counts.
 *
 * Not `getFramePromises()`:  the save mixes the whole soundtrack before it draws the first frame, so a frame's promise comes too late for sound.
 * Instead this wraps the soundtrack's `ready()`, the first thing both saves await, after the file picker:  the video, and just the sound.
 * A workaround, in library-issues item 48.
 *
 * A script must never await `soundtrack.ready()` itself:  it would wait for itself, until {@link SAVE_WAIT_MS}.
 * After that the save goes ahead with a warning, and the library's own check stops it if a sound is still missing.
 */
function saveWaitsForScripts(): void {
  const soundtrack: Soundtrack | undefined = philDebug.soundtrack;
  if (saveWaits || !soundtrack) {
    return;
  }
  saveWaits = true;
  const ready = soundtrack.ready.bind(soundtrack);
  soundtrack.ready = async () => {
    if (unfinished > 0) {
      console.info(
        `The save waits for ${unfinished} onReload script${unfinished == 1 ? "" : "s"}.`,
      );
      const timedOut = await Promise.race([
        queue.then(() => false),
        new Promise<boolean>((resolve) =>
          setTimeout(() => resolve(true), SAVE_WAIT_MS),
        ),
      ]);
      if (timedOut) {
        console.warn(
          `The save stopped waiting for the onReload scripts after ${SAVE_WAIT_MS / 1000} s.  ${unfinished} still running.`,
        );
      }
    }
    return ready();
  };
}

/** Keep a script, type-checked, without running it.  Like commenting it out, but VS Code still checks it. */
onReload.skip = (_target: Target, _script: ReloadScript): void => {};

// MARK: Buttons

/**
 * Buttons with one chapter's properties.  Choose the chapter in the Edit list to see them.
 *
 * A button's `run(chapter, text)` gets the chapter, and its text box's value, if it has one (`argument: { initial: "0.2" }`).
 * Return a string for the result line, like `return commit(…)`.  Throw for an error.
 * The text box keeps its value across reloads.  See `script-panel.ts`.
 */
export function addButtons(
  target: Target & { readonly chapter: string },
  options: ScriptPanelOptions<Showable>,
): void {
  if (!forThisVideo(target)) {
    return;
  }
  // The library asks once for each component, so each chapter gets one panel.
  canvasRecorder.addEditorPanel((component) =>
    displayName(component) == target.chapter
      ? scriptPanel(component, options)
      : undefined,
  );
}

/** Keep the buttons, type-checked, without showing them. */
addButtons.skip = (
  _target: Target & { readonly chapter: string },
  _options: ScriptPanelOptions<Showable>,
): void => {};

// MARK: commit()

/** Any schedule whose keyframes hold `T`, like a `NumberScheduleInfo` for numbers. */
type Schedule<T> = {
  readonly description: string;
  readonly type: string;
  readonly schedule: TimedKeyframe<T>[];
};

/** One schedule's new keyframes, for {@link commit}.  Made by {@link change}, which checks the types. */
export type Change = {
  readonly schedule: Schedule<unknown>;
  readonly keyframes: readonly TimedKeyframe<unknown>[];
};

/**
 * New keyframes for one schedule, to give to {@link commit}.  Nothing changes until then.
 * @param keyframes The whole new schedule, or one value for all time, like `schedule.set()` takes.
 */
export function change<T>(
  schedule: Schedule<T>,
  keyframes: T | readonly TimedKeyframe<T>[],
): Change {
  return {
    schedule: schedule as Schedule<unknown>,
    keyframes: Array.isArray(keyframes)
      ? (keyframes as readonly TimedKeyframe<T>[])
      : [{ time: 0, value: keyframes as T }],
  };
}

/** Each schedule in the tree, and where it is, like "Scratch 28 › Star Circuit › Step". */
function scheduleOwners(): Map<Schedule<unknown>, string> {
  const result = new Map<Schedule<unknown>, string>();
  function walk(node: Showable, path: string) {
    for (const schedule of node.schedules ?? []) {
      result.set(schedule, `${path}${schedule.description}`);
    }
    for (const { child } of node.children ?? []) {
      walk(child, `${path}${displayName(child)} › `);
    }
  }
  walk(wholeVideo(), "");
  return result;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value == "number" && isFinite(value);
}

function hasFiniteFields(value: unknown, fields: readonly string[]): boolean {
  return (
    typeof value == "object" &&
    value !== null &&
    fields.every((field) =>
      isFiniteNumber((value as Record<string, unknown>)[field]),
    )
  );
}

/** What's wrong with `value` for a schedule of this kind, or undefined. */
function valueProblem(schedule: Schedule<unknown>, value: unknown) {
  const info = schedule as ScheduleInfo;
  switch (info.type) {
    case "number":
      return isFiniteNumber(value)
        ? undefined
        : `value ${String(value)} isn't a finite number`;
    case "string":
    case "color":
      return typeof value == "string" ? undefined : "value isn't a string";
    case "select":
      return typeof value == "string" && info.choices.includes(value)
        ? undefined
        : `value isn't one of the choices:  ${info.choices.join(", ")}`;
    case "point":
      return hasFiniteFields(value, ["x", "y"])
        ? undefined
        : "value needs finite x and y";
    case "rectangle":
      return hasFiniteFields(value, ["x", "y", "width", "height"])
        ? undefined
        : "value needs finite x, y, width and height";
    case "lattice":
      return hasFiniteFields(value, [
        "x",
        "y",
        "width",
        "height",
        "cellWidth",
        "cellHeight",
      ])
        ? undefined
        : "value needs finite x, y, width, height, cellWidth and cellHeight";
    case "arrow": {
      const arrow = value as { flat?: unknown; pointy?: unknown } | undefined;
      return hasFiniteFields(arrow?.flat, ["x", "y"]) &&
        hasFiniteFields(arrow?.pointy, ["x", "y"])
        ? undefined
        : "value needs flat and pointy, each with finite x and y";
    }
    default:
      return undefined;
  }
}

/**
 * What's wrong with this easing, or undefined.
 * A save keeps an easing by name (the library's `NAMED_EASINGS`, 0.8.11), and saves any other function as "hold".
 * The library warns too, but only on the console, after the change is made.
 */
function easingProblem(easeAfter: unknown) {
  if (easeAfter === undefined) {
    return undefined;
  }
  if (typeof easeAfter != "function") {
    return "easeAfter isn't a function";
  }
  return canSaveEasing(easeAfter as (t: number) => number)
    ? undefined
    : `a save keeps only ${[...NAMED_EASINGS.keys()].join(", ")}, and saves any other easing as hold`;
}

function sameKeyframes(
  a: readonly TimedKeyframe<unknown>[],
  b: readonly TimedKeyframe<unknown>[],
): boolean {
  return (
    a.length == b.length &&
    a.every(
      (keyframe, index) =>
        keyframe.time === b[index].time &&
        JSON.stringify(keyframe.value) === JSON.stringify(b[index].value) &&
        easeName(keyframe.easeAfter) === easeName(b[index].easeAfter),
    )
  );
}

/**
 * Keyframes as code, like the schedule copy button (🖥️ → 📋) writes them.
 * Paste after `const steps = `, or into `change(schedule, …)` to put them back.
 * The easings are names:  import `ease`, `hold` and the rest from the library.
 */
export function keyframesToCode(
  keyframes: readonly TimedKeyframe<unknown>[],
): string {
  const rows = keyframes.map(({ time, value, easeAfter }) => {
    const ease = easeName(easeAfter);
    const easing = ease === undefined ? "" : `, easeAfter: ${ease}`;
    return `  { time: ${time}, value: ${JSON.stringify(value)}${easing} },`;
  });
  return `[\n${rows.join("\n")}\n]`;
}

/**
 * Check every change, then make them all, save once, and print what changed.  All or nothing.
 *
 * The checks:  each schedule is in the video now (not a component from before a reload or a restore),
 * no schedule twice, at least one keyframe, finite times in order, values of the right kind (no NaN), and easings a save can keep.
 * A problem throws, after a table of every problem.  Nothing changes.
 *
 * A schedule whose keyframes are already the same isn't touched.  With nothing new, nothing is saved,
 * so a script on every reload doesn't fill the Load history.  A save is one undo step:  one new entry in the Load window (Cmd+Z), made about 5 s after the last change.
 * Which entry can't be printed yet:  library-issues item 52.
 *
 * It prints each changed schedule's old and new keyframes as code, so a paste can put them back.
 * @returns What to say, like "2 changed, 1 the same." for a button's result line.
 */
export function commit(...changes: Change[]): string {
  const owners = scheduleOwners();
  const problems: { where: string; keyframe?: number; problem: string }[] = [];
  const seen = new Set<Schedule<unknown>>();
  for (const { schedule, keyframes } of changes) {
    const where = owners.get(schedule) ?? schedule.description;
    const problem = (text: string, keyframe?: number) =>
      problems.push({ where, keyframe, problem: text });
    if (!owners.has(schedule)) {
      problem(
        "not in the video now:  found before a reload or a restore?  Look it up again (library-issues item 42).",
      );
    }
    if (seen.has(schedule)) {
      problem("in this commit twice");
    }
    seen.add(schedule);
    if (keyframes.length == 0) {
      problem("no keyframes");
    }
    keyframes.forEach(({ time, value, easeAfter }, index) => {
      if (!isFiniteNumber(time)) {
        problem(`time ${String(time)} isn't a finite number`, index);
      } else if (index > 0 && time < keyframes[index - 1].time) {
        problem(
          `time ${time} is before the keyframe above, at ${keyframes[index - 1].time}`,
          index,
        );
      }
      const valueMessage = valueProblem(schedule, value);
      if (valueMessage) {
        problem(valueMessage, index);
      }
      const easingMessage = easingProblem(easeAfter);
      if (easingMessage) {
        problem(easingMessage, index);
      }
    });
  }
  if (problems.length > 0) {
    console.error("commit():  nothing changed.");
    console.table(problems);
    console.log("The changes:", changes);
    const first = problems[0];
    throw new Error(
      `commit():  ${problems.length} problem${problems.length == 1 ? "" : "s"}, nothing changed.  ${first.where}:  ${first.problem}`,
    );
  }

  const changed: {
    where: string;
    before: TimedKeyframe<unknown>[];
    after: TimedKeyframe<unknown>[];
  }[] = [];
  for (const { schedule, keyframes } of changes) {
    const before = schedule.schedule.slice();
    // Copies, so the script can't change them later by accident.
    const after = keyframes.map((keyframe) => ({ ...keyframe }));
    if (!sameKeyframes(before, after)) {
      // The same array:  the Visual Editor holds on to it.
      schedule.schedule.splice(0, schedule.schedule.length, ...after);
      changed.push({ where: owners.get(schedule)!, before, after });
    }
  }
  const same = changes.length - changed.length;
  const summary = `${changed.length} changed, ${same} the same.`;
  if (changed.length == 0) {
    console.log(`commit():  ${summary}  Nothing saved.`);
    return summary;
  }
  if (!saveOutsideChanges()) {
    console.warn("commit():  not saved.  The Visual Editor isn't open.");
  }
  console.log(
    `commit():  ${summary}  Saving:  one new entry in the Load window (Cmd+Z), about 5 s after the last change.`,
  );
  console.table(
    changed.map(({ where, before, after }) => ({
      where,
      before: before.length,
      after: after.length,
    })),
  );
  for (const { where, before, after } of changed) {
    console.groupCollapsed(`${where}:  before and after, as code`);
    console.log(`// Before\n${keyframesToCode(before)}`);
    console.log(`// After\n${keyframesToCode(after)}`);
    console.groupEnd();
  }
  return summary;
}

// MARK: ToCommit

type Name = string | [from: string, to: string];

/**
 * Collects changes for {@link commit}, for a script that builds them in a loop.
 * `add()` takes what {@link change} takes, so a value's type is checked against its schedule's, and the editor can suggest fields.
 *
 * ```ts
 * const toCommit = new ToCommit();
 * stars.forEach((star) => toCommit.add(star.stepSchedule, fitSchedule({ … })));
 * return toCommit.commit();
 * ```
 */
export class ToCommit {
  readonly #changes: Change[] = [];
  /** @param source The whole new schedule, or one value for all time, as in {@link change}. */
  add<T>(destination: Schedule<T>, source: T | readonly TimedKeyframe<T>[]) {
    this.#changes.push(change(destination, source));
    return this;
  }
  /**
   *
   * @param to Copy to property values into here.
   * @param from Copy the property values from here.
   * @param names The name of each property to copy.
   * If the property has different names provide an array with the "from" name followed by the "to" name.
   */
  copy(to: Showable, from: Showable, ...names: [Name, ...Name[]]) {
    names.forEach((name) => {
      const [sourceName, destinationName] =
        typeof name === "string" ? [name, name] : name;
      const source = from.schedules?.find(
        ({ description }) => description == sourceName,
      )?.schedule;
      if (!source) {
        throw new Error(
          `${from.userEditableDescription ?? from.description} does not have a ${sourceName} property.`,
        );
      }
      const destination = to.schedules?.find(
        ({ description }) => description == destinationName,
      );
      if (!destination) {
        throw new Error(
          `${to.userEditableDescription ?? to.description} does not have a ${destinationName} property.`,
        );
      }
      this.#changes.push({ keyframes: [...source], schedule: destination });
    });
    return this;
  }
  /**
   * {@link commit} everything added:  all or nothing.
   * @returns What {@link commit} returns, like "2 changed, 1 the same.", for a button's result line.
   */
  commit(): string {
    return commit(...this.#changes);
  }
}

// MARK: fitSchedule()

/**
 * A length of time for {@link fitSchedule}.
 * A plain number is a share of the time left over, after the fixed times.  `{ type: "ms", value }` is a fixed time.
 */
export type SimpleRequest =
  number | { readonly type: "ms" | "remainder"; readonly value: number };

export type FitScheduleInputs = {
  /** Where the first pause starts.  Defaults to 0. */
  readonly startTime?: number;
  /** Where the pause after the last step ends.  An object with a `duration`, like a chapter, means its duration. */
  readonly endTime: number | { readonly duration: number };
  /** Step counts from 0 to this:  `maxStep` transitions.  For a Star Circuit, the number of term groups. */
  readonly maxStep: number;
  /**
   * The pause before each step, by step.
   * Defaults to `[0]`:  no pause before the first step, and {@link defaultPauseBefore} before each of the others.
   */
  readonly pauseBefore?: readonly (SimpleRequest | undefined)[];
  /** For each step that {@link pauseBefore} leaves out or leaves `undefined`.  Defaults to 0.1. */
  readonly defaultPauseBefore?: SimpleRequest;
  /** The pause after the last step.  Defaults to 0. */
  readonly pauseAfterLast?: SimpleRequest;
  /** How long each step moves, by step.  Defaults to `[]`, all {@link defaultShowTime}. */
  readonly showTime?: readonly (SimpleRequest | undefined)[];
  /** For each step that {@link showTime} leaves out or leaves `undefined`.  Defaults to 0.9. */
  readonly defaultShowTime?: SimpleRequest;
};

/**
 * Keyframes for a Step schedule that counts from 0 to `maxStep`, fit between `startTime` and `endTime`.
 * Each step is a pause, then the move:  two keyframes, `step` where it starts moving and `step + 1` where it stops.
 *
 * Every length is a {@link SimpleRequest}.  The fixed times are taken first, and the shares split what's left.
 * With the defaults, every step gets the same time, 90% moving and 10% paused before it, and the first step starts at once.
 * Give a step a bigger share to slow it down, or a fixed time to keep it the same whatever the length of the chapter.
 *
 * Pure:  it reads nothing and changes nothing.  Give the result to {@link ToCommit} or {@link commit}.
 * With no easing:  each step moves at a steady speed.
 * `philDebug.Rescheduler`, in `delayed-start-each.ts`, is a console front end for it:  it reads the selected Star Circuit and the chapter, and writes the result.
 * @throws If a length is negative or not finite, or the fixed times don't fit.
 */
export function fitSchedule(
  inputs: FitScheduleInputs,
): TimedKeyframe<number>[] {
  const stepCount = inputs.maxStep;
  const startTime = inputs.startTime ?? 0;
  const endTime =
    typeof inputs.endTime == "number"
      ? inputs.endTime
      : inputs.endTime.duration;
  const pauseBefore = inputs.pauseBefore ?? [0];
  const defaultPauseBefore = inputs.defaultPauseBefore ?? 0.1;
  const showTime = inputs.showTime ?? [];
  const defaultShowTime = inputs.defaultShowTime ?? 0.9;
  const pauseAfterLast = inputs.pauseAfterLast ?? 0;
  const lengths: { pause: SimpleRequest; show: SimpleRequest }[] = [];
  for (let step = 0; step < stepCount; step++) {
    lengths.push({
      pause: pauseBefore[step] ?? defaultPauseBefore,
      show: showTime[step] ?? defaultShowTime,
    });
  }
  const all = [
    ...lengths.flatMap(({ pause, show }) => [pause, show]),
    pauseAfterLast,
  ];
  let msRequested = 0;
  let sharesRequested = 0;
  for (const request of all) {
    const { type, value } =
      typeof request == "number"
        ? request == 0
          ? { type: "ms", value: 0 }
          : { type: "remainder", value: request }
        : request;
    if (!(isFinite(value) && value >= 0)) {
      console.error(request, inputs);
      throw new Error(
        `fitSchedule():  ${JSON.stringify(request)} isn't a length.`,
      );
    }
    if (type == "ms") {
      msRequested += value;
    } else {
      sharesRequested += value;
    }
  }
  /** With no shares, what's left over goes unused, after the last pause. */
  const msPerShare =
    sharesRequested == 0
      ? 0
      : (() => {
          const msLeft = endTime - startTime - msRequested;
          if (msLeft < 0) {
            // We only check if something is shared.
            // If nothing is shared, we assume that the user didn't want to enter anything.
            // TODO change the interface so that endTime is optional.
            // We will check at runtime to make sure that field is present if required.
            throw new Error(
              `fitSchedule():  the fixed times add up to ${msRequested} ms, but there are only ${endTime - startTime} ms.`,
            );
          }
          return msLeft / sharesRequested;
        })();

  const ms = (request: SimpleRequest) =>
    typeof request == "number"
      ? request * msPerShare
      : request.type == "ms"
        ? request.value
        : request.value * msPerShare;
  let time = startTime;
  const result: TimedKeyframe<number>[] = [];
  lengths.forEach(({ pause, show }, step) => {
    time += ms(pause);
    result.push({ time, value: step });
    time += ms(show);
    result.push({ time, value: step + 1 });
  });
  return result;
}

// MARK: dumpSchedules

/**
 * A component's schedule, found by its description and type.
 * @param name The schedule's `description`, the name it's saved under.
 * @param type `"number"`, `"color"`, …  Picks the result's type:  `"number"` gives a `TimedKeyframe<number>[]` schedule.
 * @returns The first match, or `undefined`.
 */
function getSchedule<T extends ScheduleInfo["type"]>(
  showable: Showable,
  name: string,
  type: T,
) {
  // A generic T doesn't narrow on its own, so the predicate says what the test checks.
  return showable.schedules?.find(
    (schedule): schedule is Extract<ScheduleInfo, { type: T }> =>
      schedule.description == name && schedule.type == type,
  );
}

/**
 * Every component {@link dump} finds that has this schedule, and the schedule.
 * @param name The schedule's `description`.
 * @param type `"number"`, `"color"`, …  Picks the schedule's type, as in {@link getSchedule}.
 * @param filters Passed to {@link dump} as is.  `{}`, the default, is the whole chosen chapter, the chapter itself included.
 * A script passes `from`, the chapter it was given, so it doesn't depend on what's chosen.
 */
export function withSchedule<T extends ScheduleInfo["type"]>(
  name: string,
  type: T,
  filters: DumpFilters = {},
) {
  return dump(filters).flatMap((child) => {
    const schedule = getSchedule(child, name, type);
    return schedule ? [{ child, schedule }] : [];
  });
}
philDebug.withSchedule = withSchedule;

/**
 * For the console:  one ready-to-paste {@link withSchedule} line for each kind of schedule {@link dump} finds, with how many there are.
 * @param filters Passed to {@link dump} as is, and repeated in each line.
 * `from` can't be pasted, so it's left out of the lines, and a class becomes its name.
 */
function dumpSchedules(filters: DumpFilters = {}) {
  const counts = new ArrayMap<{ description: string; type: string }, number>(
    (a, b) => a.description == b.description && a.type == b.type,
  );
  dump(filters).forEach((child) => {
    child.schedules?.forEach(({ description, type }) => {
      const key = { description, type };
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
  });
  const { from: _from, ...forPasting } = filters;
  const filtersText =
    Object.keys(forPasting).length == 0
      ? ""
      : `, ${JSON.stringify(forPasting, (_key, value) =>
          typeof value == "function" ? value.name : value,
        )}`;
  const samples = counts
    .entries()
    .map(
      ([{ description, type }, count]) =>
        `philDebug.withSchedule(${JSON.stringify(description)}, ${JSON.stringify(type)}${filtersText}); // ${count}`,
    )
    .toArray()
    .join("\n");
  console.log(samples);
}
philDebug.dumpSchedules = dumpSchedules;

// MARK: dump()

/** A class of components.  `abstract`, so an abstract base class works too, like `DurationAgnosticComponent`. */
type ShowableClass<T extends Showable> = abstract new (...args: never) => T;

export type DumpFilters = {
  /**
   * Where to start:  level 0.  By default, the chapter chosen in the Edit list.
   * A script in `quick-and-dirty.ts` passes the chapter it was given, so it doesn't depend on what's chosen.
   */
  from?: Showable;
  /**
   * Throw an exception if the number of results is less than this.
   * Defaults to allow anything.
   */
  assertMin?: number;
  /**
   * Throw an exception if the number of results is greater than this.
   * Defaults to allow anything.
   */
  assertMax?: number;
  /**
   * 0 matches the root of the tree.
   * 1 is the root's direct descendants.
   * `undefined` matches anything.
   */
  level?: number;
  /**
   * This corresponds to the "Name" field on the GUI and the `Showable.userEditableDescription` field in the code.
   * `undefined` matches anything.
   */
  name?: string;
  /**
   * We focus on the name of the class because this is aimed at the console, and the class definitions are not usually available.
   * A string matches the class's name exactly.
   *
   * In code, pass the class itself:  `dump({ className: StarCircuit })`.
   * That matches with `instanceof`, so subclasses count, and the result is typed:  `StarCircuit[]`.
   */
  className?: string | ShowableClass<Showable>;
};

/**
 * Search for components in the current chapter.
 * @param filters What to search for.
 * The filters are and'ed together.
 * `{}` Requests the entire tree.
 * @returns A list of matches.
 * If called with no arguments it will dump useful status on the console.
 * @throws If a requested assertion fails, or the Visual Editor isn't open.
 */
export function dump<T extends Showable>(
  filters: DumpFilters & { readonly className: ShowableClass<T> },
): T[];
export function dump(filters?: DumpFilters): Showable[];
export function dump(filters?: DumpFilters): Showable[] {
  const top = filters?.from ?? root();
  if (!filters) {
    // Print help on the console.
    // This tool is aimed heavily at the console.
    const functionName = "philDebug.ve_dump";
    let message = "";
    message += `${functionName}(); // for a summary.\n`;
    message += `${functionName}({}); // for all nodes.\n`;
    const byLevel = new Map<number, Showable[]>();
    const byName = new Map<string, Showable[]>();
    const byClassName = new Map<string, Showable[]>();
    function dfs(node: Showable, level: number) {
      const name = node.userEditableDescription ?? "";
      const className = node.constructor.name;
      byLevel.getOrInsertComputed(level, () => []).push(node);
      byName.getOrInsertComputed(name, () => []).push(node);
      byClassName.getOrInsertComputed(className, () => []).push(node);
      node.children?.forEach(({ child }) => {
        dfs(child, level + 1);
      });
    }
    dfs(top, 0);
    // JSON.stringify() quotes the strings, so each line can be pasted back in.
    byLevel.forEach((matches, level) => {
      message += `${functionName}({level: ${level}, assertMin: ${matches.length}, assertMax: ${matches.length}});\n`;
    });
    byName.forEach((matches, name) => {
      message += `${functionName}({name: ${JSON.stringify(name)}, assertMin: ${matches.length}, assertMax: ${matches.length}});\n`;
    });
    byClassName.forEach((matches, className) => {
      message += `${functionName}({className: ${JSON.stringify(className)}, assertMin: ${matches.length}, assertMax: ${matches.length}});\n`;
    });
    console.log(message);
    return [];
  } else {
    const result = new Array<Showable>();
    const filterLevel = filters.level;
    const filterName = filters.name;
    const filterClass = filters.className;
    function classMatches(node: Showable) {
      if (filterClass === undefined) {
        return true;
      } else if (typeof filterClass === "string") {
        return filterClass === node.constructor.name;
      } else {
        return node instanceof filterClass;
      }
    }
    function dfs(node: Showable, level: number) {
      // Test node.
      if (
        (filterLevel === level || filterLevel === undefined) &&
        (filterName === undefined ||
          filterName === (node.userEditableDescription ?? "")) &&
        classMatches(node)
      ) {
        result.push(node);
      }
      // Test node's children.
      if (filterLevel === undefined || filterLevel > level) {
        node.children?.forEach(({ child }) => {
          dfs(child, level + 1);
        });
      }
    }
    dfs(top, 0);
    if (filters.assertMin !== undefined && result.length < filters.assertMin) {
      console.error(filters, result);
      throw new Error(
        `Not enough results:  found ${result.length}, wanted at least ${filters.assertMin}.`,
      );
    }
    if (filters.assertMax !== undefined && result.length > filters.assertMax) {
      console.error(filters, result);
      throw new Error(
        `Too many results:  found ${result.length}, wanted at most ${filters.assertMax}.`,
      );
    }
    return result;
  }
}

// TODO Move this into the library as philDebug.VisualEditor.dump.
philDebug.ve_dump = dump;

// MARK: Drafts

/** A slide, or a draft of one:  what `addScene()` makes, with replaceable components, a Min Duration and maybe sound clips. */
export type Scene = DurationAgnosticComponent &
  Required<Pick<Showable, "replaceableComponents">> &
  Pick<Showable, "soundClips">;

function assertScene(chapter: Showable): Scene {
  if (
    !(chapter instanceof DurationAgnosticComponent) ||
    !chapter.replaceableComponents
  ) {
    throw new Error(`"${displayName(chapter)}" isn't a scene.`);
  }
  return chapter as Scene;
}

/**
 * A copy of a slide, to change and then {@link install}.  The start of most new slides.
 *
 * ```ts
 * const draft = copyChapter("Scratch 14");
 * // … any number of changes to the draft …
 * install(draft);
 * ```
 *
 * The draft isn't in the video, so nothing done to it can change the original, or anything on the screen.
 * Search it with {@link dump}`({ from: draft, … })`, and change it directly, with `schedule.set()`.
 * {@link commit} is only for what's already in the video.
 *
 * To merge slides, copy each one, and move what you want from one copy to the other.
 * The colors come from Scratch 14 here, and the positions from Scratch 19:
 *
 * ```ts
 * const draft = copyChapter("Scratch 14");
 * const stars = dump({ from: draft, className: LazyStarCircuit, assertMin: 1 });
 * const places = dump({ from: copyChapter("Scratch 19"), className: LazyStarCircuit, assertMin: 1 });
 * for (const [star, place] of zip(stars, places)) {
 *   star.fourierRectSchedule.set(place.fourierRectSchedule.schedule);
 * }
 * install(draft);
 * ```
 *
 * It has the components, the Min Duration and the scene's own sound clips.
 * A clip's file isn't copied:  the two slides share it.
 * @param name As in {@link chapter}:  the name the Edit list shows, anywhere in this video.
 */
export function copyChapter(name: string): Scene {
  const original = assertScene(chapter(name));
  const draft = assertScene(new DurationAgnosticComponent(`Copy of ${name}`));
  draft.minDurationScalar.value = original.minDurationScalar.value;
  draft.soundClips = structuredClone(original.soundClips);
  // The same way the library copies a component, plus structuredClone().
  // Without that, a rectangle or a point would be the same object in both slides.
  const saved = serializeComponents(original.replaceableComponents.get());
  draft.replaceableComponents.replace(buildComponents(structuredClone(saved)));
  return draft;
}

/**
 * Replace everything in the chapter chosen in the Edit list with a draft, and save.  One undo step.
 * The chapter keeps its name and its place in the video.
 *
 * This moves the components, so the draft is empty afterward.
 * Whatever the script found in the draft is now in the video, and ready for {@link commit}.
 * @param draft Usually from {@link copyChapter}.
 */
export function install(draft: Scene): void {
  const target = assertScene(root());
  const components = draft.replaceableComponents.get();
  // A component can only be in one place at a time.
  draft.replaceableComponents.replace([]);
  target.replaceableComponents.replace(components);
  target.minDurationScalar.value = draft.minDurationScalar.value;
  target.soundClips = draft.soundClips ?? [];
  philDebug.VisualEditor.refreshGUI("structure");
}

// MARK:  makeColorSchedules

/**
 * Create a schedule rotating the color over time.
 * The schedule will start before 0 and end after duration, for simplicity.
 * If you request multiple schedules, each will have the colors rotated 1/n of the way.
 * @param settings `keyframeDuration` = how many ms per color, `count` = how many schedules, `duration` = when to end the schedules, `colors` defaults to {@link myRainbow}.
 */
export function makeColorSchedules(settings: {
  keyframeDuration?: number;
  count?: number;
  duration?: number;
  colors?: readonly string[];
}) {
  const keyframeDuration = settings.keyframeDuration ?? 3500 / 3;
  const count = settings.count ?? 1;
  const duration = settings.duration ?? root().duration;
  const colors: readonly string[] = settings.colors ?? myRainbow;
  const result: TimedKeyframe<string>[][] = initializedArray(
    count,
    (i): TimedKeyframe<string>[] => {
      const phaseOffset = i / count;
      const result: TimedKeyframe<string>[] = [];
      /**
       * Initially 0 or less.
       */
      let time = -phaseOffset * keyframeDuration * colors.length;
      let colorIndex = 0;
      do {
        result.push({ time, value: colors[colorIndex] });
        colorIndex = (colorIndex + 1) % colors.length;
        time += keyframeDuration;
      } while (time <= duration);
      return result;
    },
  );
  return result;
}
