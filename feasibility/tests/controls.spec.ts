// The three ways to read the guitar, in the real build with a made-up guitar. The guitar itself needs a person (AC-13).
import { type Browser, expect, type Page, test } from "@playwright/test";
import { serve } from "../../scripts/serve.mjs";

type Way = "hid" | "usb";
const agents = {
  hid: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Synthetic",
  usb: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Synthetic",
};

/** Runs on the page and in the worker. The page's messages on the channel set what the guitar sends. */
function fakeGuitar({ way, remembered, inWorker }: { way: Way; remembered: boolean; inWorker: boolean }) {
  let bytes = new Uint8Array(20);
  let gone = false;
  const channel = new BroadcastChannel("guitar");
  channel.addEventListener("message", ({ data }) => {
    if (data === "gone") gone = true;
    else bytes = data;
  });
  const device = {
    vendorId: 0x1209,
    productId: 0x2882,
    opened: false,
    oninputreport: null as ((event: { data: DataView }) => void) | null,
    configuration: {
      interfaces: [
        {
          interfaceNumber: 1,
          alternate: {
            interfaceClass: 255,
            interfaceSubclass: 93,
            interfaceProtocol: 1,
            endpoints: [{ direction: "in", endpointNumber: 1, packetSize: 32 }],
          },
        },
      ],
    },
    async open() {
      setInterval(() => this.oninputreport?.({ data: new DataView(bytes.slice().buffer) }), 2);
    },
    async claimInterface() {},
    async transferIn() {
      await new Promise((done) => setTimeout(done, 2));
      if (gone) throw new DOMException("gone", "NetworkError");
      return { data: new DataView(bytes.slice().buffer) };
    },
  };
  let known = remembered || inWorker;
  const devices = Object.assign(new EventTarget(), {
    getDevices: async () => (known ? [device] : []),
    requestDevice: async () => {
      known = true;
      return way === "hid" ? [device] : device;
    },
  });
  for (const each of ["hid", "usb"]) {
    Object.defineProperty(navigator, each, { value: each === way ? devices : undefined, configurable: true });
  }
  if (inWorker) return;
  Object.assign(globalThis, {
    send: (sent: number[]) => channel.postMessage(new Uint8Array([...sent, ...Array(20 - sent.length).fill(0)])),
    unplug: () => {
      channel.postMessage("gone");
      devices.dispatchEvent(Object.assign(new Event("disconnect"), { device }));
    },
  });
}

async function open(browser: Browser, url: string, way: Way, remembered = false, fastClock = false) {
  const page = await browser.newPage({ userAgent: agents[way] });
  if (fastClock) await page.clock.install();
  await page.addInitScript(fakeGuitar, { way, remembered, inWorker: false });
  await page.route("**/guitar.worker*.js", async (route) => {
    const response = await route.fetch();
    const options = JSON.stringify({ way, remembered, inWorker: true });
    await route.fulfill({ response, body: `(${fakeGuitar})(${options});${await response.text()}` });
  });
  await page.goto(url);
  return page;
}
const held = (page: Page) => page.locator(".frets li[data-held=true]");
const send = (page: Page, bytes: number[]) => {
  return page.evaluate((sent) => (globalThis as unknown as { send: (bytes: number[]) => void }).send(sent), bytes);
};
const unplug = (page: Page) => page.evaluate(() => (globalThis as unknown as { unplug: () => void }).unplug());
async function report(page: Page) {
  await page.getByRole("button", { name: "Diagnostic report" }).click();
  const text = await page.getByRole("textbox").inputValue();
  await page.getByRole("button", { name: "Close" }).click();
  return text;
}

let server: Awaited<ReturnType<typeof serve>>;
test.beforeAll(async () => {
  server = await serve();
});
test.afterAll(() => server.close());

