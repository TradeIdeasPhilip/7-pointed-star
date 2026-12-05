/**
 * A prototype:  a picture cut into pieces, each pinned to a point on a Fourier path.
 *
 * Each piece is pinned to one point of the path, at a fixed `t`.  As the Fourier animation moves the path,
 * the pin carries the piece with it:  the piece moves with the point and turns with the path's tangent.
 * At the last step every pin is back where it started, so the picture is whole again.
 *
 * The default timeline:  the whole picture, one round of Fourier run backwards down to a small messy pile,
 * the path fades in, the usual build back to the finished path, and the path fades out.
 * Term Groups changes once, while Step is 1, the pile.  See {@link puzzleTermGroups}.
 *
 * The picture is the component's replaceable child, any component at all:  Test Pattern to start, a Static Image, a drawing, an animation.
 * The code here only sets up a clip and a transform for each piece, then draws the children.
 *
 * Like Tunneled Path, the lines that close the path's gaps are **tunnels**, in their own color, transparent by default.
 * Pieces are only ever pinned to the path itself, never to a tunnel.
 *
 * Quick and dirty, on purpose.  The fields and caching are copied from Tunneled Path, whose state is private.
 * The sampling, the frames and the drawing of the path are shared, from `tunneled-fourier.ts` and `colored-fourier.ts`.
 * In the component registry as "Puzzle Pieces".
 * @module
 */

import { ReadOnlyRect, sum } from "phil-lib/misc";
import {
  canvasRecorder,
  ColorScheduleInfo,
  componentRegistry,
  DurationAgnosticComponent,
  type EditorPanel,
  FourierComponent,
  NumberScheduleInfo,
  orderTerms,
  parseTermGroups,
  RectangleScheduleInfo,
  type Showable,
  ShowOptions,
  StringScheduleInfo,
  TimedKeyframe,
} from "canvas-recorder-lib";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import {
  ParametricFunction,
  PathShape,
  type Point,
} from "canvas-recorder-lib/src/glib/path-shape";
import { panAndZoom } from "canvas-recorder-lib/src/glib/transforms";
import {
  FourierTerm,
  numberOfFourierSamples,
  samplesToFourier,
} from "canvas-recorder-lib/src/peano-fourier/fourier-shared";
import {
  TunneledRun,
  drawTunneledFrame,
  samplesWithTunnels,
} from "./tunneled-fourier.ts";
import { Frame, getFrameRules } from "./colored-fourier.ts";
import { EditorMessage, HasEditorMessages } from "./editor-messages.ts";
import {
  formatTerms,
  fourierMessages,
  fourierStepPanel,
  SteppedFourier,
  termGroupsBySize,
} from "./fourier-panel.ts";
import { named } from "./scenes.ts";
import { scriptPanel } from "./script-panel.ts";
import { TestPattern } from "./test-pattern.ts";
// For its side effect:  "Blank Stare", the default Path, has to be registered before the first constructor runs.
import "./svg-sources.ts";

// MARK: The path

/** The Path field's default.  Registered in `svg-sources.ts`.  It has gaps, so it shows off the tunnels. */
const DEFAULT_PATH = "Blank Stare";

/** The names in `FourierComponent.sources` that are paths, for the Path field's suggestions.  A copy of Tunneled Path's. */
function pathSourceNames(): string[] {
  return [...FourierComponent.sources]
    .filter(([, source]) => "path" in source)
    .map(([name]) => name);
}

/**
 * The Path field:  a name from `FourierComponent.sources`, or an SVG path string.
 * @returns Or why it isn't a path.  A user error, for the editor's Checks.
 */
function readPath(
  text: string,
): { readonly path: PathShape; readonly sampleCount: number } | string {
  const source = FourierComponent.sources.get(text);
  if (source) {
    if (!("path" in source)) {
      return `"${text}" isn't a path, so it can't be cut into pieces.`;
    }
    try {
      const path =
        typeof source.path == "string"
          ? PathShape.fromRawString(source.path)
          : source.path;
      return {
        path,
        sampleCount: source.sampleCount ?? numberOfFourierSamples,
      };
    } catch (reason) {
      return `Couldn't read "${text}" as a path:  ${reason instanceof Error ? reason.message : reason}`;
    }
  }
  if (text.trim() == "") {
    return `Path is empty.  Type a source's name, like "${DEFAULT_PATH}", or an SVG path.`;
  }
  try {
    return {
      path: PathShape.fromRawString(text),
      sampleCount: numberOfFourierSamples,
    };
  } catch (reason) {
    const shown = text.length > 40 ? `${text.slice(0, 40)}…` : text;
    return `"${shown}" isn't a Fourier source, or a path:  ${reason instanceof Error ? reason.message : reason}`;
  }
}

