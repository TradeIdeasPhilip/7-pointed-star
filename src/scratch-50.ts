import { philDebug } from "canvas-recorder-lib/src/utility";
import { coloredSource } from "./colored-fourier";
import { LazyStarCircuit, parseLazyCircuit7 } from "./lazy-star-circuit";
import { find8 } from "./eight-pack";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { root } from "./console-support";
import { ease, parseTermGroups, Showable } from "canvas-recorder-lib";
import { allEqual } from "./utility";
import { starPath } from "./warped-path";
import { makeLinear } from "phil-lib/misc";
import {
  auto,
  capped,
  following,
  fourierSounds,
  kit,
  onTurns,
  sample,
  SAMPLES,
  soundButtons,
} from "./fourier-sounds";

function lazyTerms(text: string) {
  const parsed = parseLazyCircuit7(text);
  if (typeof parsed == "string") throw new Error(parsed);
  return coloredSource(parsed.circuit).terms;
}

function possible(circuit: string[]) {
  return circuit.flatMap((circuit, index) => {
    const terms = lazyTerms(circuit);
    if (Math.abs(terms[0].frequency) == 1) {
      return [{ circuit, index, terms: terms.slice(0, 10) }];
    } else {
      return [];
    }
  });
}

const noCircle = [
  "0,2,4,0,3,6,2,5,1,4,6,1,3,5,0",
  "0,2,4,0,3,6,4,1,6,2,5,1,3,5,0",
  "0,2,4,0,3,6,1,4,6,2,5,1,3,5,0",
  "0,2,4,0,3,6,1,3,5,1,4,6,2,5,0",
  "0,2,4,0,3,6,1,3,5,2,6,4,1,5,0",
  "0,2,4,0,3,1,4,6,3,5,1,6,2,5,0",
  "0,2,4,0,3,1,5,3,6,4,1,6,2,5,0",
  "0,2,4,0,3,5,1,6,3,1,4,6,2,5,0",
  "0,2,4,0,3,5,1,3,6,1,4,6,2,5,0",
  "0,2,4,0,5,1,4,6,2,5,3,6,1,3,0",
  "0,2,4,0,5,1,3,5,2,6,4,1,6,3,0",
  "0,2,4,0,5,1,3,5,2,6,1,4,6,3,0",
  "0,2,4,0,5,3,1,4,6,1,5,2,6,3,0",
  "0,2,4,0,5,2,6,4,1,5,3,6,1,3,0",
  "0,2,4,0,5,2,6,3,1,4,6,1,5,3,0",
  "0,2,4,6,1,3,0,4,1,5,2,6,3,5,0",
  "0,2,4,6,3,1,4,0,5,1,6,2,5,3,0",
  "0,2,4,6,3,5,0,4,1,5,2,6,1,3,0",
  "0,2,4,6,3,5,2,6,1,5,0,4,1,3,0",
  "0,2,4,1,6,3,5,0,4,6,2,5,1,3,0",
  "0,2,4,1,3,5,2,6,4,0,5,1,6,3,0",
  "0,2,4,1,3,5,2,6,1,5,0,4,6,3,0",
  "0,2,6,4,0,5,1,6,3,1,4,2,5,3,0",

  "0,2,6,1,5,0,4,6,3,5,2,4,1,3,0", // And 7 way rotational symmetry
  "0,2,5,0,3,5,1,3,6,1,4,6,2,4,0", // And 7 way rotational symmetry
];

