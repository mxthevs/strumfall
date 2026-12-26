import { render } from "preact";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { ReportPanel } from "../src/ui/report-panel";

afterEach(() => {
  vi.restoreAllMocks();
  render(null, document.body);
});

test("makes the text only when asked, and again each time", async () => {
  let made = 0;
  const makeReport = () => {
    made += 1;
    return `report ${made}`;
  };
  render(<ReportPanel makeReport={makeReport} onCopyFailed={() => {}} />, document.body);
  expect(made).toBe(0);
  await page.getByRole("button", { name: "Diagnostic report" }).click();
  await expect.element(page.getByRole("textbox")).toHaveValue("report 1");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Diagnostic report" }).click();
  await expect.element(page.getByRole("textbox")).toHaveValue("report 2");
});

test("says what to do when the browser refuses to copy", async () => {
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new DOMException("refused", "NotAllowedError"));
  const onCopyFailed = vi.fn();
  render(<ReportPanel makeReport={() => "report"} onCopyFailed={onCopyFailed} />, document.body);
  await page.getByRole("button", { name: "Diagnostic report" }).click();
  await page.getByRole("button", { name: "Copy" }).click();
  await expect.element(page.getByText(/Select the text/)).toBeVisible();
  expect(onCopyFailed).toHaveBeenCalledOnce();
});