/** What the animation and the pins need to know about the path. */
export type PuzzleSource = {
  /** Largest first, straight from `samplesToFourier()`. */
  readonly terms: readonly FourierTerm[];
  readonly runs: readonly TunneledRun[];
  /** The path's own bounding box, moved like the samples.  Dest Rect shows this. */
  readonly bounds: ReadOnlyRect;
  /** Moved so their average is at (0, 0), like the terms.  Sample `i` is at `t = i / samples.length`. */
  readonly samples: readonly Point[];
  /** True for a sample on the path itself, false for one on a tunnel. */
  readonly isContent: readonly boolean[];
};

/**
 * A copy of `pathToTunneledSource()` in `tunneled-fourier.ts`, that also keeps the samples.  Slow:  each component caches the last one.
 * @returns Or why there's nothing to animate.  A user error, for the editor's Checks.
 */
function puzzleSource(
  path: PathShape,
  sampleCount: number,
): PuzzleSource | string {
  if (path.commands.length == 0) {
    return "The path is empty.";
  }
  let sampled: ReturnType<typeof samplesWithTunnels>;
  try {
    sampled = samplesWithTunnels(path, sampleCount);
  } catch (reason) {
    return `Couldn't sample the path:  ${reason instanceof Error ? reason.message : reason}`;
  }
  const { samples, runs } = sampled;
  const averageX = sum(samples.map(([x]) => x)) / samples.length;
  const averageY = sum(samples.map(([, y]) => y)) / samples.length;
  const count = samples.length;
  const isContent = new Array<boolean>(count).fill(false);
  for (const run of runs) {
    if (run.kind == "content") {
      // Each run starts and ends on a sample:  start and end are whole numbers of samples, divided by the count.
      const end = Math.round(run.end * count);
      for (let i = Math.round(run.start * count); i < end; i++) {
        isContent[i] = true;
      }
    }
  }
  return {
    terms: samplesToFourier(samples),
    runs,
    bounds: path.translate(-averageX, -averageY).getBBoxRect(),
    samples: samples.map(([x, y]) => ({ x: x - averageX, y: y - averageY })),
    isContent,
  };
}

// MARK: The pile

/** By default, each "build" group after the pile holds at least this share of the total amplitude.  Like the step panel's Rebuild at 3%. */
const DEFAULT_BUILD_SHARE = 0.03;

/** The default pile:  start with the largest term that's at most 0.1% of the total, and add terms until they're 1% of the total. */
const DEFAULT_LARGEST_SHARE = 0.001;
const DEFAULT_TOTAL_SHARE = 0.01;

/** A share as a percent, for a message:  0.03 is "3%", 0.025 is "2.5%". */
function formatPercent(share: number): string {
  return `${Number((100 * share).toPrecision(3))}%`;
}

/**
 * The terms that make the pile:  a few small ones, so the path is a small squiggle near the middle.
 * Small, so the pieces are close together.  A squiggle, not a dot, so each piece gets its own angle.
 *
 * Shares are of the sum of every term's amplitude, as in the step panel.
 *
 * Pure.
 * @param terms Largest first.
 * @param largestShare The pile starts with the largest term whose share is at most this.
 * @param totalShare Then adds the next smaller ones until they add up to this.
 * @returns Ranks, `first` to `last`, and what share they add up to.  Undefined if no term is that small.
 */
export function pileRange(
  terms: readonly { readonly amplitude: number }[],
  largestShare: number,
  totalShare: number,
): { first: number; last: number; share: number } | undefined {
  const total = sum(terms.map(({ amplitude }) => amplitude));
  if (!(total > 0)) {
    return undefined;
  }
  const first = terms.findIndex(
    ({ amplitude }) => amplitude / total <= largestShare,
  );
  if (first < 0) {
    return undefined;
  }
  let share = 0;
  let last = first;
  for (; last < terms.length; last++) {
    share += terms[last].amplitude / total;
    if (share >= totalShare) {
      break;
    }
  }
  return { first, last: Math.min(last, terms.length - 1), share };
}

