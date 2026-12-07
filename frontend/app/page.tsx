"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CatalogBackground, Product, mechanismName, money, request } from "./lib";
import Atelier from "./atelier";
import Hero from "./hero";
import ModelGallery from "./model-gallery";
import { useCart } from "./cart";

const categories = ["Все часы", "Деловые", "Спортивные", "Повседневные", "Подарочные"];

function FeatureIcon({ type }: { type: "mechanism" | "material" | "crystal" }) {
  if (type === "material") return <svg className="feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 8 8-4 8 4-8 4-8-4Z"/><path d="m4 12 8 4 8-4"/><path d="m4 16 8 4 8-4"/></svg>;
  if (type === "crystal") return <svg className="feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5 7 4h10l4 4.5-9 11-9-11Z"/><path d="m3 8.5h18M7 4l5 15 5-15M3 8.5h18"/></svg>;
  return <svg className="feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.2 3.4.6-1.4h4.4l.6 1.4 1.8.8 1.4-.6 3.1 3.1-.6 1.4.8 1.8 1.4.6v4.4l-1.4.6-.8 1.8.6 1.4-3.1 3.1-1.4-.6-1.8.8-.6 1.4H9.8l-.6-1.4-1.8-.8-1.4.6-3.1-3.1.6-1.4-.8-1.8-1.4-.6V9.5l1.4-.6.8-1.8-.6-1.4 3.1-3.1 1.4.6 1.8-.8Z"/><circle cx="12" cy="12" r="3.2"/></svg>;
}

