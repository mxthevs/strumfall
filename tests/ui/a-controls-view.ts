import { assignmentOf, STANDARD_CONTROLS } from "../../src/settings/controls";
import type { ControlsView } from "../../src/ui/controls-panel";

/** The defaults, with nothing connected and nothing pressed. */
export const aControlsView = (change: Partial<ControlsView> = {}): ControlsView => {
  return {
    padKind: "guitar",
    guitar: { text: "No guitar is connected.", canChoose: false, choose() {} },
    assignments: {
      keyboard: assignmentOf(STANDARD_CONTROLS, "keyboard", false),
      pad: assignmentOf(STANDARD_CONTROLS, "guitar", false),
    },
    keyNames: {},
    assigning: null,
    isDown: () => false,
    isMissing: () => false,
    ...change,
  };
};