for (const { way, reader, redAndStrum } of [
  { way: "hid" as const, reader: "WebHID", redAndStrum: [0, 0, 0, 0, 0, 0, 2, 0, 5] },
  { way: "usb" as const, reader: "WebUSB", redAndStrum: [0, 20, 2, 32] },
]) {
  test(`reads the guitar through ${reader} in a worker after one click, and notices when it is gone`, async ({
    browser,
  }) => {
    const page = await open(browser, server.url, way);
    await page.getByRole("button", { name: "Choose the guitar" }).click();
    await expect(page.getByText("is connected")).toBeVisible();
    await expect(page.getByRole("button", { name: "Choose the guitar" })).toBeHidden();
    await send(page, redAndStrum);
    await expect(held(page)).toHaveText(["Red"]);
    await expect(page.getByText("Strum (1)")).toBeVisible();
    await expect(async () => expect(await report(page)).toMatch(/readings, \d+ per second/)).toPass();
    expect(await report(page)).toContain(`Reader: ${reader}`);

    await unplug(page);
    await expect(page.getByText("The guitar was disconnected.")).toBeVisible();
    await expect(held(page)).toHaveCount(0);
    const text = await report(page);
    expect(text).toContain("Reader: none");
    expect(text).toContain("Disconnections: 1");
    await expect(page.getByRole("button", { name: "Choose the guitar" })).toBeVisible();
    await page.close();
  });

  test(`reads a guitar through ${reader} without a click if the browser remembers it`, async ({ browser }) => {
    const page = await open(browser, server.url, way, true);
    await expect(page.getByText("is connected")).toBeVisible();
    await page.close();
  });
}

test("a browser that refuses to look for the guitar is no unexpected failure", async ({ browser }) => {
  const page = await browser.newPage({ userAgent: agents.hid });
  await page.addInitScript(() => {
    const refuse = () => Promise.reject(new DOMException("Not allowed here", "SecurityError"));
    const value = Object.assign(new EventTarget(), { getDevices: refuse });
    Object.defineProperty(navigator, "hid", { value, configurable: true });
  });
  await page.goto(server.url);
  await expect(page.getByRole("button", { name: "Choose the guitar" })).toBeVisible();
  const text = await report(page);
  expect(text).toContain("Reading ended with SecurityError: 1");
  expect(text).toContain("Errors\n  None");
  await page.close();
});

test("reads a guitar through the Gamepad API, and then offers no other way", async ({ browser }) => {
  const page = await open(browser, server.url, "hid");
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: i === 3, touched: false, value: 0 }));
    const pad = { index: 0, connected: true, buttons };
    const pads: (typeof pad | null)[] = [pad];
    Object.assign(globalThis, { pads });
    Object.defineProperty(navigator, "getGamepads", { value: () => pads });
    dispatchEvent(Object.assign(new Event("gamepadconnected"), { gamepad: pad }));
  });
  await expect(held(page)).toHaveText(["Yellow"]);
  await expect(page.getByRole("button", { name: "Choose the guitar" })).toBeHidden();
  await expect(page.getByText("If it is not the guitar, disconnect it.")).toBeVisible();
  expect(await report(page)).toContain("Reader: Gamepad API");
  await page.evaluate(() => {
    (globalThis as unknown as { pads: null[] }).pads[0] = null;
  });
  await expect(page.getByText("The guitar was disconnected.")).toBeVisible();
  await expect(held(page)).toHaveCount(0);
  await page.close();
});

