/**
 * Everything the videos set up when they load:  components, Fourier sources and console commands.
 * Like `main.C` in a C++ project, the one place that wires the project together.
 *
 * Each file registers itself when it's imported, so this file is only imports.
 * Both videos import it, so the Visual Editor can insert or paste any component into either one,
 * the Source fields offer every path, and the console commands work in both.
 * Add each new component, source or console command here.
 * @module
 */

// MARK: Components

import "./tunneled-fourier.ts";
import "./tunneled-path.ts";
import "./circuit-grid.ts";
import "./colorful-star.ts";
import "./fourier-night-sky.ts";
import "./freaky-dots.ts";
import "./lazy-star-circuit.ts";
import "./night-sky.ts";
import "./puzzle-pieces.ts";
import "./radial-warps.ts";
import "./rounded-star.ts";
import "./star-circuit.ts";
import "./tessellating-triangles.ts";
import "./test-pattern.ts";
import "./text-warps.ts";
import "./twisted-path.ts";
import "./vertex-pairings.ts";
import "./warped-path.ts";
import "./wheel.ts";
import "./text-list-morph.ts";
import "./text-list-morph-27.ts";
import "./text-list-morph-29.ts";

// MARK: Fourier sources

// Read by each FourierComponent and Tunneled Path when it's made, so they're registered when the videos load.
import "./star-sources.ts";
import "./svg-sources.ts";

// MARK: Console commands

// philDebug.*, for whatever is chosen in the Edit list, in either video.
import "./delayed-start-each.ts";
import "./eight-pack.ts";
import "./four-plus-four.ts";
import "./scratch-27.ts";
import "./scratch-28.ts";
import "./scratch-30.ts";
import "./scratch-33.ts";
import "./scratch-38.ts";
import "./scratch-39.ts";
import "./scratch-40.ts";
import "./scratch-41.ts";
import "./scratch-42.ts";
import "./scratch-43.ts";
import "./scratch-44.ts";
import "./scratch-45.ts";
import "./scratch-46.ts";
import "./scratch-47.ts";
import "./scratch-48.ts";
import "./scratch-49.ts";
import "./scratch-50.ts";
import "./scratch-51.ts";
import "./scratch-52.ts";
import "./scratch-53.ts";
import "./scratch-54.ts";
import "./scratch-55.ts";
import "./scratch-56.ts";
import "./scratch-57.ts";
import "./scratch-58.ts";
import "./scratch-59.ts";
import "./scratch-60.ts";
import "./scratch-61.ts";
import "./scratch-62.ts";
import "./scratch-63.ts";
import "./scratch-66.ts";
import "./temp-console.ts";

// MARK: Quick and dirty

// Last, so its scripts can use everything above.  Runs on every reload.
import "./quick-and-dirty.ts";
