"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { CatalogBackground, Order, Product, isVideoMediaUrl, mechanismName, money, request } from "../lib";
import { ProductMedia } from "../product-media";

type AdminUser = { id: number; email: string; name: string; role: "owner" | "catalog" | "orders"; active?: boolean };
type Asset = { name: string; url: string; size: number; kind: "image" | "video" };
type ShippingMethod = { id: number; code: string; name: string; description: string; price: number; provider_code: string; address_required: boolean; active: boolean };
type PaymentMethod = { id: number; code: string; name: string; provider_code: string; instructions: string; active: boolean };
type Review = { id: number; product_id: number; customer_id: number; order_id: number; rating: number; title: string; body: string; status: string; created_at: string };
type IntegrationEvent = { id: number; provider: string; event_type: string; error_code: string; order_id: number | null; created_at: string };
type ProductForm = Omit<Product, "id" | "reserved_stock" | "available_stock" | "price" | "stock" | "is_demo"> & { price: number | null; stock: number | null };
type Notice = { text: string; error?: boolean };
type AdminLoadTask = { label: string; path: string; load: () => Promise<void> };

const emptyProduct: ProductForm = {
  name: "", brand: "", description: "", price: null, stock: null, specs_verified: false, mechanism: null,
  image: "", gallery: [], video: null, active: true,
  diameter: null, case_material: "", strap_material: "", water_resistance: "",
  crystal: "", dial_color: "", condition: "", country: "",
  gender: "", category: "", collection_slug: null, featured: false,
  sku: null, seo_title: null, seo_description: null, warranty_terms: "",
};

const statusNames: Record<string, string> = {
  new: "Ожидает подтверждения",
  confirmed: "Подтверждён",
  processing: "Собирается",
  shipped: "Отправлен",
  completed: "Завершён",
  cancelled: "Отменён",
  refunded: "Возврат выполнен",
};

const nextStatuses: Record<string, string[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "completed", "cancelled"],
  shipped: ["completed"],
  completed: [],
  cancelled: [],
  refunded: [],
};

const blankShipping = { code: "", name: "", description: "", price: 0, provider_code: "manual", address_required: true, active: true };
const blankPayment = { code: "", name: "", provider_code: "manual", instructions: "", active: true };

