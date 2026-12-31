// The values of the calibration in the real build: F-28, F-29, and AC-17. The game itself calibrates (SPEC-010).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

let server: Awaited<ReturnType<typeof serve>>;
test.beforeAll(async () => {
  server = await serve();
});
test.afterAll(() => server.close());

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sound = (page: Page) => page.getByLabel("Sound, in milliseconds");
const picture = (page: Page) => page.getByLabel("Picture, in milliseconds");
async function report(page: Page) {
  await button(page, "Diagnostic report").click();
  const shown = await page.getByRole("textbox", { name: "Diagnostic report" }).inputValue();
  await button(page, "Close").click();
  return shown;
}

test("values set by hand survive a restart of the browser, and can be deleted (AC-17)", async ({
  browserName,
  playwright,
}) => {
  const profile = mkdtempSync(join(tmpdir(), "strumfall-profile-"));
  const open = async () => {
    const context = await playwright[browserName].launchPersistentContext(profile);
    const page = await context.newPage();
    await page.goto(server.url);
    return { context, page };
  };
  try {
    const first = await open();
    await expect(sound(first.page)).toHaveValue("0");
    await sound(first.page).fill("-40.5");
    await sound(first.page).press("ArrowUp"); // Belongs to the field here, and is no strum
    await expect(sound(first.page)).not.toHaveValue("-40.5");
    await sound(first.page).fill("-40.5");
    await picture(first.page).fill("-7"); // Only calibration never makes it negative
    await picture(first.page).press("Tab");
    await expect(first.page.getByText("Saved in this browser.")).toBeVisible();
    await picture(first.page).pressSequentially("5"); // Something else on the page changes while the player types
    await first.page.evaluate(() => dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA" })));
    await expect(picture(first.page)).toHaveValue("-75");
    await picture(first.page).press("Tab");
    await expect(first.page.getByText("Saved in this browser.")).toBeVisible(); // Or closing may come first
    await sound(first.page).fill("");
    await sound(first.page).press("Tab");
    await expect(sound(first.page)).toHaveValue("-40.5");
    await expect(first.page.getByText("Last strum or pause: none")).toBeVisible();
    await first.context.close();

    const second = await open();
    await expect(sound(second.page)).toHaveValue("-40.5");
    await expect(picture(second.page)).toHaveValue("-75");
    expect(await report(second.page)).toContain("In use: sound -40.5 ms, picture -75 ms");
    await button(second.page, "Delete the values").click();
    await expect(second.page.getByText("Deleted. Both values are zero.")).toBeVisible();
    await second.context.close();

    const third = await open();
    await expect(button(third.page, "Delete the values")).toBeVisible();
    await third.page.waitForTimeout(300);
    await expect(sound(third.page)).toHaveValue("0");
    await expect(picture(third.page)).toHaveValue("0");
    await third.context.close();
  } finally {
    rmSync(profile, { recursive: true });
  }
});

test("works with zeros if the browser saves nothing (F-29)", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("no", "SecurityError");
    };
  });
  await page.goto(server.url);
  await expect(sound(page)).toHaveValue("0");
  await sound(page).fill("12");
  await sound(page).press("Tab");
  await expect(page.getByText("This browser did not save the change.")).toBeVisible();
  await expect(sound(page)).toHaveValue("12");
  expect(await report(page)).toContain("storage: could not keep the settings: 4"); // Three readings and one change
});
