/** Asks the browser not to throw the saved data away when space runs low. The game goes on whatever it answers. */
export function askForProtection() {
  navigator.storage.persist().catch(() => false);
}