const noFatStar = [
  "0,1,2,3,0,4,1,5,2,6,3,4,5,6,0",
  "0,1,2,3,0,4,3,6,2,5,4,1,5,6,0",
  "0,1,2,3,0,4,5,2,6,3,4,1,5,6,0",
  "0,1,2,3,0,6,3,4,5,6,2,5,1,4,0",
  "0,1,2,3,4,0,3,6,2,5,1,4,5,6,0",
  "0,1,2,3,6,5,2,6,0,3,4,1,5,4,0",
  "0,1,2,3,6,5,1,4,3,0,6,2,5,4,0",
  "0,1,2,3,6,0,3,4,5,6,2,5,1,4,0",
  "0,1,2,3,6,2,5,4,3,0,6,5,1,4,0",
  "0,1,2,3,6,2,5,6,0,3,4,5,1,4,0",
  "0,1,2,5,4,1,5,6,3,0,6,2,3,4,0",
  "0,1,2,5,6,0,4,5,1,4,3,6,2,3,0",
  "0,1,2,5,6,2,3,4,1,5,4,0,6,3,0",
  "0,1,2,5,1,4,5,6,3,2,6,0,4,3,0",
  "0,1,2,5,1,4,5,6,3,4,0,6,2,3,0",
  "0,1,2,5,1,4,5,6,2,3,0,6,3,4,0",
  "0,1,2,5,1,4,5,6,2,3,6,0,3,4,0",
  "0,1,2,6,3,2,5,4,1,5,6,0,4,3,0",
  "0,1,2,6,0,4,5,2,3,4,1,5,6,3,0",
  "0,1,2,6,0,4,5,6,3,2,5,1,4,3,0",
  "0,1,4,3,0,6,3,2,6,5,2,1,5,4,0",
  "0,1,4,3,0,6,3,2,6,5,1,2,5,4,0",
  "0,1,4,3,0,6,2,3,6,5,2,1,5,4,0",
  "0,1,4,3,0,6,2,3,6,5,1,2,5,4,0",
  "0,1,4,3,6,5,2,1,5,4,0,6,2,3,0",
  "0,1,4,3,6,5,1,2,5,4,0,6,2,3,0",
  "0,1,4,3,6,5,1,2,6,0,4,5,2,3,0",
  "0,1,4,3,6,0,4,5,1,2,5,6,2,3,0",
  "0,1,4,5,1,2,5,6,2,3,6,0,3,4,0",
  "0,1,5,6,3,4,1,2,6,0,4,5,2,3,0",
];

const noThinStar = [
  "0,1,2,0,5,3,1,6,4,2,3,4,5,6,0",
  "0,1,2,0,5,3,2,4,3,1,6,4,5,6,0",
  "0,1,2,0,5,3,4,2,3,1,6,4,5,6,0",
  "0,1,2,0,5,3,4,5,6,4,2,3,1,6,0",
  "0,1,2,0,5,3,4,5,6,1,3,2,4,6,0",
  "0,1,2,0,5,4,2,3,5,6,4,3,1,6,0",
  "0,1,2,0,5,4,6,5,3,2,4,3,1,6,0",
  "0,1,2,0,5,6,4,3,5,4,2,3,1,6,0",
  "0,1,2,0,5,6,4,5,3,4,2,3,1,6,0",
  "0,1,2,0,6,4,2,3,1,6,5,3,4,5,0",
  "0,1,2,0,6,4,5,6,1,3,2,4,3,5,0",
  "0,1,2,0,6,4,5,6,1,3,4,2,3,5,0",
  "0,1,2,0,6,5,4,2,3,4,6,1,3,5,0",
  "0,1,2,0,6,1,3,2,4,6,5,3,4,5,0",
  "0,1,2,0,6,1,3,5,4,2,3,4,6,5,0",
  "0,1,2,3,4,5,0,2,4,6,1,3,5,6,0",
  "0,1,2,3,5,4,2,0,6,4,3,1,6,5,0",
  "0,1,2,3,5,6,0,2,4,6,1,3,4,5,0",
  "0,1,2,3,5,6,1,3,4,6,0,2,4,5,0",
  "0,1,2,4,3,5,6,0,2,3,1,6,4,5,0",
  "0,1,2,4,5,6,1,3,2,0,6,4,3,5,0",
  "0,1,2,4,5,6,1,3,4,6,0,2,3,5,0",
  "0,1,3,2,0,6,4,3,5,4,2,1,6,5,0",
  "0,1,3,2,0,6,4,3,5,6,1,2,4,5,0",
  "0,1,3,2,0,6,4,5,3,4,2,1,6,5,0",
  "0,1,3,2,0,6,1,2,4,3,5,4,6,5,0",
  "0,1,3,2,4,3,5,4,6,5,0,6,1,2,0",
  "0,1,3,2,4,3,5,4,6,0,5,6,1,2,0",
  "0,1,3,2,4,3,5,6,4,5,0,6,1,2,0",
  "0,1,3,2,4,5,3,4,6,0,5,6,1,2,0",
  "0,1,3,4,6,0,2,3,5,6,1,2,4,5,0",
  "0,1,6,0,5,6,4,5,3,4,2,3,1,2,0",
];

