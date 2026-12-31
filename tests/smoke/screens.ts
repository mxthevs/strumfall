import type { Page } from "@playwright/test";

/** Goes there from the main menu, which the plain address opens. */
export const openScreen = (page: Page, name: "Songs" | "Library" | "Settings" | "About") => {
  return page.getByRole("navigation").getByRole("button", { name }).click();
};
/** Leaves the screen that the main menu has opened. */
export const goBack = (page: Page) => page.getByRole("button", { name: "Back" }).click();
/** What the game tells the player above every screen. */
export const messages = (page: Page) => page.locator(".notes").getByRole("listitem");
/** From the main menu to the text of the log. */
export const openLog = async (page: Page) => {
  await openScreen(page, "About");
  await page.getByRole("button", { name: "Open the log" }).click();
  return page.getByRole("textbox").inputValue();
};
