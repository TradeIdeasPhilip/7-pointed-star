/**
 * A Fourier animation of a star circuit, each part drawn in the color of the edges it becomes.
 *
 * The library draws each frame as one PathShape.  This draws each frame in pieces, by `t`.
 * Sample i is at t = i / N, and each edge starts with a sample at its first vertex,
 * so each run of same colored edges covers a known range of `t`.
 * Each frame draws each of those ranges in its own color.
 *
 * Two functions here are copies of library functions, changed to expose more:
 * `samplesWithStarts()` from `samplesFromPath()`, and `getFrameRules()` from `getAnimationRules()`.
 * A prototype.  If it works out, the library could offer a way to do this without the copies.
 * @module
 */

import { ease, orderTerms, parseTermGroups } from "canvas-recorder-lib";
import {
  Command,
  LCommand,
  ParametricFunction,
  PathBuilder,
  PathShape,
} from "canvas-recorder-lib/src/glib/path-shape";
import {
  Complex,
  FourierTerm,
  hasFixedContribution,
  numberOfFourierSamples,
  samplesToFourier,
  termsToParametricFunction,
} from "canvas-recorder-lib/src/peano-fourier/fourier-shared";
import {
  assertNonNullable,
  initializedArray,
  lerp,
  makeBoundedLinear,
  makeLinear,
  sum,
} from "phil-lib/misc";
import { Circuit } from "./euler-circuits.ts";
import { fillPieces } from "./rounded-star.ts";
import { circuitToPath, StarPath } from "./star-path.ts";

// MARK: Samples

/**
 * A copy of the library's `samplesFromPath()` that also says where each command's samples start.
 * The same samples, in the same order.
 * Without the fallback to `samplesFromPathOrig()`:  this throws instead.
 * @returns `starts[k]` is the index of command k's first sample.
 * `starts[commands.length]` is the number of samples.
 * A command with no length has no samples, so it starts where the next command starts.
 */
export function samplesWithStarts(
  pathShape: PathShape,
  numberOfSamples = numberOfFourierSamples,
): { samples: Complex[]; starts: number[] } {
  const commands = pathShape.commands;
  if (commands.length == 0) {
    throw new Error("wtf");
  }
  /** The path's commands, plus a straight line to fill each jump.  `original` is undefined for those lines. */
  const connected: {
    readonly command: Command;
    readonly original: number | undefined;
    readonly length: number;
    numberOfVertices: number;
  }[] = [];
  commands.forEach((command, index) => {
    connected.push({
      command,
      original: index,
      length: command.getLength(),
      numberOfVertices: 0,
    });
    const nextCommand = commands[(index + 1) % commands.length];
    if (PathShape.needAnM(command, nextCommand)) {
      const line = new LCommand(
        command.x,
        command.y,
        nextCommand.x0,
        nextCommand.y0,
      );
      connected.push({
        command: line,
        original: undefined,
        length: line.getLength(),
        numberOfVertices: 0,
      });
    }
  });
  {
    // Share out the samples by length, shortest first, at least one each.
    const working = connected.toSorted((a, b) => b.length - a.length);
    let verticesAvailable = numberOfSamples;
    let lengthAvailable = sum(working.map(({ length }) => length));
    while (verticesAvailable != 0) {
      const segmentInfo = assertNonNullable(working.pop());
      if (segmentInfo.length > 0) {
        const idealNumberOfVertices =
          (verticesAvailable / lengthAvailable) * segmentInfo.length;
        const numberOfVertices = Math.max(1, Math.round(idealNumberOfVertices));
        segmentInfo.numberOfVertices = numberOfVertices;
        verticesAvailable -= numberOfVertices;
        lengthAvailable -= segmentInfo.length;
      }
    }
  }
  const samples: Complex[] = [];
  const starts: number[] = [];
  for (const { command, original, numberOfVertices } of connected) {
    if (original !== undefined) {
      starts[original] = samples.length;
    }
    if (numberOfVertices == 1) {
      samples.push([command.x0, command.y0]);
    } else if (numberOfVertices > 1) {
      const splitter = command.makeSplitter();
      for (let i = 0; i < numberOfVertices; i++) {
        const { x, y } = splitter.at((splitter.length * i) / numberOfVertices);
        samples.push([x, y]);
      }
    }
  }
  starts.push(samples.length);
  return { samples, starts };
}

// MARK: Color runs

