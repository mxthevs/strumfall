import { useState } from "preact/hooks";

export type LogPanelProps = { makeText: () => string; onCopyRefused: () => void };

function saveToFile(text: string) {
  const address = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = address;
  link.download = "strumfall-log.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 10_000); // Some browsers read the file only after the click
}

/** Shows, copies, and saves the log. Its text is made each time that the player opens it. */
export function LogPanel({ makeText, onCopyRefused }: LogPanelProps) {
  const [text, setText] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  if (text === null) {
    return (
      <button type="button" onClick={() => setText(makeText())}>
        Open the log
      </button>
    );
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
    } catch {
      onCopyRefused();
    }
  };
  const close = () => {
    setText(null);
    setIsCopied(false);
  };
  return (
    <section aria-labelledby="log-title">
      <h2 id="log-title">Log</h2>
      <p>This stays on your computer. The game never sends it, and it is gone when you close the page.</p>
      <textarea readOnly rows={18} value={text} aria-labelledby="log-title" />
      <p>
        <button type="button" onClick={copy}>
          Copy
        </button>
        <button type="button" onClick={() => saveToFile(text)}>
          Save to a file
        </button>
        <button type="button" onClick={close}>
          Close the log
        </button>
      </p>
      <p aria-live="polite">{isCopied && "Copied."}</p>
    </section>
  );
}