function ProductCard({ product, onAdd }: { product: Product; onAdd: (p: Product) => void }) {
  const gallery = [...new Set([product.image, ...(product.gallery || [])])];
  const [activeImage, setActiveImage] = useState(0);
  const lastPointerX = useRef<number | null>(null);
  const lastImageChangeAt = useRef(0);

  function moveGallery(event: React.MouseEvent<HTMLAnchorElement>) {
    if (gallery.length < 2) return;
    if (lastPointerX.current === null) {
      lastPointerX.current = event.clientX;
      return;
    }
    const delta = event.clientX - lastPointerX.current;
    if (Math.abs(delta) < 52 || Date.now() - lastImageChangeAt.current < 320) return;
    setActiveImage(current => Math.max(0, Math.min(gallery.length - 1, current + (delta > 0 ? 1 : -1))));
    lastPointerX.current = event.clientX;
    lastImageChangeAt.current = Date.now();
  }

  return <article className="product"><div className="product-media"><a href={`/products/${product.id}`} className="product-image product-link" onMouseEnter={event => { lastPointerX.current = event.clientX; }} onMouseMove={moveGallery} onMouseLeave={() => { setActiveImage(0); lastPointerX.current = null; lastImageChangeAt.current = 0; }} aria-label={`${product.brand} ${product.name}, фото ${activeImage + 1} из ${gallery.length}`}><img className="product-image-main" src={gallery[activeImage]} alt={`${product.brand} ${product.name}`} loading="lazy"/>{!product.stock && <span className="tag">НЕТ В НАЛИЧИИ</span>}</a></div><div className="product-info"><div><p className="product-brand">{product.brand}</p><h3><a href={`/products/${product.id}`}>{product.name}</a></h3><div className="product-features"><span><FeatureIcon type="mechanism" />{mechanismName[product.mechanism]}</span><span><FeatureIcon type="material" />{product.case_material}</span><span><FeatureIcon type="crystal" />{product.crystal === "Сапфировое" ? "Сапфир" : product.crystal}</span></div></div><strong>{money(product.price)}</strong></div><div className="product-actions"><button className="add" disabled={!product.stock} onClick={() => onAdd(product)}>{product.stock ? "Добавить в корзину" : "Нет в наличии"}<span>→</span></button></div></article>;
}

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogBackground, setCatalogBackground] = useState<CatalogBackground>({ url: null, kind: null });
  const [category, setCategory] = useState("Все часы");
  const [mechanism, setMechanism] = useState("all");
  const [brand, setBrand] = useState("all");
  const [gender, setGender] = useState("all");
  const [country, setCountry] = useState("all");
  const [maxPrice, setMaxPrice] = useState("all");
  const [diameter, setDiameter] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [view, setView] = useState<"wide" | "compact">("wide");
  const { cart, ready: cartReady, update: updateCart } = useCart();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadProducts = () => request<Product[]>("/api/products").then(setProducts).then(() => setError("")).catch(() => setError("Не удалось загрузить каталог. Проверьте, запущен ли сервер."));
  useEffect(() => {
    loadProducts().finally(() => setLoading(false));
    request<CatalogBackground>("/api/catalog-background").then(setCatalogBackground).catch(() => setCatalogBackground({ url: null, kind: null }));
    if (new URLSearchParams(window.location.search).get("cart") === "1") window.location.replace("/cart");
  }, []);
  const brands = useMemo(() => Array.from(new Set(products.map(p => p.brand))), [products]);
  const filtered = useMemo(() => products.filter(p => {
    const text = `${p.brand} ${p.name}`.toLowerCase();
    const priceOk = maxPrice === "all" || (maxPrice === "100000+" ? p.price >= 100000 : p.price <= Number(maxPrice));
    return (category === "Все часы" || p.category === category) && (mechanism === "all" || p.mechanism === mechanism) && (brand === "all" || p.brand === brand) && (gender === "all" || p.gender === gender) && (country === "all" || p.country === country) && (diameter === "all" || (diameter === "small" ? p.diameter < 38 : diameter === "large" ? p.diameter >= 41 : p.diameter >= 38 && p.diameter <= 40)) && priceOk && text.includes(query.toLowerCase().trim());
  }), [products, category, mechanism, brand, gender, country, maxPrice, diameter, query]);
  const sorted = useMemo(() => [...filtered].sort((a, b) => sort === "price-low" ? a.price - b.price : sort === "price-high" ? b.price - a.price : sort === "name" ? a.name.localeCompare(b.name) : Number(b.featured) - Number(a.featured) || a.id - b.id), [filtered, sort]);
  const featured = products.find(p=>p.featured) || products[0];
  function add(product: Product) {
    if (!cartReady) return;
    if ((cart[product.id] || 0) >= Math.min(20, product.stock)) { setMessage("Достигнуто доступное количество."); return; }
    updateCart(current=>({...current, [product.id]:Math.min((current[product.id] || 0)+1,product.stock,20)}));
    setMessage("«" + product.name + "» добавлены в корзину.");
  }
  function resetFilters() { setCategory("Все часы"); setMechanism("all"); setBrand("all"); setGender("all"); setCountry("all"); setMaxPrice("all"); setDiameter("all"); setQuery(""); setSort("featured"); }
  return <main id="top"><Hero background={catalogBackground} poster={catalogBackground.url === "/assets/imperial-tourbillon.webm" ? "/assets/imperial-tourbillon-poster.webp" : featured?.image || "/assets/hero.jpg"}/>
    <ModelGallery />
    <section className="salon shop-collection" id="catalog">
      <p className="overline">Time Watch / Коллекция</p><div className="collection-title"><h1>Каталог часов</h1><a href="#atelier">В мастерскую ↓</a></div>
      <div className="shop-tools"><button onClick={()=>setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}>Фильтры {filtersOpen ? "−" : "+"}</button>
        <label>Порядок <select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Рекомендуемые</option><option value="price-low">Сначала дешевле</option><option value="price-high">Сначала дороже</option><option value="name">По названию</option></select></label>
        <button onClick={()=>setView(view==="wide" ? "compact" : "wide")} aria-pressed={view==="compact"}>Компактный вид</button></div>
      {filtersOpen && <div className="shop-filters"><label>Поиск<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Бренд или модель"/></label><label>Категория<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(x => <option key={x}>{x}</option>)}</select></label><label>Бренд<select value={brand} onChange={e => setBrand(e.target.value)}><option value="all">Все бренды</option>{brands.map(x => <option key={x}>{x}</option>)}</select></label><label>Цена<select value={maxPrice} onChange={e => setMaxPrice(e.target.value)}><option value="all">Любая цена</option><option value="50000">До 50 000 ₽</option><option value="100000">До 100 000 ₽</option><option value="100000+">От 100 000 ₽</option></select></label><label>Механизм<select value={mechanism} onChange={e => setMechanism(e.target.value)}><option value="all">Любой</option><option value="automatic">Автоматика</option><option value="mechanical">Механика</option><option value="quartz">Кварц</option></select></label><label>Диаметр корпуса<select value={diameter} onChange={e => setDiameter(e.target.value)}><option value="all">Любой размер</option><option value="small">До 38 мм</option><option value="medium">38–40 мм</option><option value="large">От 41 мм</option></select></label><label>Коллекция<select value={gender} onChange={e => setGender(e.target.value)}><option value="all">Мужские и женские</option><option>Мужские</option><option>Женские</option><option>Унисекс</option></select></label><label>Страна<select value={country} onChange={e => setCountry(e.target.value)}><option value="all">Любая страна</option>{Array.from(new Set(products.map(p => p.country))).map(x => <option key={x}>{x}</option>)}</select></label><button className="under" onClick={resetFilters}>Сбросить фильтры</button></div>}
      {loading ? <p>Загружаем каталог…</p> : error ? <p role="alert">{error} <button onClick={loadProducts}>Повторить</button></p> :
      sorted.length ? <div className={sorted.length === 1 ? "catalog-pair" : ""}><div className={"shop-cards " + view}>{sorted.map(product=><ProductCard key={product.id} product={product} onAdd={add}/>)}</div>{sorted.length === 1 && sorted[0].gallery?.length > 1 && <a className="catalog-detail-photo" href={"/products/"+sorted[0].id+"/specs"}><img src={sorted[0].gallery.find(url=>url!==sorted[0].image) || sorted[0].image} alt={"Циферблат "+sorted[0].name}/><span>Характеристики модели ↗</span></a>}</div> :
      <p>Модели не найдены. <button className="under" onClick={resetFilters}>Сбросить фильтры</button></p>}
    </section><Atelier/>
    {message && <div className="shop-toast" role="status">{message} <a href="/cart">В корзину →</a><button onClick={()=>setMessage("")} aria-label="Закрыть уведомление">×</button></div>}
    </main>;
}
