"use client";

import Link from "next/link";
import { money, type Product } from "./lib";
import { modelLines } from "./models";

export default function ModelGallery({ products, favoriteIds, onFavorite }: {
  products: Product[];
  favoriteIds: number[];
  onFavorite: (product: Product) => void;
}) {
  return <section className="model-gallery-band" id="models" aria-labelledby="model-gallery-title" data-reveal="true">
    <div className="salon model-gallery">
      <header className="model-gallery-heading">
        <div><p className="overline">Time Watch / коллекции</p><h2 id="model-gallery-title">Выберите свой стиль</h2></div>
        <span>Пять направлений<br/>для знакомства с моделями</span>
      </header>
      <div className="model-grid">
        {modelLines.map((model, index) => {
          const lineProducts = products.filter(product => product.collection_slug === model.slug);
          const representative = lineProducts.find(product => product.featured) || lineProducts[0];
          const startingPrice = lineProducts.length ? Math.min(...lineProducts.map(product => product.price)) : null;
          return <article className={`model-tile model-tile-${index + 1}`} key={model.slug} data-reveal="true">
            <Link className="model-tile-image" href={`/collections/${model.slug}`} aria-label={`Открыть коллекцию ${model.name}`}>
            <img src={model.image} alt={`Модели коллекции ${model.name}`} loading="lazy" decoding="async" />
            </Link>
            <div className="model-tile-copy">
              <div className="model-tile-titles"><b>{model.name}</b><small>{model.label}</small></div>
              {startingPrice !== null && <strong>{lineProducts.length > 1 ? `от ${money(startingPrice)}` : money(startingPrice)}</strong>}
            </div>
            <div className="model-tile-actions">
              <Link href={`/collections/${model.slug}`}>Смотреть коллекцию <span aria-hidden="true">↗</span></Link>
              {representative && <button type="button" className={`model-tile-favorite ${favoriteIds.includes(representative.id) ? "active" : ""}`} aria-pressed={favoriteIds.includes(representative.id)} aria-label={favoriteIds.includes(representative.id) ? `Удалить ${representative.name} из избранного` : `Добавить ${representative.name} в избранное`} onClick={() => onFavorite(representative)}>♡</button>}
            </div>
            {representative?.is_demo && <span className="model-tile-demo">Демо · локально</span>}
          </article>;
        })}
      </div>
    </div>
  </section>;
}
