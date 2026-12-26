import { useState } from "preact/hooks";

export type ReportSource = { makeReport: () => string; onCopyFailed: () => void };

function save(text: string) {
  const address = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = address;
  link.download = "strumfall-report.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 10_000); // Some browsers read the file only after the click
}

// The text is made only when the player asks for it (SPEC-001, F-37)
export function ReportPanel({ makeReport, onCopyFailed }: ReportSource) {
  const [text, setText] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  if (text === null) {
    return (
      <button type="button" onClick={() => setText(makeReport())}>
        Diagnostic report
      </button>
    );
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied.");
    } catch {
      onCopyFailed();
      setMessage("The browser did not allow copying. Select the text and copy it, or save it to a file.");
    }
  };
  const close = () => {
    setText(null);
    setMessage("");
  };
  return (
    <section aria-labelledby="report-title">
      <h2 id="report-title">Diagnostic report</h2>
      <p>This stays on your computer. The game never sends it.</p>
      <textarea readOnly rows={18} value={text} aria-labelledby="report-title" />
      <p>
        <button type="button" onClick={copy}>
          Copy
        </button>
        <button type="button" onClick={() => save(text)}>
          Save to a file
        </button>
        <button type="button" onClick={close}>
          Close
        </button>
      </p>
      <p aria-live="polite">{message}</p>
    </section>
  );
}
