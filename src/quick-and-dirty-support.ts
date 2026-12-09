/**
 * The tools for `quick-and-dirty.ts`, where the file is the master:  edit, ⌘S, and the page reloads and runs the scripts again.
 *
 * * {@link onReload}:  run a script after every reload, once the Visual Editor is ready, in one video, maybe on one chapter.
 * * {@link chapter}:  a chapter by the name the Edit list shows, anywhere in this video.
 * * {@link change} and {@link commit}:  check every new schedule, then change them all, save once, and print before and after.
 * * {@link addButtons}:  buttons, each with an optional text box, with one chapter's properties.
 *
 * Small on purpose.  Grow them after real use, not before.
 * @module
 */

import {
  canvasRecorder,
  displayName,
  type ScheduleInfo,
  type Showable,
  type TimedKeyframe,
} from "canvas-recorder-lib";
import { easeName } from "canvas-recorder-lib/src/snapshot";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { saveOutsideChanges } from "./console-support";
import { scriptPanel, type ScriptPanelOptions } from "./script-panel";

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

/**
 * Run `script` after every reload, once the Visual Editor is ready.  For info dumps, tests, and scripts that are the master of what they commit.
 *
 * Each script runs in its own console group.  An error is logged there, and the rest still run.  A script may be `async`.
 * `onReload.skip(…)` keeps a script, still type-checked, without running it.
 */
export function onReload(target: Target, script: ReloadScript): void {
  if (!forThisVideo(target)) {
    return;
  }
  queue = queue.then(async () => {
    await editorReady();
    console.group(`▶ ${describe(target)}`);
    try {
      await script(find(target));
    } catch (reason) {
      console.error(reason);
    } finally {
      console.groupEnd();
    }
  });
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

/** The "hold" easing:  the value stays put, then jumps at the next keyframe.  What the copy button writes as `(t) => (t < 1 ? 0 : 1)`. */
export function hold(t: number): number {
  return t < 1 ? 0 : 1;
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
 * A save keeps an easing by name (`easeName()` in the library's `snapshot.ts`), and saves any function it doesn't know as "hold".
 */
function easingProblem(easeAfter: unknown) {
  if (easeAfter === undefined) {
    return undefined;
  }
  if (typeof easeAfter != "function") {
    return "easeAfter isn't a function";
  }
  const fn = easeAfter as (t: number) => number;
  if (easeName(fn) != "hold") {
    return undefined;
  }
  return fn(0) === 0 && fn(0.5) === 0 && fn(0.999) === 0 && fn(1) === 1
    ? undefined
    : "a save keeps only ease, easeIn, easeOut and hold, and saves any other easing as hold";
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
 * The easings are names:  import `ease`, `easeIn` and `easeOut` from the library, and {@link hold} from here.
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
 * so a script on every reload doesn't fill the Load history.  A save is one undo step.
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
  console.log(`commit():  ${summary}  Saved:  one undo step.`);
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
