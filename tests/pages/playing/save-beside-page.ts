// A private hosted copy of this page can keep results beside it, so that nobody has to send them from a computer that
// cannot reach our server. On our own server this does nothing. A result holds only numbers and the name of the browser.
type Database = { doc: (path: string) => { set: (value: object) => Promise<unknown> } };
type Host = { use?: (name: string) => Promise<Database | null> };

export async function saveBesidePage(text: string) {
  const host = (globalThis as { claude?: Host }).claude;
  try {
    const db = await host?.use?.("db");
    await db?.doc(`runs/${Date.now()}`).set({ text });
  } catch {
    document.querySelector("pre")?.append("The result could not be saved. Copy it.\n");
  }
}
