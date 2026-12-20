import { philDebug } from "canvas-recorder-lib/src/utility";
import { zipper } from "canvas-recorder-lib/src/zipper";
import {
  assertFinite,
  initializedArray,
  parseIntX,
  positiveModulo,
} from "phil-lib/misc";
import { allEqual } from "./utility";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { parseTermGroups, Showable } from "canvas-recorder-lib";
import { FourierTerm } from "canvas-recorder-lib/src/peano-fourier/fourier-shared";
import { capped, fourierSounds, kit, soundButtons } from "./fourier-sounds";

/**
 *
 * @param input A circuit.  The standard format that you can use to specify a lazy circuit.
 * A non-lazy-circuit should work, too.
 * @returns
 */
function hasBilateralSymmetry(input: string | readonly number[]) {
  function stringToNumbers(input: string): number[] {
    if (input.trim() == "") {
      return [];
    }
    const result = input
      .trim()
      .split(/\s*,\s*|\s+/)
      .map((value) => {
        const asNumber = parseIntX(value.trim());
        if (asNumber === undefined) {
          throw new Error("wtf");
        }
        return asNumber;
      });
    return result;
  }
  const nodeList = typeof input === "string" ? stringToNumbers(input) : input;
  const NODE_COUNT = 7;
  const MAX_JUMP = 3;
  nodeList.forEach((value) => {
    if (value < 0 || value >= NODE_COUNT || !Number.isInteger(value)) {
      throw new Error("wtf");
    }
  });
  class CornerPath {
    /**
     * Go this signed distance from the node in the corner and you'll get to one of the nodes feeding into this path.
     */
    readonly lower: number;
    /**
     * Go this signed distance from the node in the corner and you'll get to one of the nodes feeding into this path.
     */
    readonly higher: number;
    /**
     * This constructor will put one of these in {@link lower} and the other {@link higher}.
     * Sorting them in advance like this will make it easier to compare these to each other in the future.
     * @param a A signed distance to one of the nodes.
     * @param b A signed distance to one of the nodes.
     */
    private constructor(a: number, b: number) {
      assertFinite(a, b);
      if (a < b) {
        this.lower = a;
        this.higher = b;
      } else {
        this.lower = b;
        this.higher = a;
      }
    }
    static fromNodes(before: number, current: number, after: number) {
      // When we create this we are fed numbers from following the path in order.
      const toBefore =
        positiveModulo(before - current + MAX_JUMP, NODE_COUNT) - MAX_JUMP;
      const toAfter =
        positiveModulo(after - current + MAX_JUMP, NODE_COUNT) - MAX_JUMP;
      // After this we no longer care about order.
      return new this(toBefore, toAfter);
    }
    /**
     * Appropriate for use in Array.sort().
     */
    static compare(a: CornerPath, b: CornerPath) {
      let result = a.lower - b.lower;
      if (result == 0) {
        result = a.higher - b.higher;
      }
      return result;
    }
    mirror() {
      return new CornerPath(-this.higher, -this.lower);
    }
    static isMirror(a: readonly CornerPath[], b: readonly CornerPath[]) {
      const a1 = a.toSorted(this.compare);
      const b1 = b.map((cornerPath) => cornerPath.mirror()).sort(this.compare);
      for (const [a2, b2] of zipper([a1, b1])) {
        if (this.compare(a2, b2)) {
          return false;
        }
      }
      return true;
    }
  }
  const byNode = initializedArray(NODE_COUNT, () => new Array<CornerPath>());
  {
    /**
     * Instead of having one duplicated item it now has 2.
     * So we can explore every spot on the path once, with one extra node for context on each side.
     */
    const augmentedNodeList = [...nodeList, nodeList[1]];
    for (let i = 1; i < nodeList.length; i++) {
      const before = augmentedNodeList[i - 1];
      const current = augmentedNodeList[i];
      const after = augmentedNodeList[i + 1];
      assertFinite(before, current, after);
      byNode[current].push(CornerPath.fromNodes(before, current, after));
    }
  }
  {
    // Assert that they are all equal.
    const pairCount = allEqual(byNode.map((corners) => corners.length));
    if (pairCount != 2 && pairCount != 3) {
      throw new Error("wtf");
    }
  }
  function isSymmetricAbout(aboutNode: number) {
    // Each node is compared to something.
    // aboutNode is compared to itself.
    for (let offset = 0; offset <= MAX_JUMP; offset++) {
      const firstNode = positiveModulo(aboutNode - offset, NODE_COUNT);
      const secondNode = positiveModulo(aboutNode + offset, NODE_COUNT);
      const firstNodePairs = byNode[firstNode];
      const secondNodePairs = byNode[secondNode];
      if (!CornerPath.isMirror(firstNodePairs, secondNodePairs)) {
        return false;
      }
    }
    return true;
  }
  for (let node = 0; node < NODE_COUNT; node++) {
    if (isSymmetricAbout(node)) {
      return true;
    }
  }
  return false;
}

