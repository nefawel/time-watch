"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useCart } from "../../cart";
import { Product, mechanismName, money, request } from "../../lib";

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { cart, ready, update } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(id)) { setError("Товар не найден."); return; }
    request<Product>(`/api/products/${id}`).then(setProduct).catch(err => setError(err instanceof Error ? err.message : "Не удалось загрузить товар."));
  }, [id]);

  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  function add() {
    if (!product) return;
    update(current => ({ ...current, [product.id]: Math.min((current[product.id] || 0) + 1, product.stock, 20) }));
    setAdded(true);
  }

  return <>
    <div className="topbar">TIME WATCH · ЧАСЫ ДЛЯ ВАШЕГО ВРЕМЕНИ</div>
    <header className="header"><a className="logo" href="/">TIME<span>WATCH</span><i>.</i></a><nav><a href="/#catalog">Каталог</a><a href="/#story">О магазине</a></nav><a className="bag" href="/?cart=1" aria-label={`Корзина, товаров: ${count}`}>Корзина <span>{count}</span></a></header>
    <main className="product-detail wrap"><a className="detail-back" href="/#catalog">← Вернуться в каталог</a>{error ? <p className="state">{error} <a className="link-button" href="/#catalog">Перейти в каталог</a></p> : !product ? <p className="state">Загружаем товар…</p> : <div className="detail-grid"><div className="detail-image"><img src={product.image} alt={`${product.brand} ${product.name}`}/></div><div className="detail-copy"><p className="eyebrow dark">{product.brand}</p><h1>{product.name}</h1>{!product.stock && <p className="detail-availability">Нет в наличии</p>}<p className="detail-price">{money(product.price)}</p><p className="detail-description">{product.description || "Подробное описание модели появится здесь."}</p><div className="detail-spec"><span>Механизм</span><b>{mechanismName[product.mechanism]}</b></div><button className="button lime detail-add" disabled={!ready || !product.stock || (cart[product.id] || 0) >= Math.min(product.stock, 20)} onClick={add}>{!product.stock ? "Нет в наличии" : "Добавить в корзину"} <span>+</span></button>{added && <p className="added-message" role="status">Добавлено в корзину. <a href="/?cart=1">Перейти к оформлению →</a></p>}<p className="detail-note">Товары и цены в текущей версии тестовые. Оплата и доставка пока не подключены.</p></div></div>}</main>
  </>;
}
