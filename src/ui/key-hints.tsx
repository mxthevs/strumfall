export type KeyHint = { keys: string; does: string };

export const KeyList = ({ hints }: { hints: readonly KeyHint[] }) => {
  return (
    <ul aria-label="Keys">
      {hints.map(({ keys, does }) => {
        return (
          <li key={keys}>
            <kbd>{keys}</kbd> {does}
          </li>
        );
      })}
    </ul>
  );
};

/** The bar at the bottom of each screen: what is going on, and the keys that work here. */
export function KeyHints({ status, hints }: { status: string; hints: readonly KeyHint[] }) {
  return (
    <footer className="hints">
      <p role="status">{status}</p>
      <KeyList hints={hints} />
    </footer>
  );
}