/** Some edges in a row, all the same color, and the range of `t` they become. */
export type ColorRun = {
  /** 1 for the circle, 2 for the fat star, 3 for the thin star. */
  readonly distance: number;
  /** `t` at the run's first vertex.  0 to 1. */
  readonly start: number;
  /** `t` at the run's last vertex. */
  readonly end: number;
};

/** Merge neighboring edges of the same color.  The first and last runs are never merged, even if they match. */
function colorRuns(starPath: StarPath, starts: readonly number[]): ColorRun[] {
  const count = starts[starts.length - 1];
  const runs: { distance: number; start: number; end: number }[] = [];
  for (const { distance, firstCommand, endCommand } of starPath.edges) {
    const start = starts[firstCommand] / count;
    const end = starts[endCommand] / count;
    const previous = runs.at(-1);
    if (previous?.distance === distance) {
      previous.end = end;
    } else {
      runs.push({ distance, start, end });
    }
  }
  return runs;
}

/** What a colored Fourier animation needs to know about one circuit. */
export type ColoredSource = {
  /** Largest first, straight from `samplesToFourier()`. */
  readonly terms: readonly FourierTerm[];
  /** In order, covering 0 to 1. */
  readonly runs: readonly ColorRun[];
};

/** Kept forever, by `circuit.join(",")`.  Only the circuits someone looks at. */
const sourceCache = new Map<string, ColoredSource>();

/**
 * The Fourier terms of a 7 pointed star circuit, and where each color goes.
 * Computed the first time it's needed.
 */
export function coloredSource(circuit: Circuit): ColoredSource {
  const key = circuit.join(",");
  let source = sourceCache.get(key);
  if (!source) {
    const starPath = circuitToPath(7, circuit);
    const { samples, starts } = samplesWithStarts(starPath.pathShape);
    source = {
      // Keep the frequency 0 term, as before library 0.8.0, only so the terms keep their numbers.
      // It's sampling error:  the whole circuit's average is exactly the center of the circle, and 1024 samples miss it by 0.0001 to 0.0004 of the radius, under a pixel.
      // But a polygon's corners leave hundreds of terms smaller still, so it ranks between term 98 and term 502.
      // Leaving it out would move every term after it down one, and every saved Term Groups ending at 1023 would warn about a term that isn't there.
      terms: samplesToFourier(samples, { keepCenter: true }),
      runs: colorRuns(starPath, starts),
    };
    sourceCache.set(key, source);
  }
  return source;
}

// MARK: Frames

/** One frame of the animation, as a function, not a finished path. */
export type Frame = {
  /** The curve.  `t` from 0 to 1 is the whole loop. */
  readonly f: ParametricFunction;
  /**
   * The same curve as `f`, but it remembers every point it computes, across frames.
   * Only for values of `t` that come back every frame, or it grows forever (library-issues item 54).
   * Missing when `f` already remembers.
   */
  readonly remembered?: ParametricFunction;
  /** Only `t` from 0 to `end` is drawn.  Less than 1 while the dot grows into the first curve. */
  readonly end: number;
  /**
   * How many segments `PathShape.glitchFreeParametric()` should use for the whole loop.
   * 0 means `f` is a straight line or a single point.
   */
  readonly segments: number;
};

/**
 * A copy of the private `makeEasing()` in the library's fourier-shared.ts.
 * 0 before `x1`, 1 after `x2`, and eased in between.
 */
export function makeEasing(x1: number, x2: number) {
  if (x1 >= x2) {
    throw new Error("wtf");
  }
  const inputMap = makeLinear(x1, 0, x2, 1);
  return (t: number) => {
    if (t <= x1) {
      return 0;
    } else if (t >= x2) {
      return 1;
    }
    return ease(inputMap(t));
  };
}

/**
 * A copy of the library's `getAnimationRules()` that returns each frame as a {@link Frame},
 * so the caller can draw any part of it.
 * The same curves, the same timing and the same number of segments.
 * @param terms In the order they're added, from `orderTerms()`.
 * @param keyframes From `orderTerms()`.
 * @returns One function for each step, from progress (0 to 1) to the frame.
 */
