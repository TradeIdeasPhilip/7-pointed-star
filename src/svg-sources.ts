/**
 * Fourier sources converted by hand from SVG drawings.
 *
 * "Blank Stare" is `face.html`, as one PathShape.  Each SVG element is one piece, in the order they're listed.
 * The library's Fourier component closes the gaps between the pieces with straight lines.  Bridged Path hides them.
 *
 * Import this before constructing a FourierComponent or a Bridged Path:  their Source fields read the choices then.
 * @module
 */

import { FourierComponent } from "canvas-recorder-lib";
import { LCommand, PathShape } from "canvas-recorder-lib/src/glib/path-shape";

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
