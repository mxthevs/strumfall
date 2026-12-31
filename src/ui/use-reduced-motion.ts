import { useEffect, useState } from "preact/hooks";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");

/** Until the game has a setting of its own, the one of the operating system counts (SPEC-005, D-3). */
export function useReducedMotion(): boolean {
  const [isReduced, setIsReduced] = useState(reduced.matches);
  useEffect(() => {
    const onChange = () => setIsReduced(reduced.matches);
    reduced.addEventListener("change", onChange);
    return () => reduced.removeEventListener("change", onChange);
  }, []);
  return isReduced;
}
