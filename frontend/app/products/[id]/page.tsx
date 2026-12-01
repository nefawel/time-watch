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
  const [wrist, setWrist] = useState("17");
  const [activeImage, setActiveImage] = useState(0);
  const [requestMessage, setRequestMessage] = useState("");

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(id)) { setError("Товар не найден."); return; }
    request<Product>(`/api/products/${id}`).then(value => { setProduct(value); const recent = JSON.parse(localStorage.getItem("timewatch-recent") || "[]").filter((item: number) => item !== value.id); localStorage.setItem("timewatch-recent", JSON.stringify([value.id, ...recent].slice(0, 6))); }).catch(err => setError(err instanceof Error ? err.message : "Не удалось загрузить товар."));
  }, [id]);

  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  function add() {
    if (!product) return;
    update(current => ({ ...current, [product.id]: Math.min((current[product.id] || 0) + 1, product.stock, 20) }));
    setAdded(true);
  }

  const gallery = product ? [product.image, "/assets/photo-01.jpg", "/assets/photo-04.jpg"] : [];
  const wristNumber = Number(wrist) || 17;
  const wristScale = product ? Math.min(1.1, Math.max(.78, product.diameter / (wristNumber * 2.1))) : 1;
  const specs = useMemo(() => product ? [["Механизм", mechanismName[product.mechanism]], ["Диаметр корпуса", `${product.diameter} мм`], ["Материал корпуса", product.case_material], ["Ремешок", product.strap_material], ["Водозащита", product.water_resistance], ["Стекло", product.crystal], ["Циферблат", product.dial_color], ["Страна производства", product.country]] : [], [product]);
  return <>
    <div className="topbar">TIME WATCH · ЧАСЫ ДЛЯ ВАШЕГО ВРЕМЕНИ</div>
    <header className="header"><a className="logo" href="/">TIME<span>WATCH</span><i>.</i></a><nav><a href="/#catalog">Каталог</a><a href="/#story">О магазине</a></nav><a className="bag" href="/?cart=1" aria-label={`Корзина, товаров: ${count}`}>Корзина <span>{count}</span></a></header>
    <main className="product-detail wrap"><a className="detail-back" href="/#catalog">← Вернуться в каталог</a>{error ? <p className="state">{error} <a className="link-button" href="/#catalog">Перейти в каталог</a></p> : !product ? <p className="state">Загружаем товар…</p> : <><div className="detail-grid"><div className="detail-gallery"><div className="detail-image"><img src={gallery[activeImage]} alt={`${product.brand} ${product.name}`}/><span className="zoom-hint">Наведите для приближения</span></div><div className="detail-thumbs">{gallery.map((image, index) => <button key={image} className={activeImage === index ? "active" : ""} onClick={() => setActiveImage(index)}><img src={image} alt=""/></button>)}</div></div><div className="detail-copy"><p className="eyebrow dark">{product.brand} · {product.category}</p><h1>{product.name}</h1>{!product.stock && <p className="detail-availability">Нет в наличии</p>}<p className="detail-price">{money(product.price)}</p><p className="detail-delivery">В наличии · отправка в течение 1–2 рабочих дней</p><p className="detail-description">{product.description || "Модель с выверенными пропорциями и характером, который раскрывается в деталях."}</p><div className="detail-actions"><button className="button lime detail-add" disabled={!ready || !product.stock || (cart[product.id] || 0) >= Math.min(product.stock, 20)} onClick={add}>{!product.stock ? "Нет в наличии" : "Купить"} <span>↗</span></button><button className="button outline-button" onClick={() => setRequestMessage("Менеджер свяжется с вами для оформления заказа")}>В один клик</button></div>{added && <p className="added-message" role="status">Добавлено в корзину. <a href="/?cart=1">Перейти к оформлению →</a></p>}<button className="appointment-button" onClick={() => setRequestMessage("Заявка на примерку принята. Мы свяжемся с вами")}>Записаться на примерку <span>↗</span></button><div className="detail-trust"><span>✓ Проверка подлинности</span><span>✓ Гарантия 24 месяца</span><span>✓ Доставка по России</span></div></div></div><section className="wrist-section"><div><p className="eyebrow dark">РАЗМЕР НА ЗАПЯСТЬЕ</p><h2>Проверьте посадку</h2><p>Укажите обхват запястья, чтобы понять, насколько крупно будет выглядеть корпус.</p><label>Обхват запястья, см<input type="number" min="12" max="25" value={wrist} onChange={e => setWrist(e.target.value)}/></label></div><div className="wrist-preview"><div className="wrist-line"><span style={{ transform: `scale(${wristScale})` }}>{product.diameter} мм</span></div><small>Примерный масштаб для запястья {wristNumber} см</small></div></section><section className="specs-section"><div><p className="eyebrow dark">ХАРАКТЕРИСТИКИ</p><h2>Всё о модели</h2></div><div className="specs-grid">{specs.map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</div></section><section className="detail-bottom"><div><p className="eyebrow dark">КОМПЛЕКТАЦИЯ И ГАРАНТИЯ</p><h2>Готовы к подарку</h2><p>Часы поставляются в фирменной коробке с инструкцией, гарантийной картой и салфеткой для ухода. Перед отправкой менеджер проверяет комплектность и состояние.</p></div><div className="detail-callout"><b>Подходящие ремешки</b><span>Подберём альтернативный ремешок под ваш стиль</span><button onClick={() => setRequestMessage("Запрос на подбор ремешка отправлен")}>Подобрать ремешок ↗</button></div></section>{requestMessage && <div className="inline-message" role="status">{requestMessage}<button onClick={() => setRequestMessage("")} aria-label="Закрыть">×</button></div>}</>}</main>
  </>;
}
