import { useEffect, useState } from "preact/hooks";

export const SCREENS = ["menu", "songs", "library", "about"] as const;
export type Screen = (typeof SCREENS)[number];

/** What the browser remembers of each step. It holds nothing about a song, and neither does the address (F-5). */
type Step = { screen: Screen; depth: number };
const MENU: Step = { screen: "menu", depth: 0 };

const stepOf = (state: unknown): Step => {
  const { screen, depth } = (state ?? {}) as Partial<Step>;
  return screen && SCREENS.includes(screen) && typeof depth === "number" ? { screen, depth } : MENU;
};

/** The screen that is shown. The back button of the browser goes through the screens as well. */
export function useScreens() {
  const [step, setStep] = useState(MENU);
  useEffect(() => {
    history.replaceState(MENU, ""); // The game always begins with the main menu
    const onMove = ({ state }: PopStateEvent) => setStep(stepOf(state));
    addEventListener("popstate", onMove);
    return () => removeEventListener("popstate", onMove);
  }, []);
  return {
    screen: step.screen,
    open(screen: Screen) {
      const next = { screen, depth: step.depth + 1 };
      history.pushState(next, "");
      setStep(next);
    },
    back() {
      if (step.depth > 0) history.back();
    },
  };
}
