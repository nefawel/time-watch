"use client";

import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Product, money, request, structuredDataJson } from "../../lib";
import { modelLines } from "../../models";

export default function CollectionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [products, setProducts] = useState<Product[]>([]);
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
      {initialLoading ? <p role="status">Загружаем часы коллекции…</p> : visibleError && !visibleProducts.length ? <p role="alert">{visibleError} <button type="button" onClick={() => setAttempt(value => value + 1)}>Повторить</button></p> : visibleProducts.length ? <div className="shop-cards collection-products-grid">{visibleProducts.map(product => <article className="product" key={product.id}><Link className="product-image" href={`/products/${product.id}`}><img src={product.image} alt={`${product.brand} ${product.name}`} />{product.is_demo && <span className="demo-badge collection-demo-badge">Локальный макет</span>}</Link><div className="product-info"><div><p className="product-brand">{product.brand}</p><h3><Link href={`/products/${product.id}`}>{product.name}</Link></h3></div><strong>{money(product.price)}</strong></div></article>)}</div> : <p>В этой коллекции пока нет товаров.</p>}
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
  </main>;
}
