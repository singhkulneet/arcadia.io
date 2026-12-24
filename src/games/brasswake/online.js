// Online play for two, stubbed until the single-player game is solid.
export function createOnline() {
  return { home() {}, invited: () => false, active: () => false, step: () => false, hold() {}, leave() {}, again() {}, results(f) { f() } }
}