/**
 *
 * @param allPossible See /data/lazy-circuits.json and /scripts/lazy-circuits.ts for good inputs.
 * This should also work with non-lazy circuits.
 * @returns An array containing all inputs that have allBilateralSymmetry
 */
function allBilateralSymmetry<
  T extends readonly { readonly circuit: readonly number[] }[],
>(allPossible: T) {
  return allPossible.filter((possible) =>
    hasBilateralSymmetry(possible.circuit),
  );
}

/**
 *
 * @returns A list of the groups that have just one term.
 * (The list stops as soon as the first component runs out of single term groups.)
 * Organized so you can see which terms might be running at the same time.
 */
function simpleGroups() {
  const components = dump({ className: LazyStarCircuit, assertMin: 1 });
  const termsForAll = components.map((component) => {
    const terms = component.fourierTermsAt(0);
    if (typeof terms === "string") {
      throw new Error("wtf");
    }
    const termGroups = parseTermGroups(component.termGroupsSchedule.at(0));
    if (termGroups.errors.length > 0) {
      throw new Error("wtf");
    }
    const interestingTerms = new Array<FourierTerm>();
    for (const group of termGroups.groups) {
      if (group.length != 1) {
        break;
      }
      const index = group[0];
      const term = terms[index];
      interestingTerms.push(term);
    }
    return interestingTerms;
  });
  // return zipper([],termsForAll).toArray();
  return zipper([], termsForAll)
    .map((termsForRank) => termsForRank.map((term) => term.frequency))
    .toArray();
}

function setTimes() {
  const components = dump({ className: LazyStarCircuit, assertMin: 1 });
  const maxStep = allEqual(
    components.map(
      (component) =>
        parseTermGroups(component.termGroupsSchedule.at(0)).groups.length,
    ),
  );
  const newSchedule = fitSchedule({
    endTime: -Infinity,
    maxStep,
    defaultPauseBefore: { type: "ms", value: 1_000 },
    defaultShowTime: { type: "ms", value: 4_000 },
    pauseBefore: [0, 0, 0],
  });
  const toCommit = new ToCommit();
  components.forEach((component) =>
    toCommit.add(component.stepSchedule, newSchedule),
  );
  toCommit.commit();
  return newSchedule.at(-1)!.time;
}

philDebug.scratch45 = {
  hasBilateralSymmetry,
  allBilateralSymmetry,
  simpleGroups,
  setTimes,
};

// Copied from scratch 42
// capped() (2026-12-19):  steps 0 to 16 play as before.  Steps 17 to 19 were as busy as 16, and step 20 (954 small terms) was silent.
// Now each of them is six voices, 15 to 23 turns, about as busy as step 16.  Remake sounds to hear it.
async function scratch45Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const [top, middle, bottom] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  lines.push(
    await fourierSounds(top, capped(kit.drums), {
      chapter: scene,
      force,
    }),
  );
  lines.push(
    await fourierSounds(middle, capped(kit.glockenspielUpDown), {
      chapter: scene,
      force,
    }),
  );
  lines.push(
    await fourierSounds(bottom, capped(kit.marimbaUpDown), {
      chapter: scene,
      force,
    }),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 45" }, scratch45Sounds);
