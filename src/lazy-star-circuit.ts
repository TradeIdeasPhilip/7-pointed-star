/**
 * Lazy Star Circuit:  a Star Circuit that only travels two of the three parts.
 * The third part, the circle, the fat star or the thin star, stays still, drawn whole and behind the rest.
 * The 5 and 6 pointed stars sometimes worked better than the 7 pointed one because they were simpler.  This is a simpler 7.
 *
 * A prototype.  A subclass of {@link StarCircuit}, so every property has the same name,
 * and a layout copied as text can change "Star Circuit" to "Lazy Star Circuit" and keep its colors and rectangles.
 * Only Circuit changes meaning:  15 vertices, 14 edges, every edge of two parts once, and none of the third.
 * The circuit says which part stays still.  Checks names it.
 *
 * Every lazy circuit, without rotations and mirror images:  `npm run lazy-circuits`.
 * @module
 */

import { componentRegistry, type ShowOptions } from "canvas-recorder-lib";
import { PathShape } from "canvas-recorder-lib/src/glib/path-shape";
import { panAndZoom } from "canvas-recorder-lib/src/glib/transforms";
import type { EditorMessage } from "./editor-messages.ts";
import {
  type Circuit,
  circuitFromSteps,
  type SpokePair,
  spokeIndex,
  stepDistance,
  type VertexPairing,
} from "./euler-circuits.ts";
import { fourierMessages } from "./fourier-panel.ts";
import { fillPieces, STAR_BOUNDS } from "./rounded-star.ts";
import { StarCircuit, type StarColors } from "./star-circuit.ts";
import { circuitToPath } from "./star-path.ts";
import {
  roundCorners,
  type RoundingSettings,
  SPOKES,
} from "./vertex-corners.ts";

// MARK: Circuits

/** By distance:  1 is the circle, 2 the fat star, 3 the thin star. */
const PART_NAMES = ["", "circle", "fat star", "thin star"] as const;

/** A lazy circuit, and the part it leaves out. */
export type LazyCircuit = {
  readonly circuit: Circuit;
  /** The part that stays still.  1 for the circle, 2 for the fat star, 3 for the thin star. */
  readonly fixed: number;
};

/**
 * Read a lazy circuit a person typed:  the vertices in order, like `parseCircuit7()`, but no names.
 * 15 vertices, ending where it started, using every edge of two parts once, and no edge of the third.
 * It can start anywhere and go either way.
 * @returns The circuit and the part it leaves out, or a message saying what's wrong.
 */
export function parseLazyCircuit7(text: string): LazyCircuit | string {
  const trimmed = text.trim();
  const digits = trimmed.replace(/[\s,;()[\]]/g, "");
  if (!/^\d+$/.test(digits)) {
    return `Circuit:  "${trimmed}" isn't a list of vertices.`;
  }
  const circuit = [...digits].map(Number);
  const bad = circuit.find((vertex) => vertex > 6);
  if (bad !== undefined) {
    return `Circuit:  there's no vertex ${bad}.  They're 0 to 6.`;
  }
  if (circuit.length != 15) {
    return `Circuit:  ${circuit.length} vertices.  A lazy circuit needs 15, ending where it started.`;
  }
  if (circuit[0] != circuit[14]) {
    return `Circuit:  it starts at ${circuit[0]} but ends at ${circuit[14]}.`;
  }
  const used = new Set<number>();
  /** How many edges of each part, by distance. */
  const counts = [0, 0, 0, 0];
  for (let i = 1; i < circuit.length; i++) {
    const a = Math.min(circuit[i - 1], circuit[i]);
    const b = Math.max(circuit[i - 1], circuit[i]);
    if (a == b) {
      return `Circuit:  ${a} to ${b} isn't an edge.`;
    }
    if (used.has(a * 7 + b)) {
      return `Circuit:  it uses the edge from ${a} to ${b} twice.`;
    }
    used.add(a * 7 + b);
    counts[stepDistance(7, a, b)]++;
  }
  // 14 different edges, and each part has only 7.  So if one part is missing, the other two are complete.
  const fixed = [1, 2, 3].find((distance) => counts[distance] == 0);
  if (fixed === undefined) {
    return `Circuit:  ${counts[1]} circle, ${counts[2]} fat star and ${counts[3]} thin star edges.  Leave one part out.`;
  }
  return { circuit, fixed };
}

/** The part a valid lazy circuit leaves out. */
function fixedPart(circuit: Circuit) {
  const present = new Set(
    circuit.slice(1).map((to, i) => stepDistance(7, circuit[i], to)),
  );
  return [1, 2, 3].find((distance) => !present.has(distance)) ?? 0;
}

