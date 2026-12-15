import { Showable } from "canvas-recorder-lib";
import { dump } from "./quick-and-dirty-support";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { fourierSounds, kit, soundButtons } from "./fourier-sounds";

async function scratch41Sounds(scene: Showable, force: boolean) {  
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
    await fourierSounds(runsLast, kit.drums, {
      chapter: scene,
      force,
    }),
  );
  lines.push(
    await fourierSounds(runsFirst, kit.woodblock, {
      chapter: scene,
      force,
    }),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 41" }, scratch41Sounds);
