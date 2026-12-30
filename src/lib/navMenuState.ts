import { useSyncExternalStore } from "react";

// Whether a header menu is open. The header sets it; the sponsor pop-up reads it so it never covers the menu.
let open = false;
const listeners = new Set<() => void>();

export function setNavMenuOpen(next: boolean) {
  if (next === open) return;
  open = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};

export const useNavMenuOpen = () => useSyncExternalStore(subscribe, () => open, () => false);
