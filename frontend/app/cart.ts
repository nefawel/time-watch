"use client";
import { useSyncExternalStore } from "react";
export type Cart = Record<number, number>;
const key = "timewatch-cart-v1";
const empty: Cart = {};
let cached = empty;
let previous: string | null = null;
const listeners = new Set<() => void>();
function snapshot(): Cart {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== previous) {
      const data = JSON.parse(raw || "{}");
      cached = Object.fromEntries(Object.entries(data || {}).filter(([id, qty]) =>
        /^[1-9]\d*$/.test(id) && Number.isInteger(qty) && Number(qty) > 0 && Number(qty) <= 20).map(([id, qty]) => [id, Number(qty)]));
      previous = raw;
    }
  } catch { /* Keep the in-memory cart when storage is unavailable. */ }
  return cached;
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => { listeners.delete(notify); window.removeEventListener("storage", notify); };
}
function update(change: (current: Cart) => Cart) {
  cached = change(snapshot());
  const raw = JSON.stringify(cached);
  try { localStorage.setItem(key, raw); previous = raw; } catch { /* Memory fallback. */ }
  listeners.forEach(notify => notify());
}
export function useCart() {
  const cart = useSyncExternalStore(subscribe, snapshot, () => empty);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return { cart, ready, update };
}