test("the guided check asks for every control, and its results are in the report", async ({ browser }) => {
  const page = await open(browser, server.url, "hid", true, true);
  await page.getByRole("button", { name: "Check the guitar" }).click();
  const green = 1;
  const red = 2;
  const blue = 4;
  const yellow = 8;
  const orange = 16;
  const start = 128;
  const unknown = 2; // Made up, in a byte that the layout does not know
  const pressed: [say: string, frets: number, strum?: number, other?: number][] = [
    ["release: green", green],
    ["release: red", red],
    ["release: yellow", yellow],
    ["release: blue", blue],
    ["release: orange", orange],
    ["green + red", green + red],
    ["green + orange", green + orange],
    ["red + yellow + blue", red + yellow + blue],
    ["all five frets", green + red + yellow + blue + orange],
    ["green + yellow, strum once", green + yellow, 5],
    ["Strum up once", 0, 1],
    ["Strum down once", 0, 5],
  ];
  const prompt = page.locator(".prompt");
  const strums = async () => Number((await page.getByText("Last strum").textContent())?.match(/\d+/)?.[0] ?? 0);
  for (const [say, frets, strum = 0] of pressed) {
    await expect(prompt).toContainText("Let go");
    await page.clock.fastForward(700);
    await expect(prompt).toContainText(say);
    const before = await strums();
    await send(page, [0, 0, 0, 0, 0, 0, frets, 0, strum]);
    await expect(held(page)).toHaveCount(frets.toString(2).replaceAll("0", "").length);
    if (strum) await expect.poll(strums).toBe(before + 1);
    await send(page, []);
    await expect(held(page)).toHaveCount(0);
    await page.clock.fastForward(800);
  }
  await expect(prompt).toContainText("Let go");
  await page.clock.fastForward(700);
  await expect(prompt).toContainText("Press Start once");
  await send(page, [0, 0, 0, 0, 0, 0, 0, unknown]);
  await page.waitForTimeout(100); // Nothing on the page shows this signal before the end
  await send(page, []);
  await page.waitForTimeout(100);
  await send(page, [0, 0, 0, 0, 0, 0, start]);
  await expect(page.getByText(/Pause \(\d+\)/)).toBeVisible();
  await send(page, []);
  await page.clock.fastForward(800);
  await expect(prompt).toContainText("Play anything for 15 seconds");
  await page.waitForTimeout(1200); // The worker sends its numbers once per second
  await page.clock.fastForward(15_000);
  await expect(prompt).toBeHidden();
  const text = await report(page);
  expect(text.match(/: ok$/gm)).toHaveLength(13);
  expect(text).toContain("Press Start once: ok");
  expect(text).toContain("Signals without a meaning during the last step: 7=2 7=0");
  expect(text).toMatch(/Page busy for 10 ms in every frame: \d+ readings/);
  await page.close();
});

test("the guided check ends when the guitar is gone", async ({ browser }) => {
  const page = await open(browser, server.url, "usb", true);
  await page.getByRole("button", { name: "Check the guitar" }).click();
  await expect(page.locator(".prompt")).toContainText("release: green");
  await unplug(page);
  await expect(page.getByText("Ended early, because the guitar was disconnected")).toBeVisible();
  await expect(page.locator(".prompt")).toBeHidden();
  await page.close();
});

for (const { system, agent, tested } of [
  { system: "Edge on Windows", agent: "(Windows NT 10.0) Chrome/159.0 Safari/537.36 Edg/159.0", tested: true },
  { system: "Firefox on Windows", agent: "(Windows NT 10.0) Gecko/20100101 Firefox/162.0", tested: true },
  { system: "Chrome on a Mac", agent: "(Macintosh; Intel) Chrome/159.0 Safari/537.36", tested: true },
  { system: "Chrome on Windows", agent: "(Windows NT 10.0) Chrome/159.0 Safari/537.36", tested: false },
  { system: "Firefox on a Mac", agent: "(Macintosh; Intel) Gecko/20100101 Firefox/162.0", tested: false },
  { system: "Chrome on Linux", agent: "(X11; Linux x86_64) Chrome/159.0 Safari/537.36", tested: false },
]) {
  test(`${tested ? "does not warn" : "warns that nobody tried the guitar"} in ${system}`, async ({ browser }) => {
    const page = await browser.newPage({ userAgent: `Mozilla/5.0 ${agent}` });
    await page.goto(server.url);
    await expect(page.getByText(/fret on the guitar|Press Choose the guitar/)).toBeVisible();
    await expect(page.getByText("not tested in this browser")).toBeVisible({ visible: !tested });
    await page.close();
  });
}

test("says that the guitar does not work in Safari", async ({ browser }) => {
  const page = await browser.newPage();
  await page.addInitScript(() => Object.defineProperty(navigator, "vendor", { value: "Apple Computer, Inc." }));
  await page.goto(server.url);
  await expect(page.getByText("This guitar does not work in Safari. Use Chrome on a Mac")).toBeVisible();
  await page.close();
});
