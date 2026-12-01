/**
 * A prototype, a strawman:  apply a function to every point of a path, and watch what happens.
 * The idea is to make interesting animations by feeding an arbitrary path through various functions.
 *
 * One frame:
 * 1. **Path → pieces of points.**  `cutIntoPieces()`, shared with the text effects in `path-warp-effect.ts`.
 *    One list of points for each connected piece (each `M`).  Every point the path names is in it, exactly, and the long edges get more.
 *    About Samples points in all.  Done once, then cached.
 * 2. **A function moves each point.**  Here, one function:  `polarWarp()`.  Override `makeWarp()` for another.
 * 3. **Stroke each piece on its own,** straight lines through its points, fitted into Dest Rect.
 *    Nothing joins one piece to the next, and an open piece stays open.  A piece that ends where it starts is closed.
 *
 * In the finished state the function is the identity, so the picture is the path exactly as drawn.
 *
 * This is not a Fourier path, so it has no need to be one closed loop.  Until 2026-11-28 it was sampled like one,
 * with straight lines across the gaps and from the end back to the start, and a warning about them.
 *
 * Registered as "Warped Path".
 * @module
 */

import { FULL_CIRCLE, ReadOnlyRect } from "phil-lib/misc";
import {
  ColorScheduleInfo,
  componentRegistry,
  DurationAgnosticComponent,
  TimedKeyframe,
  NumberScheduleInfo,
  RectangleScheduleInfo,
  ShowOptions,
  StringScheduleInfo,
} from "canvas-recorder-lib";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { PathShape, type Point } from "canvas-recorder-lib/src/glib/path-shape";
import { panAndZoom } from "canvas-recorder-lib/src/glib/transforms";
import { makePolygon } from "canvas-recorder-lib/src/peano-fourier/fourier-shared";
import { EditorMessage, HasEditorMessages } from "./editor-messages.ts";
import { cutIntoPieces, type Pieces } from "./path-warp-effect.ts";

// MARK: Paths

/**
 * The unit circle, starting at the top and going clockwise on the screen, like the stars below.
 * Two half circles, because an arc can't start and end at the same point.  Needs library 0.8.3 or later, for arcs.
 */
export const CIRCLE_PATH = "M0-1A1 1 0 0 1 0 1A1 1 0 0 1 0-1Z";

/**
 * The 7 pointed stars, as path strings, in the same place and orientation as the circle:  vertices on the unit circle, one at the top.
 * The same shapes as "7-Star: fat" and "7-Star: thin" in `star-sources.ts`.
 * @param step 2 for the fat star, {7/2}.  3 for the thin star, {7/3}.
 */
export function starPath(step: 2 | 3): string {
  return makePolygon(7, step - 1, undefined, 0).transform(
    new DOMMatrix().rotate(-90),
  ).rawPath;
}

// MARK: The functions

/** One point in, one point out. */
export type PointFunction = (point: Point) => Point;

/**
 * Polar coordinates around the origin, in the path's own units.
 * * The radius becomes `Math.max(0, radius - radiusOffset)`.  It never goes below 0.
 * * The angle becomes `angle + angleRadians`.  Not clamped, so it can be anything.
 *
 * An offset of 0 and an angle of 0 is the identity, exactly:  the point comes back untouched.
 * A point at the origin stays there, unless the offset is negative.  `Math.atan2(0, 0)` is 0, which is fine.
 * @param radiusOffset In the path's units.  Positive pulls every point toward the origin.
 * @param angleRadians Positive is clockwise on the screen, since y points down.
 */
export function polarWarp(
  radiusOffset: number,
  angleRadians: number,
): PointFunction {
  if (radiusOffset === 0 && angleRadians === 0) {
    return (point) => point;
  }
  return ({ x, y }) => {
    const radius = Math.max(0, Math.hypot(x, y) - radiusOffset);
    const angle = Math.atan2(y, x) + angleRadians;
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  };
}

