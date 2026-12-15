"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CatalogBackground, Product, mechanismName, money, request } from "./lib";
import Atelier from "./atelier";
import DatejustFilm from "./datejust-film";
import Hero from "./hero";
import ModelGallery from "./model-gallery";
import { useCart } from "./cart";

const categories = ["Все часы", "Деловые", "Спортивные", "Повседневные", "Подарочные"];

function FeatureIcon({ type }: { type: "mechanism" | "material" | "crystal" }) {
  if (type === "material") return <svg className="feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 8 8-4 8 4-8 4-8-4Z"/><path d="m4 12 8 4 8-4"/><path d="m4 16 8 4 8-4"/></svg>;
  if (type === "crystal") return <svg className="feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5 7 4h10l4 4.5-9 11-9-11Z"/><path d="m3 8.5h18M7 4l5 15 5-15M3 8.5h18"/></svg>;
  return <svg className="feature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.2 3.4.6-1.4h4.4l.6 1.4 1.8.8 1.4-.6 3.1 3.1-.6 1.4.8 1.8 1.4.6v4.4l-1.4.6-.8 1.8.6 1.4-3.1 3.1-1.4-.6-1.8.8-.6 1.4H9.8l-.6-1.4-1.8-.8-1.4.6-3.1-3.1.6-1.4-.8-1.8-1.4-.6V9.5l1.4-.6.8-1.8-.6-1.4 3.1-3.1 1.4.6 1.8-.8Z"/><circle cx="12" cy="12" r="3.2"/></svg>;
}

