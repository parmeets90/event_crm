import { useSyncExternalStore } from "react";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
function nowIso(): string {
  // Minute resolution keeps the snapshot stable between renders.
  return new Date().toISOString().slice(0, 16);
}
const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000);
  return () => clearInterval(t);
};

/** Today's date as yyyy-MM-dd, re-rendering when it changes. */
export function useToday(): string {
  return useSyncExternalStore(subscribe, todayIso, todayIso);
}
/** Current time as an ISO string to the minute. */
export function useNowIso(): string {
  return useSyncExternalStore(subscribe, nowIso, nowIso);
}