// MARK: Drawing

/** The whole circle, fat star or thin star, by distance. */
const FIXED_PATHS = [1, 2, 3].map(
  (distance) =>
    circuitToPath(7, circuitFromSteps(7, Array<number>(7).fill(distance)))
      .pathShape,
);

/** Stroke the part that stays still, whole.  Uses the context's current line width. */
function strokeFixedPart(
  context: CanvasRenderingContext2D,
  fixed: number,
  fit: DOMMatrix,
  colors: StarColors,
) {
  const path = FIXED_PATHS[fixed - 1];
  if (!path) {
    return;
  }
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = colors[fixed - 1];
  context.stroke(path.transform(fit).canvasPath);
}

/**
 * A copy of `drawRoundedCircuit()` for a lazy circuit:  2 pairs at each vertex, not 3, so no pairing numbers.
 * The part that stays still goes first, under everything, even the fill.
 */
function drawLazyRoundedCircuit(
  context: CanvasRenderingContext2D,
  circuit: Circuit,
  fixed: number,
  fit: DOMMatrix,
  settings: RoundingSettings,
  colors: StarColors,
  fillColor: string,
) {
  strokeFixedPart(context, fixed, fit, colors);
  /** Everything at vertex v is drawn at the top vertex, then rotated into place. */
  const rotations = Array.from({ length: 7 }, (_, vertex) =>
    fit.multiply(new DOMMatrix().rotate((360 * vertex) / 7)),
  );
  /** The pairs at each vertex, as spoke numbers, smaller first. */
  const pairs = Array.from({ length: 7 }, () => new Array<SpokePair>());
  const last = circuit.length - 1;
  for (let position = 0; position < last; position++) {
    const vertex = circuit[position];
    const before = circuit[position == 0 ? last - 1 : position - 1];
    const after = circuit[position + 1];
    const a = spokeIndex(vertex, before);
    const b = spokeIndex(vertex, after);
    pairs[vertex].push([Math.min(a, b), Math.max(a, b)]);
  }
  const layers = [[], [], [], []] as PathShape[][];
  const cuts: number[][] = [];
  const turns: PathShape[][] = [];
  pairs.forEach((vertexPairs, vertex) => {
    cuts[vertex] = [];
    turns[vertex] = [];
    // roundCorners() and levels() take any number of pairs.  The type says 3.
    const rounded = roundCorners(
      vertexPairs as unknown as VertexPairing,
      settings,
      (spoke) => spoke.length / 2,
    );
    for (const { spokes, cuts: pairCuts, halfTurns } of rounded) {
      spokes.forEach((spoke, side) => {
        const turn = halfTurns[side].transform(rotations[vertex]);
        cuts[vertex][SPOKES.indexOf(spoke)] = pairCuts[side];
        turns[vertex][SPOKES.indexOf(spoke)] = turn;
        layers[spoke.distance].push(turn);
      });
    }
  });
  const inOrder: PathShape[] = [];
  for (let position = 0; position < last; position++) {
    const from = circuit[position];
    const to = circuit[position + 1];
    const next = circuit[position + 2] ?? circuit[1];
    const spoke = SPOKES[spokeIndex(from, to)];
    const start = cuts[from][spokeIndex(from, to)];
    const end = spoke.length - cuts[to][spokeIndex(to, from)];
    if (end > start + 1e-9) {
      const piece = spoke.piece(start, end).transform(rotations[from]);
      layers[spoke.distance].push(piece);
      inOrder.push(piece);
    }
    inOrder.push(
      turns[to][spokeIndex(to, from)].reverse(),
      turns[to][spokeIndex(to, next)],
    );
  }
  fillPieces(context, inOrder, fillColor);
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const distance of [1, 2, 3]) {
    context.strokeStyle = colors[distance - 1];
    for (const path of layers[distance]) {
      context.stroke(path.canvasPath);
    }
  }
}

// MARK: LazyStarCircuit

/** Circle, then fat star.  The thin star stays still. */
const DEFAULT_CIRCUIT = "0 1 2 3 4 5 6 0 2 4 6 1 3 5 0";

/**
 * A {@link StarCircuit} with a lazy circuit:  two parts travel, and the third stays still, behind them.
 * See the module's comment.
 *
 * In the component registry as "Lazy Star Circuit".
 */