const ProductCard = memo(function ProductCard({ product, onAdd, isFavorite, onFavorite, isCompared, onCompare }: {
  product: Product;
  onAdd: (p: Product) => void;
  isFavorite: boolean;
  onFavorite: (p: Product) => void;
  isCompared: boolean;
  onCompare: (p: Product) => void;
}) {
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

  const available = product.available_stock ?? product.stock;
  const features = product.specs_verified ? [
    ...(product.mechanism ? [{ type: "mechanism" as const, label: mechanismName[product.mechanism] }] : []),
    ...(product.case_material ? [{ type: "material" as const, label: product.case_material }] : []),
    ...(product.crystal ? [{ type: "crystal" as const, label: product.crystal }] : []),
  ] : [];
  return <article className="product" data-reveal="true"><div className="product-media"><a href={`/products/${product.id}`} className="product-image product-link" onMouseEnter={event => { lastPointerX.current = event.clientX; }} onMouseMove={moveGallery} onMouseLeave={() => { setActiveImage(0); lastPointerX.current = null; lastImageChangeAt.current = 0; }} aria-label={`${product.brand} ${product.name}, фото ${activeImage + 1} из ${gallery.length}`}><img className="product-image-main" src={gallery[activeImage]} alt={`${product.brand} ${product.name}`} loading="lazy" decoding="async"/><span className="product-badges">{product.is_demo && <span className="demo-badge">ДЕМО · ЛОКАЛЬНО</span>}{!available && <span className="tag">НЕТ В НАЛИЧИИ</span>}</span></a><button type="button" className={`card-favorite ${isFavorite ? "active" : ""}`} aria-label={isFavorite ? `Удалить ${product.name} из избранного` : `Добавить ${product.name} в избранное`} aria-pressed={isFavorite} onClick={() => onFavorite(product)}>{isFavorite ? "♥" : "♡"}</button></div><div className="product-info"><div><p className="product-brand">{product.brand}</p><h3><a href={`/products/${product.id}`}>{product.name}</a></h3>{product.is_demo && <p className="demo-copy">Вымышленные данные для локального макета</p>}<div className="product-features">{features.map((feature) => <span key={feature.type}><FeatureIcon type={feature.type} />{feature.label}</span>)}</div></div><strong>{money(product.price)}</strong></div><div className="product-actions"><button className="add" disabled={!available} onClick={() => onAdd(product)}>{available ? "Добавить в корзину" : "Нет в наличии"}<span>→</span></button><button type="button" className={`compare-button ${isCompared ? "active" : ""}`} aria-pressed={isCompared} onClick={() => onCompare(product)}>{isCompared ? "Убрать из сравнения" : "Сравнить модель"}</button></div></article>;
});

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [facets, setFacets] = useState<{ brands: string[]; countries: string[]; categories: string[]; case_materials: string[]; dial_colors: string[] }>({ brands: [], countries: [], categories: [], case_materials: [], dial_colors: [] });
  const [catalogBackground, setCatalogBackground] = useState<CatalogBackground>({ url: null, kind: null });
  const [category, setCategory] = useState("Все часы");
  const [mechanism, setMechanism] = useState("all");
  const [brand, setBrand] = useState("all");
  const [gender, setGender] = useState("all");
  const [country, setCountry] = useState("all");
  const [maxPrice, setMaxPrice] = useState("all");
  const [diameter, setDiameter] = useState("all");
  const [caseMaterial, setCaseMaterial] = useState("all");
  const [dialColor, setDialColor] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [view, setView] = useState<"wide" | "compact">("wide");
  const { cart, ready: cartReady, update: updateCart } = useCart();
  const cartSnapshot = useRef(cart);
  cartSnapshot.current = cart;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reload, setReload] = useState(0);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [compareProducts, setCompareProducts] = useState<Product[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const filterParams = useMemo(() => {
    const params = new URLSearchParams({ limit: "24", offset: "0", sort: sort === "price-low" ? "price_asc" : sort === "price-high" ? "price_desc" : sort === "name" ? "name" : "featured" });
    if (query.trim()) params.set("q", query.trim());
    if (category !== "Все часы") params.set("category", category);
    if (brand !== "all") params.set("brand", brand);
    if (mechanism !== "all") params.set("mechanism", mechanism);
    if (gender !== "all") params.set("gender", gender);
    if (country !== "all") params.set("country", country);
    if (maxPrice === "100000+") params.set("min_price", "100000");
    else if (maxPrice !== "all") params.set("max_price", maxPrice);
    if (diameter === "small") params.set("max_diameter", "37");
    if (diameter === "medium") { params.set("min_diameter", "38"); params.set("max_diameter", "40"); }
    if (diameter === "large") params.set("min_diameter", "41");
    if (caseMaterial !== "all") params.set("case_material", caseMaterial);
    if (dialColor !== "all") params.set("dial_color", dialColor);
    if (availability !== "all") params.set("available", availability);
    return params.toString();
  }, [sort, query, category, brand, mechanism, gender, country, maxPrice, diameter, caseMaterial, dialColor, availability]);
  const latestFilter = useRef(filterParams);
  latestFilter.current = filterParams;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      request<{ items: Product[]; total: number }>(`/api/catalog?${filterParams}`)
        .then(result => {
          if (!active) return;
          setProducts(result.items);
          setTotalProducts(result.total);
          setLoading(false);
        })
        .catch(() => {
          if (!active) return;
          setError("Не удалось загрузить каталог. Проверьте подключение и повторите попытку.");
          setLoading(false);
        });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [filterParams, reload]);

  useEffect(() => {
    request<Partial<typeof facets>>("/api/catalog/facets").then(value => setFacets({
      brands: Array.isArray(value.brands) ? value.brands : [],
      countries: Array.isArray(value.countries) ? value.countries : [],
      categories: Array.isArray(value.categories) ? value.categories : [],
      case_materials: Array.isArray(value.case_materials) ? value.case_materials : [],
      dial_colors: Array.isArray(value.dial_colors) ? value.dial_colors : [],
    })).catch(() => setFacets({ brands: [], countries: [], categories: [], case_materials: [], dial_colors: [] }));
    request<CatalogBackground>("/api/catalog-background").then(setCatalogBackground).catch(() => setCatalogBackground({ url: null, kind: null }));
    let recentIds: number[] = [];
    try {
      const favorites = JSON.parse(localStorage.getItem("timewatch-favorites") || "[]");
      const recent = JSON.parse(localStorage.getItem("timewatch-recently-viewed") || "[]");
      if (Array.isArray(favorites)) setFavoriteIds(favorites.filter((id): id is number => Number.isInteger(id)));
      if (Array.isArray(recent)) recentIds = recent.filter((id): id is number => Number.isInteger(id)).slice(0, 8);
    } catch {
      setFavoriteIds([]);
    }
    request<Product[]>("/api/products?limit=500").then(items => {
      setAllProducts(items);
      setRecentProducts(recentIds.map(id => items.find(item => item.id === id)).filter((item): item is Product => Boolean(item)));
    }).catch(() => { setAllProducts([]); setRecentProducts([]); });
    const search = new URLSearchParams(window.location.search);
    if (search.get("favorites") === "1") setFavoritesOpen(true);
    if (search.get("search") === "1") setFiltersOpen(true);
    if (search.get("cart") === "1") window.location.replace("/cart");
    const openSearch = () => setFiltersOpen(true);
    window.addEventListener("timewatch:open-search", openSearch);
    return () => window.removeEventListener("timewatch:open-search", openSearch);
  }, []);
  useEffect(() => {
    if (filtersOpen) document.getElementById("catalog-search")?.focus({ preventScroll: true });
  }, [filtersOpen]);
  useEffect(() => {
    if (!favoritesOpen && !compareOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    returnFocusRef.current = previouslyFocused;
    const dialog = dialogRef.current;
    const focusable = () => dialog?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [];
    const first = focusable()[0];
    first?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFavoritesOpen(false); setCompareOpen(false); }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [favoritesOpen, compareOpen]);
  const featured = products.find(p=>p.featured) || products[0];
  const add = useCallback((product: Product) => {
    if (!cartReady) return;
    const available = product.available_stock ?? product.stock;
    if ((cartSnapshot.current[product.id] || 0) >= Math.min(20, available)) { setMessage("Достигнуто доступное количество."); return; }
    updateCart(current=>({...current, [product.id]:Math.min((current[product.id] || 0)+1,available,20)}));
    setMessage("«" + product.name + "» добавлены в корзину.");
  }, [cartReady, updateCart]);
  const toggleFavorite = useCallback((product: Product) => {
    setFavoriteIds(current => {
      const next = current.includes(product.id) ? current.filter(id => id !== product.id) : [...current, product.id];
      localStorage.setItem("timewatch-favorites", JSON.stringify(next));
      window.dispatchEvent(new Event("timewatch:favorites"));
      return next;
    });
  }, []);
  const toggleCompare = useCallback((product: Product) => {
    setCompareProducts(current => {
      if (current.some(item => item.id === product.id)) return current.filter(item => item.id !== product.id);
      if (current.length >= 3) {
        setMessage("Можно сравнить до трёх моделей одновременно.");
        return current;
      }
      return [...current, product];
    });
  }, []);
  async function loadMore() {
    if (loadingMore || products.length >= totalProducts) return;
    setLoadingMore(true);
    const params = new URLSearchParams(filterParams);
    params.set("offset", String(products.length));
    try {
      const result = await request<{ items: Product[]; total: number }>(`/api/catalog?${params}`);
      if (latestFilter.current === filterParams) {
        setProducts(current => [...current, ...result.items]);
        setTotalProducts(result.total);
      }
    } catch {
      setError("Не удалось загрузить следующие товары. Повторите попытку.");
    } finally {
      setLoadingMore(false);
    }
  }
  function resetFilters() { setCategory("Все часы"); setMechanism("all"); setBrand("all"); setGender("all"); setCountry("all"); setMaxPrice("all"); setDiameter("all"); setCaseMaterial("all"); setDialColor("all"); setAvailability("all"); setQuery(""); setSort("featured"); }
  const isFiltered = category !== "Все часы" || mechanism !== "all" || brand !== "all" || gender !== "all" || country !== "all" || maxPrice !== "all" || diameter !== "all" || caseMaterial !== "all" || dialColor !== "all" || availability !== "all" || Boolean(query.trim());
  const activeFilters: { key: string; label: string; clear: () => void }[] = [];
  if (query.trim()) activeFilters.push({ key: "query", label: `Поиск: ${query.trim()}`, clear: () => setQuery("") });
  if (category !== "Все часы") activeFilters.push({ key: "category", label: category, clear: () => setCategory("Все часы") });
  if (brand !== "all") activeFilters.push({ key: "brand", label: brand, clear: () => setBrand("all") });
  if (maxPrice !== "all") activeFilters.push({ key: "price", label: maxPrice === "100000+" ? "От 100 000 ₽" : `До ${Number(maxPrice).toLocaleString("ru-RU")} ₽`, clear: () => setMaxPrice("all") });
  if (mechanism !== "all") activeFilters.push({ key: "mechanism", label: mechanism === "automatic" ? "Автоматика" : mechanism === "mechanical" ? "Механика" : "Кварц", clear: () => setMechanism("all") });
  if (diameter !== "all") activeFilters.push({ key: "diameter", label: diameter === "small" ? "До 38 мм" : diameter === "medium" ? "38–40 мм" : "От 41 мм", clear: () => setDiameter("all") });
  if (caseMaterial !== "all") activeFilters.push({ key: "material", label: caseMaterial, clear: () => setCaseMaterial("all") });
  if (dialColor !== "all") activeFilters.push({ key: "dial", label: dialColor, clear: () => setDialColor("all") });
  if (availability !== "all") activeFilters.push({ key: "availability", label: availability === "true" ? "В наличии" : "Нет в наличии", clear: () => setAvailability("all") });
  if (gender !== "all") activeFilters.push({ key: "gender", label: gender, clear: () => setGender("all") });
  if (country !== "all") activeFilters.push({ key: "country", label: country, clear: () => setCountry("all") });
  const favoriteProducts = allProducts.filter(product => favoriteIds.includes(product.id));
  const productSearchIndex = useMemo(
    () => allProducts.map(item => ({ item, name: `${item.brand} ${item.name}`.toLocaleLowerCase("ru") })),
    [allProducts],
  );
  const productSuggestions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("ru");
    return normalizedQuery.length >= 2
      ? productSearchIndex.filter(({ name }) => name.includes(normalizedQuery)).slice(0, 8).map(({ item }) => item)
      : [];
  }, [query, productSearchIndex]);
  const compareRows: { label: string; value: (product: Product) => string }[] = [
    { label: "Цена", value: product => money(product.price) },
    { label: "Механизм", value: product => product.specs_verified && product.mechanism ? mechanismName[product.mechanism] : "Не указан" },
    { label: "Корпус", value: product => product.specs_verified ? product.case_material || "Не указан" : "Не проверено" },
    { label: "Диаметр", value: product => product.specs_verified && product.diameter ? `${product.diameter} мм` : "Не указан" },
    { label: "Циферблат", value: product => product.specs_verified ? product.dial_color || "Не указан" : "Не проверено" },
    { label: "В наличии", value: product => (product.available_stock ?? product.stock) > 0 ? "Да" : "Нет" },
  ];
  return <main id="top"><Hero background={catalogBackground} poster={catalogBackground.url === "/assets/imperial-tourbillon.webm" ? "/assets/imperial-tourbillon-poster.webp" : featured?.image || "/assets/model-oak-green.webp"}/>
    <ModelGallery products={allProducts} favoriteIds={favoriteIds} onFavorite={toggleFavorite} />
    <section className="brand-story-band" id="about" aria-labelledby="brand-story-title" data-reveal="true"><div className="salon brand-story">
      <div className="brand-story-copy"><p className="overline">Time Watch / о бренде</p><h2 id="brand-story-title">Искусство часового дела</h2><p>Часы раскрываются в деталях: в пропорциях корпуса, фактуре циферблата и точности механизма. Time Watch помогает рассмотреть характер каждой модели и выбрать свой стиль.</p><a href="#atelier">Заглянуть в мастерскую <span aria-hidden="true">↗</span></a></div>
      <figure className="brand-story-media"><img src="/assets/datejust-studio-poster.webp" alt="Крупный план часов из фотоматериалов проекта" loading="lazy" decoding="async"/><figcaption><span>TIME WATCH</span><span>Внимание к деталям</span></figcaption></figure>
    </div></section>
    <section className="shop-collection-band" id="catalog" data-reveal="true"><div className="salon shop-collection">
      <p className="overline">Time Watch / Коллекция</p><div className="collection-title"><h2>Каталог часов</h2><a href="#atelier">В мастерскую ↓</a></div>
      <div className="shop-tools"><button onClick={()=>setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}>Фильтры {filtersOpen ? "−" : "+"}</button>
        <label>Порядок <select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Рекомендуемые</option><option value="price-low">Сначала дешевле</option><option value="price-high">Сначала дороже</option><option value="name">По названию</option></select></label>
        <button className="favorite-count" onClick={() => setFavoritesOpen(true)}>Избранное <span>{favoriteIds.length}</span></button>
        <button onClick={()=>setView(view==="wide" ? "compact" : "wide")} aria-pressed={view==="compact"}>Компактный вид</button></div>
      {filtersOpen && <div className="shop-filters"><label>Поиск<input id="catalog-search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Бренд или модель" list="catalog-product-suggestions" autoComplete="off"/><datalist id="catalog-product-suggestions">{productSuggestions.map(item => <option key={item.id} value={item.name} label={`${item.brand} · ${item.name}`} />)}</datalist></label><label>Категория<select value={category} onChange={e => setCategory(e.target.value)}>{Array.from(new Set([...categories, ...facets.categories])).map(x => <option key={x}>{x}</option>)}</select></label><label>Бренд<select value={brand} onChange={e => setBrand(e.target.value)}><option value="all">Все бренды</option>{facets.brands.map(x => <option key={x}>{x}</option>)}</select></label><label>Цена<select value={maxPrice} onChange={e => setMaxPrice(e.target.value)}><option value="all">Любая цена</option><option value="50000">До 50 000 ₽</option><option value="100000">До 100 000 ₽</option><option value="100000+">От 100 000 ₽</option></select></label><label>Механизм<select value={mechanism} onChange={e => setMechanism(e.target.value)}><option value="all">Любой</option><option value="automatic">Автоматика</option><option value="mechanical">Механика</option><option value="quartz">Кварц</option></select></label><label>Диаметр корпуса<select value={diameter} onChange={e => setDiameter(e.target.value)}><option value="all">Любой размер</option><option value="small">До 38 мм</option><option value="medium">38–40 мм</option><option value="large">От 41 мм</option></select></label><label>Материал корпуса<select value={caseMaterial} onChange={e => setCaseMaterial(e.target.value)}><option value="all">Любой материал</option>{facets.case_materials.map(x => <option key={x}>{x}</option>)}</select></label><label>Цвет циферблата<select value={dialColor} onChange={e => setDialColor(e.target.value)}><option value="all">Любой цвет</option>{facets.dial_colors.map(x => <option key={x}>{x}</option>)}</select></label><label>Наличие<select value={availability} onChange={e => setAvailability(e.target.value)}><option value="all">Любое</option><option value="true">В наличии</option><option value="false">Нет в наличии</option></select></label><label>Для кого<select value={gender} onChange={e => setGender(e.target.value)}><option value="all">Мужские и женские</option><option>Мужские</option><option>Женские</option><option>Унисекс</option></select></label><label>Страна<select value={country} onChange={e => setCountry(e.target.value)}><option value="all">Любая страна</option>{facets.countries.map(x => <option key={x}>{x}</option>)}</select></label><button className="under" onClick={resetFilters}>Сбросить фильтры</button></div>}
      {activeFilters.length > 0 && <div className="active-filters" aria-label="Выбранные фильтры"><span>Выбрано</span>{activeFilters.map(filter => <button type="button" key={filter.key} onClick={filter.clear} aria-label={`Убрать фильтр «${filter.label}»`}>{filter.label}<b aria-hidden="true">×</b></button>)}<button type="button" className="clear-filters" onClick={resetFilters}>Сбросить всё</button></div>}
      {loading ? <p>Загружаем каталог…</p> : error ? <p role="alert">{error} <button onClick={() => setReload(value => value + 1)}>Повторить</button></p> :
      products.length ? <><p className="catalog-count">Показано {products.length} из {totalProducts} моделей</p>{products.some(product => product.is_demo) && <p className="demo-catalog-note">Локальный просмотр · модели, цены и характеристики ниже созданы для макета и не предназначены для продажи.</p>}<div className={products.length === 1 ? "catalog-pair" : ""}><div className={"shop-cards " + view}>{products.map(product=><ProductCard key={product.id} product={product} onAdd={add} isFavorite={favoriteIds.includes(product.id)} onFavorite={toggleFavorite} isCompared={compareProducts.some(item=>item.id===product.id)} onCompare={toggleCompare}/>)}</div>{products.length === 1 && products[0].gallery?.length > 1 && <a className="catalog-detail-photo" href={"/products/"+products[0].id+"/specs"}><img src={products[0].gallery.find(url=>url!==products[0].image) || products[0].image} alt={"Деталь модели "+products[0].name}/><span>Характеристики модели ↗</span></a>}</div>{products.length < totalProducts && <button className="under load-more" onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore ? "Загружаем…" : "Показать ещё"}</button>}</> :
      isFiltered ? <div className="catalog-empty-search"><p>По выбранным условиям модели не найдены.</p><button className="under" onClick={resetFilters}>Сбросить фильтры</button></div> : <div className="catalog-empty"><img src="/assets/model-oak-green.webp" alt="" loading="lazy" decoding="async"/><div><p className="overline">Каталог Time Watch</p><h2>Каталог готовится к наполнению</h2><p>Опубликованных моделей пока нет. Пока можно посмотреть существующие коллекции и интерактивную мастерскую.</p><div><a href="#models">Перейти к коллекциям <span>↗</span></a><a href="#atelier">Открыть мастерскую <span>↗</span></a></div></div></div>}
    </div></section>{recentProducts.length > 0 && <section className="recently-viewed-band" data-reveal="true"><div className="salon recently-viewed"><div className="collection-title"><div><p className="overline">Вы возвращались к этим моделям</p><h2>Недавно просмотренные</h2></div><a href="#catalog">В каталог ↓</a></div><div className="shop-cards compact">{recentProducts.map(product=><ProductCard key={product.id} product={product} onAdd={add} isFavorite={favoriteIds.includes(product.id)} onFavorite={toggleFavorite} isCompared={compareProducts.some(item=>item.id===product.id)} onCompare={toggleCompare}/>)}</div></div></section>}<Atelier/>
    <DatejustFilm />
    {message && <div className="shop-toast" role="status">{message} <a href="/cart">В корзину →</a><button onClick={()=>setMessage("")} aria-label="Закрыть уведомление">×</button></div>}
    {compareProducts.length > 0 && <aside className="compare-tray" aria-label="Выбранные для сравнения модели"><div><b>Сравнение моделей</b><span>{compareProducts.map(item=>item.name).join(" · ")}</span></div><button type="button" onClick={()=>setCompareOpen(true)}>Сравнить ({compareProducts.length})</button><button type="button" className="compare-clear" onClick={()=>setCompareProducts([])} aria-label="Очистить список сравнения">×</button></aside>}
    {favoritesOpen && <div className="favorites-backdrop" onClick={() => setFavoritesOpen(false)}><aside ref={dialogRef} className="favorites-panel" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="favorites-title" tabIndex={-1}><div className="favorites-head"><h2 id="favorites-title">Избранное</h2><button type="button" onClick={() => setFavoritesOpen(false)} aria-label="Закрыть">×</button></div>{favoriteProducts.length ? <div className="favorites-list">{favoriteProducts.map(item => <div key={item.id} className="favorite-item"><a href={`/products/${item.id}`} className="favorite-item-link"><img src={item.image} alt={`${item.brand} ${item.name}`}/><span><b>{item.brand}</b>{item.name}<small>{money(item.price)}</small></span></a><button type="button" onClick={() => toggleFavorite(item)} aria-label={`Удалить ${item.name} из избранного`}>×</button></div>)}</div> : <p className="favorites-empty">Вы ещё не добавили модели в избранное.</p>}</aside></div>}
    {compareOpen && <div className="compare-backdrop" onClick={() => setCompareOpen(false)}><section ref={dialogRef} className="compare-dialog" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="compare-title" tabIndex={-1}><div className="compare-dialog-head"><div><p className="overline">До трёх моделей</p><h2 id="compare-title">Сравнение</h2></div><button type="button" onClick={() => setCompareOpen(false)} aria-label="Закрыть сравнение">×</button></div><div className="compare-table" style={{ "--compare-columns": compareProducts.length } as React.CSSProperties}><div className="compare-row compare-row-label"><span>Модель</span>{compareProducts.map(product=><b key={product.id}>{product.brand} {product.name}</b>)}</div>{compareRows.map(row=><div className="compare-row" key={row.label}><span>{row.label}</span>{compareProducts.map(product=><span key={product.id}>{row.value(product)}</span>)}</div>)}</div><div className="compare-dialog-actions"><button className="under" onClick={() => { setCompareProducts([]); setCompareOpen(false); }}>Очистить сравнение</button><button className="solid" onClick={() => setCompareOpen(false)}>Готово</button></div></section></div>}
    </main>;
}
