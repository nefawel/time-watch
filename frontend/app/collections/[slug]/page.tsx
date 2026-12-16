"use client";

import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Product, mechanismName, money, request, structuredDataJson } from "../../lib";
import { ProductCard } from "../../product-card";
import { modelLines } from "../../models";

export default function CollectionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [products, setProducts] = useState<Product[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [compareProducts, setCompareProducts] = useState<Product[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loadedRequest, setLoadedRequest] = useState("");
  const loadMoreRequest = useRef(0);
  const model = modelLines.find(item => item.slug === slug);
  const requestKey = `${slug}:${attempt}`;
  const requestKeyRef = useRef(requestKey);
  requestKeyRef.current = requestKey;
  useEffect(() => {
    const syncFavorites = () => {
      try {
        const saved = JSON.parse(window.localStorage.getItem("timewatch-favorites") || "[]");
        setFavoriteIds(Array.isArray(saved) ? saved.filter((id): id is number => Number.isInteger(id)) : []);
      } catch {
        setFavoriteIds([]);
      }
    };
    syncFavorites();
    window.addEventListener("storage", syncFavorites);
    window.addEventListener("timewatch:favorites", syncFavorites);
    return () => {
      window.removeEventListener("storage", syncFavorites);
      window.removeEventListener("timewatch:favorites", syncFavorites);
    };
  }, []);
  useEffect(() => {
    if (!compareOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setCompareOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [compareOpen]);
  useEffect(() => {
    let active = true;
    loadMoreRequest.current += 1;
    setLoading(true);
    setLoadingMore(false);
    setLoadedRequest(requestKey);
    setProducts([]);
    setTotal(0);
    setError("");
    request<{ items: Product[]; total: number }>(`/api/catalog?collection=${encodeURIComponent(slug)}&limit=24&offset=0`)
      .then(value => { if (active) { setProducts(value.items); setTotal(value.total); } })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Не удалось загрузить товары коллекции"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestKey, slug]);
  if (!model) notFound();
  const currentRequest = loadedRequest === requestKey;
  const visibleProducts = currentRequest ? products : [];
  const visibleTotal = currentRequest ? total : 0;
  const visibleError = currentRequest ? error : "";
  const initialLoading = !currentRequest || loading;

  async function loadMore() {
    const requestId = ++loadMoreRequest.current;
    const requestKeyAtStart = requestKey;
    setLoadingMore(true);
    setError("");
    try {
      const value = await request<{ items: Product[]; total: number }>(`/api/catalog?collection=${encodeURIComponent(slug)}&limit=24&offset=${products.length}`);
      if (requestId !== loadMoreRequest.current || requestKeyAtStart !== requestKeyRef.current) return;
      setProducts(current => [...current, ...value.items]);
      setTotal(value.total);
    } catch (cause) {
      if (requestId !== loadMoreRequest.current || requestKeyAtStart !== requestKeyRef.current) return;
      setError(cause instanceof Error ? cause.message : "Не удалось загрузить остальные товары");
    } finally {
      if (requestId === loadMoreRequest.current && requestKeyAtStart === requestKeyRef.current) setLoadingMore(false);
    }
  }

  function toggleFavorite(product: Product) {
    setFavoriteIds(current => {
      const next = current.includes(product.id) ? current.filter(id => id !== product.id) : [...current, product.id];
      window.localStorage.setItem("timewatch-favorites", JSON.stringify(next));
      window.dispatchEvent(new Event("timewatch:favorites"));
      return next;
    });
  }

  function toggleCompare(product: Product) {
    setCompareProducts(current => {
      if (current.some(item => item.id === product.id)) return current.filter(item => item.id !== product.id);
      if (current.length >= 3) return current;
      return [...current, product];
    });
  }

  const compareRows = [
    { label: "Цена", value: (product: Product) => money(product.price) },
    { label: "Механизм", value: (product: Product) => product.mechanism ? mechanismName[product.mechanism] : "—" },
    { label: "Корпус", value: (product: Product) => product.case_material || "—" },
    { label: "Стекло", value: (product: Product) => product.crystal || "—" },
    { label: "Водозащита", value: (product: Product) => product.water_resistance || "—" },
  ];

  return <main className="salon model-page collection-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredDataJson({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: model.name,
      url: new URL(`/collections/${model.slug}`, process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").toString(),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: total,
        itemListElement: products.map((product, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "Product",
            name: `${product.brand} ${product.name}`,
            url: new URL(`/products/${product.id}`, process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").toString(),
          },
        })),
      },
    }) }} />
    <Link className="back-link" href="/#models">← Все коллекции</Link>
    <div className="model-page-intro">
      <div>
        <p className="overline">Коллекция · {model.label}</p>
        <h1>{model.name}</h1>
        <p>{model.description}</p>
        <Link className="solid model-catalog-link" href="/#catalog">Смотреть все часы</Link>
      </div>
      <div className="model-page-hero"><img src={model.image} alt={model.name} /></div>
    </div>
    <section className="collection-products" aria-labelledby="collection-products-title">
      <p className="overline">Товары коллекции</p>
      <h2 id="collection-products-title">Часы {model.name}</h2>
      {!initialLoading && visibleProducts.some(product => product.is_demo) && <p className="demo-catalog-note">Локальный просмотр · демонстрационные модели, цены и характеристики вымышлены и не предназначены для продажи.</p>}
      {initialLoading ? <p role="status">Загружаем часы коллекции…</p> : visibleError && !visibleProducts.length ? <p role="alert">{visibleError} <button type="button" onClick={() => setAttempt(value => value + 1)}>Повторить</button></p> : visibleProducts.length ? <div className="shop-cards collection-products-grid">{visibleProducts.map(product => <ProductCard key={product.id} product={product} isFavorite={favoriteIds.includes(product.id)} onFavorite={toggleFavorite} isCompared={compareProducts.some(item => item.id === product.id)} onCompare={toggleCompare} />)}</div> : <p>В этой коллекции пока нет товаров.</p>}
      {!initialLoading && visibleProducts.length > 0 && visibleError && <p role="alert">{visibleError} <button type="button" onClick={loadMore}>Повторить</button></p>}
      {!initialLoading && visibleProducts.length < visibleTotal && <button type="button" className="solid model-catalog-link" onClick={loadMore} disabled={loadingMore}>{loadingMore ? "Загружаем…" : "Показать ещё"}</button>}
    </section>
    <section className="related-models" aria-labelledby="collection-selection-title">
      <p className="overline">Продолжить выбор</p>
      <h2 id="collection-selection-title">Другие коллекции</h2>
      <div className="related-models-grid">
        {modelLines.filter(item => item.slug !== model.slug).map(item => <Link href={`/collections/${item.slug}`} key={item.slug}>
          <img src={item.image} alt="" />
          <span>{item.name} <b>↗</b></span>
        </Link>)}
      </div>
    </section>
    {compareProducts.length > 0 && <aside className="compare-tray" aria-label="Выбранные для сравнения модели">
      <div><b>Сравнение коллекции</b><span>{compareProducts.map(item => item.name).join(" · ")}</span></div>
      <button type="button" onClick={() => setCompareOpen(true)}>Сравнить ({compareProducts.length})</button>
      <button type="button" className="compare-clear" aria-label="Очистить сравнение" onClick={() => setCompareProducts([])}>×</button>
    </aside>}
    {compareOpen && <div className="compare-backdrop" onClick={() => setCompareOpen(false)}>
      <section className="compare-dialog" role="dialog" aria-modal="true" aria-labelledby="collection-compare-title" tabIndex={-1} onClick={event => event.stopPropagation()}>
        <div className="compare-dialog-head"><div><p className="overline">До трёх моделей</p><h2 id="collection-compare-title">Сравнение</h2></div><button type="button" aria-label="Закрыть сравнение" onClick={() => setCompareOpen(false)}>×</button></div>
        <div className="compare-table" style={{ "--compare-columns": compareProducts.length } as React.CSSProperties}>
          <div className="compare-row compare-row-label"><span>Модель</span>{compareProducts.map(product => <b key={product.id}>{product.brand} {product.name}</b>)}</div>
          {compareRows.map(row => <div className="compare-row" key={row.label}><span>{row.label}</span>{compareProducts.map(product => <span key={product.id}>{row.value(product)}</span>)}</div>)}
        </div>
        <div className="compare-dialog-actions"><button className="under" type="button" onClick={() => setCompareProducts([])}>Очистить сравнение</button><button className="solid" type="button" onClick={() => setCompareOpen(false)}>Готово</button></div>
      </section>
    </div>}
  </main>;
}
