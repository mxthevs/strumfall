import { render } from "preact";

function Page() {
  return (
    <>
      <h1>Strumfall</h1>
      <p role="status">The game is ready. There is nothing to play yet.</p>
    </>
  );
}

export function showPage(place: HTMLElement) {
  render(<Page />, place);
}
