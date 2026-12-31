// Everything between the main menu and the result with a simulated guitar (SPEC-010, AC-7 to AC-10), and the settings.
import { expect, type Page } from "@playwright/test";
import { leaveOutDrawing } from "./graphics";
import { goBack, openScreen } from "./screens";
import { addSongs, test, writeSong } from "./songs";
import { imitateMissingSound } from "./sound";

imitateMissingSound();
leaveOutDrawing();

/** The buttons of the tested guitar, as the Gamepad API shows them. */
const BUTTONS = { green: 0, red: 1, blue: 2, yellow: 3, orange: 4, start: 9, up: 12, down: 13 } as const;
type Button = keyof typeof BUTTONS;
type PadWindow = { press: (button: number, held?: number) => Promise<void> };

/** Runs on the page, so it may use nothing from outside. */
function installGuitar() {
  const down = new Set<number>();
  const pad = {
    ...{ index: 0, connected: true, id: "Synthetic", mapping: "standard", axes: [0, 0, 0, 0] },
    get buttons() {
      return Array.from({ length: 17 }, (_, i) => ({ pressed: down.has(i), touched: false, value: +down.has(i) }));
    },
  };
  navigator.getGamepads = () => [pad as unknown as Gamepad];
  const wait = () => new Promise((done) => setTimeout(done, 40)); // Read every 4 ms, also if the page is busy
  const press = async (button: number, held?: number) => {
    if (held !== undefined) down.add(held);
    await wait();
    down.add(button);
    await wait();
    down.clear();
    await wait();
  };
  Object.assign(globalThis, { press });
}
const press = async (page: Page, ...buttons: Button[]) => {
  for (const button of buttons) {
    await page.evaluate((number) => (globalThis as unknown as PadWindow).press(number), BUTTONS[button]);
  }
};
const jump = (page: Page, way: "up" | "down") => {
  const numbers = [BUTTONS[way], BUTTONS.orange] as const;
  return page.evaluate(([button, held]) => (globalThis as unknown as PadWindow).press(button, held), numbers);
};
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const list = (page: Page, name: string) => page.getByRole("listbox", { name });
const chosen = (page: Page) => list(page, "Songs").getByRole("option", { selected: true });
const hints = (page: Page) => page.getByRole("list", { name: "Keys" });

test("a guitar leads from the main menu to the result, and back (AC-7, AC-9, AC-10)", async ({
  page,
  server,
  folder,
}) => {
  test.setTimeout(60_000);
  for (const [i, name] of ["Alpha", "Beta", "Gamma"].entries()) writeSong({ folder, name, number: i + 1 });
  await page.addInitScript(installGuitar);
  await addSongs(page, server.url, folder); // The last key or click
  await expect(hints(page)).toContainText("Esc Back");
  await press(page, "red");
  await expect(page.getByRole("navigation", { name: "Main menu" })).toBeVisible();
  await expect(hints(page)).toContainText("Green");
  await press(page, "green");
  await expect(chosen(page)).toContainText("Alpha");
  await press(page, "down", "down"); // Over the line of the next section
  await expect(chosen(page)).toContainText("Beta");
  await jump(page, "down");
  await expect(chosen(page)).toContainText("Gamma");

  await press(page, "blue");
  const search = page.getByRole("button", { name: "Filters", exact: true });
  await expect(search).toHaveAttribute("aria-expanded", "true");
  await press(page, "down", "up", "red");
  await expect(search).toHaveAttribute("aria-expanded", "false");
  await expect(list(page, "Songs")).toBeFocused();

  await press(page, "green");
  for (const name of ["Instrument", "Difficulty"]) {
    await expect(list(page, name)).toBeFocused();
    await press(page, "green");
  }
  await expect(button(page, "Play")).toBeFocused();
  await expect(page.getByText("Ready, 1 file")).toBeVisible();
  await press(page, "green");
  await expect(button(page, "Pause")).toBeVisible();
  await press(page, "start");
  await expect(button(page, "Continue")).toBeFocused();
  await press(page, "green");
  const result = page.getByRole("region", { name: "Result" });
  await expect(result.or(button(page, "Pause"))).toBeVisible();
  while (!(await result.isVisible())) {
    // The sound output of the test computer can jump, which pauses the song
    if (await button(page, "Continue").isVisible()) await press(page, "green");
    await page.waitForTimeout(100);
  }
  await expect(result).toContainText("Wrong strums0"); // The presses in the menus are none of the song
  await press(page, "red");
  await expect(chosen(page)).toContainText("Gamma");
  await press(page, "red", "down", "down", "green");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const volume = page.getByRole("slider", { name: "Volume" });
  while (!(await volume.evaluate((element) => element === document.activeElement))) await press(page, "down");
  await jump(page, "up");
  await expect(volume).toHaveValue("95");
  await press(page, "red");
  await expect(page.getByRole("navigation", { name: "Main menu" })).toBeVisible();
});

