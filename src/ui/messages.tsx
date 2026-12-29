export type MessageText = {
  /** What happened. */
  what: string;
  /** What still works. */
  works: string;
  /** What the player can do. */
  action: string;
  offersReload?: true;
};
export type Message = MessageText & { id: string; count: number };

export type MessagesProps = { messages: readonly Message[]; onClose: (id: string) => void; onReload: () => void };

/** The problems that the player should know about. Each stays until the player closes it or it is solved. */
export function Messages({ messages, onClose, onReload }: MessagesProps) {
  return (
    <ul className="messages" aria-label="Problems" aria-live="polite">
      {messages.map(({ id, what, works, action, offersReload, count }) => {
        return (
          <li key={id}>
            <p>
              <strong>{what}</strong>
              {count > 1 && ` (${count} times)`}
            </p>
            <p>{works}</p>
            <p>{action}</p>
            <p>
              {offersReload && (
                <button type="button" onClick={onReload}>
                  Reload the page
                </button>
              )}
              <button type="button" aria-label={`Close: ${what}`} onClick={() => onClose(id)}>
                Close
              </button>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
