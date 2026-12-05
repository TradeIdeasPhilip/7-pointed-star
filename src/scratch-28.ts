import { zip } from "phil-lib/misc";
import { saveOutsideChanges } from "./console-support";
import { dump } from "./delayed-start-each";
import { StarCircuit } from "./star-circuit";

/*
3 circuits, Same start:
  Group 2:  score 58%, 33 shared steps, Step 0 to 39.
    Shared frequencies:  4, 2, -1, -8, 5, 7, -6, 8, -4, 3, -7, 1, -9, -3, 6, -5, 9, -11, 10, -10, 11, -2, -13, 12, -14, 15, 14, -15, 13, -12, 25, -24, -16
    #469924 forward, 87% in sync
      Circuit:  0 1 2 0 3 6 5 0 6 1 4 6 2 5 3 4 2 3 1 5 4 0
      Term Groups:  2, 6, 0, 5, 11, 10, 21, 4, 3, 1, 20, 15, 14, 9, 7, 8, 18, 16, 17, 12, 13, 19, 25, 24, 29, 30, 28, 23, 22, 26, 27, 32, 31, , , 33-39, 40-99, 100-299, 300-1023
    #4128017 forward, 86% in sync
      Circuit:  0 1 3 2 4 1 6 0 2 1 5 2 6 3 5 4 6 5 0 3 4 0
      Term Groups:  0, 1, 2, 8, 4, 6, 9, 10, 15, 17, 3, 7, 16, 21, 5, 11, 22, 12, 13, 18, 14, 19, 20, 27, 25, 23, 26, 24, 29, 31, 30, 32, 28, , , 33-39, 40-99, 100-299, 300-1023
    #797317 forward, 86% in sync
      Circuit:  0 1 2 0 4 3 5 4 6 3 0 5 6 1 3 2 4 1 5 2 6 0
      Term Groups:  1, 0, 8, 6, 4, 9, 2, 14, 13, 15, 11, 12, 7, 5, 26, 18, 3, 19, 16, 17, 23, 10, 20, 21, 22, 25, 24, 31, 28, 29, 30, 27, 32, , , 33-39, 40-99, 100-299, 300-1022
*/

type Instructions = { notes?: string; circuit: string; termGroups: string };

/**
 * This came from /scripts/fourier-analysis.ts.
 * This time I copied the data by hand.
 * If we decide to do this again, we can change fourier-analysis.ts. to output json.
 *
 * This file is the master for the circuit, term groups, and step properties.
 * Any changes made in the GUI are subject to being overwritten.
 */
const circuits: readonly Instructions[] = [
  {
    notes: "#469924 forward",
    circuit: "0 1 2 0 3 6 5 0 6 1 4 6 2 5 3 4 2 3 1 5 4 0",
    termGroups:
      "2, 6, 0, 5, 11, 10, 21, 4, 3, 1, 20, 15, 14, 9, 7, 8, 18, 16, 17, 12, 13, 19, 25, 24, 29, 30, 28, 23, 22, 26, 27, 32, 31, , , 33-39, 40-99, 100-299, 300-1023",
  },
  {
    notes: "#4128017 forward",
    circuit: "0 1 2 0 3 6 5 0 6 1 4 6 2 5 3 4 2 3 1 5 4 0",
    termGroups:
      "2, 6, 0, 5, 11, 10, 21, 4, 3, 1, 20, 15, 14, 9, 7, 8, 18, 16, 17, 12, 13, 19, 25, 24, 29, 30, 28, 23, 22, 26, 27, 32, 31, , , 33-39, 40-99, 100-299, 300-1023",
  },
  {
    notes: "#797317 forward",
    circuit: "0 1 2 0 4 3 5 4 6 3 0 5 6 1 3 2 4 1 5 2 6 0",
    termGroups:
      "1, 0, 8, 6, 4, 9, 2, 14, 13, 15, 11, 12, 7, 5, 26, 18, 3, 19, 16, 17, 23, 10, 20, 21, 22, 25, 24, 31, 28, 29, 30, 27, 32, , , 33-39, 40-99, 100-299, 300-1022",
  },
];

function scratch28() {
  const components = dump({
    className: StarCircuit,
    assertMin: circuits.length,
    assertMax: circuits.length,
  });
  zip(circuits, components).forEach(
    ([{ circuit, termGroups }, starCircuit]) => {
      starCircuit.circuitSchedule.set(circuit);
      starCircuit.termGroupsSchedule.set(termGroups);
      // TODO Schedule
      // Try to get all of them rotating *in phase*.
      // Each term might start at a different phase.
      // We can counteract that by starting one component a little sooner than another.
      // That's done on a term by term basis.
      // We should be able to overlap a lot, worst case 50% but the higher the frequency the lower the worst case will become.
      // Start by asking for the full list of Fourier terms to get access to the frequencies and phases.
      // Presumably we'll need at least one more pass through the loop to give an optimized schedule for each.
    },
  );
  saveOutsideChanges();
}