export function getFrameRules(
  terms: readonly FourierTerm[],
  keyframes: readonly number[],
): ((progress: number) => Frame)[] {
  const getMaxFrequency = (numberOfTerms: number) =>
    Math.max(
      ...terms.slice(0, numberOfTerms).map((term) => Math.abs(term.frequency)),
    );
    /**
     * 
     * @param numberOfTerms How many terms we are going to display, starting from the first one.
     * We base the result on the largest frequency in that set.
     * 
     * Warning:  There is a somewhat arbitrary hard limit on the max frequency that we care about.
     * If you are drawing a few small terms first,
     * especially if you are zooming in,
     * you might have to raise this limit.
     * Or, if you are adding the largest terms first, like normal, then this value might be higher than it needs to be.
     * @returns 
     */
  const recommendedNumberOfSegments = (numberOfTerms: number) =>
    numberOfTerms == 0
      ? 8
      : 8 * Math.min(getMaxFrequency(numberOfTerms), 344) + 7;
  return initializedArray(keyframes.length - 1, (index) => {
    const startingTermCount = keyframes[index];
    const endingTermCount = keyframes[index + 1];
    if (
      startingTermCount == 0 &&
      endingTermCount == 1 &&
      terms[0].frequency == 0
    ) {
      // A dot moves from the origin to the center of the curve.
      // It's a short line:  both ends start at the origin, and the leading end gets there first.
      const goal = assertNonNullable(hasFixedContribution(terms[0]));
      const getLeadingProgress = makeEasing(0, 0.5);
      const getTrailingProgress = makeEasing(0, 1);
      return (progress: number): Frame => {
        const from = getTrailingProgress(progress);
        const to = getLeadingProgress(progress);
        return {
          f: (t) => {
            const along = lerp(from, to, t);
            return { x: goal.x * along, y: goal.y * along };
          },
          end: 1,
          segments: 0,
        };
      };
    } else if (startingTermCount == endingTermCount) {
      const frame: Frame = {
        f: termsToParametricFunction(terms, startingTermCount),
        end: 1,
        segments: recommendedNumberOfSegments(endingTermCount),
      };
      return () => frame;
    } else {
      // As in library 0.8.0:  a step that adds only the frequency 0 term has no frequency to time it by,
      // and 0.2 / 0 would make every point NaN.  Time it like frequency 1:  it slides the curve over.
      const firstInterestingFrequency =
        Math.abs(terms[startingTermCount].frequency) || 1;
      /** How much of `t` is changing at once, on each side of the center of the change. */
      const r = 0.2 / firstInterestingFrequency;
      const tToCenter = makeBoundedLinear(0, -r, 1, 1 + r);
      const startingFunction = termsToParametricFunction(
        terms,
        startingTermCount,
      );
      const addingFunction = termsToParametricFunction(
        terms,
        endingTermCount - startingTermCount,
        startingTermCount,
      );
      const numberOfDisplaySegments =
        recommendedNumberOfSegments(endingTermCount);
      /**
       * The new terms are all the way in before the change, and fade out across it.
       * @param starting, adding Fresh copies of {@link startingFunction} and {@link addingFunction}, when the frame asks for new values of `t`.
       */
      const changingFunction = (
        centerOfChange: number,
        starting = startingFunction,
        adding = addingFunction,
      ): ParametricFunction => {
        const getFraction = makeEasing(centerOfChange - r, centerOfChange + r);
        return (t) => {
          const base = starting(t);
          const fraction = 1 - getFraction(t);
          if (fraction == 0) {
            return base;
          }
          const added = adding(t);
          return {
            x: base.x + fraction * added.x,
            y: base.y + fraction * added.y,
          };
        };
      };
      if (
        startingTermCount == 0 ||
        (startingTermCount == 1 && hasFixedContribution(terms[0]))
      ) {
        // A dot grows into a curve.  Only the part the change has passed is drawn.
        const startingPoint = hasFixedContribution(terms[0]) ?? {
          x: 0,
          y: 0,
        };
        return (progress: number): Frame => {
          const centerOfChange = tToCenter(progress);
          const end = Math.min(1, centerOfChange + r);
          if (end <= 0) {
            // The dot.  As in library 0.8.4, a line 1e-4 units long, so its round caps draw it:  Chrome skips a line of length 0.
            // `end` keeps it to the first color run, so the dot is the color the curve starts with.
            return {
              f: (t) => ({ x: startingPoint.x + t, y: startingPoint.y }),
              end: 1e-4,
              segments: 0,
            };
          }
          // Fresh functions every frame, so each frame's cache goes away with the frame.
          // Anything that stops at end asks for new values of t every frame, because end changes every frame.
          // The library's cache inside each function keeps every point forever (library-issues item 54):
          // 2,500 a frame in Scratch 43 of the Shorts, until "Map maximum size exceeded".
          // The parts that are finished growing ask for the same values of t every frame, so they use `remembered`.
          // Without it, adding 647 terms at once took 180 ms a frame in Scratch 58.
          return {
            f: changingFunction(
              centerOfChange,
              termsToParametricFunction(terms, startingTermCount),
              termsToParametricFunction(
                terms,
                endingTermCount - startingTermCount,
                startingTermCount,
              ),
            ),
            remembered: changingFunction(centerOfChange),
            end,
            segments: Math.max(numberOfDisplaySegments, 150),
          };
        };
      } else {
        return (progress: number): Frame => ({
          f: changingFunction(tToCenter(progress)),
          end: 1,
          segments: numberOfDisplaySegments,
        });
      }
    }
  });
}

