import { interpolateColor, Showable, TimedKeyframe } from "canvas-recorder-lib";
import { dump, ToCommit } from "./quick-and-dirty-support";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { fourierSounds, kit, soundButtons } from "./fourier-sounds";
import { root } from "./console-support";
import { myRainbow } from "canvas-recorder-lib/src/glib/my-rainbow";
import { philDebug } from "canvas-recorder-lib/src/utility";

// I did most of the work on this slide by hand.
// I picked some symmetries at the console with statements like 
//    console.table(temp2.filter(x => (x.frequency+1)%5 == 0).slice(0, 10))
// I massaged the term groups by hand.
// I used the Rescheduler with its default settings.

function scratch42() {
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
  const keyframeDuration = 3500;
  const toCommit = new ToCommit();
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
  toCommit.commit();
}
philDebug.scratch42 = scratch42;

async function scratch42Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const [top, bottom] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 2,
    assertMax: 2,
  });
  lines.push(
    await fourierSounds(bottom, kit.drums, {
      chapter: scene,
      force,
    }),
  );
  lines.push(
    await fourierSounds(top, kit.glockenspielUpDown, {
      chapter: scene,
      force,
    }),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 42" }, scratch42Sounds);
