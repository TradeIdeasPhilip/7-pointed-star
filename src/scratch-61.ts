import { Showable } from "canvas-recorder-lib";
import { capped, fourierSounds, kit, soundButtons } from "./fourier-sounds";
import { LazyStarCircuit, parseLazyCircuit7 } from "./lazy-star-circuit";
import { dump, ToCommit } from "./quick-and-dirty-support";
import { positiveModulo } from "phil-lib/misc";
import { philDebug } from "canvas-recorder-lib/src/utility";

// Copied heavily from 53 in the Visual Editor

function scratch61() {
  const circuits = dump({
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  const toCommit = new ToCommit();
  function rotateCircuit(original: string, by: number) {
    const parsed = parseLazyCircuit7(original);
    if (typeof parsed === "string") {
      console.error({ original, parsed, by });
      throw new Error("wtf");
    }
    const inOrder = parsed.circuit;
    return inOrder
      .map((node) => {
        return positiveModulo(node + by, 7);
      })
      .join(",");
  }
  toCommit.add(
    circuits[1].circuitSchedule,
    rotateCircuit("0,1,2,5,1,4,5,6,3,2,6,0,4,3,0", 2),
  );
  toCommit.add(
    circuits[2].circuitSchedule,
    rotateCircuit("0,1,4,3,0,6,3,2,6,5,2,1,5,4,0", 1),
  );
  toCommit.commit();
}
philDebug.scratch61 = scratch61;

async function scratch61Sounds(scene: Showable, force: boolean) {
  const lines: string[] = [];
  const circuits = dump({
    from: scene,
    className: LazyStarCircuit,
    assertMin: 3,
    assertMax: 3,
  });
  lines.push(
    await fourierSounds(circuits[0], kit.whoosh, {
      chapter: scene,
      force,
      name: "top",
    }),
  );
  lines.push(
    await fourierSounds(circuits[1], capped(kit.bells), {
      chapter: scene,
      force,
      name: "middle",
    }),
  );
  lines.push(
    await fourierSounds(circuits[2], capped(kit.percussion), {
      chapter: scene,
      force,
      name: "bottom",
    }),
  );
  return lines;
}
soundButtons({ video: "shorts", chapter: "Scratch 61" }, scratch61Sounds);
