import { useEffect, useState } from "preact/hooks";

/** Where each screen is found. The address never says anything about a song (SPEC-008, F-5). */
const ADDRESSES = { menu: "/", songs: "/songs", library: "/library", about: "/about" } as const;
export type Screen = keyof typeof ADDRESSES;
const SCREENS = Object.keys(ADDRESSES) as Screen[];

/** `depth` counts the screens that the player opened before this one, and the browser remembers it with each. */
type Step = { screen: Screen; depth: number };

function currentStep(): Step {
  const { depth } = (history.state ?? {}) as Partial<Step>;
  const screen = SCREENS.find((each) => ADDRESSES[each] === location.pathname) ?? "menu";
  return { screen, depth: typeof depth === "number" ? depth : 0 };
}

/** The screen that is shown. It has its own address, and the back button of the browser goes through the screens. */
export function useScreens() {
  const [step, setStep] = useState(currentStep);
  useEffect(() => {
    const { screen, depth } = currentStep();
    history.replaceState({ depth }, "", ADDRESSES[screen]); // An unknown address becomes that of the main menu
    const onMove = () => setStep(currentStep());
    addEventListener("popstate", onMove);
    return () => removeEventListener("popstate", onMove);
  }, []);
  return {
    screen: step.screen,
    open(screen: Screen) {
      const depth = step.depth + 1;
      history.pushState({ depth }, "", ADDRESSES[screen]);
      setStep({ screen, depth });
    },
    back() {
      if (step.depth > 0) history.back();
      else if (step.screen !== "menu") {
        // The game was opened here, so what comes before is another page
        history.replaceState({ depth: 0 }, "", ADDRESSES.menu);
        setStep({ screen: "menu", depth: 0 });
      }
    },
  };
}