/** Both Term Groups keyframes for one path.  See {@link puzzleTermGroups}. */
export type PuzzleTermGroups = {
  /** The pile's terms, like "37-52". */
  readonly pile: string;
  /** What share of the total amplitude the pile is. */
  readonly pileShare: number;
  /** The first keyframe:  the pile, then everything else.  Step goes from 2 down to 1 to break the picture apart. */
  readonly breakApart: string;
  /** The second keyframe:  the pile, the bigger terms a few at a time, then the smaller ones.  Step goes from 1 to the end. */
  readonly build: string;
  /** How many groups `build` has, which is where Step ends. */
  readonly buildGroupCount: number;
};

/**
 * Term Groups for the two halves of the animation.  Both start with the pile, so Step 1 is the same in both.
 * That's what lets Term Groups change while Step is 1.
 *
 * Pure.
 * @param terms Largest first.
 * @param largestShare The pile starts with the largest term that's at most this share of the total.
 * @param totalShare The pile adds terms until it's this share of the total.
 * @param buildShare After the pile, the build gathers the bigger terms into groups of at least this share of the total, like Rebuild Term Groups.
 * Every term smaller than the pile goes in one last group.
 * @returns Or why there's no pile.
 */
export function puzzleTermGroups(
  terms: readonly { readonly amplitude: number }[],
  largestShare: number,
  totalShare: number,
  buildShare = DEFAULT_BUILD_SHARE,
): PuzzleTermGroups | string {
  const range = pileRange(terms, largestShare, totalShare);
  if (!range) {
    return `No term is as small as ${largestShare} of the total, so there's no pile.`;
  }
  const { first, last, share } = range;
  const ranks = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, index) => from + index);
  const pile = formatTerms(ranks(first, last + 1));
  const bigger = ranks(0, first);
  const smaller = ranks(last + 1, terms.length);
  const breakApart = [pile];
  if (bigger.length + smaller.length > 0) {
    breakApart.push(formatTerms([...bigger, ...smaller]));
  }
  const build = [pile];
  if (bigger.length > 0) {
    // termGroupsBySize() takes shares of what it's given.  This makes them shares of every term.
    const total = sum(terms.map(({ amplitude }) => amplitude));
    const biggerTotal = sum(bigger.map((rank) => terms[rank].amplitude));
    build.push(
      termGroupsBySize(
        terms.slice(0, first),
        (buildShare * total) / biggerTotal,
      ),
    );
  }
  if (smaller.length > 0) {
    build.push(formatTerms(smaller));
  }
  const buildText = build.join(", ");
  return {
    pile,
    pileShare: share,
    breakApart: breakApart.join(", "),
    build: buildText,
    buildGroupCount: buildText.split(",").length,
  };
}

/** The defaults, from the default path.  Computed once, the first time a component is made. */
let defaultTermGroups: PuzzleTermGroups | undefined;
function getDefaultTermGroups(): PuzzleTermGroups {
  if (!defaultTermGroups) {
    const read = readPath(DEFAULT_PATH);
    const source =
      typeof read == "string"
        ? read
        : puzzleSource(read.path, read.sampleCount);
    const groups =
      typeof source == "string"
        ? source
        : puzzleTermGroups(
            source.terms,
            DEFAULT_LARGEST_SHARE,
            DEFAULT_TOTAL_SHARE,
          );
    if (typeof groups == "string") {
      // The programmer's mistake, not the user's:  the default path is fixed.
      throw new Error(`The default path, "${DEFAULT_PATH}":  ${groups}`);
    }
    defaultTermGroups = groups;
  }
  return defaultTermGroups;
}

// MARK: Pins and pieces

/** A point on the path, and the direction the path is going there.  In the path's own units. */
type Pin = { readonly x: number; readonly y: number; readonly angle: number };

/**
 * Where `t` is on the curve, and its direction:  the line from a little before to a little after.
 * Clamped to 0 and 1, so it never reaches across the seam, where the sweep makes the curve jump.
 * Where the curve stands still the direction is atan2(0, 0), which is 0.  Harmless.
 * @param h How far before and after.  One sample.
 */
function pinAt(f: ParametricFunction, t: number, h: number): Pin {
  const { x, y } = f(t);
  const before = f(Math.max(0, t - h));
  const after = f(Math.min(1, t + h));
  return { x, y, angle: Math.atan2(after.y - before.y, after.x - before.x) };
}

