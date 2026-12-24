import { useSyncExternalStore } from "react";

const phoneQuery = window.matchMedia("(max-width: 640px), (max-height: 500px) and (pointer: coarse)");

function subscribe(changed: () => void) {
  phoneQuery.addEventListener("change", changed);
  return () => phoneQuery.removeEventListener("change", changed);
}

export function usePhone() {
  return useSyncExternalStore(subscribe, () => phoneQuery.matches);
}
