"use client";

import { useEffect, useState } from "react";

export type Cart = Record<number, number>;
const CART_KEY = "timewatch-cart-v1";

function readCart(): Cart {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([id, qty]) => /^[1-9]\d*$/.test(id) && Number.isSafeInteger(qty) && Number(qty) > 0 && Number(qty) <= 20));
  } catch { return {}; }
}

export function useCart() {
  const [cart, setCart] = useState<Cart>({});
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setCart(readCart()); setReady(true);
    const sync = () => setCart(readCart());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function update(fn: (current: Cart) => Cart) {
    setCart(current => {
      const next = fn(current);
      try { localStorage.setItem(CART_KEY, JSON.stringify(next)); } catch { /* The cart still works for this session. */ }
      return next;
    });
  }
  return { cart, ready, update };
}