/** One piece of the picture, in canvas units. */
export type Piece = {
  /** The piece's shape, where it is in the finished picture. */
  readonly clip: Path2D;
  /** It's pinned to the point on the path nearest this. */
  readonly center: Point;
};

/** Closer than this, in the path's units and in radians, is home.  Far less than a pixel. */
const HOME = 1e-9;

/** More pieces than this is surely a typo. */
const MAX_PIECES = 10_000;

// MARK: The default timeline

/** The whole picture until this.  Then Step goes from 2 down to 1, the pile. */
const BREAK_START = 2_000;
const BREAK_END = 5_000;
/** Term Groups changes here, while Step is 1. */
const SWITCH_TIME = 5_500;
/** The path fades in between BREAK_END and BUILD_START.  Then Step goes from 1 to the end. */
const BUILD_START = 6_000;
const BUILD_END = 26_000;
/** The path fades out between BUILD_END and this. */
const FADE_OUT_END = 28_000;

// MARK: The component

/**
 * A picture cut into a grid of pieces, each pinned to a point on a Fourier animation of a path.
 * The picture is whatever its children draw.  It starts with a Test Pattern.
 *
 * The fields are like Tunneled Path's, plus Picture Rect, Columns and Rows.
 * Path can also be an SVG path string, not just a name.
 *
 * In the Visual Editor:  the step panel from `fourier-panel.ts`, Checks, and a Make Term Groups button.
 *
 * To try other shapes of pieces, like a jigsaw's, override {@link makePieces}.
 */
