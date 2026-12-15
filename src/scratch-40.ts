import { Showable } from "canvas-recorder-lib";
import { dump } from "./quick-and-dirty-support";
import { LazyStarCircuit } from "./lazy-star-circuit";
import { fourierSounds, kit, soundButtons } from "./fourier-sounds";

async function scratch40Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const [circuit] = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 1,
    assertMax: 1,
  });
  lines.push(
    await fourierSounds(circuit, kit.drums, {
      chapter: scene,
      force,
    }),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 40" }, scratch40Sounds);
