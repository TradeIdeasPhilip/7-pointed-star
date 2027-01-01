import { only, positiveModulo, sum } from "phil-lib/misc";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump } from "./quick-and-dirty-support";
import { allEqual } from "./utility";
import { philDebug } from "phil-lib/misc";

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
