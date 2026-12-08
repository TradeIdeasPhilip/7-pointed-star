/**
 * Every lazy circuit, for Lazy Star Circuit:  two of the three parts, each edge once, and the third part left out.
 * Three lists, one for each part left out, with their biggest Fourier terms.  Like `sample-circuits.ts`, but every one, no sampling.
 *
 * `npm run lazy-circuits` writes `data/lazy-circuits.json`.  A second or two.
 * Running this directly writes the JSON to stdout, and progress to stderr.
 *
 * **The three lists are the same size.**  Number the vertices around the circle, and send vertex v to 2v mod 7.
 * Neighbors (1 apart) land 2 apart, the fat star's (2 apart) land 4 apart, which is 3 the short way, and the thin star's (3 apart) land 6 apart, which is 1.
 * So circle + fat star becomes fat star + thin star, and so on, around all three:  the three graphs are isomorphic,
 * and that relabeling is a one to one correspondence between their circuits.  The pictures, and so the terms, are different.
 * The search can't start without an edge from 0 to 1, so the list without the circle is made exactly that way, from circle + fat star.
 * @module
 */

import { decomposeWithTotal } from "./circuit-terms.ts";
import {
  type Circuit,
  forEachEulerCircuit,
  makeCanonicalTest,
} from "../src/euler-circuits.ts";

// MARK: Settings

/** How many terms to keep for each circuit, biggest first. */
const TERMS_KEPT = 40;
/** Decimal places for each amplitude, as in `sample-circuits.ts`. */
const AMPLITUDE_PLACES = 5;

// MARK: Search

/** Every circuit on these two parts, one from each family:  rotations and mirror images left out.  In search order. */
function canonicalCircuits(steps: readonly number[]) {
  const isCanonical = makeCanonicalTest(7, steps, true);
  const result: Circuit[] = [];
  let all = 0;
  forEachEulerCircuit(7, steps, (circuit) => {
    all++;
    if (isCanonical(circuit)) {
      result.push([...circuit]);
    }
  });
  console.error(
    `Steps ${steps.join(" and ")}:  ${all} circuits from 0 to 1, ${result.length} after removing rotations and mirror images.`,
  );
  return result;
}

const circleAndFat = canonicalCircuits([1, 2]);
const circleAndThin = canonicalCircuits([1, 3]);
/** Vertex v → 2v:  circle + fat star → fat star + thin star.  Each starts 0, 2.  Still one from each family. */
const fatAndThin = circleAndFat.map((circuit) =>
  circuit.map((vertex) => (2 * vertex) % 7),
);

// MARK: Decompose

/**
 * One line of the file.
 * `import type` this, never a plain import:  importing this file runs it.
 */
export type LazyRecord = {
  /** The part that stays still. */
  readonly fixed: "circle" | "fat star" | "thin star";
  /** Its place in its list.  The list without the circle is in the same order as circle + fat star, its source. */
  readonly index: number;
  /** The 15 vertices.  Pastes straight into Lazy Star Circuit's Circuit field. */
  readonly circuit: readonly number[];
  /** The sum of the library's amplitudes.  A share times this is a radius, where the star's radius is 1. */
  readonly total: number;
  /** The biggest terms, `[frequency, share of the total]`.  The position is the rank, the number Term Groups uses. */
  readonly terms: readonly (readonly [number, number])[];
};

const scale = 10 ** AMPLITUDE_PLACES;
function records(fixed: LazyRecord["fixed"], circuits: readonly Circuit[]) {
  return circuits.map((circuit, index): LazyRecord => {
    const { terms, total } = decomposeWithTotal(circuit);
    return {
      fixed,
      index,
      circuit,
      total: Math.round(total * scale) / scale,
      terms: terms
        .slice(0, TERMS_KEPT)
        .map(
          (term) =>
            [
              term.frequency,
              Math.round(term.amplitude * scale) / scale,
            ] as const,
        ),
    };
  });
}

const lists = {
  circleFixed: records("circle", fatAndThin),
  fatStarFixed: records("fat star", circleAndThin),
  thinStarFixed: records("thin star", circleAndFat),
};

// MARK: Write

const header = {
  about:
    "Every lazy circuit on the 7 pointed star, by scripts/lazy-circuits.ts:  every edge of two parts once, and none of the third, which stays still.  " +
    "Three lists, by the part that stays still.  Each circuit is the canonical one of its family:  rotations and mirror images are left out.  " +
    "terms are the biggest Fourier terms, [frequency, amplitude], biggest first:  the position is the rank, the number Term Groups uses.  " +
    "A mirror image, or the same loop traced backwards, has the same amplitudes at minus each frequency, so compare circuits both ways.",
  amplitude:
    "Each term's share of the circuit's total amplitude, like the step panel.",
  termsKept: TERMS_KEPT,
};
/** The header as JSON, without its closing brace, so the lists can follow, one circuit per line. */
const headerText = JSON.stringify(header, undefined, 2).replace(/\n}$/, "");
console.log(
  headerText +
    Object.entries(lists)
      .map(
        ([name, list]) =>
          `,\n  "${name}": [\n` +
          list.map((record) => "    " + JSON.stringify(record)).join(",\n") +
          "\n  ]",
      )
      .join("") +
    "\n}",
);
console.error("Done.");