export default function Admin() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refreshErrors, setRefreshErrors] = useState<string[]>([]);
  const [tab, setTab] = useState<"products" | "orders" | "settings" | "reviews" | "users">("products");
  const [orderQuery, setOrderQuery] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [message, setMessage] = useState<Notice | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [integrationEvents, setIntegrationEvents] = useState<IntegrationEvent[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [staff, setStaff] = useState<AdminUser[]>([]);
  const [catalogBackground, setCatalogBackground] = useState<CatalogBackground>({ url: null, kind: null });
  const [form, setForm] = useState<ProductForm>({ ...emptyProduct });
  const [editing, setEditing] = useState<number | null>(null);
  const [shippingForm, setShippingForm] = useState({ ...blankShipping });
  const [paymentForm, setPaymentForm] = useState({ ...blankPayment });
  const [staffForm, setStaffForm] = useState({ email: "", name: "", password: "", role: "catalog" as "catalog" | "orders" });

  async function refresh(user = admin) {
    if (!user) return;
    const tasks: AdminLoadTask[] = [];
    if (user.role === "owner" || user.role === "catalog") {
      tasks.push(
        { label: "Товары", path: "/api/admin/products", load: async () => setProducts(await request<Product[]>("/api/admin/products")) },
        { label: "Медиафайлы", path: "/api/admin/assets", load: async () => setAssets(await request<Asset[]>("/api/admin/assets")) },
        { label: "Фон витрины", path: "/api/admin/catalog-background", load: async () => setCatalogBackground(await request<CatalogBackground>("/api/admin/catalog-background")) },
        { label: "Доставка", path: "/api/admin/shipping-methods", load: async () => setShippingMethods(await request<ShippingMethod[]>("/api/admin/shipping-methods")) },
        { label: "Оплата", path: "/api/admin/payment-methods", load: async () => setPaymentMethods(await request<PaymentMethod[]>("/api/admin/payment-methods")) },
        { label: "Отзывы", path: "/api/admin/reviews", load: async () => setReviews(await request<Review[]>("/api/admin/reviews")) },
      );
    }
    if (user.role === "owner" || user.role === "orders") {
      tasks.push(
        { label: "Заказы", path: "/api/admin/orders", load: async () => setOrders(await request<Order[]>("/api/admin/orders")) },
        { label: "Интеграции", path: "/api/admin/integration-events", load: async () => setIntegrationEvents(await request<IntegrationEvent[]>("/api/admin/integration-events")) },
      );
    }
    if (user.role === "owner") {
      tasks.push({ label: "Сотрудники", path: "/api/admin/users", load: async () => setStaff(await request<AdminUser[]>("/api/admin/users")) });
    }
    const results = await Promise.all(tasks.map(async (task) => {
      try {
        await task.load();
        return null;
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Неизвестная ошибка";
        return `${task.label} (${task.path}): ${detail}`;
      }
    }));
    setRefreshErrors(results.filter((error): error is string => error !== null));
  }

  useEffect(() => {
    let mounted = true;
    request<AdminUser>("/api/admin/auth/me")
      .then((user) => {
        if (!mounted) return;
        setAdmin(user);
        setChecking(false);
        void refresh(user);
      })
      .catch((error) => {
        if (!mounted) return;
        if (error instanceof Error && error.message === "Требуется вход администратора") return;
        const detail = error instanceof Error ? error.message : "Неизвестная ошибка";
        setRefreshErrors([`Проверка входа (/api/admin/auth/me): ${detail}`]);
      })
      .finally(() => { if (mounted) setChecking(false); });
    return () => { mounted = false; };
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const user = await request<AdminUser>("/api/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAdmin(user);
      setPassword("");
      setMessage(null);
      await refresh(user);
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось войти", error: true });
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try { await request("/api/admin/auth/logout", { method: "POST" }); } catch { /* The session may already have expired. */ }
    setAdmin(null);
    setProducts([]);
    setOrders([]);
    setAssets([]);
    setMessage(null);
    setRefreshErrors([]);
  }

  async function uploadMedia(event: ChangeEvent<HTMLInputElement>, kind: "image" | "video") {
    const input = event.currentTarget;
    const files = Array.from(input.files || []);
    if (!files.length) return;
    setBusy(true);
    try {
      const results = await Promise.allSettled(files.map(async (file) => {
        const data = new FormData();
        data.append("file", file);
        return request<Asset>("/api/admin/assets", { method: "POST", body: data });
      }));
      const uploaded = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      const failures = results.flatMap((result, index) => result.status === "rejected"
        ? [`${files[index].name}: ${result.reason instanceof Error ? result.reason.message : "Неизвестная ошибка"}`]
        : []);
      if (uploaded.length) setAssets((current) => [...current, ...uploaded].sort((left, right) => left.name.localeCompare(right.name)));
      const media = uploaded.filter((asset) => asset.kind === kind);
      if (kind === "image") {
        const added = media.map((asset) => asset.url);
        setForm((current) => {
          const gallery = [...new Set([...current.gallery, ...added])].slice(0, 10);
          return { ...current, gallery, image: current.gallery.length === 1 && current.image === "/assets/watch-01.jpg" && added.length ? added[0] : current.image };
        });
      } else if (media[0]) {
        setForm((current) => ({ ...current, video: media[0].url, image: current.image === current.video ? media[0].url : current.image }));
      }
      if (failures.length) {
        const uploadedText = uploaded.length ? `Успешно загружено ${uploaded.length} из ${files.length}. ` : "Файлы не загрузились. ";
        setMessage({ text: `${uploadedText}Ошибки: ${failures.join(" · ")}`, error: true });
      } else {
        setMessage({ text: kind === "image" ? "Фото загружены." : "Видео загружено." });
      }
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Ошибка загрузки медиа", error: true });
    } finally {
      input.value = "";
      setBusy(false);
    }
  }

  async function uploadCatalogBackground(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const asset = await request<Asset>("/api/admin/assets", { method: "POST", body: data });
      const background = await request<CatalogBackground>("/api/admin/catalog-background", {
        method: "PUT", body: JSON.stringify({ url: asset.url }),
      });
      setAssets((current) => [...current, asset]);
      setCatalogBackground(background);
      setMessage({ text: "Фон каталога обновлён." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось загрузить фон", error: true });
    } finally {
      event.target.value = "";
      setBusy(false);
    }
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const payload = { ...form, video: form.video || null, image: form.image || "", price: Number(form.price), stock: Number(form.stock), diameter: form.diameter === null ? null : Number(form.diameter) };
    try {
      await request(`/api/admin/products${editing ? `/${editing}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      await refresh();
      setForm({ ...emptyProduct });
      setEditing(null);
      setMessage({ text: "Товар сохранён." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Ошибка сохранения товара", error: true });
    } finally {
      setBusy(false);
    }
  }

  function editProduct(product: Product) {
    const { id, reserved_stock, available_stock, ...values } = product;
    setEditing(id);
    setForm({ ...emptyProduct, ...values, gallery: values.gallery?.length ? values.gallery.filter((image) => !isVideoMediaUrl(image)) : (values.image && !isVideoMediaUrl(values.image) ? [values.image] : []), video: values.video || null });
    setTab("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function removeProduct(product: Product) {
    if (!window.confirm(`Скрыть «${product.brand} ${product.name}» в каталоге?`)) return;
    try {
      await request(`/api/admin/products/${product.id}`, { method: "DELETE" });
      await refresh();
      setMessage({ text: "Товар скрыт. История заказов сохранена." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось скрыть товар", error: true });
    }
  }

  async function changeStatus(order: Order, status: string) {
    const tracking = status === "shipped" ? window.prompt("Трек-номер отправления", order.tracking_number || "") : order.tracking_number;
    if (status === "shipped" && tracking === null) return;
    try {
      await request(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, tracking_number: tracking || null }),
      });
      await refresh();
      setMessage({ text: "Статус заказа обновлён." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось обновить статус", error: true });
    }
  }

  async function refundOrder(order: Order) {
    if (order.payment_status === "manual_paid") {
      if (!window.confirm("Подтвердите, что вы уже выполнили возврат покупателю вне сайта.")) return;
      const restock = window.confirm("Покупатель вернул часы и они снова готовы к продаже?");
      try {
        await request(`/api/admin/orders/${order.id}/refund/manual`, {
          method: "POST",
          body: JSON.stringify({ refund_completed: true, restock_received_items: restock }),
        });
        await refresh();
        setMessage({ text: "Ручной возврат отмечен." });
      } catch (error) {
        setMessage({ text: error instanceof Error ? error.message : "Не удалось отметить возврат", error: true });
      }
      return;
    }
    if (!window.confirm(`Оформить тестовый возврат по заказу №${order.id}?`)) return;
    try {
      await request(`/api/admin/orders/${order.id}/refund`, { method: "POST" });
      await refresh();
      setMessage({ text: "Sandbox возврат выполнен." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось оформить возврат", error: true });
    }
  }

  async function saveShippingMethod(event: FormEvent) {
    event.preventDefault();
    try {
      await request("/api/admin/shipping-methods", { method: "POST", body: JSON.stringify({ ...shippingForm, price: Number(shippingForm.price) }) });
      setShippingForm({ ...blankShipping });
      await refresh();
      setMessage({ text: "Способ доставки добавлен." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось сохранить доставку", error: true });
    }
  }

  async function savePaymentMethod(event: FormEvent) {
    event.preventDefault();
    try {
      await request("/api/admin/payment-methods", { method: "POST", body: JSON.stringify(paymentForm) });
      setPaymentForm({ ...blankPayment });
      await refresh();
      setMessage({ text: "Способ оплаты добавлен." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось сохранить оплату", error: true });
    }
  }

  async function disableMethod(kind: "shipping" | "payment", code: string) {
    if (!window.confirm("Отключить этот способ? Уже созданные заказы сохранят его условия.")) return;
    try {
      await request(`/api/admin/${kind === "shipping" ? "shipping-methods" : "payment-methods"}/${encodeURIComponent(code)}`, { method: "DELETE" });
      await refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось отключить способ", error: true });
    }
  }

  async function moderateReview(review: Review, status: "approved" | "rejected") {
    try {
      await request(`/api/admin/reviews/${review.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось обновить отзыв", error: true });
    }
  }

  async function createStaff(event: FormEvent) {
    event.preventDefault();
    try {
      await request("/api/admin/users", { method: "POST", body: JSON.stringify(staffForm) });
      setStaffForm({ email: "", name: "", password: "", role: "catalog" });
      await refresh();
      setMessage({ text: "Учётная запись сотрудника создана." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Не удалось создать сотрудника", error: true });
    }
  }

  if (checking) return <main className="admin-page"><div className="admin-loading">Проверяем доступ…</div></main>;

  if (!admin) {
    return <main className="admin-page">
      <header className="admin-header"><a className="logo" href="/"><span className="logo-mark"><img src="/brand/time-watch-monogram.png" alt="" /></span>TIME WATCH</a><a href="/">← На сайт</a></header>
      <form className="admin-login" onSubmit={login}>
        <img className="admin-login-mark" src="/brand/time-watch-monogram.png" alt="Логотип Time Watch" />
        <p className="eyebrow dark">ЗАЩИЩЁННЫЙ ДОСТУП</p>
        <h1>Войти в админку</h1>
        {refreshErrors.length > 0 && <p className="admin-message error" role="alert">{refreshErrors.join(" · ")}</p>}
        <label>Электронная почта<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Пароль<input type="password" autoComplete="current-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        {message && <p className={message.error ? "error" : "success"} role={message.error ? "alert" : "status"}>{message.text}</p>}
        <button type="submit" className="button lime" disabled={busy}>{busy ? "Входим…" : "Войти в кабинет ↗"}</button>
        <p>Первую учётную запись владельца создайте командой <code>python -m app.bootstrap_admin</code> после миграции базы.</p>
      </form>
    </main>;
  }

  const canCatalog = admin.role === "owner" || admin.role === "catalog";
  const canOrders = admin.role === "owner" || admin.role === "orders";
  const canManageUsers = admin.role === "owner";
  const visibleTabs = [
    ...(canCatalog ? ["products", "settings", "reviews"] as const : []),
    ...(canOrders ? ["orders"] as const : []),
    ...(canManageUsers ? ["users"] as const : []),
  ];
  const filteredOrders = orders.filter((order) => {
    const matchesStatus = orderStatusFilter === "all" || order.status === orderStatusFilter;
    const query = orderQuery.trim().toLowerCase();
    const matchesQuery = !query || [String(order.id), order.customer_name, order.phone, order.address || "", ...order.items.map((item) => item.product_name)].some((value) => value.toLowerCase().includes(query));
    return matchesStatus && matchesQuery;
  });

  return <main className="admin-page">
    <header className="admin-header"><a className="logo" href="/"><span className="logo-mark"><img src="/brand/time-watch-monogram.png" alt="" /></span>TIME WATCH</a><div className="admin-header-meta"><span>{admin.name} · {admin.role}</span></div></header>
    <div className="admin-shell admin-wrap">
      <div className="admin-intro"><p className="eyebrow dark">УПРАВЛЕНИЕ МАГАЗИНОМ</p><h1>Админка</h1></div>
      {refreshErrors.length > 0 && <p className="admin-message error" role="alert">Не удалось загрузить данные: {refreshErrors.join(" · ")}<button type="button" aria-label="Закрыть ошибки загрузки" onClick={() => setRefreshErrors([])}>×</button></p>}
      {message && <p className={`admin-message ${message.error ? "error" : "success"}`} role={message.error ? "alert" : "status"}>{message.text}<button type="button" aria-label="Закрыть уведомление" onClick={() => setMessage(null)}>×</button></p>}
      <div className="admin-toolbar"><div className="admin-tabs">
        {visibleTabs.map((name) => <button type="button" key={name} className={tab === name ? "selected" : ""} onClick={() => setTab(name)}>
          {name === "products" ? `Товары ${products.length}` : name === "orders" ? `Заказы ${orders.length}` : name === "settings" ? "Оплата и доставка" : name === "reviews" ? `Отзывы ${reviews.length}` : "Сотрудники"}
        </button>)}
      </div><button type="button" className="admin-logout" onClick={logout}>Выйти</button></div>

      {tab === "products" && canCatalog && <>
        <section className="admin-background"><div><p className="eyebrow dark">ВИТРИНА</p><h2>Фон каталога</h2><p>Загрузите изображение или видео. Видео будет воспроизводиться без звука и по кругу.</p></div><div className="admin-background-controls">
          {catalogBackground.url && (catalogBackground.kind === "video" ? <video src={catalogBackground.url} muted autoPlay loop playsInline /> : <img src={catalogBackground.url} alt="Текущий фон каталога" />)}
          <label className="admin-upload-button">{catalogBackground.url ? "Заменить фон" : "Добавить фон"}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={uploadCatalogBackground} /></label>
        </div></section>
        <div className="admin-layout"><section className="admin-list"><div className="admin-section-title"><div><p className="eyebrow dark">КАТАЛОГ</p><h2>Товары</h2></div><button type="button" className="admin-new" onClick={() => { setForm({ ...emptyProduct }); setEditing(null); }}>+ Новый товар</button></div>
          {products.map((product) => <article key={product.id} className={!product.active ? "is-hidden" : ""}><div className="admin-product-thumb"><ProductMedia className="admin-product-preview" src={product.image} alt="" poster={product.gallery.find((image) => !isVideoMediaUrl(image))} loading="lazy" /></div><div className="admin-product-copy"><b>{product.brand} {product.name}</b><span>{money(product.price)} · {product.mechanism ? mechanismName[product.mechanism] : "Механизм не указан"} · Свободно: {product.available_stock}</span>{product.sku && <small>Артикул {product.sku}</small>}</div><span className={`admin-badge ${product.active ? "live" : "draft"}`}>{product.active ? "В каталоге" : "Скрыт"}</span><div className="admin-product-actions"><button type="button" className="admin-edit" onClick={() => editProduct(product)}>Изменить ↗</button><button type="button" className="admin-remove" onClick={() => removeProduct(product)}>Скрыть</button></div></article>)}
          {!products.length && <p className="admin-empty">Добавьте реальные товары, чтобы наполнить каталог.</p>}
        </section>
        <form className="admin-form" onSubmit={saveProduct}><div className="admin-form-head"><div><p className="eyebrow dark">{editing ? "РЕДАКТИРОВАНИЕ" : "НОВАЯ ПОЗИЦИЯ"}</p><h2>{editing ? "Изменить товар" : "Добавить товар"}</h2></div>{editing && <button type="button" className="admin-close" onClick={() => { setForm({ ...emptyProduct }); setEditing(null); }}>×</button>}</div>
          <div className="admin-form-grid"><label>Бренд<input required maxLength={80} value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} /></label><label>Модель<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Артикул<input maxLength={80} value={form.sku || ""} onChange={(event) => setForm({ ...form, sku: event.target.value || null })} /></label><label>Цена, ₽<input required type="number" min={1} value={form.price ?? ""} onChange={(event) => setForm({ ...form, price: event.target.value ? Number(event.target.value) : null })} /></label><label>Физический остаток<input required type="number" min={0} value={form.stock ?? ""} onChange={(event) => setForm({ ...form, stock: event.target.value ? Number(event.target.value) : null })} /></label><label>Диаметр, мм<input type="number" min={20} max={70} value={form.diameter ?? ""} onChange={(event) => setForm({ ...form, diameter: event.target.value ? Number(event.target.value) : null })} /></label><label>Цвет циферблата<input value={form.dial_color} onChange={(event) => setForm({ ...form, dial_color: event.target.value })} /></label><label>Материал корпуса<input value={form.case_material} onChange={(event) => setForm({ ...form, case_material: event.target.value })} /></label><label>Материал ремешка<input value={form.strap_material} onChange={(event) => setForm({ ...form, strap_material: event.target.value })} /></label><label>Водозащита<input value={form.water_resistance} onChange={(event) => setForm({ ...form, water_resistance: event.target.value })} /></label><label>Стекло<input value={form.crystal} onChange={(event) => setForm({ ...form, crystal: event.target.value })} /></label><label>Страна производства<input value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} /></label><label>Состояние<input value={form.condition} onChange={(event) => setForm({ ...form, condition: event.target.value })} /></label></div>
          <label>Описание<textarea maxLength={5000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <div className="admin-form-grid"><label>Механизм<select value={form.mechanism || ""} onChange={(event) => setForm({ ...form, mechanism: (event.target.value || null) as Product["mechanism"] })}><option value="">Не указан</option><option value="automatic">Автоматика</option><option value="mechanical">Механика</option><option value="quartz">Кварц</option></select></label><label>Главное медиа<select required={form.active} value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })}><option value="">Загрузите фото или выберите видео</option>{form.gallery.map((image, index) => <option key={image} value={image}>Фото {index + 1}</option>)}{form.video && <option value={form.video}>Видео товара</option>}</select></label><label>Категория<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option value="">Не указана</option><option>Деловые</option><option>Повседневные</option><option>Классические</option><option>Спортивные</option><option>Винтажные</option><option>Подарочные</option></select></label><label>Коллекция<select value={form.collection_slug || ""} onChange={(event) => setForm({ ...form, collection_slug: event.target.value || null })}><option value="">Без коллекции</option><option value="monarch-blue">Monarch Blue</option><option value="arabic-gold">Arabic Gold</option><option value="datejust-black">Datejust Black</option><option value="gmt-black">GMT Black</option><option value="oak-green">Oak Green</option></select></label><label>Для кого<select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="">Не указано</option><option>Унисекс</option><option>Мужские</option><option>Женские</option></select></label></div>
          <label>Гарантия<input maxLength={1000} placeholder="Укажите подтверждённые условия" value={form.warranty_terms} onChange={(event) => setForm({ ...form, warranty_terms: event.target.value })} /></label>
          <label>SEO title<input maxLength={160} value={form.seo_title || ""} onChange={(event) => setForm({ ...form, seo_title: event.target.value || null })} /></label><label>SEO description<textarea maxLength={320} value={form.seo_description || ""} onChange={(event) => setForm({ ...form, seo_description: event.target.value || null })} /></label>
          <div className="admin-upload admin-product-media"><div className="admin-upload-head"><div><p className="eyebrow dark">МЕДИА ТОВАРА</p><b>{form.gallery.length}/10 фото · {form.video ? "Видео добавлено" : "Видео не добавлено"}</b></div><div className="admin-media-upload-actions"><label className="admin-upload-button">+ Фото<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => uploadMedia(event, "image")} /></label><label className="admin-upload-button admin-video-upload">+ Видео<input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(event) => uploadMedia(event, "video")} /></label></div></div>
            <div className="admin-product-gallery">{form.gallery.map((image, index) => <div key={image} className={`admin-product-asset ${form.image === image ? "selected" : ""}`}><button type="button" onClick={() => setForm({ ...form, image })}><ProductMedia className="admin-gallery-preview" src={image} alt="" loading="lazy" /><span>{index + 1}</span></button><button type="button" className="admin-asset-delete" aria-label={`Удалить фото ${index + 1}`} onClick={() => setForm({ ...form, gallery: form.gallery.filter((value) => value !== image), image: form.image === image ? (form.gallery.find((value) => value !== image) || "") : form.image })}>×</button></div>)}</div>
            {form.video && <><div className="admin-video-row"><video src={form.video} controls /><button type="button" className="admin-asset-delete" aria-label="Удалить видео товара" onClick={() => setForm((current) => ({ ...current, video: null, image: current.image === current.video ? (current.gallery[0] || "") : current.image }))}>×</button></div><div className="admin-media-upload-actions"><button type="button" className="admin-new" aria-pressed={form.image === form.video} disabled={form.image === form.video} onClick={() => setForm((current) => ({ ...current, image: current.video || "" }))}>{form.image === form.video ? "Видео выбрано главным" : "Сделать главным"}</button></div></>}
          </div>
          <div className="admin-checks"><label className="checkbox"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Показывать в каталоге</label><label className="checkbox"><input type="checkbox" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} /> Рекомендуемый товар</label><label className="checkbox"><input type="checkbox" checked={form.specs_verified} onChange={(event) => setForm({ ...form, specs_verified: event.target.checked })} /> Характеристики и гарантия проверены</label></div>
          <p>Без этой отметки технические характеристики и гарантия скрыты в карточке, поиске и фильтрах. Перед включением сверьте каждое заполненное поле с документами или товаром.</p>
          <button className="button lime" disabled={busy}>{busy ? "Сохраняем…" : editing ? "Сохранить изменения ↗" : "Добавить товар ↗"}</button>
        </form></div>
      </>}

      {tab === "orders" && canOrders && <><section className="admin-list orders"><div className="admin-section-title"><div><p className="eyebrow dark">ЗАКАЗЫ</p><h2>Заказы покупателей</h2></div></div>
        <div className="shop-filters"><label>Поиск<input type="search" value={orderQuery} onChange={(event) => setOrderQuery(event.target.value)} placeholder="Номер, имя, телефон, товар" /></label><label>Статус<select value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value)}><option value="all">Все статусы</option>{Object.entries(statusNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label></div>
        {filteredOrders.map((order) => <article key={order.id}><div className="admin-order-number">#{String(order.id).padStart(3, "0")}</div><div className="admin-product-copy"><b>{order.customer_name} · {money(order.total)}</b><span>{order.shipping_name || "Доставка не указана"} · {money(order.shipping_cost)} · Оплата: {order.payment_status}</span>{order.address && <span>{order.address}</span>}<span>{order.phone} · {order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(", ")}</span>{order.tracking_number && <span>Трек-номер {order.tracking_number}</span>}</div><label className="admin-status">Статус<select value={order.status} onChange={(event) => changeStatus(order, event.target.value)}><option value={order.status}>{statusNames[order.status] || order.status}</option>{(nextStatuses[order.status] || []).map((value) => <option value={value} key={value}>{statusNames[value]}</option>)}</select></label>{["paid", "manual_paid"].includes(order.payment_status) && <button type="button" className="admin-edit" onClick={() => refundOrder(order)}>Оформить возврат</button>}</article>)}
        {orders.length > 0 && filteredOrders.length === 0 && <p className="admin-empty">По выбранному фильтру заказы не найдены.</p>}{!orders.length && <p className="admin-empty">Заказов пока нет.</p>}
      </section><section className="admin-list orders"><div className="admin-section-title"><div><p className="eyebrow dark">ИНТЕГРАЦИИ</p><h2>Ошибки сервисов</h2></div></div>
        {integrationEvents.length ? integrationEvents.map((event) => <article key={event.id}><div className="admin-product-copy"><b>{event.provider} · {event.error_code}</b><span>{event.event_type}{event.order_id ? ` · заказ №${event.order_id}` : ""} · {new Date(event.created_at).toLocaleString("ru-RU")}</span></div></article>) : <p className="admin-empty">Ошибок интеграций пока нет.</p>}
      </section></>}

      {tab === "settings" && canCatalog && <div className="admin-layout"><section className="admin-list"><div className="admin-section-title"><div><p className="eyebrow dark">ДОСТАВКА</p><h2>Способы доставки</h2></div></div><p>Указывайте подтверждённый тариф. Сервис перевозчика можно подключить отдельно.</p>{shippingMethods.map((method) => <article key={method.code}><div className="admin-product-copy"><b>{method.name} · {money(method.price)}</b><span>{method.description || method.provider_code} · код {method.code}</span></div>{method.active && <button type="button" className="admin-remove" onClick={() => disableMethod("shipping", method.code)}>Отключить</button>}</article>)}
          <form className="admin-form" onSubmit={saveShippingMethod}><h3>Добавить тариф</h3><label>Код<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={shippingForm.code} onChange={(event) => setShippingForm({ ...shippingForm, code: event.target.value })} /></label><label>Название<input required value={shippingForm.name} onChange={(event) => setShippingForm({ ...shippingForm, name: event.target.value })} /></label><label>Описание<input value={shippingForm.description} onChange={(event) => setShippingForm({ ...shippingForm, description: event.target.value })} /></label><label>Стоимость, ₽<input required type="number" min={0} value={shippingForm.price} onChange={(event) => setShippingForm({ ...shippingForm, price: Number(event.target.value) })} /></label><label>Интеграция<select value={shippingForm.provider_code} onChange={(event) => setShippingForm({ ...shippingForm, provider_code: event.target.value })}><option value="manual">Ручная обработка</option><option value="sandbox">Sandbox</option></select></label><label className="checkbox"><input type="checkbox" checked={shippingForm.address_required} onChange={(event) => setShippingForm({ ...shippingForm, address_required: event.target.checked })} /> Требовать адрес</label><button className="button lime">Сохранить способ доставки</button></form>
        </section><section className="admin-list"><div className="admin-section-title"><div><p className="eyebrow dark">ОПЛАТА</p><h2>Способы оплаты</h2></div></div><p>Ручные способы показываются только после заполнения инструкций. Sandbox доступен только в development/test.</p>{paymentMethods.map((method) => <article key={method.code}><div className="admin-product-copy"><b>{method.name}</b><span>{method.provider_code} · код {method.code}</span>{method.instructions && <small>{method.instructions}</small>}</div>{method.active && <button type="button" className="admin-remove" onClick={() => disableMethod("payment", method.code)}>Отключить</button>}</article>)}
          <form className="admin-form" onSubmit={savePaymentMethod}><h3>Добавить способ оплаты</h3><label>Код<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={paymentForm.code} onChange={(event) => setPaymentForm({ ...paymentForm, code: event.target.value })} /></label><label>Название<input required value={paymentForm.name} onChange={(event) => setPaymentForm({ ...paymentForm, name: event.target.value })} /></label><label>Тип<select value={paymentForm.provider_code} onChange={(event) => setPaymentForm({ ...paymentForm, provider_code: event.target.value })}><option value="manual">Ручное подтверждение</option><option value="sandbox">Sandbox</option></select></label><label>Инструкции<textarea maxLength={1000} value={paymentForm.instructions} onChange={(event) => setPaymentForm({ ...paymentForm, instructions: event.target.value })} /></label><button className="button lime">Сохранить способ оплаты</button></form>
        </section></div>}

      {tab === "reviews" && canCatalog && <section className="admin-list"><div className="admin-section-title"><div><p className="eyebrow dark">ОТЗЫВЫ</p><h2>Модерация</h2></div></div>{reviews.map((review) => <article key={review.id}><div className="admin-product-copy"><b>{"★".repeat(review.rating)} · заказ №{review.order_id}</b><span>{review.title}</span><p>{review.body}</p></div><button type="button" className="admin-edit" onClick={() => moderateReview(review, "approved")}>Опубликовать</button><button type="button" className="admin-remove" onClick={() => moderateReview(review, "rejected")}>Отклонить</button></article>)}{!reviews.length && <p className="admin-empty">Новых отзывов нет.</p>}</section>}

      {tab === "users" && canManageUsers && <div className="admin-layout"><section className="admin-list"><div className="admin-section-title"><div><p className="eyebrow dark">ДОСТУП</p><h2>Сотрудники</h2></div></div>{staff.map((user) => <article key={user.id}><div className="admin-product-copy"><b>{user.name}</b><span>{user.email} · {user.role} · {user.active ? "Активен" : "Отключён"}</span></div>{user.active && user.id !== admin.id && <button type="button" className="admin-remove" onClick={async () => { await request(`/api/admin/users/${user.id}/disable`, { method: "PATCH" }); await refresh(); }}>Отключить</button>}</article>)}</section>
          <form className="admin-form" onSubmit={createStaff}><h2>Добавить сотрудника</h2><label>Электронная почта<input type="email" required value={staffForm.email} onChange={(event) => setStaffForm({ ...staffForm, email: event.target.value })} /></label><label>Имя<input required minLength={2} value={staffForm.name} onChange={(event) => setStaffForm({ ...staffForm, name: event.target.value })} /></label><label>Пароль<input type="password" required minLength={12} value={staffForm.password} onChange={(event) => setStaffForm({ ...staffForm, password: event.target.value })} /></label><label>Роль<select value={staffForm.role} onChange={(event) => setStaffForm({ ...staffForm, role: event.target.value as "catalog" | "orders" })}><option value="catalog">Каталог</option><option value="orders">Заказы</option></select></label><button className="button lime">Создать аккаунт</button></form></div>}
    </div>
  </main>;
}
