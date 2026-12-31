// Where the tested guitar works (ADR-0012). The game says nothing about the others, and promises nothing.

/** Safari has no way to read it. "untested" means that it may work. */
export type GuitarSupport = "tested" | "untested" | "impossible";

export function guitarSupport({ userAgent, vendor }: Pick<Navigator, "userAgent" | "vendor">): GuitarSupport {
  if (vendor.startsWith("Apple")) return "impossible";
  const isEdge = userAgent.includes("Edg/");
  const isTested = userAgent.includes("Windows")
    ? isEdge || userAgent.includes("Firefox/")
    : userAgent.includes("Macintosh") && userAgent.includes("Chrome/") && !isEdge;
  return isTested ? "tested" : "untested";
}