const all = [...noCircle, ...noFatStar, ...noThinStar];

function findBig1() {
  return possible(noThinStar);
}

function findSmallestSecondTerm() {
  return all
    .flatMap((circuit) => {
      const terms = lazyTerms(circuit);
      const strengthOfSecond = terms[1].amplitude / terms[0].amplitude;
      return [{ circuit, strengthOfSecond, terms: terms.slice(0, 10) }];
    })
    .sort((a, b) => a.strengthOfSecond - b.strengthOfSecond);
}

function setColors() {
  // const stars =dump({ className: LazyStarCircuit, assertMin: 8, assertMax: 8 });
  const stars = find8();
  const toCommit = new ToCommit();
  stars.forEach(({ component, when }) => {
    const fillColor =
      when[1] == "start" ? "rgb(100% 100% 0% / 33%)" : "transparent";
    const fatStarColor = when[1] == "start" ? myRainbow.myBlue : myRainbow.cyan;
    toCommit.add(component.thinStarColorSchedule, "transparent");
    toCommit.add(component.fillColorSchedule, fillColor);
    toCommit.add(component.fatStarColorSchedule, fatStarColor);
    // Move this off screen.
    toCommit.add(component.referenceRectSchedule, {
      x: 20,
      y: 20,
      height: 1,
      width: 1,
    });
  });
  toCommit.commit();
}

function setSchedule() {
  const duration = root().duration;
  const starComponents = dump({
    className: LazyStarCircuit,
    assertMin: 8,
    assertMax: 8,
  });
  const maxStep = allEqual(
    starComponents.map(
      (component) =>
        parseTermGroups(component.termGroupsSchedule.at(0)).groups.length,
    ),
  );
  const pauseBefore = [0];
  pauseBefore[maxStep - 4] = 0.9;
  const stepSchedule = fitSchedule({ endTime: duration, maxStep, pauseBefore });
  const toCommit = new ToCommit();
  starComponents.forEach((component) => {
    toCommit.add(component.stepSchedule, stepSchedule);
  });
  {
    // The highest amplitude term in this group has more than 50% of the total amplitude.
    // I manually moved that term to the end.
    // I zoom way in until right before we add that one big term.
    const relevant = stepSchedule.filter(
      (keyframe) => keyframe.value == maxStep - 4,
    );
    if (relevant.length != 2) {
      console.error({ relevant, stepSchedule });
      throw new Error("wtf");
    }
    const totalStart = relevant[0].time;
    const totalEnd = relevant[1].time;
    const totalDuration = totalEnd - totalStart;
    const eachDuration = totalDuration / 2;
    const getStartTime = makeLinear(
      0,
      totalStart,
      starComponents.length - 1,
      totalEnd - eachDuration,
    );
    starComponents.forEach((component, index) => {
      const startTime = getStartTime(index);
      const endTime = startTime + eachDuration;
      toCommit.add(component.zoomSchedule, [
        { time: startTime, value: 4.5, easeAfter: ease },
        { time: endTime, value: 1 },
      ]);
    });
  }
  toCommit.commit();
}

philDebug.scratch50 = {
  findBig1,
  findSmallestSecondTerm,
  setColors,
  setSchedule,
};

// Copied from scratch-41.ts with small modifications.
// capped() is a simple way of dealing with all of the high frequency low amplitude terms.
// The newer options are interesting, but mostly I like capped() the best.
async function scratch50Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const circuits = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 8,
    assertMax: 8,
  });
  const runsLast = circuits[0];
  const runsFirst = circuits.at(-1)!;
  lines.push(
    await fourierSounds(
      runsLast,
      capped(auto(onTurns(sample(SAMPLES.triangle)))),
      {
        chapter: scene,
        force,
        offsetMs: -250,
        //residue: following(sample(SAMPLES.triangle)),
      },
    ),
  );
  lines.push(
    await fourierSounds(
      runsFirst,
      capped(auto(onTurns(sample(SAMPLES.bassDrum)))),
      {
        chapter: scene,
        force,
        //  residue: following(sample(SAMPLES.bassDrum)),
      },
    ),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 50" }, scratch50Sounds);