test("says what needs a key or a click (AC-8)", async ({ page, server }) => {
  await page.addInitScript(installGuitar);
  // On the page itself: whatever Playwright asks a page counts as a click there
  await page.addInitScript(() => {
    const { press } = globalThis as unknown as PadWindow;
    const waitFor = async (isThere: () => boolean) => {
      while (!isThere()) await new Promise((done) => setTimeout(done, 20));
    };
    const note = () => document.querySelector(".key-note")?.textContent ?? "";
    addEventListener("load", async () => {
      await waitFor(() => Boolean(document.querySelector(".plain-screen")));
      const notes: string[] = [];
      await press(13);
      await waitFor(() => note() !== "");
      notes.push(note());
      while (!document.activeElement?.matches("[data-needs-key]")) await press(13);
      await press(0);
      await waitFor(() => note() !== notes[0]);
      notes.push(note());
      document.documentElement.dataset.notes = notes.join("|");
    });
  });
  // From the start: the browser needs a moment until it tells us, and would lose a choice that opens right away
  let opened = 0;
  page.on("filechooser", () => {
    opened++;
  });
  await page.goto(`${server.url}/library`, { waitUntil: "commit" });
  await page.waitForTimeout(4000);
  const [sound, folder] = ((await page.locator("html").getAttribute("data-notes")) ?? "").split("|");
  expect(sound).toContain("Press any key or click once.");
  expect(folder).toContain("Press Enter, or click it.");
  await page.keyboard.press("Enter");
  await expect.poll(() => opened).toBe(1);
  await expect(page.locator(".key-note")).toHaveText("");
});

test("settings are changed with the guitar, and stay after a reload, until everything is deleted (AC-1, AC-2)", async ({
  page,
  server,
}) => {
  await page.addInitScript(installGuitar);
  await page.goto(`${server.url}/settings`);
  const green = page.getByRole("button", { name: /^Green on the guitar/ });
  await expect(green).toHaveText("Button 1");
  await green.click();
  await expect(green).toHaveText("Press it now...");
  await press(page, "orange");
  await expect(green).toHaveText("Button 5");
  await expect(page.getByRole("button", { name: /^Orange on the guitar/ })).toHaveText("Button 1");
  const lefty = page.getByRole("checkbox", { name: /^Lefty Flip/ });
  await lefty.focus();
  await press(page, "orange"); // It is green now
  await expect(lefty).toBeChecked();
  await expect(page.getByRole("button", { name: /^Green on the keyboard/ })).toHaveText("L");
  await page.waitForTimeout(600); // Settings are saved when they have rested for a moment
  await page.reload();
  await expect(green).toHaveText("Button 5");
  await expect(lefty).toBeChecked();
  await goBack(page);
  await openScreen(page, "About");
  await page.getByRole("button", { name: /^Delete everything/ }).click();
  await page
    .getByRole("button", { name: /^(Yes|Delete)/ })
    .last()
    .click();
  await expect(page.getByText(/deleted/i).first()).toBeVisible();
  await goBack(page);
  await openScreen(page, "Settings");
  await expect(green).toHaveText("Button 1");
  await expect(lefty).not.toBeChecked();
});
