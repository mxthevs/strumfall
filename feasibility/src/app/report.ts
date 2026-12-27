// The diagnostic report of the current session (SPEC-001, F-35 to F-37). It lives in memory only and is never sent.
// It holds numbers, versions, and fixed words: never a browser's error message, which may contain a path.

export type Environment = {
  build: string;
  browser: string;
  refreshHz: number | null;
  timerStepMs: number | null;
  isolated: boolean;
  window: { width: number; height: number; pixelRatio: number };
};
export type Part = "page" | "policy" | "report" | "input" | "import" | "audio" | "storage";
export type Problem =
  | "unexpected error"
  | "forgotten failure"
  | "blocked by the security policy"
  | "could not copy"
  | "could not open the guitar"
  | "could not read the folder"
  | "could not measure the decoders"
  | "could not keep the settings";

const number = (value: number | null, digits: number, unit: string) => {
  return value === null ? "not measured" : `${Number(value.toFixed(digits))} ${unit}`;
};

export function createReport() {
  // Counts instead of a list, so a repeating error cannot fill the memory
  const problems = new Map<string, number>();
  return {
    problem(part: Part, what: Problem) {
      const key = `${part}: ${what}`;
      problems.set(key, (problems.get(key) ?? 0) + 1);
    },
    /** The topics are the headings of F-35, each with its lines. */
    text(environment: Environment, topics: Readonly<Record<string, readonly string[]>>): string {
      const { width, height, pixelRatio } = environment.window;
      return [
        "Strumfall diagnostic report",
        "",
        "Environment",
        `  Build: ${environment.build}`,
        `  Browser: ${environment.browser}`,
        `  Display: ${number(environment.refreshHz, 1, "Hz")}`,
        `  Window: ${width} x ${height}, ${number(pixelRatio, 3, "pixels per unit")}`,
        `  Timer step: ${number(environment.timerStepMs, 4, "ms")}`,
        `  Isolated: ${environment.isolated ? "yes" : "no"}`,
        "",
        ...Object.entries(topics).flatMap(([topic, lines]) => [topic, ...lines.map((line) => `  ${line}`), ""]),
        "Errors",
        ...(problems.size ? [...problems].map(([what, count]) => `  ${what}: ${count}`) : ["  None"]),
        "",
      ].join("\n");
    },
  };
}
export type Report = ReturnType<typeof createReport>;