// MARK: Pieces to path

/**
 * Straight lines through each piece's points, each piece its own subpath.
 * A piece whose first and last points are the same is closed, so its start gets a join, not two caps.
 * @param original The pieces before they were moved, to tell which are closed.  The same shape as `moved`.
 */
export function piecesToPath2D(original: Pieces, moved: Pieces): Path2D {
  const path = new Path2D();
  moved.forEach((points, index) => {
    points.forEach(({ x, y }, k) => {
      if (k == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    });
    const before = original[index];
    const first = before[0];
    const last = before[before.length - 1];
    if (before.length > 2 && first.x == last.x && first.y == last.y) {
      path.closePath();
    }
  });
  return path;
}

// MARK: Reading the path

/** What the Path field says, and what the Visual Editor needs to know about it. */
type ParsedPath = {
  readonly shape: PathShape;
  /** How many pieces, separated by moves.  Each is drawn on its own. */
  readonly pieces: number;
};

/** @returns Or why not.  A user error, for the editor's Checks. */
function parsePath(text: string): ParsedPath | string {
  let shape: PathShape;
  try {
    shape = PathShape.fromRawString(text);
  } catch (reason) {
    return reason instanceof Error ? reason.message : String(reason);
  }
  if (shape.isEmpty) {
    return "There's nothing to draw.  Try `M0-1A1 1 0 0 1 0 1A1 1 0 0 1 0-1Z`, a circle.";
  }
  return { shape, pieces: shape.splitOnMove().length };
}

/** The fewest and the most samples we'll ask for. */
const MIN_SAMPLES = 4;
const MAX_SAMPLES = 10_000;

/** A whole number in range, whatever was typed. */
function usableSampleCount(typed: number) {
  return Math.min(MAX_SAMPLES, Math.max(MIN_SAMPLES, Math.round(typed) || 0));
}

// MARK: The component

/**
 * Any path, with its points moved by a function that changes over time.
 *
 * Radius Offset and Angle are keyframed.  The defaults start with every point at the center and end at the identity.
 * The finished picture fits inside Dest Rect, centered, keeping its shape.  Source Rect says which part of the path's
 * own coordinates that is, so several components with different paths can share one scale.
 *
 * A DurationAgnosticComponent, like Star Circuit:  Min Duration is 0 by default, so the scene sets the length.
 *
 * In the Visual Editor, the Checks box says whether the path parses, and how many pieces it has.
 */
export class WarpedPath
  extends DurationAgnosticComponent
  implements HasEditorMessages
{
  // Typed as a string, not the literal, so a subclass can have its own key.  The value is the same.
  readonly registryKey: string = "Warped Path";
  /** An SVG path, in its own coordinates, around the origin.  All commands work, arcs included. */
  readonly pathSchedule = new StringScheduleInfo("Path", CIRCLE_PATH);
  /**
   * How far every point moves toward the origin, in the path's own units.
   * The default is 1 unit at the start, which pulls the unit circle, or a star on it, into a dot.  0 at the end is the identity.
   */
  readonly radiusOffsetSchedule = new NumberScheduleInfo("Radius Offset", [
    { time: 0, value: 1 },
    { time: 10_000, value: 0 },
  ]);
  /** How far every point turns around the origin, in degrees.  Positive is clockwise.  Not clamped. */
  readonly angleSchedule = new NumberScheduleInfo("Angle (degrees)", 0);
  /**
   * About how many points to take from the whole path, all its pieces together, spaced evenly by length.
   * Every corner is a point too.  More is smoother and slower.  Whole numbers from 4 to 10,000.
   */
  readonly samplesSchedule = new NumberScheduleInfo("Samples", 1024);
  /**
   * The part of the path's own coordinates that fits in Dest Rect.
   * The default is the square around the unit circle, which is all of `CIRCLE_PATH` and `starPath()`.
   */
  readonly sourceRectSchedule = new RectangleScheduleInfo("Source Rect", {
    x: -1,
    y: -1,
    width: 2,
    height: 2,
  });
  /** Where it goes on the canvas.  Same default as Tunneled Path:  fits both videos. */
  readonly destRectSchedule = new RectangleScheduleInfo("Dest Rect", {
    x: 0.5,
    y: 0.5,
    width: 8,
    height: 8,
  });
  readonly colorSchedule = new ColorScheduleInfo("Color", myRainbow.red);
  /** In units, so it doesn't grow or shrink with Dest Rect.  0 draws nothing. */
  readonly lineWidthSchedule = new NumberScheduleInfo("Line Width", 0.05);

  constructor(
    initialValues: {
      description?: string;
      path?: string | readonly TimedKeyframe<string>[];
      radiusOffset?: number | readonly TimedKeyframe<number>[];
      angle?: number | readonly TimedKeyframe<number>[];
      samples?: number | readonly TimedKeyframe<number>[];
      sourceRect?: ReadOnlyRect | readonly TimedKeyframe<ReadOnlyRect>[];
      destRect?: ReadOnlyRect | readonly TimedKeyframe<ReadOnlyRect>[];
      color?: string | readonly TimedKeyframe<string>[];
      lineWidth?: number | readonly TimedKeyframe<number>[];
      /** How long to ask the parent for.  0 by default:  nothing on the timeline, and the parent sets the length. */
      minDuration?: number;
    } = {},
  ) {
    super(initialValues.description ?? "Warped Path");
    if (initialValues.path !== undefined)
      this.pathSchedule.set(initialValues.path);
    if (initialValues.radiusOffset !== undefined)
      this.radiusOffsetSchedule.set(initialValues.radiusOffset);
    if (initialValues.angle !== undefined)
      this.angleSchedule.set(initialValues.angle);
    if (initialValues.samples !== undefined)
      this.samplesSchedule.set(initialValues.samples);
    if (initialValues.sourceRect !== undefined)
      this.sourceRectSchedule.set(initialValues.sourceRect);
    if (initialValues.destRect !== undefined)
      this.destRectSchedule.set(initialValues.destRect);
    if (initialValues.color !== undefined)
      this.colorSchedule.set(initialValues.color);
    if (initialValues.lineWidth !== undefined)
      this.lineWidthSchedule.set(initialValues.lineWidth);
    this.minDurationScalar.value = initialValues.minDuration ?? 0;
    this.schedules.push(
      this.pathSchedule,
      this.radiusOffsetSchedule,
      this.angleSchedule,
      this.samplesSchedule,
      this.sourceRectSchedule,
      this.destRectSchedule,
      this.colorSchedule,
      this.lineWidthSchedule,
    );
  }

  /** The function that moves each point.  Override this to try another one.  `timeInMs` is the scene's time. */
  protected makeWarp(timeInMs: number): PointFunction {
    return polarWarp(
      this.radiusOffsetSchedule.at(timeInMs),
      (this.angleSchedule.at(timeInMs) / 360) * FULL_CIRCLE,
    );
  }

  // MARK: Caches

  /** The last path text.  Never more than one entry. */
  #parsed:
    { readonly text: string; readonly result: ParsedPath | string } | undefined;
  #parsedAt(timeInMs: number) {
    const text = this.pathSchedule.at(timeInMs);
    if (this.#parsed?.text !== text) {
      this.#parsed = { text, result: parsePath(text) };
    }
    return this.#parsed.result;
  }

  /** The pieces for the last path and count.  Never more than one entry. */
  #sampled:
    | {
        readonly shape: PathShape;
        readonly count: number;
        readonly pieces: Pieces;
      }
    | undefined;
  #piecesFor(shape: PathShape, count: number): Pieces {
    if (this.#sampled?.shape !== shape || this.#sampled.count !== count) {
      const totalLength = shape.commands.reduce(
        (sum, command) => sum + command.getLength(),
        0,
      );
      // A path of length 0 is only its corners, whatever this is.
      const maxSegment = totalLength > 0 ? totalLength / count : 1;
      const pieces = cutIntoPieces(shape, maxSegment, count);
      this.#sampled = { shape, count, pieces };
    }
    return this.#sampled.pieces;
  }

  // MARK: Visual Editor

  /** For the Visual Editor's Checks:  does the path parse, and are the numbers usable? */
  editorMessages(): EditorMessage[] {
    const messages: EditorMessage[] = [];
    const pathKeyframes = this.pathSchedule.schedule;
    /** Says which keyframe, when there's more than one. */
    const at = (time: number) =>
      pathKeyframes.length > 1 ? `At ${time} ms:  ` : "";
    for (const { time, value } of pathKeyframes) {
      const parsed = parsePath(value);
      if (typeof parsed == "string") {
        messages.push({
          level: "error",
          text: `${at(time)}Path:  ${parsed}`,
        });
      } else {
        messages.push({
          level: "ok",
          text: `${at(time)}Path:  ${parsed.pieces == 1 ? "one piece" : `${parsed.pieces} pieces, each drawn on its own`}`,
        });
      }
    }
    for (const { time, value } of this.samplesSchedule.schedule) {
      if (
        !Number.isInteger(value) ||
        value < MIN_SAMPLES ||
        value > MAX_SAMPLES
      ) {
        messages.push({
          level: "warning",
          text: `At ${time} ms:  Samples ${value} won't work.  Use a whole number from ${MIN_SAMPLES} to ${MAX_SAMPLES}.  Drawing ${usableSampleCount(value)}.`,
        });
      }
    }
    for (const schedule of [this.sourceRectSchedule, this.destRectSchedule]) {
      for (const { time, value } of schedule.schedule) {
        if (!(value.width > 0 && value.height > 0)) {
          messages.push({
            level: "warning",
            text: `At ${time} ms:  ${schedule.description} needs a positive width and height.  Nothing is drawn.`,
          });
        }
      }
    }
    return messages;
  }

  // MARK: Drawing

  override show(options: ShowOptions): void {
    // Any children first, under the path, as in the Fourier components.
    super.show(options);
    const { context, timeInMs } = options;
    const lineWidth = this.lineWidthSchedule.at(timeInMs);
    // The canvas ignores a line width of 0 or less, and keeps the last one.
    if (!(lineWidth > 0)) {
      return;
    }
    const sourceRect = this.sourceRectSchedule.at(timeInMs);
    const destRect = this.destRectSchedule.at(timeInMs);
    if (
      !(sourceRect.width > 0 && sourceRect.height > 0) ||
      !(destRect.width > 0 && destRect.height > 0)
    ) {
      // Said in the editor's Checks.
      return;
    }
    const parsed = this.#parsedAt(timeInMs);
    if (typeof parsed == "string") {
      // Said in the editor's Checks.
      return;
    }
    const pieces = this.#piecesFor(
      parsed.shape,
      usableSampleCount(this.samplesSchedule.at(timeInMs)),
    );
    const warp = this.makeWarp(timeInMs);
    const fit = panAndZoom(sourceRect, destRect, "meet");
    const moved = pieces.map((points) =>
      points.map((point) => {
        const { x, y } = fit.transformPoint(warp(point));
        return { x, y };
      }),
    );
    const path = piecesToPath2D(pieces, moved);
    context.save();
    context.lineWidth = lineWidth;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = this.colorSchedule.at(timeInMs);
    context.stroke(path);
    context.restore();
  }
}

// MARK: Registry

componentRegistry.set("Warped Path", {
  create() {
    return new WarpedPath();
  },
  description:
    "A prototype:  any path with every point moved by a function, polar to start.  " +
    "Radius Offset pulls the points toward the center, and Angle turns them around it.  " +
    "Both end at 0, which is the path as drawn.",
  howToGenerate: { type: "class", class: WarpedPath },
});
