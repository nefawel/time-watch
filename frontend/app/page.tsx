"use client";

import { useEffect, useMemo, useState } from "react";
import { Product, mechanismName, money, request } from "./lib";
import { useCart } from "./cart";

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const { cart, ready: cartReady, update: updateCart } = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  function loadProducts() {
    return request<Product[]>("/api/products").then(setProducts).then(() => setError("")).catch(() => setError("Не удалось загрузить каталог. Проверьте, запущен ли сервер."));
  }
  useEffect(() => { loadProducts().finally(() => setLoading(false)); if (new URLSearchParams(window.location.search).get("cart") === "1") setCartOpen(true); }, []);
  const shown = useMemo(() => products.filter(p => (filter === "all" || p.mechanism === filter) && `${p.brand} ${p.name}`.toLowerCase().includes(query.toLowerCase().trim())), [products, filter, query]);
  const cartProducts = products.filter(p => cart[p.id]);
  const unavailableIds = Object.keys(cart).filter(id => !products.some(p => p.id === Number(id)));
  const invalidStock = cartProducts.some(p => cart[p.id] > p.stock);
  const count = Object.values(cart).reduce((sum, value) => sum + value, 0);
  const total = cartProducts.reduce((sum, p) => sum + p.price * cart[p.id], 0);
  function add(product: Product) {
    updateCart(current => ({ ...current, [product.id]: Math.min((current[product.id] || 0) + 1, product.stock, 20) }));
    setMessage(`${product.name} добавлены в корзину`);
  }
  function change(id: number, amount: number) {
    updateCart(current => { const next = { ...current }; next[id] = Math.max(0, (next[id] || 0) + amount); if (!next[id]) delete next[id]; return next; });
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSubmitting(true); setMessage("");
    try {
      const order = await request<{ id: number; total: number }>("/api/orders", { method: "POST", body: JSON.stringify({ customer_name: name, phone, items: Object.entries(cart).map(([id, quantity]) => ({ product_id: Number(id), quantity })) }) });
      updateCart(() => ({})); setName(""); setPhone(""); setCartOpen(false); setMessage(`Заказ №${order.id} создан на сумму ${money(order.total)}.`); await loadProducts();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Ошибка оформления заказа"); await loadProducts(); }
    finally { setSubmitting(false); }
  }

  return <>
    <div className="topbar">TIME WATCH · ЧАСЫ ДЛЯ ВАШЕГО ВРЕМЕНИ</div>
    <header className="header"><a className="logo" href="#top">TIME<span>WATCH</span><i>.</i></a><nav><a href="#catalog">Каталог</a><a href="#story">О магазине</a><a href="/admin">Админка</a></nav><button className="bag" onClick={() => setCartOpen(true)} aria-label={`Корзина, товаров: ${count}`}>Корзина <span>{count}</span></button></header>
    <main id="top">
      <section className="hero"><div className="hero-shade"/><div className="hero-content"><p className="eyebrow">TIME WATCH · КОЛЛЕКЦИЯ</p><h1>Время выбрать<br/><em>своё.</em></h1><p>Часы, к которым хочется возвращаться каждый день. Найдите модель, которая подчеркнёт ваш стиль.</p><a className="button lime" href="#catalog">Смотреть часы <span>↗</span></a></div><div className="hero-index">TIME WATCH <span>ДЕТАЛИ ИМЕЮТ ЗНАЧЕНИЕ</span></div></section>
      <section className="perks"><div><strong>01</strong><span>Внимание к деталям<small>Подборка моделей на каждый день</small></span></div><div><strong>02</strong><span>Личный выбор<small>Разные стили и механизмы</small></span></div><div><strong>03</strong><span>Удобный заказ<small>Выбор в несколько шагов</small></span></div></section>
      <section className="catalog wrap" id="catalog"><div className="section-head"><div><p className="eyebrow dark">НАШ КАТАЛОГ</p><h2>Найдите свой ритм</h2></div><p>Модели, в которых каждая деталь<br/>имеет значение.</p></div>
        <div className="toolbar"><div className="filters">{[["all", "Все часы"], ["automatic", "Автоматика"], ["mechanical", "Механика"], ["quartz", "Кварц"]].map(([value, label]) => <button key={value} className={filter === value ? "selected" : ""} onClick={() => setFilter(value)}>{label}</button>)}</div><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Поиск по каталогу" aria-label="Поиск по каталогу"/></div>
        {loading ? <p className="state">Загружаем каталог…</p> : error ? <div className="state">{error} <button className="link-button" onClick={loadProducts}>Повторить</button></div> : shown.length === 0 ? <p className="state">Моделей пока нет. Попробуйте изменить фильтр.</p> : <div className="grid">{shown.map(product => <article className="product" key={product.id}><a href={`/products/${product.id}`} className="product-image product-link"><img src={product.image} alt={`${product.brand} ${product.name}`} loading="lazy"/>{!product.stock && <span className="tag">НЕТ В НАЛИЧИИ</span>}<span className="product-discover">Подробнее ↗</span></a><div className="product-info"><div><p className="product-brand">{product.brand} / {mechanismName[product.mechanism]}</p><h3><a href={`/products/${product.id}`}>{product.name}</a></h3></div><strong>{money(product.price)}</strong></div><button className="add" disabled={!cartReady || !product.stock || (cart[product.id] || 0) >= Math.min(product.stock, 20)} onClick={() => add(product)}>{product.stock ? "Добавить в корзину  →" : "Нет в наличии"}</button></article>)}</div>}
      </section>
      <section className="photo-collection wrap" aria-label="Фотографии часов"><div className="section-head"><div><p className="eyebrow dark">TIME WATCH / КОЛЛЕКЦИЯ</p><h2>В деталях</h2></div><p>Фотографии часов из вашей коллекции.</p></div><div className="photo-grid">{Array.from({length: 7}, (_, i) => <figure key={i}><img src={`/assets/photo-0${i + 1}.jpg`} alt={`Часы из коллекции, фотография ${i + 1}`} loading="lazy"/></figure>)}</div></section>
      <section className="story wrap" id="story"><div><p className="eyebrow">TIME WATCH / О НАС</p><h2>Хорошие часы —<br/><em>надолго.</em></h2><p>Мы создаём пространство для тех, кто ценит характер, точность и вещи со смыслом.</p><a href="#catalog" className="button light">Выбрать часы ↗</a></div><div className="story-image"/></section>
    </main>
    <footer><div><a className="logo" href="#top">TIME<span>WATCH</span><i>.</i></a><p>Ваше время. Ваш стиль.</p></div><div><b>Навигация</b><a href="#catalog">Каталог</a><a href="#story">О магазине</a><a href="/admin">Админка</a></div><p className="footer-note">Демонстрационный проект · товары и цены тестовые</p></footer>
    {message && <div className="toast" role="status"><span>{message}</span><button onClick={() => setMessage("")} aria-label="Закрыть уведомление">×</button></div>}
    {cartOpen && <div className="drawer-backdrop" onClick={() => setCartOpen(false)}><aside className="drawer" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Корзина"><div className="drawer-head"><h2>Корзина</h2><button onClick={() => setCartOpen(false)} aria-label="Закрыть">×</button></div>{error || loading ? <p className="empty-cart">{error || "Проверяем наличие товаров…"}</p> : count ? <><div className="cart-list">{cartProducts.map(p => <div className="cart-item" key={p.id}><img src={p.image} alt=""/><div><b><a href={`/products/${p.id}`}>{p.brand} {p.name}</a></b><span>{money(p.price)}</span>{cart[p.id] > p.stock && <span className="stock-warning">Доступно: {p.stock}. Уменьшите количество.</span>}<div className="quantity"><button onClick={() => change(p.id, -1)} aria-label={`Уменьшить количество ${p.name}`}>−</button><span>{cart[p.id]}</span><button disabled={cart[p.id] >= Math.min(p.stock, 20)} onClick={() => change(p.id, 1)} aria-label={`Увеличить количество ${p.name}`}>+</button></div></div></div>)}{unavailableIds.map(id => <div className="cart-item" key={id}><div><b>Товар больше недоступен</b><button className="link-button" onClick={() => updateCart(current => { const next = { ...current }; delete next[Number(id)]; return next; })}>Удалить из корзины</button></div></div>)}</div><div className="total"><span>Итого</span><b>{money(total)}</b></div><form onSubmit={submit} className="checkout"><label>Ваше имя<input required minLength={2} maxLength={120} value={name} onChange={e => setName(e.target.value)} autoComplete="name"/></label><label>Телефон<input required minLength={5} maxLength={40} type="tel" value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel"/></label><button className="button lime" disabled={submitting || invalidStock || unavailableIds.length > 0}>{submitting ? "Оформляем…" : "Оформить заказ"}</button><small>Сейчас это тестовый заказ. Онлайн-оплата и доставка пока не подключены.</small></form></> : <p className="empty-cart">Здесь пока пусто. Выберите часы в каталоге.</p>}</aside></div>}
  </>;
}