export class PuzzlePieces
  extends DurationAgnosticComponent
  implements SteppedFourier, HasEditorMessages
{
  readonly registryKey = "Puzzle Pieces";
  /** A name from `FourierComponent.sources` (the path sources are offered as suggestions), or an SVG path string. */
  readonly pathSchedule = new StringScheduleInfo("Path", DEFAULT_PATH);
  /**
   * The same as the Fourier component's Term Groups.  The defaults are two keyframes, for two halves.
   * Both start with the same group, the pile.  See {@link puzzleTermGroups}.  The Make Term Groups button remakes them for a new path.
   */
  readonly termGroupsSchedule = new StringScheduleInfo(
    "Term Groups",
    getDefaultTermGroups().breakApart,
  );
  /**
   * The same as the Fourier component's Step, except that a negative Step hides the picture too.
   * By default 2 (the whole picture), down to 1 (the pile), then up to the end.
   */
  readonly stepSchedule = new NumberScheduleInfo("Step", 2);
  /** The finished path fits inside this, centered, keeping its shape.  Earlier steps can wander outside it. */
  readonly destRectSchedule = new RectangleScheduleInfo("Dest Rect", {
    x: 4,
    y: 0.5,
    width: 8,
    height: 8,
  });
  /** The part of the canvas that's cut into pieces.  Anything the children draw outside it isn't shown. */
  readonly pictureRectSchedule = new RectangleScheduleInfo("Picture Rect", {
    x: 4,
    y: 0.5,
    width: 8,
    height: 8,
  });
  /** How many pieces across.  Rounded to a whole number. */
  readonly columnsSchedule = new NumberScheduleInfo("Columns", 8);
  /** How many pieces down.  Rounded to a whole number. */
  readonly rowsSchedule = new NumberScheduleInfo("Rows", 8);
  /** The path itself, drawn over the pieces.  By default it shows only while the pieces come together. */
  readonly contentColorSchedule = new ColorScheduleInfo("Content Color", [
    { time: BREAK_END, value: "transparent" },
    { time: BUILD_START, value: myRainbow.yellow },
    { time: BUILD_END, value: myRainbow.yellow },
    { time: FADE_OUT_END, value: "transparent" },
  ]);
  /**
   * The lines that close the gaps.  Exactly "transparent" skips them.
   * Saved as "Bridge Color", the name from before 2026-12-01.  Shown as "Tunnel Color".
   */
  readonly tunnelColorSchedule = Object.assign(
    new ColorScheduleInfo("Bridge Color", "transparent"),
    { label: "Tunnel Color" },
  );
  /** In units, so it doesn't grow or shrink with Dest Rect.  0 draws only the pieces. */
  readonly lineWidthSchedule = new NumberScheduleInfo("Line Width", 0.05);
  /** Its own panel in the Visual Editor:  Step at the playhead, the terms that means, and a fix when Step and Term Groups disagree. */
  readonly editorPanel: EditorPanel = fourierStepPanel(this);
  constructor(
    initialValues: {
      description?: string;
      path?: string | readonly TimedKeyframe<string>[];
      termGroups?: string | readonly TimedKeyframe<string>[];
      step?: number | readonly TimedKeyframe<number>[];
      destRect?: ReadOnlyRect | readonly TimedKeyframe<ReadOnlyRect>[];
      pictureRect?: ReadOnlyRect | readonly TimedKeyframe<ReadOnlyRect>[];
      columns?: number | readonly TimedKeyframe<number>[];
      rows?: number | readonly TimedKeyframe<number>[];
      contentColor?: string | readonly TimedKeyframe<string>[];
      tunnelColor?: string | readonly TimedKeyframe<string>[];
      lineWidth?: number | readonly TimedKeyframe<number>[];
      /** How long to ask the parent for.  0 by default:  nothing on the timeline, and the parent sets the length. */
      minDuration?: number;
      /** What's cut into pieces, the one replaceable child.  A Test Pattern by default. */
      picture?: Showable;
    } = {},
  ) {
    super(initialValues.description ?? "Puzzle Pieces");
    // Each whole Step is a term group:  ◀ ▶ in the editor jump between them (library 0.8.8).
    this.stepSchedule.wholeValueSteps = true;
    // Read when the component is made, like the Fourier component's Source.  Anything registered later can still be typed in.
    this.pathSchedule.choices = pathSourceNames();
    const defaults = getDefaultTermGroups();
    this.termGroupsSchedule.set([
      { time: 0, value: defaults.breakApart },
      { time: SWITCH_TIME, value: defaults.build },
    ]);
    this.stepSchedule.set([
      { time: BREAK_START, value: 2 },
      { time: BREAK_END, value: 1 },
      { time: BUILD_START, value: 1 },
      { time: BUILD_END, value: defaults.buildGroupCount },
    ]);
    if (initialValues.path !== undefined)
      this.pathSchedule.set(initialValues.path);
    if (initialValues.termGroups !== undefined)
      this.termGroupsSchedule.set(initialValues.termGroups);
    if (initialValues.step !== undefined)
      this.stepSchedule.set(initialValues.step);
    if (initialValues.destRect !== undefined)
      this.destRectSchedule.set(initialValues.destRect);
    if (initialValues.pictureRect !== undefined)
      this.pictureRectSchedule.set(initialValues.pictureRect);
    if (initialValues.columns !== undefined)
      this.columnsSchedule.set(initialValues.columns);
    if (initialValues.rows !== undefined)
      this.rowsSchedule.set(initialValues.rows);
    if (initialValues.contentColor !== undefined)
      this.contentColorSchedule.set(initialValues.contentColor);
    if (initialValues.tunnelColor !== undefined)
      this.tunnelColorSchedule.set(initialValues.tunnelColor);
    if (initialValues.lineWidth !== undefined)
      this.lineWidthSchedule.set(initialValues.lineWidth);
    this.minDurationScalar.value = initialValues.minDuration ?? 0;
    this.schedules.push(
      this.pathSchedule,
      this.termGroupsSchedule,
      this.stepSchedule,
      this.destRectSchedule,
      this.pictureRectSchedule,
      this.columnsSchedule,
      this.rowsSchedule,
      this.contentColorSchedule,
      this.tunnelColorSchedule,
      this.lineWidthSchedule,
    );
    // The picture.  Replace it with anything in the Visual Editor.
    this.replaceableComponents!.push(
      initialValues.picture ?? named("Test Pattern", new TestPattern()),
    );
  }

  // MARK: Caches

  /**
   * The source for the last Path.  Never more than one entry.
   * Also keyed by the registry's entry, so registering a new path under the same name takes effect.
   */
  #source:
    | {
        readonly text: string;
        readonly entry: unknown;
        readonly value: PuzzleSource | string;
      }
    | undefined;
  #sourceAt(timeInMs: number): PuzzleSource | string {
    const text = this.pathSchedule.at(timeInMs);
    const entry = FourierComponent.sources.get(text);
    if (this.#source?.text !== text || this.#source.entry !== entry) {
      const read = readPath(text);
      const value =
        typeof read == "string"
          ? read
          : puzzleSource(read.path, read.sampleCount);
      this.#source = { text, entry, value };
    }
    return this.#source.value;
  }

  /** The terms of the path at this time, or why there aren't any. */
  fourierTermsAt(timeInMs: number) {
    const source = this.#sourceAt(timeInMs);
    return typeof source == "string" ? source : source.terms;
  }

  /** The animation for the last source and Term Groups text.  Never more than one entry. */
  #animation:
    | {
        readonly source: PuzzleSource;
        readonly termGroups: string;
        readonly rules: readonly ((progress: number) => Frame)[];
        /** The last step, all the way in:  where every piece is home. */
        readonly reference: Frame | undefined;
        /** Each pin on {@link reference}, by sample index, as they're needed. */
        readonly referencePins: Map<number, Pin>;
      }
    | undefined;
  #animationFor(source: PuzzleSource, termGroups: string) {
    if (
      this.#animation?.source !== source ||
      this.#animation.termGroups !== termGroups
    ) {
      const ordered = orderTerms(
        source.terms,
        parseTermGroups(termGroups, source.terms.length).groups,
      );
      const rules =
        ordered.keyframes.length < 2
          ? []
          : getFrameRules(ordered.terms, ordered.keyframes);
      this.#animation = {
        source,
        termGroups,
        rules,
        reference: rules.at(-1)?.(1),
        referencePins: new Map(),
      };
    }
    return this.#animation;
  }

  // MARK: Layout

  /**
   * Cut the picture into pieces.  A grid of rectangles, in reading order, which is the order they're drawn in.
   * Override this to try other shapes.  The pieces can be any shape, but together they should cover the picture, without overlapping.
   * @param rect Picture Rect.
   * @param columns A whole number, at least 1.
   * @param rows A whole number, at least 1.
   */
  makePieces(rect: ReadOnlyRect, columns: number, rows: number): Piece[] {
    const width = rect.width / columns;
    const height = rect.height / rows;
    const pieces: Piece[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = rect.x + column * width;
        const y = rect.y + row * height;
        const clip = new Path2D();
        clip.rect(x, y, width, height);
        pieces.push({ clip, center: { x: x + width / 2, y: y + height / 2 } });
      }
    }
    return pieces;
  }

  /**
   * The pieces, and the sample each one is pinned to.
   * @returns Or why the grid won't work.  A user error, for the editor's Checks.
   */
  #layoutAt(
    timeInMs: number,
    source: PuzzleSource,
    fit: DOMMatrix,
  ): { readonly pieces: Piece[]; readonly pins: number[] } | string {
    const rect = this.pictureRectSchedule.at(timeInMs);
    const columns = Math.round(this.columnsSchedule.at(timeInMs));
    const rows = Math.round(this.rowsSchedule.at(timeInMs));
    if (!(columns >= 1 && rows >= 1)) {
      return `Columns and Rows should each be at least 1, not ${columns} × ${rows}.`;
    }
    if (columns * rows > MAX_PIECES) {
      return `${columns} × ${rows} is more than ${MAX_PIECES} pieces.`;
    }
    if (!(rect.width > 0 && rect.height > 0)) {
      return "Picture Rect needs a width and a height.";
    }
    const pieces = this.makePieces(rect, columns, rows);
    const toPath = fit.inverse();
    const { samples, isContent } = source;
    const pins = pieces.map(({ center }) => {
      // The nearest sample on the path itself, never on a tunnel.
      // A piece the path never reaches still gets the nearest one:  a sheet of clear acetate extends the piece to it.
      const { x, y } = toPath.transformPoint(center);
      let best = -1;
      let bestDistance = Infinity;
      samples.forEach((sample, index) => {
        if (isContent[index]) {
          const distance = (sample.x - x) ** 2 + (sample.y - y) ** 2;
          if (distance < bestDistance) {
            best = index;
            bestDistance = distance;
          }
        }
      });
      return best;
    });
    if (pins.some((pin) => pin < 0)) {
      return "The path has no samples of its own, only tunnels.";
    }
    return { pieces, pins };
  }

  // MARK: Visual Editor

  /**
   * For the Visual Editor:  is the path readable, do Term Groups and Step agree, and how far are the pieces from their pins?
   * The grid line is for the start of the scene.
   */
  editorMessages(): EditorMessage[] {
    const messages = fourierMessages(this);
    const source = this.#sourceAt(0);
    if (typeof source != "string") {
      const fit = panAndZoom(
        source.bounds,
        this.destRectSchedule.at(0),
        "meet",
      );
      const layout = this.#layoutAt(0, source, fit);
      if (typeof layout == "string") {
        messages.push({ level: "warning", text: layout });
      } else {
        const farthest = Math.max(
          ...layout.pieces.map(({ center }, index) => {
            const pin = fit.transformPoint(source.samples[layout.pins[index]]);
            return Math.hypot(pin.x - center.x, pin.y - center.y);
          }),
        );
        const pinCount = new Set(layout.pins).size;
        messages.push({
          level: "ok",
          text:
            `${layout.pieces.length} pieces on ${pinCount} different points.  ` +
            `The farthest center is ${farthest.toFixed(2)} units from its pin.`,
        });
      }
    }
    return messages;
  }

  /**
   * Remake both Term Groups keyframes for the path at the first one, keeping their times, and end Step at the new number of groups.
   * For the Make Term Groups button, or the console.
   * @param largestShare The pile starts with the largest term that's at most this share of the total.
   * @param totalShare The pile adds terms until it's this share of the total.
   * @param buildShare Each build group after the pile is at least this share of the total, like Rebuild Term Groups' Minimum.
   * @returns What it did, for the button's result line.
   * @throws When Term Groups isn't two keyframes, or there's no path.
   */
  makeTermGroups(
    largestShare: number,
    totalShare: number,
    buildShare = DEFAULT_BUILD_SHARE,
  ): string {
    const keyframes = [...this.termGroupsSchedule.schedule];
    if (keyframes.length != 2) {
      throw new Error(
        `Term Groups should have 2 keyframes, break apart and build.  It has ${keyframes.length}.`,
      );
    }
    const terms = this.fourierTermsAt(keyframes[0].time);
    if (typeof terms == "string") {
      throw new Error(terms);
    }
    const groups = puzzleTermGroups(
      terms,
      largestShare,
      totalShare,
      buildShare,
    );
    if (typeof groups == "string") {
      throw new Error(groups);
    }
    this.termGroupsSchedule.set([
      { time: keyframes[0].time, value: groups.breakApart },
      { time: keyframes[1].time, value: groups.build },
    ]);
    const steps = [...this.stepSchedule.schedule];
    const last = steps.at(-1);
    let stepNote = "";
    if (last && last.value >= 0) {
      this.stepSchedule.set([
        ...steps.slice(0, -1),
        { time: last.time, value: groups.buildGroupCount },
      ]);
      stepNote = `  Step ends at ${groups.buildGroupCount}.`;
    }
    return (
      `Pile:  terms ${groups.pile}, ${(100 * groups.pileShare).toFixed(1)}% of the total.  ` +
      `Build:  ${groups.buildGroupCount} groups:  the pile, then groups of ${formatPercent(buildShare)}, then the rest.${stepNote}`
    );
  }

  // MARK: Drawing

  override show(options: ShowOptions): void {
    const { context, timeInMs } = options;
    const step = this.stepSchedule.at(timeInMs);
    if (!(step >= 0)) {
      // Hidden, picture and all.
      return;
    }
    const source = this.#sourceAt(timeInMs);
    if (typeof source == "string") {
      // Said in the editor's Checks.  The picture is still worth seeing.
      super.show(options);
      return;
    }
    const animation = this.#animationFor(
      source,
      this.termGroupsSchedule.at(timeInMs),
    );
    const { rules, reference, referencePins } = animation;
    const fit = panAndZoom(
      source.bounds,
      this.destRectSchedule.at(timeInMs),
      "meet",
    );
    const layout = this.#layoutAt(timeInMs, source, fit);
    if (rules.length == 0 || !reference || typeof layout == "string") {
      // Said in the editor's Checks.
      super.show(options);
      return;
    }
    // The same arithmetic as Tunneled Path and the Fourier component.
    const index = Math.min(Math.floor(step), rules.length - 1);
    const frame = rules[index](Math.min(1, step - index));
    const sampleCount = source.samples.length;
    const h = 1 / sampleCount;

    // MARK: The pieces
    /** Every piece that's home, as one clip, so there are no seams between them. */
    const home = new Path2D();
    let anyHome = false;
    /** Every piece that isn't, each with its own transform. */
    const moved: { readonly clip: Path2D; readonly matrix: DOMMatrix }[] = [];
    layout.pieces.forEach(({ clip }, pieceIndex) => {
      const sampleIndex = layout.pins[pieceIndex];
      const t = sampleIndex / sampleCount;
      let goal = referencePins.get(sampleIndex);
      if (!goal) {
        goal = pinAt(reference.f, t, h);
        referencePins.set(sampleIndex, goal);
      }
      const now = pinAt(frame.f, t, h);
      const turn = now.angle - goal.angle;
      if (
        Math.abs(now.x - goal.x) < HOME &&
        Math.abs(now.y - goal.y) < HOME &&
        Math.abs(Math.sin(turn)) < HOME &&
        Math.cos(turn) > 0
      ) {
        home.addPath(clip);
        anyHome = true;
      } else {
        // Take the pin from where it is in the finished picture to where it is now, and turn the piece with the path.
        // panAndZoom() only scales and moves, so an angle in the path's units is the same on the canvas.
        const from = fit.transformPoint(goal);
        const to = fit.transformPoint(now);
        const matrix = new DOMMatrix()
          .translateSelf(to.x, to.y)
          .rotateSelf((turn * 180) / Math.PI)
          .translateSelf(-from.x, -from.y);
        moved.push({ clip, matrix });
      }
    });
    if (anyHome) {
      context.save();
      context.clip(home);
      super.show(options);
      context.restore();
    }
    // The ones on the move go on top.
    for (const { clip, matrix } of moved) {
      context.save();
      context.transform(
        matrix.a,
        matrix.b,
        matrix.c,
        matrix.d,
        matrix.e,
        matrix.f,
      );
      context.clip(clip);
      super.show(options);
      context.restore();
    }

    // MARK: The path
    const lineWidth = this.lineWidthSchedule.at(timeInMs);
    // The canvas ignores a line width of 0 or less, and keeps the last one.
    if (lineWidth > 0) {
      context.save();
      context.lineWidth = lineWidth;
      drawTunneledFrame(
        context,
        frame,
        source.runs,
        fit,
        this.contentColorSchedule.at(timeInMs),
        this.tunnelColorSchedule.at(timeInMs),
      );
      context.restore();
    }
  }
}

