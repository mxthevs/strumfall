import { render } from "preact";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { LogPanel } from "../../src/ui/log-panel";

afterEach(() => {
  vi.restoreAllMocks();
  render(null, document.body);
});

test("makes the text only when asked, and again each time", async () => {
  let made = 0;
  const makeText = () => {
    made += 1;
    return `log ${made}`;
  };
  render(<LogPanel makeText={makeText} onCopyRefused={() => {}} />, document.body);
  expect(made).toBe(0);
  await page.getByRole("button", { name: "Open the log" }).click();
  await expect.element(page.getByRole("textbox")).toHaveValue("log 1");
  await page.getByRole("button", { name: "Close the log" }).click();
  await page.getByRole("button", { name: "Open the log" }).click();
  await expect.element(page.getByRole("textbox")).toHaveValue("log 2");
});

test("passes on that the browser refused to copy, and keeps the text", async () => {
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new DOMException("refused", "NotAllowedError"));
  const onCopyRefused = vi.fn();
  render(<LogPanel makeText={() => "log"} onCopyRefused={onCopyRefused} />, document.body);
  await page.getByRole("button", { name: "Open the log" }).click();
  await page.getByRole("button", { name: "Copy" }).click();
  await expect.poll(() => onCopyRefused.mock.calls.length).toBe(1);
  await expect.element(page.getByRole("textbox")).toHaveValue("log");
  await expect.element(page.getByText("Copied.")).not.toBeInTheDocument();
});
