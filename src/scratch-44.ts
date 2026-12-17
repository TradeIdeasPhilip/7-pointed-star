import { interpolateColor, Showable, TimedKeyframe } from "canvas-recorder-lib";
import { dump, fitSchedule, ToCommit } from "./quick-and-dirty-support";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { fourierSounds, kit, soundButtons, sprinkle } from "./fourier-sounds";
import { root } from "./console-support";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { philDebug } from "canvas-recorder-lib/src/utility";
import { allEqual } from "./utility";
import { groupCount } from "./fourier-panel";

// Copied from scratch-42.ts

// I did most of the work on this slide by hand.
// I picked some symmetries at the console with statements like
//    temp2 = temp1.map((x,rank) => ({...x,rank}))
//    console.table(temp2.filter(x => (x.frequency+1)%5 == 0).slice(0, 10))
// I massaged the term groups by hand.

function scratch44() {
  const scene = root();
  const components = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 1,
  });
  const duration = scene.duration;
  if (duration <= 0) {
    throw new Error("wtf");
  }
  const toCommit = new ToCommit();
  function setColors() {
    const keyframeDuration = 3500/3;
    components.forEach((component, componentIndex, array) => {
      const phaseOffset = componentIndex / array.length;
      const strokeColors: TimedKeyframe<string>[] = [];
      const fillColors: TimedKeyframe<string>[] = [];
      /**
       * Initially 0 or less.
       */
      let time = -phaseOffset * keyframeDuration * myRainbow.length;
      let colorIndex = 0;
      do {
        strokeColors.push({ time, value: myRainbow[colorIndex] });
        fillColors.push({
          time,
          value: interpolateColor(1 / 3, "transparent", myRainbow[colorIndex]),
        });
        colorIndex = (colorIndex + 1) % myRainbow.length;
        time += keyframeDuration;
      } while (time <= duration);
      toCommit.add(component.thinStarColorSchedule, strokeColors);
      toCommit.add(component.fillColorSchedule, fillColors);
    });
  }
  function setTimes() {
    const maxStep = allEqual(
      components.map((component) => groupCount(component)),
    );
    const times: readonly Readonly<TimedKeyframe<number>> [] = fitSchedule({ endTime: duration, maxStep });
    components.forEach((component) => {
      toCommit.add(component.stepSchedule, times);
    });
  }
  setColors();
  setTimes();
  toCommit.commit();
}
philDebug.scratch44 = scratch44;

async function scratch44Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const [top, bottom] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
  });
  lines.push(
    await fourierSounds(bottom, kit.glockenspielUpDown, {
      chapter: scene,
      force,
      // The terms under settings.minShare, the whole last step (114-1023), were silent.
      // Now they're a few slow voices on the same instrument.  noiseBins() sounded like static.
      residue: sprinkle(kit.glockenspielUpDown),
    }),
  );
  lines.push(
    await fourierSounds(top, kit.marimbaUpDown, {
      chapter: scene,
      force,
      residue: sprinkle(kit.marimbaUpDown),
    }),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 44" }, scratch44Sounds);