// MARK: The button

/** One panel for each component, made the first time it's selected. */
const buttonPanels = new WeakMap<PuzzlePieces, EditorPanel>();

canvasRecorder.addEditorPanel((component) => {
  if (!(component instanceof PuzzlePieces)) {
    return undefined;
  }
  let panel = buttonPanels.get(component);
  if (!panel) {
    panel = scriptPanel(component, {
      title: "Puzzle Pieces",
      buttons: [
        {
          label: "Make Term Groups",
          title:
            "Remake both Term Groups keyframes for this path, and end Step at the new number of groups.  " +
            "Each number is a share of the total amplitude:  the pile's largest term, the pile's total, " +
            "and the least each build group after the pile gets, like Rebuild Term Groups' Minimum (0.03 is 3%).  " +
            "The third is optional.",
          argument: {
            initial: `${DEFAULT_LARGEST_SHARE} ${DEFAULT_TOTAL_SHARE} ${DEFAULT_BUILD_SHARE}`,
            placeholder: "largest total build",
          },
          run(puzzle, argument) {
            const numbers = argument
              .trim()
              .split(/[\s,]+/)
              .map(Number);
            if (
              !(numbers.length == 2 || numbers.length == 3) ||
              !numbers.every((number) => number > 0 && number <= 1)
            ) {
              throw new Error(
                `Type two or three shares, like "${DEFAULT_LARGEST_SHARE} ${DEFAULT_TOTAL_SHARE} ${DEFAULT_BUILD_SHARE}":  ` +
                  "the pile's largest term, the pile's total, and the least for each build group.",
              );
            }
            const [largestShare, totalShare, buildShare] = numbers;
            return puzzle.makeTermGroups(largestShare, totalShare, buildShare);
          },
        },
      ],
    });
    buttonPanels.set(component, panel);
  }
  return panel;
});

// MARK: Registry

componentRegistry.set("Puzzle Pieces", {
  create() {
    return new PuzzlePieces();
  },
  description:
    "A prototype:  a picture cut into pieces, each pinned to a point on a Fourier animation of a path.  " +
    "The picture breaks into a pile, then comes back together as the path is built.  The picture is its child, a Test Pattern to start.",
  howToGenerate: { type: "class", class: PuzzlePieces },
});
