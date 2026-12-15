/**
 * Fourier sources converted by hand from SVG drawings.
 *
 * "Blank Stare" is `face.html`, as one PathShape.  Each SVG element is one piece, in the order they're listed.
 * The library's Fourier component closes the gaps between the pieces with straight lines.  Tunneled Path hides them.
 *
 * "Hilbert 1 wide" to "Hilbert 6 wide" and "Peano 1 wide" to "Peano 3 wide" are Wikipedia's space filling curves, from `space-filling-curves.ts`.
 * Each is stretched from a square to 16 × 9, to fill the landscape video.
 *
 * Import this before constructing a FourierComponent or a Tunneled Path:  their Source fields read the choices then.
 * @module
 */

import { FourierComponent } from "canvas-recorder-lib";
import { LCommand, PathShape } from "canvas-recorder-lib/src/glib/path-shape";
import { HILBERT_CURVES, PEANO_CURVES } from "./space-filling-curves.ts";
import { ALLURING_SQUARE, ALLURING_TALL } from "./alluring.ts";

// MARK: Blank Stare

{
  const pieces = new Array<PathShape>();
  // Head Outline
  pieces.push(PathShape.ellipse({ cx: 100, cy: 100, rx: 60, ry: 75 }));
  // Left Eye (Wide blank circle)
  pieces.push(PathShape.ellipse({ cx: 80, cy: 85, r: 6 }));
  pieces.push(PathShape.ellipse({ cx: 80, cy: 85, r: 1 }));
  // Right Eye (Wide blank circle)
  pieces.push(PathShape.ellipse({ cx: 120, cy: 85, r: 6 }));
  pieces.push(PathShape.ellipse({ cx: 120, cy: 85, r: 1 }));
  // Flat Nose Line
  pieces.push(PathShape.fromRawString("M 100 95 L 98 115 L 102 115"));
  // Flat Neutral Mouth
  pieces.push(new PathShape([new LCommand(88, 135, 112, 135)]));
  // Blank stare
  const blankStare = new PathShape(
    pieces.flatMap((pathShape) => pathShape.commands),
  );
  FourierComponent.sources.set("Blank Stare", { path: blankStare });
}

// MARK: Alluring

FourierComponent.sources.set("Alluring Tall", { path: ALLURING_TALL})
FourierComponent.sources.set("Alluring Square", { path: ALLURING_SQUARE })

// MARK: Space filling curves

{
  /**
   * From a square to 16 × 9, so a Dest Rect of the whole landscape screen fills it.
   * The position doesn't matter:  the frequency 0 term is left out, so the curve is centered on its samples.
   */
  const wide = new DOMMatrix().scaleSelf(16 / 9, 1);
  /**
   * Tunneled sampling starts every command with a sample, so every corner is exact, if there are enough samples to go around.
   * One for each command, plus one for the tunnel that closes the loop, rounded up to a power of 2.
   * Hilbert 6, with 3,277 commands, gets 4096.  The rest fit in the default, 1024.
   */
  function registerWide(name: string, d: string) {
    const path = PathShape.fromRawString(d).transform(wide);
    const sampleCount = Math.max(
      1024,
      2 ** Math.ceil(Math.log2(path.commands.length + 1)),
    );
    FourierComponent.sources.set(`${name} wide`, { path, sampleCount });
  }
  // Numbered by order:  Hilbert 1 is 2 × 2 cells, Peano 1 is 3 × 3.  "Will It Fourier" called Hilbert 1 "First Order", and Peano 1 "Peano Curve #0".
  HILBERT_CURVES.forEach((d, index) => registerWide(`Hilbert ${index + 1}`, d));
  PEANO_CURVES.forEach((d, index) => registerWide(`Peano ${index + 1}`, d));
}