export class LazyStarCircuit extends StarCircuit {
  override readonly registryKey = "Lazy Star Circuit";
  constructor(
    initialValues: NonNullable<
      ConstructorParameters<typeof StarCircuit>[0]
    > = {},
  ) {
    super({
      description: "Lazy Star Circuit",
      ...initialValues,
      circuit: initialValues.circuit ?? DEFAULT_CIRCUIT,
    });
    // The named circuits are all full ones.
    this.circuitSchedule.choices = [];
  }

  /** The last Circuit text read, and what it meant.  Never more than one entry. */
  #parsed:
    | { readonly text: string; readonly result: LazyCircuit | string }
    | undefined;
  override circuitAt(timeInMs: number): Circuit | string {
    const text = this.circuitSchedule.at(timeInMs);
    if (this.#parsed?.text !== text) {
      this.#parsed = { text, result: parseLazyCircuit7(text) };
    }
    const result = this.#parsed.result;
    return typeof result == "string" ? result : result.circuit;
  }

  /** Like Star Circuit's, and names the part that stays still. */
  override editorMessages(): EditorMessage[] {
    const messages: EditorMessage[] = [];
    const circuitKeyframes = this.circuitSchedule.schedule;
    const at = (time: number) =>
      circuitKeyframes.length > 1 ? `At ${time} ms:  ` : "";
    for (const { time, value } of circuitKeyframes) {
      const parsed = parseLazyCircuit7(value);
      if (typeof parsed == "string") {
        messages.push({ level: "error", text: `${at(time)}${parsed}` });
      } else {
        const moving = [1, 2, 3]
          .filter((distance) => distance != parsed.fixed)
          .map((distance) => PART_NAMES[distance]);
        messages.push({
          level: "ok",
          text: `${at(time)}Circuit:  the ${moving.join(" and the ")}, every edge once.  The ${PART_NAMES[parsed.fixed]} stays still.`,
        });
      }
    }
    messages.push(...fourierMessages(this, { sourceErrors: false }));
    return messages;
  }

  /** The part that stays still, then the Fourier on top of it. */
  protected override drawFourier(
    options: ShowOptions,
    circuit: Circuit,
    colors: StarColors,
    fillColor: string,
  ) {
    const { context, timeInMs } = options;
    const lineWidth = this.fourierLineWidthSchedule.at(timeInMs);
    // A negative Step hides the Fourier, so it hides this too.
    if (lineWidth > 0 && this.stepSchedule.at(timeInMs) >= 0) {
      // The same fit as Star Circuit's, Zoom included.
      const fit = panAndZoom(
        STAR_BOUNDS,
        this.fourierRectSchedule.at(timeInMs),
        "meet",
      );
      const zoom = this.zoomSchedule.at(timeInMs);
      if (zoom != 1) {
        fit.scaleSelf(zoom);
      }
      context.lineWidth = lineWidth;
      strokeFixedPart(context, fixedPart(circuit), fit, colors);
    }
    super.drawFourier(options, circuit, colors, fillColor);
  }

  /** The part that stays still, then the circuit with rounded corners. */
  protected override drawReference(
    { context, timeInMs }: ShowOptions,
    circuit: Circuit,
    colors: StarColors,
    fillColor: string,
  ) {
    // Star Circuit's rule:  a line width of 0 means no lines, and with no fill either, nothing at all.
    const lineWidth = this.referenceLineWidthSchedule.at(timeInMs);
    if (!(lineWidth > 0) && fillColor == "transparent") {
      return;
    }
    if (lineWidth > 0) {
      context.lineWidth = lineWidth;
    }
    const lines: StarColors =
      lineWidth > 0 ? colors : ["transparent", "transparent", "transparent"];
    drawLazyRoundedCircuit(
      context,
      circuit,
      fixedPart(circuit),
      panAndZoom(STAR_BOUNDS, this.referenceRectSchedule.at(timeInMs), "meet"),
      {
        cornerSize: this.cornerSizeSchedule.at(timeInMs),
        rounding: this.roundingSchedule.at(timeInMs),
        roundingStep: this.roundingStepSchedule.at(timeInMs),
      },
      lines,
      fillColor,
    );
  }
}

// MARK: Registry

componentRegistry.set("Lazy Star Circuit", {
  create() {
    return new LazyStarCircuit();
  },
  description:
    "A Star Circuit that travels only two of the three parts.  The third stays still, behind them.  " +
    "Circuit is 15 vertices, like 0 1 2 3 4 5 6 0 2 4 6 1 3 5 0.  Checks says which part stays still.",
  howToGenerate: { type: "class", class: LazyStarCircuit },
});
