"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Product, money, request } from "../../lib";
import { modelLines } from "../../models";

export default function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const [slug, setSlug] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { params.then(value => setSlug(value.slug)); }, [params]);
  const model = modelLines.find(item => item.slug === slug);
  useEffect(() => { if (!slug) return; request<Product[]>("/api/products").then(setProducts).finally(() => setLoading(false)); }, [slug]);
  if (!model) return null;
  const collectionProducts = products.filter(product => product.collection_slug === model.slug);

  return <main className="salon model-page collection-page">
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
      {loading ? <p>Загружаем часы коллекции…</p> : collectionProducts.length ? <div className="shop-cards collection-products-grid">{collectionProducts.map(product => <article className="product" key={product.id}><Link className="product-image" href={`/products/${product.id}`}><img src={product.image} alt={`${product.brand} ${product.name}`} /></Link><div className="product-info"><div><p className="product-brand">{product.brand}</p><h3><Link href={`/products/${product.id}`}>{product.name}</Link></h3></div><strong>{money(product.price)}</strong></div></article>)}</div> : <p>В этой коллекции пока нет часов. Добавьте товар в админке и выберите эту модель в поле «Коллекция».</p>}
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
