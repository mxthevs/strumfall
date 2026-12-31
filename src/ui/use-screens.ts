import { useEffect, useState } from "preact/hooks";

/** Where each screen is found. The address never says anything about a song (SPEC-008, F-5). */
const ADDRESSES = { menu: "/", songs: "/songs", library: "/library", about: "/about" } as const;
export type Screen = keyof typeof ADDRESSES;
const SCREENS = Object.keys(ADDRESSES) as Screen[];

/** The browser remembers this with each screen. */
type Step = {
  screen: Screen;
  /** How many screens the player opened before this one. */
  depth: number;
  /** What to play in the chosen song. It has the address of the song list, because the address never names a song. */
  isChoosing: boolean;
};

function currentStep(): Step {
  const { depth, isChoosing } = (history.state ?? {}) as Partial<Step>;
  const screen = SCREENS.find((each) => ADDRESSES[each] === location.pathname) ?? "menu";
  return { screen, depth: typeof depth === "number" ? depth : 0, isChoosing: isChoosing === true };
}

/** The screen that is shown. It has its own address, and the back button of the browser goes through the screens. */
export function useScreens() {
  const [step, setStep] = useState(() => ({ ...currentStep(), isChoosing: false })); // A new page begins with the list
  useEffect(() => {
    const { screen, depth } = currentStep();
    history.replaceState({ depth }, "", ADDRESSES[screen]); // An unknown address becomes that of the main menu
    const onMove = () => setStep(currentStep());
    addEventListener("popstate", onMove);
    return () => removeEventListener("popstate", onMove);
  }, []);
  return {
    screen: step.screen,
    isChoosing: step.isChoosing,
    open(screen: Screen, isChoosing = false) {
      const depth = step.depth + 1;
      history.pushState({ depth, isChoosing }, "", ADDRESSES[screen]);
      setStep({ screen, depth, isChoosing });
    },
    back() {
      if (step.depth > 0) history.back();
      else if (step.screen !== "menu") {
        // The game was opened here, so what comes before is another page
        history.replaceState({ depth: 0 }, "", ADDRESSES.menu);
        setStep({ screen: "menu", depth: 0, isChoosing: false });
      }
    },
  };
}
