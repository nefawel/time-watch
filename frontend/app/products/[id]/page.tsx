"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { ProductAccordions } from "./sections";
import { useCart } from "../../cart";
import { Product, isVideoMediaUrl, mechanismName, money, request, structuredDataJson } from "../../lib";
import { ProductMedia } from "../../product-media";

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
  const touchStartX = useRef<number | null>(null);
  const suppressTapUntil = useRef(0);
  const gallery = product ? [...new Set([product.image, ...(product.gallery || [])])] : [];

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(id)) { setError("Товар не найден."); return; }
    request<Product>(`/api/products/${id}`).then(value => {
      setProduct(value);
      try {
        const previous: unknown = JSON.parse(localStorage.getItem("timewatch-recently-viewed") || "[]");
        const ids = Array.isArray(previous) ? previous.filter((item): item is number => Number.isInteger(item)) : [];
        localStorage.setItem("timewatch-recently-viewed", JSON.stringify([value.id, ...ids.filter(item => item !== value.id)].slice(0, 8)));
      } catch {
        localStorage.setItem("timewatch-recently-viewed", JSON.stringify([value.id]));
      }
    }).catch(err => setError(err instanceof Error ? err.message : "Не удалось загрузить товар."));
  }, [id]);

  useEffect(() => {
    try { setFavorites(JSON.parse(localStorage.getItem("timewatch-favorites") || "[]")); } catch { setFavorites([]); }
    request<Product[]>("/api/products").then(setAllProducts).catch(() => setAllProducts([]));
  }, []);

  useEffect(() => {
    if (!lightboxOpen && !favoritesOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = document.querySelector<HTMLElement>(lightboxOpen ? ".lightbox" : ".favorites-panel");
    const focusable = () => dialog?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [];
    focusable()[0]?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setLightboxOpen(false); setFavoritesOpen(false); }
      if (lightboxOpen && gallery.length > 1 && event.key === "ArrowLeft") setActiveImage(index => (index + gallery.length - 1) % gallery.length);
      if (lightboxOpen && gallery.length > 1 && event.key === "ArrowRight") setActiveImage(index => (index + 1) % gallery.length);
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [lightboxOpen, favoritesOpen, gallery.length]);

  function onGalleryTouchStart(event: React.TouchEvent<HTMLButtonElement>) {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
  }
  function onGalleryTouchEnd(event: React.TouchEvent<HTMLButtonElement>) {
    const start = touchStartX.current;
    const end = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    if (start === null || end === undefined || gallery.length < 2 || Math.abs(end - start) < 48) return;
    event.preventDefault();
    suppressTapUntil.current = Date.now() + 500;
    setActiveImage(index => (index + (end < start ? 1 : gallery.length - 1)) % gallery.length);
  }
  function add() {
    if (!product) return;
    const available = product.available_stock ?? product.stock;
    update(current => ({ ...current, [product.id]: Math.min((current[product.id] || 0) + 1, available, 20) }));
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
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredDataJson({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Product",
              name: `${product.brand} ${product.name}`,
              description: product.description,
              image: gallery.filter((image) => !isVideoMediaUrl(image)).map((image) => new URL(image, process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").toString()),
              brand: { "@type": "Brand", name: product.brand },
              offers: { "@type": "Offer", priceCurrency: "RUB", price: product.price, availability: (product.available_stock ?? product.stock) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: new URL(`/products/${product.id}`, process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").toString() },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Главная", item: new URL("/", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").toString() },
                { "@type": "ListItem", position: 2, name: "Каталог", item: new URL("/#catalog", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").toString() },
                { "@type": "ListItem", position: 3, name: `${product.brand} ${product.name}`, item: new URL(`/products/${product.id}`, process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").toString() },
              ],
            },
          ],
        }) }} />
        <div className="detail-grid" data-reveal="true">
          <div className="detail-gallery"><div className="detail-thumbs" role="group" aria-label="Медиа товара">{gallery.map((image, index) => <button type="button" key={image} className={activeImage === index ? "active" : ""} aria-label={`Показать ${isVideoMediaUrl(image) ? "видео" : "фото"} ${index + 1}`} aria-pressed={activeImage === index} onClick={() => setActiveImage(index)}><ProductMedia className="detail-thumb-media" src={image} alt="" poster={product.gallery.find((item) => !isVideoMediaUrl(item))} autoPlay={false} loop={false} preload="metadata" loading={index < 3 ? "eager" : "lazy"} />{isVideoMediaUrl(image) && <span className="detail-thumb-play" aria-hidden="true">▶</span>}</button>)}</div><div><button className="detail-image" onClick={() => { if (Date.now() >= suppressTapUntil.current) setLightboxOpen(true); }} onTouchStart={onGalleryTouchStart} onTouchEnd={onGalleryTouchEnd} aria-label={`${isVideoMediaUrl(gallery[activeImage]) ? "Видео" : "Фото"} ${activeImage + 1} из ${gallery.length}. Нажмите для увеличения, проведите пальцем для смены.`}><ProductMedia className="detail-image-media" src={gallery[activeImage]} alt="" poster={product.gallery.find((image) => !isVideoMediaUrl(image))} loading="eager" fetchPriority="high" /><span className="gallery-count">{activeImage + 1} / {gallery.length}</span><span className="zoom-hint">Увеличить</span></button>{product.video && product.video !== product.image && <video className="detail-video" src={product.video} controls preload="none" aria-label={`Видео ${product.brand} ${product.name}`} />}</div></div>
          <div className="detail-copy salon-detail"><p className="overline">{[product.brand, product.specs_verified && product.mechanism ? mechanismName[product.mechanism] : ""].filter(Boolean).join(" · ")}</p>
            {product.is_demo && <p className="demo-product-note">Демонстрационная модель · только локальный макет</p>}
            <h1>{product.name}</h1>{product.sku && <p className="detail-sku">Артикул {product.sku}</p>}
            {product.specs_verified && <p className="detail-subtitle">{[product.dial_color, product.diameter ? `${product.diameter} мм` : ""].filter(Boolean).join(" · ")}</p>}
            {product.description && <p className="detail-description">{product.description}</p>}
            <div className="detail-price-row"><p className="detail-price">{money(product.price)}</p></div>
            <p className="detail-stock">{(product.available_stock ?? product.stock) ? `В наличии ${(product.available_stock ?? product.stock)} шт.` : "Нет в наличии"}</p><div className="buy-row">
              <button className="solid" disabled={!ready || (cart[product.id] || 0) >= Math.min(product.available_stock ?? product.stock, 20)} onClick={add}>Добавить в корзину</button>
              <button className="favorite-toggle" aria-label="В избранное" aria-pressed={isFavorite} onClick={toggleFavorite}>{isFavorite ? "♥" : "♡"}</button></div>
            {added && <p role="status">Добавлено. <a href="/cart">Перейти в корзину →</a></p>}
            {favorites.length > 0 && <button className="under" onClick={()=>setFavoritesOpen(true)}>Моё избранное ({favorites.length})</button>}
            <nav className="detail-purchase-links" aria-label="Информация о покупке"><a href="/payment-delivery">Оплата и доставка <span>↗</span></a><a href="/returns">Возврат и обмен <span>↗</span></a>{product.specs_verified && product.warranty_terms && <a href="/terms">Условия гарантии <span>↗</span></a>}</nav>
          </div>
        </div>
        <ProductAccordions product={product} id={id} />
        {favoritesOpen && <div className="favorites-backdrop" onClick={() => setFavoritesOpen(false)}><aside className="favorites-panel" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="product-favorites-title" tabIndex={-1}><div className="favorites-head"><h2 id="product-favorites-title">Избранное</h2><button type="button" onClick={() => setFavoritesOpen(false)} aria-label="Закрыть">×</button></div>{favoriteProducts.length ? <div className="favorites-list">{favoriteProducts.map(item => <div key={item.id} className="favorite-item"><a href={`/products/${item.id}`} className="favorite-item-link"><ProductMedia src={item.image} alt="" poster={item.gallery.find((image) => !isVideoMediaUrl(image))} loading="lazy"/><span><b>{item.brand}</b>{item.name}<small>{money(item.price)}</small></span></a><button type="button" onClick={() => { setFavorites(current => { const next = current.filter(value => value !== item.id); localStorage.setItem("timewatch-favorites", JSON.stringify(next)); return next; }); }} aria-label={`Удалить ${item.name} из избранного`}>×</button></div>)}</div> : <p className="favorites-empty">Вы ещё не добавили модели в избранное.</p>}</aside></div>}
        {lightboxOpen && <div className="lightbox" role="dialog" aria-modal="true" aria-label={isVideoMediaUrl(gallery[activeImage]) ? "Просмотр видео" : "Просмотр фотографии"} tabIndex={-1} onClick={() => setLightboxOpen(false)}><button className="lightbox-close" onClick={() => setLightboxOpen(false)} aria-label="Закрыть">×</button>{gallery.length > 1 && <button className="lightbox-prev" onClick={event => { event.stopPropagation(); setActiveImage(index => (index + gallery.length - 1) % gallery.length); }} aria-label="Предыдущее медиа">‹</button>}<div className="lightbox-content" onClick={event => event.stopPropagation()}><ProductMedia className="lightbox-media" src={gallery[activeImage]} alt="" poster={product.gallery.find((image) => !isVideoMediaUrl(image))} controls={isVideoMediaUrl(gallery[activeImage])} autoPlay={isVideoMediaUrl(gallery[activeImage])} loading="eager" /></div>{gallery.length > 1 && <button className="lightbox-next" onClick={event => { event.stopPropagation(); setActiveImage(index => (index + 1) % gallery.length); }} aria-label="Следующее медиа">›</button>}</div>}
      </>}
    </main>
  </>;
}
