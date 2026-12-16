"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useCart } from "../cart";
import { Customer, Product, isVideoMediaUrl, money, request } from "../lib";
import { ProductMedia } from "../product-media";

type ShippingMethod = { code: string; name: string; description: string; price: number; address_required: boolean };
type PaymentMethod = { code: string; name: string; provider_code: string; instructions: string };
type CheckoutOptions = { shipping_methods: ShippingMethod[]; payment_methods: PaymentMethod[]; checkout_ready: boolean; environment: string };
type Confirmation = { id: number; total: number; subtotal: number; shipping_cost: number; shipping_name: string | null; status: string; payment_status: string; payment_instructions: string };
type OrderPayload = { customer_name: string; phone: string; address: string; items: { product_id: number; quantity: number }[]; checkout_key: string; expected_total: number; shipping_code: string; payment_code: string };
type PendingOrder = { signature: string; key: string; owner: number | null; payload: OrderPayload };

function savedOrder(): PendingOrder | null {
  try { return JSON.parse(sessionStorage.getItem("tw-checkout") || "null"); } catch { return null; }
}

export default function CartPage() {
  const { cart, ready, update } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [member, setMember] = useState<Customer | null>(null);
  const [options, setOptions] = useState<CheckoutOptions | null>(null);
  const [shippingCode, setShippingCode] = useState("");
  const [paymentCode, setPaymentCode] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [confirmed, setConfirmed] = useState<Confirmation | null>(null);

  function finish(result: Confirmation, order: PendingOrder) {
    if (savedOrder()?.key !== order.key) return;
    sessionStorage.removeItem("tw-checkout");
    setConfirmed(result);
    update((current) => {
      const next = { ...current };
      for (const item of order.payload.items) {
        const left = (next[item.product_id] || 0) - item.quantity;
        if (left > 0) next[item.product_id] = left;
        else delete next[item.product_id];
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

  async function load() {
    setError("");
    try {
      const [catalog, user, checkoutOptions] = await Promise.all([
        request<Product[]>("/api/products"),
        request<Customer | null>("/api/account/me"),
        request<CheckoutOptions>("/api/checkout/options"),
      ]);
      setProducts(catalog);
      setMember(user);
      setOptions(checkoutOptions);
      setShippingCode((current) => checkoutOptions.shipping_methods.some((method) => method.code === current) ? current : checkoutOptions.shipping_methods[0]?.code || "");
      setPaymentCode((current) => checkoutOptions.payment_methods.some((method) => method.code === current) ? current : checkoutOptions.payment_methods[0]?.code || "");
      await recover(user);
      setLoaded(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось загрузить корзину");
    }
  }

  useEffect(() => { void load(); }, []);

  const lines = Object.entries(cart).map(([id, qty]) => ({ id: Number(id), qty, product: products.find((product) => product.id === Number(id)) }));
  const invalid = lines.some((line) => !line.product || line.qty > (line.product.available_stock ?? line.product.stock));
  const subtotal = lines.reduce((sum, line) => sum + (line.product?.price || 0) * line.qty, 0);
  const shipping = options?.shipping_methods.find((method) => method.code === shippingCode);
  const payment = options?.payment_methods.find((method) => method.code === paymentCode);
  const shippingCost = shipping?.price || 0;
  const total = subtotal + shippingCost;

  function change(id: number, quantity: number) {
    update((current) => {
      const next = { ...current };
      if (quantity) next[id] = quantity;
      else delete next[id];
      return next;
    });
  }

  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || invalid || !lines.length || !shipping || !payment) return;
    locked.current = true;
    setBusy(true);
    setError("");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const items = lines.map(({ id, qty }) => ({ product_id: id, quantity: qty }));
    try {
      const currentMember = await request<Customer | null>("/api/account/me");
      if (currentMember?.id !== member?.id) {
        setMember(currentMember);
        throw new Error("Сеанс изменился. Проверьте данные и подтвердите заказ ещё раз.");
      }
      const basePayload = {
        customer_name: String(fields.customer_name || "").trim(),
        phone: String(fields.phone || "").trim(),
        address: String(fields.address || "").trim(),
        items,
        expected_total: total,
        shipping_code: shipping.code,
        payment_code: payment.code,
      };
      const signature = JSON.stringify([member?.id, basePayload]);
      const previous = savedOrder();
      const key = previous?.signature === signature ? previous.key : crypto.randomUUID();
      const pending: PendingOrder = { key, signature, owner: member?.id || null, payload: { ...basePayload, checkout_key: key } };
      sessionStorage.setItem("tw-checkout", JSON.stringify(pending));
      const result = await request<Confirmation>("/api/orders", { method: "POST", body: JSON.stringify(pending.payload) });
      finish(result, pending);
    } catch (cause) {
      if (await recover(member).catch(() => false)) return;
      setError(cause instanceof Error ? cause.message : "Не удалось оформить заказ");
      request<Product[]>("/api/products").then(setProducts).catch(() => undefined);
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }

  return <main className="salon page-shell">
    <p className="overline">Time Watch / Заказ</p>
    <h1>{confirmed ? "Заказ принят" : "Ваша корзина"}</h1>
    {confirmed ? <section className="paper">
      <h2>Заказ №{confirmed.id}</h2>
      <p>Часы {money(confirmed.subtotal)} · доставка {money(confirmed.shipping_cost)} · итого {money(confirmed.total)}.</p>
      <p>Статус оплаты {confirmed.payment_status === "paid" ? "оплачено в sandbox" : "ожидает подтверждения магазином"}.</p>
      {confirmed.payment_instructions && <p>{confirmed.payment_instructions}</p>}
      {confirmed.shipping_name && <p>Способ доставки {confirmed.shipping_name}.</p>}
      <a href={member ? "/account" : "/#catalog"}>{member ? "Мои заказы" : "Вернуться в каталог"} →</a>
    </section> : !ready || !loaded ? <p role="status">{error || "Загружаем корзину…"} {error && <button onClick={() => void load()}>Повторить</button>}</p> : !lines.length ? <div className="paper"><h2>Корзина пока пуста</h2><a href="/#catalog">Выбрать часы →</a></div> :
      <div className="desk-grid"><div>{lines.map(({ id, qty, product }) => {
        const available = product?.available_stock ?? product?.stock ?? 0;
        return <article className="cart-line" key={id}>
          {product && <a href={`/products/${id}`} aria-label={`${product.brand} ${product.name}`}><ProductMedia src={product.image} alt="" poster={product.gallery.find((image) => !isVideoMediaUrl(image))} loading="lazy" /></a>}
          <div><small>{product?.brand}</small><h2>{product ? <a href={`/products/${id}`}>{product.name}</a> : "Модель снята с продажи"}</h2>
            {product && <p>{money(product.price)} за шт.</p>}
            {product && qty > available && <p role="status">Свободно {available} шт.</p>}
            <div className="stepper"><button disabled={busy || qty <= 1} aria-label="Уменьшить количество" onClick={() => change(id, qty - 1)}>−</button>{qty}<button disabled={busy || !product || qty >= Math.min(20, available)} aria-label="Увеличить количество" onClick={() => change(id, qty + 1)}>+</button></div>
            <button className="under" disabled={busy} onClick={() => change(id, 0)}>Удалить</button>
          </div><b>{product && money(product.price * qty)}</b>
        </article>;
      })}</div>
      <section className="paper"><h2>Оформление</h2>{!member && <p><a href="/account">Войти</a>, чтобы сохранить заказ в кабинете. Можно оформить и как гость.</p>}
        {!options?.checkout_ready ? <p role="status">Заказы временно недоступны. Магазину нужно настроить способы доставки и оплаты.</p> : <form className="shop-form" key={member?.id || "guest"} onSubmit={checkout}>
          <label>Имя получателя<input name="customer_name" required minLength={2} maxLength={120} autoComplete="name" defaultValue={member?.name} /></label>
          <label>Телефон<input name="phone" type="tel" required minLength={5} maxLength={40} autoComplete="tel" defaultValue={member?.phone} /></label>
          {shipping?.address_required && <label>Адрес доставки<textarea name="address" autoComplete="street-address" required minLength={5} maxLength={500} defaultValue={member?.address} /></label>}
          <label>Доставка<select value={shippingCode} onChange={(event) => setShippingCode(event.target.value)}>{options.shipping_methods.map((method) => <option key={method.code} value={method.code}>{method.name} · {money(method.price)}</option>)}</select></label>
          {shipping?.description && <p>{shipping.description}</p>}
          <label>Оплата<select value={paymentCode} onChange={(event) => setPaymentCode(event.target.value)}>{options.payment_methods.map((method) => <option key={method.code} value={method.code}>{method.name}</option>)}</select></label>
          <div className="basket-total"><span>Стоимость товаров</span><b>{money(subtotal)}</b></div>
          <div className="basket-total"><span>Доставка</span><b>{money(shippingCost)}</b></div>
          <div className="basket-total"><span>Итого</span><b>{money(total)}</b></div>
          <button className="solid" disabled={busy || invalid || !shipping || !payment}>{busy ? "Оформляем…" : "Подтвердить заказ"}</button>
          {invalid && <p role="status">Обновите количество или удалите недоступные модели.</p>}
          {error && <p role="alert">{error}</p>}
        </form>}
      </section></div>}
  </main>;
}
