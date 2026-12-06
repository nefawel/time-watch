"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ProductAccordions } from "./sections";
import { useCart } from "../../cart";
import { Product, mechanismName, money, request } from "../../lib";

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { cart, ready, update } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(id)) { setError("Товар не найден."); return; }
    request<Product>(`/api/products/${id}`).then(value => {
      setProduct(value);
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

  const gallery = product ? [...new Set([product.image, ...(product.gallery || [])])] : [];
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
    <main className="product-detail wrap">
      <div className="detail-breadcrumb"><a href="/">Главная</a><span>/</span><a href="/#catalog">Каталог</a><span>/</span><span>{product?.brand || "Модель"}</span><span>/</span><b>{product?.name || ""}</b></div>
      {error ? <p className="state">{error} <a className="link-button" href="/#catalog">Перейти в каталог</a></p> : !product ? <p className="state">Загружаем товар…</p> : <>
        <div className="detail-grid">
          <div className="detail-gallery"><div className="detail-thumbs">{gallery.map((image, index) => <button type="button" key={image} className={activeImage === index ? "active" : ""} onClick={() => setActiveImage(index)}><img src={image} alt={`Фото ${index + 1}`}/></button>)}</div><div><button className="detail-image" onClick={() => setLightboxOpen(true)} aria-label="Открыть фото на весь экран"><img src={gallery[activeImage]} alt={`${product.brand} ${product.name}`}/></button>{product.video && <video className="detail-video" src={product.video} controls preload="metadata" aria-label={`Видео ${product.brand} ${product.name}`} />}</div></div>
          <div className="detail-copy salon-detail"><p className="overline">{product.brand} · {mechanismName[product.mechanism]}</p>
            <h1>{product.name}</h1><p>{product.dial_color} · {product.diameter} мм</p>
            <div className="detail-price-row"><p className="detail-price">{money(product.price)}</p></div>
            <p>{product.stock ? "В наличии" : "Нет в наличии"}</p><div className="buy-row">
              <button className="solid" disabled={!ready || (cart[product.id] || 0) >= Math.min(product.stock, 20)} onClick={add}>Добавить в корзину</button>
              <button className="favorite-toggle" aria-label="В избранное" aria-pressed={isFavorite} onClick={toggleFavorite}>{isFavorite ? "♥" : "♡"}</button></div>
            {added && <p role="status">Добавлено. <a href="/cart">Перейти в корзину →</a></p>}
            {favorites.length > 0 && <button className="under" onClick={()=>setFavoritesOpen(true)}>Моё избранное ({favorites.length})</button>}
          </div>
        </div>
        <ProductAccordions product={product} id={id} />
        {favoritesOpen && <div className="favorites-backdrop" onClick={() => setFavoritesOpen(false)}><aside className="favorites-panel" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Избранное"><div className="favorites-head"><h2>Избранное</h2><button onClick={() => setFavoritesOpen(false)} aria-label="Закрыть">×</button></div>{favoriteProducts.length ? <div className="favorites-list">{favoriteProducts.map(item => <a href={`/products/${item.id}`} key={item.id} className="favorite-item"><img src={item.image} alt=""/><span><b>{item.brand}</b>{item.name}<small>{money(item.price)}</small></span><button onClick={event => { event.preventDefault(); setFavorites(current => { const next = current.filter(value => value !== item.id); localStorage.setItem("timewatch-favorites", JSON.stringify(next)); return next; }); }} aria-label="Удалить из избранного">×</button></a>)}</div> : <p className="favorites-empty">Вы ещё не добавили модели в избранное.</p>}</aside></div>}
        {lightboxOpen && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Просмотр фотографии" onClick={() => setLightboxOpen(false)}><button className="lightbox-close" onClick={() => setLightboxOpen(false)} aria-label="Закрыть">×</button><button className="lightbox-prev" onClick={event => { event.stopPropagation(); setActiveImage(index => (index + gallery.length - 1) % gallery.length); }} aria-label="Предыдущее фото">‹</button><img src={gallery[activeImage]} alt={`${product.brand} ${product.name}, крупный план`} onClick={event => event.stopPropagation()}/><button className="lightbox-next" onClick={event => { event.stopPropagation(); setActiveImage(index => (index + 1) % gallery.length); }} aria-label="Следующее фото">›</button></div>}
      </>}
    </main>
  </>;
}
