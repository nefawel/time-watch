"use client";

import { memo, useRef, useState, type MouseEvent } from "react";
import { isVideoMediaUrl, mechanismName, money, type Product } from "./lib";
import { ProductMedia } from "./product-media";

type ProductCardProps = {
  product: Product;
  onAdd?: (product: Product) => void;
  isFavorite?: boolean;
  onFavorite?: (product: Product) => void;
  isCompared?: boolean;
  onCompare?: (product: Product) => void;
};

type FeatureKind = "mechanism" | "material" | "crystal";

function FeatureIcon({ type }: { type: FeatureKind }) {
  if (type === "material") return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3.5 8 8.5-4.5L20.5 8 12 12.5 3.5 8Z"/><path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5"/></svg>;
  if (type === "crystal") return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8.5 7.4 4h9.2l3.9 4.5L12 20 3.5 8.5Z"/><path d="M3.5 8.5h17M7.4 4 12 20 16.6 4"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.7"/><path d="M12 7v5l3.2 2M9 2.8h6M12 3v1.3"/></svg>;
}

function ProductCardComponent({ product, onAdd, isFavorite = false, onFavorite, isCompared = false, onCompare }: ProductCardProps) {
  const gallery = [...new Set([product.image, ...(product.gallery || [])])];
  const poster = product.gallery?.find((item) => !isVideoMediaUrl(item));
  const [activeImage, setActiveImage] = useState(0);
  const lastPointerX = useRef<number | null>(null);
  const lastImageChangeAt = useRef(0);
  const available = product.available_stock ?? product.stock;
  const features = product.specs_verified ? [
    ...(product.mechanism ? [{ type: "mechanism" as const, label: mechanismName[product.mechanism], title: "Механизм" }] : []),
    ...(product.case_material ? [{ type: "material" as const, label: product.case_material, title: "Корпус" }] : []),
    ...(product.crystal ? [{ type: "crystal" as const, label: product.crystal, title: "Стекло" }] : []),
  ] : [];
  const productUrl = "/products/" + product.id;

  function moveGallery(event: MouseEvent<HTMLAnchorElement>) {
    if (gallery.length < 2) return;
    if (lastPointerX.current === null) { lastPointerX.current = event.clientX; return; }
    const delta = event.clientX - lastPointerX.current;
    if (Math.abs(delta) < 52 || Date.now() - lastImageChangeAt.current < 320) return;
    setActiveImage(current => Math.max(0, Math.min(gallery.length - 1, current + (delta > 0 ? 1 : -1))));
    lastPointerX.current = event.clientX;
    lastImageChangeAt.current = Date.now();
  }

  return <article className="product" data-reveal="true">
    <div className="product-media">
      <a href={productUrl} className="product-image product-link" onMouseEnter={event => { lastPointerX.current = event.clientX; }} onMouseMove={moveGallery} onMouseLeave={() => { setActiveImage(0); lastPointerX.current = null; lastImageChangeAt.current = 0; }} aria-label={product.brand + " " + product.name + ", фото " + (activeImage + 1) + " из " + gallery.length}>
        <ProductMedia className="product-image-main" src={gallery[activeImage]} alt="" poster={poster} loading="lazy" preload={activeImage === 0 ? "metadata" : "none"} />
      </a>
      {onFavorite && <button type="button" className={"card-favorite " + (isFavorite ? "active" : "")} aria-label={isFavorite ? "Удалить " + product.name + " из избранного" : "Добавить " + product.name + " в избранное"} aria-pressed={isFavorite} onClick={() => onFavorite(product)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" /></svg>
      </button>}
    </div>
    <div className="product-info">
      <svg className="product-wave" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10C16 3 23 5 34 12c12 8 20 18 31 10C78 15 87 5 100 9v19H0Z" /></svg>
      <p className="product-brand">{product.brand}</p>
      <div className="product-heading">
        <h3><a href={productUrl}>{product.name}</a></h3>
        <strong>{money(product.price)}</strong>
      </div>
      {features.length > 0 && <div className="product-features" aria-label="Характеристики модели">
        {features.map(feature => <span className="product-feature" key={feature.type}>
          <FeatureIcon type={feature.type} /><span><small>{feature.title}</small><b>{feature.label}</b></span>
        </span>)}
      </div>}
      <div className="product-actions">
        <a className="product-details" href={productUrl}>Подробнее <span aria-hidden="true">→</span></a>
        {onAdd && <button type="button" className="product-icon-action" aria-label={available ? "Добавить " + product.name + " в корзину" : product.name + " нет в наличии"} disabled={!available} onClick={() => onAdd(product)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16l-1.1 12H5.1L4 8Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></svg>
        </button>}
        {onCompare && <button type="button" className={"product-icon-action " + (isCompared ? "active" : "")} aria-label={isCompared ? "Убрать " + product.name + " из сравнения" : "Сравнить " + product.name} aria-pressed={isCompared} onClick={() => onCompare(product)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M5 6h14M7 6l-4 8h8L7 6Zm10 0-4 8h8l-4-8ZM8 21h8"/></svg>
        </button>}
      </div>
    </div>
  </article>;
}

export const ProductCard = memo(ProductCardComponent);
