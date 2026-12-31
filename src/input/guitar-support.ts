/**
 * Whether this browser has any way to read a guitar. Safari has none (ADR-0012). For the others, the game promises
 * nothing.
 */
export const mayReadGuitars = ({ vendor }: Pick<Navigator, "vendor">) => !vendor.startsWith("Apple");
