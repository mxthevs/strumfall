import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import { showPage } from "../../src/ui/page";

afterEach(() => {
  document.body.replaceChildren();
});

test("says that the game is ready", async () => {
  showPage(document.body.appendChild(document.createElement("main")));
  await expect.element(page.getByRole("status")).toMatchTextContent(/^The game is ready/);
});
