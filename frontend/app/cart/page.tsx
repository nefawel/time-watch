"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { useCart } from "../cart";
import { Customer, Product, money, request } from "../lib";

type Confirmation = { id: number; total: number };
type PendingOrder = { signature: string; key: string; owner: number | null; payload: { items: { product_id: number; quantity: number }[]; checkout_key: string; expected_total: number } };
function savedOrder(): PendingOrder | null {
  try { return JSON.parse(sessionStorage.getItem("tw-checkout") || "null"); } catch { return null; }
}
export default function CartPage() {
  const { cart, ready, update } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [member, setMember] = useState<Customer | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [confirmed, setConfirmed] = useState<Confirmation | null>(null);
  function finish(result: Confirmation, order: PendingOrder) {
    if (savedOrder()?.key !== order.key) return;
    sessionStorage.removeItem("tw-checkout");
    setConfirmed(result);
    update(current => {
      const next = { ...current };
      for (const {product_id, quantity} of order.payload.items) {
        const left = (next[product_id] || 0) - quantity;
        if (left > 0) next[product_id] = left; else delete next[product_id];
      }
      return next;
    });
  }
  async function recover(user: Customer | null) {
    const order = savedOrder();
    if (!order?.payload || order.owner !== (user?.id || null)) return false;
    const result = await request<Confirmation | null>("/api/orders/confirmation", { method: "POST", body: JSON.stringify(order.payload) });
    if (result) finish(result, order);
    return Boolean(result);
  }
  function load() {
    setError("");
    Promise.all([request<Product[]>("/api/products"), request<Customer | null>("/api/account/me")])
      .then(async ([catalog, user]) => { setProducts(catalog); setMember(user); await recover(user); setLoaded(true); })
      .catch(e => setError(e.message));
  }
  useEffect(load, []);
  const lines = Object.entries(cart).map(([id, qty]) => ({ id: Number(id), qty, product: products.find(p => p.id === Number(id)) }));
  const invalid = lines.some(line => !line.product || line.qty > line.product.stock);
  const total = lines.reduce((sum, line) => sum + (line.product?.price || 0) * line.qty, 0);
  function change(id: number, qty: number) {
    update(current => { const next = { ...current }; if (qty) next[id] = qty; else delete next[id]; return next; });
  }
  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || invalid || !lines.length) return;
    locked.current = true; setBusy(true); setError("");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const items = lines.map(({ id, qty }) => ({ product_id: id, quantity: qty }));
    try {
      const currentMember = await request<Customer | null>("/api/account/me");
      if (currentMember?.id !== member?.id) { setMember(currentMember); throw new Error("Сеанс изменился. Проверьте данные и подтвердите заказ ещё раз."); }
      const signature = JSON.stringify([member?.id, fields, items, total]);
      const last = savedOrder();
      const key = last?.signature === signature ? last.key : crypto.randomUUID();
      const pending = { key, signature, owner: member?.id || null, payload: { ...fields, items, checkout_key: key, expected_total: total } };
      sessionStorage.setItem("tw-checkout", JSON.stringify(pending));
      const result = await request<Confirmation>("/api/orders", { method: "POST", body: JSON.stringify(pending.payload) });
      finish(result, pending);
    } catch (e) {
      if (await recover(member).catch(() => false)) return;
      setError((e as Error).message);
      request<Product[]>("/api/products").then(setProducts).catch(() => {});
    } finally { setBusy(false); locked.current = false; }
  }
  return <main className="salon page-shell"><p className="overline">Time Watch / Заказ</p><h1>{confirmed ? "Заказ принят" : "Ваша корзина"}</h1>
    {confirmed ? <section className="paper"><h2>Заказ №{confirmed.id}</h2><p>Сумма заказа {money(confirmed.total)}.</p><a href={member ? "/account" : "/#catalog"}>{member ? "Мои заказы" : "Вернуться в каталог"} →</a></section> :
    !ready || !loaded ? <p role="status">{error || "Загружаем корзину…"} {error && <button onClick={load}>Повторить</button>}</p> :
    !lines.length ? <div className="paper"><h2>Корзина пока пуста</h2><a href="/#catalog">Выбрать часы →</a></div> :
    <div className="desk-grid"><div>{lines.map(({id, qty, product}) => <article className="cart-line" key={id}>
      {product && <a href={"/products/" + id}><img src={product.image} alt={product.name}/></a>}
      <div><small>{product?.brand}</small><h2>{product ? <a href={"/products/" + id}>{product.name}</a> : "Модель снята с продажи"}</h2>
      {product && <p>{money(product.price)} за шт.</p>}
      {product && qty > product.stock && <p role="status">В наличии {product.stock} шт.</p>}
      <div className="stepper"><button disabled={busy || qty <= 1} aria-label="Уменьшить количество" onClick={() => change(id, qty-1)}>−</button>{qty}
      <button disabled={busy || !product || qty >= Math.min(20, product.stock)} aria-label="Увеличить количество" onClick={() => change(id, qty+1)}>+</button></div>
      <button className="under" disabled={busy} onClick={() => change(id, 0)}>Удалить</button></div>
      <b>{product && money(product.price * qty)}</b></article>)}</div>
      <section className="paper"><h2>Оформление</h2>{!member && <p><a href="/account">Войти</a>, чтобы сохранить заказ в кабинете. Можно оформить и как гость.</p>}
      <form className="shop-form" key={member?.id || "guest"} onSubmit={checkout}><label>Имя получателя<input name="customer_name" required minLength={2} maxLength={120} autoComplete="name" defaultValue={member?.name}/></label>
      <label>Телефон<input name="phone" type="tel" required minLength={5} maxLength={40} autoComplete="tel" defaultValue={member?.phone}/></label>
      <label>Адрес доставки<textarea name="address" autoComplete="street-address" required maxLength={500} defaultValue={member?.address}/></label>
      <div className="basket-total"><span>Стоимость товаров</span><b>{money(total)}</b></div>
      <p>После оформления магазин сможет уточнить доставку и оплату по указанному телефону.</p>
      <button className="solid" disabled={busy || invalid}>{busy ? "Оформляем…" : "Подтвердить заказ"}</button>
      {invalid && <p role="status">Обновите количество или удалите недоступные модели.</p>}{error && <p role="alert">{error}</p>}</form></section></div>}</main>;
}
