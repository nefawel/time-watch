"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useCart } from "../../cart";
import { Product, mechanismName, money, request } from "../../lib";

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { cart, ready, update } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [wrist, setWrist] = useState("17");
  const [requestMessage, setRequestMessage] = useState("");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(id)) { setError("Товар не найден."); return; }
    request<Product>(`/api/products/${id}`).then(value => {
      setProduct(value);
      const recent = JSON.parse(localStorage.getItem("timewatch-recent") || "[]").filter((item: number) => item !== value.id);
      localStorage.setItem("timewatch-recent", JSON.stringify([value.id, ...recent].slice(0, 6)));
    }).catch(err => setError(err instanceof Error ? err.message : "Не удалось загрузить товар."));
  }, [id]);

  useEffect(() => {
    try { setFavorites(JSON.parse(localStorage.getItem("timewatch-favorites") || "[]")); } catch { setFavorites([]); }
    request<Product[]>("/api/products").then(setAllProducts).catch(() => setAllProducts([]));
  }, []);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setLightboxOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [lightboxOpen]);

  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const gallery = product ? [product.image, "/assets/photo-01.jpg", "/assets/photo-04.jpg", "/assets/photo-05.jpg", "/assets/photo-06.jpg"] : [];
  const wristNumber = Number(wrist) || 17;
  const wristScale = product ? Math.min(1.1, Math.max(.78, product.diameter / (wristNumber * 2.1))) : 1;
  const specs = useMemo(() => product ? [["Механизм", mechanismName[product.mechanism]], ["Диаметр корпуса", `${product.diameter} мм`], ["Материал корпуса", product.case_material], ["Ремешок", product.strap_material], ["Водозащита", product.water_resistance], ["Стекло", product.crystal], ["Циферблат", product.dial_color], ["Страна производства", product.country]] : [], [product]);
  function add() {
    if (!product) return;
    update(current => ({ ...current, [product.id]: Math.min((current[product.id] || 0) + 1, product.stock, 20) }));
    setAdded(true);
  }
  function toggleFavorite() {
    if (!product) return;
    setFavorites(current => {
      const next = current.includes(product.id) ? current.filter(item => item !== product.id) : [...current, product.id];
      localStorage.setItem("timewatch-favorites", JSON.stringify(next));
      return next;
    });
  }
  const isFavorite = product ? favorites.includes(product.id) : false;
  const favoriteProducts = allProducts.filter(item => favorites.includes(item.id));

  return <>
    <header className="header product-header"><a className="logo" href="/">TIME<span>VERA</span></a><nav><a href="/#catalog">Каталог⌄</a><a href="/#story">О бренде</a><a href="/#service">Доставка</a><a href="/#service">Гарантия</a><a href="mailto:hello@timewatch.store">Контакты</a></nav><div className="header-tools"><button aria-label="Поиск">⌕</button><button className={`header-favorite ${favorites.length ? "has-favorites" : ""}`} aria-label={`Избранное, товаров: ${favorites.length}`} onClick={() => setFavoritesOpen(true)}>♡<span>{favorites.length || ""}</span></button><a className="bag" href="/?cart=1" aria-label={`Корзина, товаров: ${count}`}>♧<span>{count}</span></a></div></header>
    <main className="product-detail wrap">
      <div className="detail-breadcrumb"><a href="/">Главная</a><span>/</span><a href="/#catalog">Каталог</a><span>/</span><span>{product?.brand || "Модель"}</span><span>/</span><b>{product?.name || ""}</b></div>
      {error ? <p className="state">{error} <a className="link-button" href="/#catalog">Перейти в каталог</a></p> : !product ? <p className="state">Загружаем товар…</p> : <>
        <div className="detail-grid">
          <div className="detail-gallery"><div className="detail-thumbs">{gallery.map((image, index) => <button key={image} className={activeImage === index ? "active" : ""} onClick={() => { setActiveImage(index); setLightboxOpen(true); }}><img src={image} alt={`Фото ${index + 1}`}/></button>)}</div><button className="detail-image" onClick={() => setLightboxOpen(true)} aria-label="Открыть фото на весь экран"><img src={gallery[activeImage]} alt={`${product.brand} ${product.name}`}/><span className="gallery-count">⌘ {activeImage + 1} / {gallery.length}</span><span className="zoom-hint">⌗</span></button></div>
          <div className="detail-copy"><span className="quality-badge">♢&nbsp; Премиум качество</span><p className="detail-kicker">{product.brand} · {product.mechanism === "automatic" ? "Автоматические часы" : mechanismName[product.mechanism]}</p><h1>{product.name}</h1><p className="detail-subtitle">{product.dial_color.toUpperCase()}</p><p className="detail-description">{product.description || "Модель с выверенными пропорциями и характером, который раскрывается в деталях."}</p><div className="detail-price-row"><p className="detail-price">{money(product.price)}</p><s>{money(Math.round(product.price * 1.16))}</s><span>-14%</span></div><p className="detail-delivery">{product.stock ? "В наличии · отправка в течение 1–2 рабочих дней" : "Ожидаем поступление модели"}</p><div className="detail-actions"><button className="button lime detail-add" disabled={!ready || !product.stock || (cart[product.id] || 0) >= Math.min(product.stock, 20)} onClick={add}>{!product.stock ? "Нет в наличии" : "Добавить в корзину"} <span>♧</span></button><button className={`icon-action ${isFavorite ? "active" : ""}`} aria-label={isFavorite ? "Удалить из избранного" : "Добавить в избранное"} aria-pressed={isFavorite} onClick={toggleFavorite}>{isFavorite ? "♥" : "♡"}</button><button className="icon-action" aria-label="Сравнить модель">⌁</button></div>{added && <p className="added-message" role="status">Добавлено в корзину. <a href="/?cart=1">Перейти к оформлению →</a></p>}<div className="detail-trust"><span><b>♢</b> Официальная<br/>гарантия 5 лет</span><span><b>▣</b> Быстрая<br/>доставка</span><span><b>♧</b> Поддержка<br/>24/7</span></div><button className="appointment-button" onClick={() => setRequestMessage("Заявка на примерку принята. Мы свяжемся с вами")}>Записаться на примерку <span>↗</span></button></div>
        </div>
        <div className="detail-tabs"><a className="active" href="#description">Описание</a><a href="#specs">Характеристики</a><a href="#delivery">Доставка и оплата</a><a href="#reviews">Отзывы (128)</a></div>
        <section className="detail-description-panel" id="description"><div><h2>Безупречный стиль.<br/>Вечная ценность.</h2><p>Эти часы — воплощение элегантности, точности и безупречного вкуса. Стальной корпус, выразительный циферблат и изысканный браслет создают гармоничное сочетание классики и современности.</p></div><img src="/assets/photo-04.jpg" alt="Детали часов"/></section>
        <section className="wrist-section"><div><p className="eyebrow dark">РАЗМЕР НА ЗАПЯСТЬЕ</p><h2>Проверьте посадку</h2><p>Укажите обхват запястья, чтобы понять, насколько крупно будет выглядеть корпус.</p><label>Обхват запястья, см<input type="number" min="12" max="25" value={wrist} onChange={e => setWrist(e.target.value)}/></label></div><div className="wrist-preview"><div className="wrist-line"><span style={{ transform: `scale(${wristScale})` }}>{product.diameter} мм</span></div><small>Примерный масштаб для запястья {wristNumber} см</small></div></section>
        <section className="specs-section" id="specs"><div><p className="eyebrow dark">ХАРАКТЕРИСТИКИ</p><h2>Всё о модели</h2></div><div className="specs-grid">{specs.map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</div></section>
        <section className="detail-bottom" id="delivery"><div><p className="eyebrow dark">КОМПЛЕКТАЦИЯ И ГАРАНТИЯ</p><h2>Готовы к подарку</h2><p>Часы поставляются в фирменной коробке с инструкцией, гарантийной картой и салфеткой для ухода. Перед отправкой менеджер проверяет комплектность и состояние.</p></div><div className="detail-callout"><b>Подходящие ремешки</b><span>Подберём альтернативный ремешок под ваш стиль</span><button onClick={() => setRequestMessage("Запрос на подбор ремешка отправлен")}>Подобрать ремешок ↗</button></div></section>
        {requestMessage && <div className="inline-message" role="status">{requestMessage}<button onClick={() => setRequestMessage("")} aria-label="Закрыть">×</button></div>}
        {favoritesOpen && <div className="favorites-backdrop" onClick={() => setFavoritesOpen(false)}><aside className="favorites-panel" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Избранное"><div className="favorites-head"><h2>Избранное</h2><button onClick={() => setFavoritesOpen(false)} aria-label="Закрыть">×</button></div>{favoriteProducts.length ? <div className="favorites-list">{favoriteProducts.map(item => <a href={`/products/${item.id}`} key={item.id} className="favorite-item"><img src={item.image} alt=""/><span><b>{item.brand}</b>{item.name}<small>{money(item.price)}</small></span><button onClick={event => { event.preventDefault(); setFavorites(current => { const next = current.filter(value => value !== item.id); localStorage.setItem("timewatch-favorites", JSON.stringify(next)); return next; }); }} aria-label="Удалить из избранного">×</button></a>)}</div> : <p className="favorites-empty">Вы ещё не добавили модели в избранное.</p>}</aside></div>}
        {lightboxOpen && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Просмотр фотографии" onClick={() => setLightboxOpen(false)}><button className="lightbox-close" onClick={() => setLightboxOpen(false)} aria-label="Закрыть">×</button><button className="lightbox-prev" onClick={event => { event.stopPropagation(); setActiveImage(index => (index + gallery.length - 1) % gallery.length); }} aria-label="Предыдущее фото">‹</button><img src={gallery[activeImage]} alt={`${product.brand} ${product.name}, крупный план`} onClick={event => event.stopPropagation()}/><button className="lightbox-next" onClick={event => { event.stopPropagation(); setActiveImage(index => (index + 1) % gallery.length); }} aria-label="Следующее фото">›</button></div>}
      </>}
    </main>
  </>;
}
