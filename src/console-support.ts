/**
 * Help for commands typed on the console, like `philDebug.eightPack.setSteps()`:
 * what's chosen in the Edit list, and a way to save what they change.
 *
 * Buttons don't need this.  A panel saves through its own `EditorPanelAPI`.  See `script-panel.ts`.
 * @module
 */

import { type Showable } from "canvas-recorder-lib";
import { philDebug } from "canvas-recorder-lib/src/utility";

/**
 * The Visual Editor's root:  what's chosen in the Edit list.
 * @throws If the Visual Editor isn't open.
 */
export function root(): Showable {
  const result: Showable | undefined = philDebug.VisualEditor?.rootComponent;
  if (!result) {
    throw new Error("Open the Visual Editor first.");
  }
  return result;
}

// MARK: Saving

/**
 * Tell the Visual Editor that something outside it, like a console command, changed some fields.
 * It saves them, to IndexedDB and to the synced files in `properties/`, redraws, and rebuilds its tables.
 * The selection stays where it was.
 *
 * Only values:  a command that adds or removes components needs `philDebug.VisualEditor.refreshGUI("structure")`.
 * Since library 0.8.4 this is `philDebug.VisualEditor.refreshGUI()`.  It used to borrow an invisible panel on each scene.
 * @returns false when the Visual Editor isn't open, so nothing was saved.
 */
export function saveOutsideChanges(): boolean {
  const visualEditor = philDebug.VisualEditor;
  if (!visualEditor?.rootComponent) {
    return false;
  }
  visualEditor.refreshGUI("properties");
  return true;
}
