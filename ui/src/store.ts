import { useSyncExternalStore } from "react";
// A component is drawn again only when the part it picks changes.
export function useUI<X>(pick: (s: State) => X): X {
  return useSyncExternalStore(ui.subscribe, () => pick(ui.state));
}
