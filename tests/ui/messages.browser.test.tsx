import { render } from "preact";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { type Message, Messages } from "../../src/ui/messages";

afterEach(() => render(null, document.body));

const MESSAGE: Message = { id: "one", what: "It broke.", works: "The rest works.", action: "Try again.", count: 1 };

test("shows all three parts, and lets the player close it", async () => {
  const onClose = vi.fn();
  render(<Messages messages={[MESSAGE]} onClose={onClose} onReload={() => {}} />, document.body);
  const item = page.getByRole("listitem");
  await expect.element(item).toMatchTextContent("It broke.");
  await expect.element(item).toMatchTextContent("The rest works.");
  await expect.element(item).toMatchTextContent("Try again.");
  await expect.element(item).not.toMatchTextContent("times");
  await expect.element(page.getByRole("button", { name: "Reload" })).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Close: It broke." }).click();
  expect(onClose).toHaveBeenCalledExactlyOnceWith("one");
});

test("shows how often it happened, and offers to reload where that helps", async () => {
  const onReload = vi.fn();
  const message: Message = { ...MESSAGE, count: 3, offersReload: true };
  render(<Messages messages={[message]} onClose={() => {}} onReload={onReload} />, document.body);
  await expect.element(page.getByRole("listitem")).toMatchTextContent("(3 times)");
  await page.getByRole("button", { name: "Reload the page" }).click();
  expect(onReload).toHaveBeenCalledOnce();
});
