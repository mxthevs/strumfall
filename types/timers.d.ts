// Timers exist everywhere, but not in the language itself. Only src/shared may use them among the folders without a
// browser (ADR-0018), so only its type check includes this file
declare function setTimeout(work: () => void, milliseconds?: number): number;
declare function clearTimeout(timer: number | undefined): void;
