import { philDebug } from "canvas-recorder-lib/src/utility";
import { groupCount } from "./fourier-panel";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { zipper } from "canvas-recorder-lib/src/zipper";
import { Showable } from "canvas-recorder-lib";
import { fourierSounds, kit, soundButtons } from "./fourier-sounds";
import { StarCircuit } from "./star-circuit";

function scratch39() {
  const starCircuits = dump({
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  const steps = starCircuits.map((circuit) => groupCount(circuit));
  if (steps[0] != steps[1] * 2) {
    throw new Error(`steps[0]!= steps[1]*2 (steps=${JSON.stringify(steps)})`);
  }
  if (steps[0] != steps[2] * 3) {
    throw new Error(`steps[0]!= steps[2]*3 (steps=${JSON.stringify(steps)})`);
  }
  const needsPause: [number, number, number] = [0, 0, 0];
  const pauseBefore: number[][] = [[], [], []];
  const selfRun = 0.9;
  const selfPauseAfter = 0.1;
  const totalStepTime = selfRun + selfPauseAfter;
  for (let index = 0; index < steps[0]; index++) {
    {
      pauseBefore[0].push(needsPause[0]);
      needsPause[0] = selfPauseAfter;
      needsPause[1] += totalStepTime;
      needsPause[2] += totalStepTime;
    }
    if (index % 2 == 1) {
      pauseBefore[1].push(needsPause[1]);
      needsPause[0] += totalStepTime;
      needsPause[1] = selfPauseAfter;
      needsPause[2] += totalStepTime;
    }
    if (index % 3 == 2) {
      pauseBefore[2].push(needsPause[2]);
      needsPause[0] += totalStepTime;
      needsPause[1] += totalStepTime;
      needsPause[2] = selfPauseAfter;
    }
  }
  const toCommit = new ToCommit;
  zipper([pauseBefore, steps, starCircuits]).forEach(([pauses, maxStep, component], index) => {
    if (pauses.length != maxStep) {
      throw new Error("wtf");
    }
    const startTime=0;
    const endTime = 60_000;
    const schedule = fitSchedule({startTime,endTime,maxStep,defaultShowTime:selfRun, pauseBefore:pauses, pauseAfterLast: needsPause[index]})
    toCommit.add(component.stepSchedule, schedule)
  });
  toCommit.commit();
}
philDebug.scratch39 = scratch39;

async function scratch39Sounds(scene: Showable, force: boolean) {
    /** Name, instrument, and where a new clip goes:  Top's woodblock 250 ms early, so the louder sounds don't cover it. */
    const instruments = [
      ["Top Fourier", kit.whoosh, 0],
      ["Middle Fourier", kit.glide, 0],
      ["Bottom Fourier", kit.drums, 0],
    ] as const;
    const lines: string[] = [];
    for (const [name, instrument, offsetMs] of instruments) {
      const [circuit] = dump({
        from: scene,
        name,
        className: StarCircuit,
        assertMin: 1,
        assertMax: 1,
      });
      lines.push(
        await fourierSounds(circuit, instrument, {
          chapter: scene,
          force,
          offsetMs,
        }),
      );
    }
    return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 39" }, scratch39Sounds);