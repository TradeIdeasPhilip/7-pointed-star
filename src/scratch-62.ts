import { only, positiveModulo, sum } from "phil-lib/misc";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump } from "./quick-and-dirty-support";
import { allEqual } from "./utility";
import { philDebug } from "phil-lib/misc";

// Note:  The original version of this looked different when I posted it.
// https://youtube.com/shorts/dwfPw0m-NY0?feature=share
// We did not have enough segments to display the first circle properly.
// I raised the frequency cutoff from 110 (which was arbitrarily chosen)
// to 344, the largest used in the 3 steps used in this video.
// Now the circle looks like a circle.

function termsInOrder() {
  const timeInMs = 0;
  const circuits = dump({ className: LazyStarCircuit, assertMin: 1 });
  allEqual(circuits.map((circuit) => only(circuit.circuitSchedule.schedule).value));
  const terms = circuits[0].fourierTermsAt(timeInMs);
  if (typeof terms == "string") {
    // A string is the reason there are no terms.
    throw new Error(terms);
  }
  const totalAmplitude = sum(terms.map(({ amplitude }) => amplitude));
  const ranked = terms
    .map((term, rank) => ({
      rank,
      share: term.amplitude / totalAmplitude,
      ...term,
    }))
    .reverse();
  const top: typeof ranked = [];
  const bottom: typeof ranked = [];
  ranked.forEach((term) => {
    const mod = positiveModulo(term.frequency, 3);
    if (mod == 1) {
      top.push(term);
    } else if (mod == 2) {
      bottom.push(term);
    }
  });
  return { top, bottom };
}
philDebug.scratch62 = { termsInOrder };
