import { expect, test } from "@playwright/test";
// @ts-expect-error Plain JavaScript, shared with the MacBook
import { serve } from "../serve.mjs";

declare global {
  interface Window {
    hold: (button: number, pressed: boolean) => void;
    skeleton: { state: { version: string }; problems: string[]; later: () => Promise<string> };
    report?: { arrived: string[] };
  }
}

test("starts, chooses a song with a controller, and keeps to itself", async ({ page }) => {
  const server = await serve();
  try {
    const outside: string[] = [];
    const errors: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith(server.url) && !request.url().startsWith("blob:")) outside.push(request.url());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    // A controller that the test holds
    await page.addInitScript(() => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
      Object.assign(window, {
        hold: (i: number, pressed: boolean) => {
          const button = buttons[i];
          if (button) button.pressed = pressed;
        },
      });
      navigator.getGamepads = () => [{ buttons, axes: [0, 0] } as unknown as Gamepad];
    });
    const press = async (i: number, until: () => Promise<void>) => {
      await page.evaluate((n) => window.hold(n, true), i);
      await until();
      await page.evaluate((n) => window.hold(n, false), i);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    };
    await page.goto(server.url);
    await expect(page.locator("#state")).toHaveText("Ready");
    const picked = page.locator("[aria-selected=true] b");
    await expect(page.locator(".count")).toHaveText("Song 1 of 3000");
    await press(13, () => expect(page.locator(".count")).not.toHaveText("Song 1 of 3000"));
    await press(3, () => expect(picked).toHaveText(/^B/));
    const title = await picked.textContent();
    await press(0, () => expect(page.locator("h2")).toHaveText(title ?? ""));
    await press(1, () => expect(picked).toHaveText(title ?? ""));
    expect(await page.evaluate(() => window.skeleton.problems)).toEqual([]);
    expect(await page.evaluate(() => window.skeleton.state)).toMatchObject({
      songs: 3000,
      worklet: true,
      isolated: true,
      calls: 1,
    });
    expect(errors).toEqual([]);
    expect(outside).toEqual([]);
  } finally {
    server.close();
  }
});

test("a new version waits until the page is closed", async ({ context }) => {
  const server = await serve();
  try {
    const open = async () => {
      const page = await context.newPage();
      await page.goto(server.url);
      await expect(page.locator("#state")).toHaveText("Ready");
      return page;
    };
    await (await open()).close();
    const old = await open();
    server.state.folder = "dist-two";
    await old.evaluate(async () => {
      const all = await navigator.serviceWorker.getRegistration();
      await all?.update();
      while (!all?.waiting) await new Promise((done) => setTimeout(done, 20));
    });
    expect(await old.evaluate(() => window.skeleton.later())).toBe("one");
    await old.close();
    const next = await open();
    expect(await next.evaluate(() => window.skeleton.state.version)).toBe("two");
  } finally {
    server.close();
  }
});
test("sends nothing out", async ({ page }) => {
  const arrivals = async (withHeaders: boolean, path: string) => {
    const server = await serve({ withHeaders });
    try {
      await page.goto(`${server.url}${path}`);
      await page.waitForFunction(() => window.report);
      return await page.evaluate(() => window.report?.arrived);
    } finally {
      server.close();
    }
  };
  // The control shows that the test would notice, and the second line why the headers are not enough
  expect(await arrivals(false, "/bare")).toEqual(["beacon", "fetch", "form", "picture", "socket", "webrtc", "xhr"]);
  expect(await arrivals(true, "/bare")).toEqual(["webrtc"]);
  expect(await arrivals(true, "/?check")).toEqual([]);
});
