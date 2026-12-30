// How long a resolution counts (SPEC-004, F-7 and D-3).
import { expect, test } from "vitest";
import { createResolutionMemory } from "../src/app/resolution-memory";

function openStore() {
  const saved = new Map<string, unknown>();
  const store = {
    read: async (name: string) => saved.get(name),
    write: async (name: string, value: unknown) => void saved.set(name, value),
    remove: async (name: string) => void saved.delete(name),
  };
  /** A new visit of the page. */
  const visit = async () => {
    const memory = createResolutionMemory(store, () => {});
    await memory.load();
    return memory;
  };
  return { visit };
}
const measured = { level: "high", width: 1920, height: 1080 } as const;
const lowered = { level: "high", width: 1920, height: 900 } as const;

test("what was measured counts for later visits", async () => {
  const { visit } = openStore();
  (await visit()).keep(measured);
  expect((await visit()).known).toEqual(measured);
});

test("a step that was lowered counts until the page is closed, and the next visit measures again", async () => {
  const { visit } = openStore();
  const memory = await visit();
  memory.keep(measured);
  memory.lower(lowered);
  expect(memory.known).toEqual(lowered);
  expect((await visit()).known).toBeNull();
});

test("what an older version saved without a level is measured again", async () => {
  const memory = createResolutionMemory(
    { read: async () => ({ width: 1920, height: 1080 }), write: async () => {}, remove: async () => {} },
    () => {},
  );
  await memory.load();
  expect(memory.known).toBeNull();
});
