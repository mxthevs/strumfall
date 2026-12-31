import { afterEach, expect, test, vi } from "vitest";
import { keepDisplayOn } from "../../src/app/keep-display-on";

afterEach(() => vi.restoreAllMocks());

function open() {
  const locks: { released: boolean; release: () => Promise<void> }[] = [];
  const request = vi.spyOn(navigator.wakeLock, "request").mockImplementation(async () => {
    const lock = {
      released: false,
      async release() {
        lock.released = true;
      },
    };
    locks.push(lock);
    return lock as unknown as WakeLockSentinel;
  });
  const onRefused = vi.fn();
  const held = () => locks.filter(({ released }) => !released).length;
  return { request, onRefused, locks, held, keepOn: keepDisplayOn(onRefused) };
}
const settle = () => new Promise((done) => setTimeout(done));

test("keeps the display on until the song pauses, and only asks once (AC-17)", async () => {
  const { keepOn, held, request } = open();
  keepOn(true);
  keepOn(true);
  await settle();
  expect(held()).toBe(1);
  expect(request).toHaveBeenCalledOnce();
  keepOn(false);
  expect(held()).toBe(0);
});

test("asks again when the page is back, because the browser took it away (AC-17)", async () => {
  const { keepOn, held, locks } = open();
  keepOn(true);
  await settle();
  await locks[0]?.release();
  document.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect(held()).toBe(1);
  keepOn(false);
  document.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect(held()).toBe(0);
});

test("a song that ends while the browser still answers lets go", async () => {
  const { keepOn, held, locks } = open();
  keepOn(true);
  keepOn(false);
  await settle();
  expect([locks.length, held()]).toEqual([1, 0]);
});

test("a browser that refuses is only noted (AC-17)", async () => {
  const { keepOn, onRefused, request } = open();
  request.mockRejectedValue(new DOMException("no", "NotAllowedError"));
  keepOn(true);
  await settle();
  expect(onRefused).toHaveBeenCalledOnce();
  keepOn(false);
});