/**
 * The animations of some circuits, all with the same Term Groups.
 * Each component keeps one.  Changing Term Groups throws them all away.
 */
export class ColoredAnimations {
  #termGroups = "";
  /** By `circuit.join(",")`. */
  readonly #rules = new Map<string, ((progress: number) => Frame)[]>();
  /**
   * One frame of one circuit's animation.
   * @param termGroups The same as the Fourier component's Term Groups.
   * @param step The same as the Fourier component's Step:  0 is a dot, the number of groups is the finished curve.
   * Fractions are the transition to the next step.
   * @returns undefined when there's nothing to draw:  Step is negative, or there are no groups.
   */
  frameAt(
    circuit: Circuit,
    termGroups: string,
    step: number,
  ): Frame | undefined {
    if (!(step >= 0)) {
      return undefined;
    }
    if (termGroups != this.#termGroups) {
      this.#rules.clear();
      this.#termGroups = termGroups;
    }
    const key = circuit.join(",");
    let rules = this.#rules.get(key);
    if (!rules) {
      const { terms } = coloredSource(circuit);
      const ordered = orderTerms(
        terms,
        parseTermGroups(termGroups, terms.length).groups,
      );
      rules =
        ordered.keyframes.length < 2
          ? []
          : getFrameRules(ordered.terms, ordered.keyframes);
      this.#rules.set(key, rules);
    }
    if (rules.length == 0) {
      return undefined;
    }
    const index = Math.min(Math.floor(step), rules.length - 1);
    return rules[index](Math.min(1, step - index));
  }
}

// MARK: Drawing

/**
 * Draw one frame, each run of edges in its own color.
 *
 * Circle, then fat star, then thin star, the same order as the reference images.
 * Round caps, so where two colors meet, the one drawn later covers the joint with a round cap.
 * Uses the context's current line width.
 * @param fit From the star's own coordinates to the canvas.
 * @param colors The circle, the fat star and the thin star.
 * @param fillColor Fills the inside of the curve, before the lines are drawn.  See {@link fillPieces}.
 * While the dot grows into the first curve, a straight line closes the part drawn so far.
 */
export function drawColoredFrame(
  context: CanvasRenderingContext2D,
  frame: Frame,
  runs: readonly ColorRun[],
  fit: DOMMatrix,
  colors: readonly [string, string, string],
  fillColor = "transparent",
) {
  const { f, remembered = f, end, segments } = frame;
  if (segments > 0 && fillColor != "transparent") {
    // The whole curve as one piece.  A dot or a straight line (segments == 0) has no inside.
    const whole = PathShape.glitchFreeParametric(
      (t) => f(t * end),
      Math.max(2, Math.ceil(segments * end)),
    );
    fillPieces(context, [whole.transform(fit)], fillColor);
  }
  /** The commands of each color, by distance:  1 for the circle, 2 the fat star, 3 the thin star. */
  const layers = [[], [], [], []] as Command[][];
  for (const run of runs) {
    if (run.start >= end) {
      break;
    }
    const runEnd = Math.min(run.end, end);
    const width = runEnd - run.start;
    let piece: PathShape;
    if (segments == 0) {
      const from = f(run.start);
      const to = f(runEnd);
      piece = PathBuilder.M(from.x, from.y).L(to.x, to.y).pathShape;
    } else {
      // The run that's still growing ends somewhere new every frame.  The runs before it don't change.
      const g = run.end <= end ? remembered : f;
      piece = PathShape.glitchFreeParametric(
        (s) => g(run.start + s * width),
        Math.max(2, Math.ceil(segments * width)),
      );
    }
    layers[run.distance].push(...piece.commands);
  }
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const distance of [1, 2, 3]) {
    if (layers[distance].length > 0) {
      context.strokeStyle = colors[distance - 1];
      context.stroke(new PathShape(layers[distance]).transform(fit).canvasPath);
    }
  }
}
