"use client";

import { useEffect, useState } from "react";
import { CatalogBackground, Order, Product, mechanismName, money, request } from "../lib";

const empty: Omit<Product, "id"> = {
  name: "", brand: "", description: "", price: 0, stock: 0,
  mechanism: "automatic", image: "/assets/watch-01.jpg", gallery: ["/assets/watch-01.jpg"], video: null, active: true,
  diameter: 40, case_material: "Сталь", strap_material: "Кожа",
  water_resistance: "5 ATM", crystal: "Сапфировое", dial_color: "Чёрный",
  condition: "Новые", country: "Швейцария", gender: "Унисекс",
  category: "Повседневные", collection_slug: null, featured: false,
};
const statusNames: Record<string, string> = { new: "Новый", confirmed: "Подтверждён", completed: "Выполнен" };
const imageOptions = Array.from({ length: 6 }, (_, i) => `/assets/watch-0${i + 1}.jpg`);
type Asset = { name: string; url: string; size: number; kind: "image" | "video" };

export default function Admin() {
  const [token, setToken] = useState(""); const [authorized, setAuthorized] = useState(false); const [checking, setChecking] = useState(true); const [busy, setBusy] = useState(false); const [showToken, setShowToken] = useState(false); const [securityOpen, setSecurityOpen] = useState(false); const [newKey, setNewKey] = useState(""); const [showNewKey, setShowNewKey] = useState(false);
  const [products, setProducts] = useState<Product[]>([]); const [orders, setOrders] = useState<Order[]>([]); const [assets, setAssets] = useState<Asset[]>([]); const [catalogBackground, setCatalogBackground] = useState<CatalogBackground>({ url: null, kind: null }); const [form, setForm] = useState<Omit<Product, "id">>(empty); const [editing, setEditing] = useState<number | null>(null);
  const [tab, setTab] = useState<"products" | "orders">("products"); const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const headers = (value = token) => ({ Authorization: `Bearer ${value}` });

  async function refresh(value = token) {
    const [productData, orderData, assetData, backgroundData] = await Promise.all([request<Product[]>("/api/admin/products", { headers: headers(value) }), request<Order[]>("/api/admin/orders", { headers: headers(value) }), request<Asset[]>("/api/admin/assets", { headers: headers(value) }), request<CatalogBackground>("/api/admin/catalog-background", { headers: headers(value) })]);
    setProducts(productData); setOrders(orderData); setAssets(assetData); setCatalogBackground(backgroundData);
  }
  useEffect(() => {
    const saved = window.sessionStorage.getItem("timewatch-admin-token");
    if (!saved) { setChecking(false); return; }
    let mounted = true;
    setToken(saved);
    request("/api/admin/session", { headers: headers(saved) })
      .then(() => {
        if (!mounted) return;
        setAuthorized(true);
        setChecking(false);
        refresh(saved).catch(() => setMessage({ text: "Ключ принят, но данные кабинета не загрузились. Обновите страницу.", error: true }));
      })
      .catch(() => {
        if (!mounted) return;
        window.sessionStorage.removeItem("timewatch-admin-token");
        setMessage({ text: "Сохранённый ключ больше не подходит. Введите актуальный ключ доступа.", error: true });
        setChecking(false);
      });
    return () => { mounted = false; };
  }, []);
  async function login(event: React.FormEvent) {
    event.preventDefault(); const value = token.trim(); setBusy(true);
    try {
      await request("/api/admin/session", { headers: headers(value) });
      window.sessionStorage.setItem("timewatch-admin-token", value); setAuthorized(true); setMessage(null);
      refresh(value).catch(() => setMessage({ text: "Ключ принят. Не удалось загрузить данные каталога, попробуйте обновить страницу.", error: true }));
    } catch { setMessage({ text: "Ключ не принят сервером. Проверьте его или задайте новый ключ после восстановления доступа.", error: true }); } finally { setBusy(false); }
  }
  function resetLogin() { setToken(""); setMessage(null); }
  function generateKey() { const value = `tw-${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`; setNewKey(value); setShowNewKey(true); }
  async function saveAccessKey(event: React.FormEvent) {
    event.preventDefault(); if (newKey.trim().length < 8) { setMessage({ text: "Ключ должен содержать минимум 8 символов.", error: true }); return; } setBusy(true);
    try { await request("/api/admin/access-key", { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ key: newKey.trim() }) }); setToken(newKey.trim()); window.sessionStorage.setItem("timewatch-admin-token", newKey.trim()); setNewKey(""); setSecurityOpen(false); setMessage({ text: "Ключ доступа изменён и сохранён локально." }); }
    catch (err) { setMessage({ text: err instanceof Error ? err.message : "Не удалось изменить ключ", error: true }); } finally { setBusy(false); }
  }
  function logout() { window.sessionStorage.removeItem("timewatch-admin-token"); setAuthorized(false); setToken(""); setProducts([]); setOrders([]); setAssets([]); setSecurityOpen(false); setMessage(null); }
  async function uploadMedia(event: React.ChangeEvent<HTMLInputElement>, kind: "image" | "video") {
    const files = Array.from(event.target.files || []); if (!files.length) return; setBusy(true);
    try {
      const uploaded: Asset[] = [];
      for (const file of files) { const data = new FormData(); data.append("file", file); uploaded.push(await request<Asset>("/api/admin/assets", { method: "POST", headers: headers(), body: data })); }
      setAssets((current) => [...current, ...uploaded].sort((a, b) => a.name.localeCompare(b.name)));
      const media = uploaded.filter((asset) => asset.kind === kind);
      if (kind === "image") {
        const added = media.map((asset) => asset.url);
        setForm((current) => {
          const gallery = [...new Set([...current.gallery, ...added])].slice(0, 10);
          const useFirstUploadAsMain = current.gallery.length === 1 && current.image === "/assets/watch-01.jpg" && added.length > 0;
          return { ...current, gallery, image: useFirstUploadAsMain ? added[0] : current.image };
        });
      } else if (media[0]) setForm((current) => ({ ...current, video: media[0].url }));
      setMessage({ text: kind === "image" ? "Фото добавлены в эту карточку." : "Видео добавлено в эту карточку." });
    } catch (err) { setMessage({ text: err instanceof Error ? err.message : "Ошибка загрузки медиа", error: true }); } finally { event.target.value = ""; setBusy(false); }
  }
  async function uploadCatalogBackground(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const data = new FormData(); data.append("file", file);
      const uploaded = await request<Asset>("/api/admin/assets", { method: "POST", headers: headers(), body: data });
      const saved = await request<CatalogBackground>("/api/admin/catalog-background", { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ url: uploaded.url }) });
      setAssets(current => [...current, uploaded].sort((a, b) => a.name.localeCompare(b.name)));
      setCatalogBackground(saved);
      setMessage({ text: saved.kind === "video" ? "Видео-фон каталога обновлён." : "Фон каталога обновлён." });
    } catch (err) { setMessage({ text: err instanceof Error ? err.message : "Не удалось загрузить фон", error: true }); }
    finally { event.target.value = ""; setBusy(false); }
  }
  async function clearCatalogBackground() {
    setBusy(true);
    try { const cleared = await request<CatalogBackground>("/api/admin/catalog-background", { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ url: null }) }); setCatalogBackground(cleared); setMessage({ text: "Фон каталога сброшен." }); }
    catch (err) { setMessage({ text: err instanceof Error ? err.message : "Не удалось сбросить фон", error: true }); }
    finally { setBusy(false); }
  }
  async function deleteAsset(asset: Asset) {
    if (products.some((product) => product.image === asset.url)) { setMessage({ text: "Это изображение используется товаром. Сначала выберите другое фото и сохраните товар.", error: true }); return; }
    if (!window.confirm(`Удалить ${asset.name}?`)) return; setBusy(true);
    try { await request(`/api/admin/assets/${encodeURIComponent(asset.name)}`, { method: "DELETE", headers: headers() }); setAssets((current) => current.filter((item) => item.name !== asset.name)); setForm((current) => ({ ...current, gallery: current.gallery.filter((url) => url !== asset.url), image: current.image === asset.url ? "/assets/watch-01.jpg" : current.image, video: current.video === asset.url ? null : current.video })); setMessage({ text: "Медиафайл удалён." }); }
    catch (err) { setMessage({ text: err instanceof Error ? err.message : "Ошибка удаления изображения", error: true }); } finally { setBusy(false); }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const payload = { ...form, video: form.video || null, price: Number(form.price), stock: Number(form.stock), diameter: Number(form.diameter) };
      await request(`/api/admin/products${editing ? `/${editing}` : ""}`, { method: editing ? "PUT" : "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      await refresh(); setForm({ ...empty }); setEditing(null); setMessage({ text: "Товар сохранён." });
    } catch (err) { setMessage({ text: err instanceof Error ? err.message : "Ошибка сохранения", error: true }); } finally { setBusy(false); }
  }
  async function removeProduct(product: Product) {
    if (!window.confirm(`Убрать «${product.brand} ${product.name}» из каталога?`)) return;
    setBusy(true);
    try { await request(`/api/admin/products/${product.id}`, { method: "DELETE", headers: headers() }); await refresh(); if (editing === product.id) { setForm({ ...empty }); setEditing(null); } setMessage({ text: "Товар убран из каталога. Заказы и история сохранены." }); }
    catch (err) { setMessage({ text: err instanceof Error ? err.message : "Не удалось убрать товар", error: true }); } finally { setBusy(false); }
  }
  async function changeStatus(id: number, status: string) {
    try { await request(`/api/admin/orders/${id}`, { method: "PATCH", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); await refresh(); setMessage({ text: "Статус обновлён." }); }
    catch (err) { setMessage({ text: err instanceof Error ? err.message : "Ошибка обновления", error: true }); }
  }
  function editProduct(product: Product) { const { id, ...values } = product; setEditing(id); setForm({ ...values, gallery: values.gallery?.length ? values.gallery : [values.image], video: values.video || null }); setTab("products"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function setField(key: keyof Omit<Product, "id">, value: string) { setForm({ ...form, [key]: value }); }
  if (checking) return <main className="admin-page"><div className="admin-loading">Проверяем доступ…</div></main>;

  return <main className="admin-page">
    <header className="admin-header"><a className="logo" href="/"><span className="logo-mark"><img src="/assets/timewatch-logo.png" alt="" /></span><span className="logo-word">TIMEWATCH<i>.</i></span></a><div className="admin-header-meta"><span>Закрытый раздел</span><a href="/">В магазин ↗</a></div></header>
    <div className="admin-wrap">
      <div className="admin-intro"><div><p className="eyebrow dark">TIME WATCH / УПРАВЛЕНИЕ</p><h1>Кабинет<br /><em>администратора</em></h1></div><p>Управляйте каталогом и заказами в одном месте. Неактивные товары остаются доступными только здесь.</p></div>
      {message && <p className={`admin-message ${message.error ? "error" : "success"}`} role="status">{message.text}</p>}
      {!authorized ? <form className="admin-login" onSubmit={login}><div className="admin-login-mark">TW</div><p className="eyebrow dark">ПРИВАТНЫЙ ДОСТУП</p><h2>Войти в кабинет</h2><p>Введите ключ администратора, заданный в конфигурации сервера.</p><label>Ключ доступа<div className="admin-secret-field"><input type={showToken ? "text" : "password"} required value={token} onChange={(event) => setToken(event.target.value)} autoComplete="current-password" /><button type="button" className="admin-eye-button" onClick={() => setShowToken((value) => !value)} aria-label={showToken ? "Скрыть ключ" : "Показать ключ"} title={showToken ? "Скрыть ключ" : "Показать ключ"}><svg className="admin-eye-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" />{!showToken && <path className="admin-eye-slash" d="m4 4 16 16" />}</svg></button></div></label><div className="admin-login-actions"><button type="submit" className="button lime" disabled={busy}>{busy ? "Проверяем…" : "Войти в кабинет ↗"}</button><button type="button" className="admin-reset" onClick={resetLogin}><span aria-hidden="true">↺</span> Сбросить</button></div></form> : <>
        <div className="admin-toolbar"><div className="admin-tabs"><button type="button" className={tab === "products" ? "selected" : ""} onClick={() => setTab("products")}>Товары <b>{products.length}</b></button><button type="button" className={tab === "orders" ? "selected" : ""} onClick={() => setTab("orders")}>Заказы <b>{orders.length}</b></button></div><div className="admin-toolbar-actions"><button type="button" className="admin-security-toggle" onClick={() => setSecurityOpen((value) => !value)}>{securityOpen ? "Закрыть ключ" : "Мой ключ"}</button><button type="button" className="admin-logout" onClick={logout}>Выйти</button></div></div>
        {securityOpen && <form className="admin-security" onSubmit={saveAccessKey}><div className="admin-security-copy"><p className="eyebrow dark">БЕЗОПАСНОСТЬ / ДОСТУП</p><h2>Новый ключ для входа</h2><p>Этот ключ используется для входа в кабинет администратора. После сохранения старый ключ сразу перестанет работать.</p><ol><li>Введите свой ключ или нажмите «Сгенерировать».</li><li>Используйте минимум 8 символов.</li><li>Нажмите «Сохранить ключ».</li></ol></div><div className="admin-security-controls"><label className="admin-key-label">Новый ключ<div className="admin-secret-field"><input type={showNewKey ? "text" : "password"} minLength={8} maxLength={128} placeholder="Минимум 8 символов" value={newKey} onChange={(event) => setNewKey(event.target.value)} /><button type="button" className="admin-eye-button" onClick={() => setShowNewKey((value) => !value)} aria-label={showNewKey ? "Скрыть ключ" : "Показать ключ"} title={showNewKey ? "Скрыть ключ" : "Показать ключ"}><svg className="admin-eye-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" />{!showNewKey && <path className="admin-eye-slash" d="m4 4 16 16" />}</svg></button></div><small>{newKey.length}/128 символов</small></label><div className="admin-security-actions"><button type="button" className="admin-generate" onClick={generateKey}>Сгенерировать ключ</button><button type="submit" className="button lime" disabled={busy}>Сохранить новый ключ</button><button type="button" className="admin-reset" onClick={() => setNewKey("")}><span aria-hidden="true">↺</span> Очистить поле</button></div></div></form>}
        <section className="admin-background"><div><p className="eyebrow dark">ВЕРХНИЙ ЭКРАН КАТАЛОГА</p><h2>Фон для пустого блока</h2><p>Загрузите изображение или видео, которое будет показываться над каталогом. Видео запускается без звука и повторяется автоматически.</p></div><div className="admin-background-controls">{catalogBackground.url && (catalogBackground.kind === "video" ? <video src={catalogBackground.url} muted autoPlay loop playsInline /> : <img src={catalogBackground.url} alt="Текущий фон каталога" />)}<label className="admin-upload-button">{catalogBackground.url ? "Заменить фон" : "Добавить фон"}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={uploadCatalogBackground} /></label>{catalogBackground.url && <button type="button" className="admin-reset" onClick={clearCatalogBackground} disabled={busy}><span aria-hidden="true">↺</span> Убрать фон</button>}</div></section>
        {tab === "products" ? <div className="admin-layout"><section className="admin-list"><div className="admin-section-title"><div><p className="eyebrow dark">КАТАЛОГ</p><h2>Все товары</h2></div><button type="button" className="admin-new" onClick={() => { setForm({ ...empty }); setEditing(null); }}>+ Новый товар</button></div>{products.map((product) => <article key={product.id} className={!product.active ? "is-hidden" : ""}><div className="admin-product-thumb"><img src={product.image} alt="" /></div><div className="admin-product-copy"><b>{product.brand} {product.name}</b><span>{money(product.price)} · {mechanismName[product.mechanism]} · Остаток: {product.stock}</span></div><span className={`admin-badge ${product.active ? "live" : "draft"}`}>{product.active ? "В каталоге" : "Скрыт"}</span><div className="admin-product-actions"><button type="button" className="admin-edit" onClick={() => editProduct(product)}>Изменить ↗</button><button type="button" className="admin-remove" onClick={() => removeProduct(product)}>Убрать</button></div></article>)}</section><form className="admin-form" onSubmit={save}><div className="admin-form-head"><div><p className="eyebrow dark">{editing ? "РЕДАКТИРОВАНИЕ" : "НОВАЯ ПОЗИЦИЯ"}</p><h2>{editing ? "Изменить товар" : "Добавить товар"}</h2></div>{editing && <button type="button" className="admin-close" onClick={() => { setForm({ ...empty }); setEditing(null); }}>×</button>}</div><div className="admin-form-grid"><label>Бренд<input required value={form.brand} onChange={(event) => setField("brand", event.target.value)} /></label><label>Модель<input required value={form.name} onChange={(event) => setField("name", event.target.value)} /></label><label>Цена, ₽<input required type="number" min={0} value={form.price} onChange={(event) => setField("price", event.target.value)} /></label><label>Остаток<input required type="number" min={0} value={form.stock} onChange={(event) => setField("stock", event.target.value)} /></label><label>Диаметр, мм<input required type="number" min={20} max={70} value={form.diameter} onChange={(event) => setField("diameter", event.target.value)} /></label><label>Цвет циферблата<input value={form.dial_color} onChange={(event) => setField("dial_color", event.target.value)} /></label><label>Материал корпуса<input value={form.case_material} onChange={(event) => setField("case_material", event.target.value)} /></label><label>Материал ремешка<input value={form.strap_material} onChange={(event) => setField("strap_material", event.target.value)} /></label><label>Водозащита<input value={form.water_resistance} onChange={(event) => setField("water_resistance", event.target.value)} /></label><label>Стекло<input value={form.crystal} onChange={(event) => setField("crystal", event.target.value)} /></label><label>Страна<input value={form.country} onChange={(event) => setField("country", event.target.value)} /></label><label>Состояние<input value={form.condition} onChange={(event) => setField("condition", event.target.value)} /></label></div><label>Описание<textarea value={form.description} maxLength={5000} onChange={(event) => setField("description", event.target.value)} /></label><div className="admin-form-grid"><label>Механизм<select value={form.mechanism} onChange={(event) => setField("mechanism", event.target.value)}><option value="automatic">Автоматика</option><option value="mechanical">Механика</option><option value="quartz">Кварц</option></select></label><label className="admin-image-select">Главное фото<select value={form.image} onChange={(event) => setField("image", event.target.value)}>{form.gallery.map((image, index) => <option key={image} value={image}>Фото {index + 1}</option>)}</select></label><label>Категория<select value={form.category} onChange={(event) => setField("category", event.target.value)}><option>Повседневные</option><option>Классические</option><option>Спортивные</option><option>Винтажные</option></select></label><label>Коллекция<select value={form.collection_slug || ""} onChange={(event) => setField("collection_slug", event.target.value)}><option value="">Без коллекции</option><option value="monarch-blue">Monarch Blue</option><option value="arabic-gold">Arabic Gold</option><option value="datejust-black">Datejust Black</option><option value="gmt-black">GMT Black</option><option value="oak-green">Oak Green</option></select></label><label>Для кого<select value={form.gender} onChange={(event) => setField("gender", event.target.value)}><option>Унисекс</option><option>Мужские</option><option>Женские</option></select></label></div><div className="admin-upload admin-product-media"><div className="admin-upload-head"><div><p className="eyebrow dark">МЕДИА ЭТОЙ КАРТОЧКИ</p><b>{form.gallery.length}/10 фото · {form.video ? "1/1 видео" : "Видео нет"}</b></div><div className="admin-media-upload-actions"><label className="admin-upload-button">+ Добавить фото<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => uploadMedia(event, "image")} /></label><label className="admin-upload-button admin-video-upload">+ Добавить видео<input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(event) => uploadMedia(event, "video")} /></label></div></div><div className="admin-product-gallery">{form.gallery.map((image, index) => <div key={image} className={`admin-product-asset ${form.image === image ? "selected" : ""}`}><button type="button" onClick={() => setField("image", image)}><img src={image} alt={`Фото ${index + 1}`} /><span>{index + 1}</span></button><button type="button" className="admin-asset-delete" onClick={() => setForm((current) => ({ ...current, gallery: current.gallery.filter((url) => url !== image), image: current.image === image ? (current.gallery.find((url) => url !== image) || "/assets/watch-01.jpg") : current.image }))} aria-label={`Убрать фото ${index + 1}`}>×</button></div>)}</div>{form.video && <div className="admin-video-row"><video src={form.video} controls /><button type="button" className="admin-asset-delete" onClick={() => setField("video", "")}>×</button></div>}<small>Фотографии и видео принадлежат только этой карточке. Главное фото показывается в каталоге. До 10 фото и 1 видео.</small></div><div className="admin-checks"><label className="checkbox"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Показывать в каталоге</label><label className="checkbox"><input type="checkbox" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} /> Отметить как избранное</label></div><button className="button lime" disabled={busy}>{busy ? "Сохраняем…" : editing ? "Сохранить изменения ↗" : "Добавить товар ↗"}</button></form></div> : <section className="admin-list orders"><div className="admin-section-title"><div><p className="eyebrow dark">ЗАКАЗЫ</p><h2>История заказов</h2></div></div>{orders.length ? orders.map((order) => <article key={order.id}><div className="admin-order-number">#{String(order.id).padStart(3, "0")}</div><div className="admin-product-copy"><b>{order.customer_name} · {money(order.total)}</b>{order.address && <span>{order.address}</span>}<span>{order.phone} · {order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(", ")}</span></div><label className="admin-status">Статус<select value={order.status} onChange={(event) => changeStatus(order.id, event.target.value)}>{Object.entries(statusNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label></article>) : <p className="admin-empty">Заказов пока нет.</p>}</section>}
      </>}
    </div>
  </main>;
}
