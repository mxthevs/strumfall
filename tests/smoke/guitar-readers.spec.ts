// WebHID and WebUSB in the worker of the real build, with a made-up guitar (SPEC-010, F-4 to F-7). The guitar itself
// needs a person.
import { type Browser, expect, type Page } from "@playwright/test";
import { hidReport, usbPacket } from "../input/guitar-signals";
import { goBack, openLog, openScreen } from "./screens";
import { test } from "./server";

type Way = "hid" | "usb";
type GuitarWindow = { send: (bytes: number[]) => void; unplug: () => void };
const AGENTS = {
  hid: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Synthetic",
  usb: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Synthetic",
};

/** Runs on the page and in the worker, so it may use nothing from outside. The page tells the worker what is sent. */
function installGuitar({ way, isKnown, isWorker }: { way: Way; isKnown: boolean; isWorker: boolean }) {
  let bytes = new Uint8Array(20);
  let isGone = false;
  const channel = new BroadcastChannel("guitar");
  channel.addEventListener("message", ({ data }) => {
    if (data === "gone") isGone = true;
    else bytes = data;
  });
  const alternate = {
    ...{ interfaceClass: 255, interfaceSubclass: 93, interfaceProtocol: 1 },
    endpoints: [{ direction: "in", endpointNumber: 1, packetSize: 32 }],
  };
  const device = {
    ...{ vendorId: 0x1209, productId: 0x2882, opened: false },
    configuration: { interfaces: [{ interfaceNumber: 1, alternate }] },
    oninputreport: null as ((event: { data: DataView }) => void) | null,
    async open() {
      setInterval(() => this.oninputreport?.({ data: new DataView(bytes.slice().buffer) }), 2);
    },
    async claimInterface() {},
    async transferIn() {
      await new Promise((done) => setTimeout(done, 2));
      if (isGone) throw new DOMException("gone", "NetworkError");
      return { data: new DataView(bytes.slice().buffer) };
    },
  };
  let isAllowed = isKnown || isWorker;
  const devices = Object.assign(new EventTarget(), {
    getDevices: async () => (isAllowed ? [device] : []),
    requestDevice: async () => {
      isAllowed = true;
      return way === "hid" ? [device] : device;
    },
  });
  for (const each of ["hid", "usb"]) {
    Object.defineProperty(navigator, each, { value: each === way ? devices : undefined, configurable: true });
  }
  if (isWorker) return;
  Object.assign(globalThis, {
    send: (sent: number[]) => channel.postMessage(new Uint8Array(sent)),
    unplug: () => {
      channel.postMessage("gone");
      devices.dispatchEvent(Object.assign(new Event("disconnect"), { device }));
    },
  });
}

/** With the list of controls open, which shows what is pressed. */
async function openSettings(browser: Browser, url: string, way: Way, isKnown: boolean) {
  const page = await browser.newPage({ userAgent: AGENTS[way] });
  await page.addInitScript(installGuitar, { way, isKnown, isWorker: false });
  await page.route("**/guitar.worker*.js", async (route) => {
    const response = await route.fetch();
    const options = JSON.stringify({ way, isKnown, isWorker: true });
    await route.fulfill({ response, body: `(${installGuitar})(${options});${await response.text()}` });
  });
  await page.goto(`${url}/settings`);
  return page;
}
const choose = (page: Page) => page.getByRole("button", { name: "Choose the guitar" });
const control = (page: Page, name: string) => page.getByRole("button", { name: `${name} on the guitar` });
const send = (page: Page, data: DataView) => {
  const bytes = [...new Uint8Array(data.buffer)];
  return page.evaluate((sent) => (globalThis as unknown as GuitarWindow).send(sent), bytes);
};

for (const [way, make] of [
  ["hid", hidReport],
  ["usb", usbPacket],
] as const) {
  test(`reads the guitar in a worker after one click, and notices when it is gone: ${way}`, async ({
    browser,
    server,
  }) => {
    const page = await openSettings(browser, server.url, way, false);
    await choose(page).click();
    await expect(page.getByText("The guitar is connected.")).toBeVisible();
    await expect(choose(page)).toBeHidden();
    await send(page, make({ frets: [3], down: true })); // Yellow does nothing in a menu, unlike red and green
    await expect(control(page, "Yellow")).toHaveClass("down");
    await expect(control(page, "Strum down")).toHaveClass("down");
    await expect(control(page, "Green")).not.toHaveClass("down");
    await send(page, make({}));
    await expect(control(page, "Yellow")).not.toHaveClass("down");

    await send(page, make({ frets: [3] }));
    await expect(control(page, "Yellow")).toHaveClass("down");
    await page.evaluate(() => (globalThis as unknown as GuitarWindow).unplug());
    await expect(page.getByText("The guitar was disconnected.")).toBeVisible();
    await expect(control(page, "Yellow")).not.toHaveClass("down");
    await expect(choose(page)).toBeVisible();
    await page.close();
  });

  test(`reads a guitar without a click if the browser remembers it: ${way}`, async ({ browser, server }) => {
    const page = await openSettings(browser, server.url, way, true);
    await expect(page.getByText("The guitar is connected.")).toBeVisible();
    await page.close();
  });
}

test("a browser that refuses to look for the guitar is no unexpected failure", async ({ browser, server }) => {
  const page = await browser.newPage({ userAgent: AGENTS.hid });
  await page.addInitScript(() => {
    const refuse = () => Promise.reject(new DOMException("Not allowed here", "SecurityError"));
    const value = Object.assign(new EventTarget(), { getDevices: refuse });
    Object.defineProperty(navigator, "hid", { value, configurable: true });
  });
  await page.goto(server.url);
  await openScreen(page, "Settings");
  await expect(choose(page)).toBeVisible();
  await goBack(page);
  expect(await openLog(page)).toContain("How often\n  None");
  await page.close();
});

test("says that guitars may not work in Safari", async ({ page, server }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "vendor", { value: "Apple Computer, Inc." }));
  await page.goto(`${server.url}/settings`);
  await expect(page.getByText("Guitars may not work in this browser. The keyboard does.")).toBeVisible();
});
