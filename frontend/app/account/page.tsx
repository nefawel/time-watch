"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Customer, money, Order, request } from "../lib";

const statuses: Record<string, string> = { new: "Принят", confirmed: "Подтверждён", completed: "Завершён" };

function PasswordSettings() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setMessage("");
    try {
      await request("/api/account/password", { method: "PUT", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      form.reset(); setMessage("Пароль изменён. На других устройствах потребуется войти снова.");
    } catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  return <details className="password-settings"><summary>Изменить пароль</summary><form className="shop-form" onSubmit={change}>
    <label>Текущий пароль<input name="current" type="password" autoComplete="current-password" required minLength={8} maxLength={128}/></label>
    <label>Новый пароль · минимум 8 символов<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></label>
    <button className="solid" disabled={busy}>Сохранить пароль</button><p role="status">{message}</p></form></details>;
}

export default function AccountPage() {
  const [member, setMember] = useState<Customer | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [historyError, setHistoryError] = useState("");
  function load() {
    setNotice("");
    request<Customer | null>("/api/account/me").then(value => { setMember(value); setLoaded(true); })
      .catch(error => setNotice(error.message));
  }
  useEffect(load, []);
  function loadOrders() {
    setHistoryError("");
    request<Order[]>("/api/account/orders").then(setOrders).catch(error => setHistoryError(error.message));
  }
  useEffect(() => { if (member) loadOrders(); }, [member?.id]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setNotice("");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const action = member ? "me" : register ? "register" : "login";
      const result = await request<Customer>("/api/account/" + action, { method: member ? "PUT" : "POST", body: JSON.stringify(fields) });
      setMember(result); setVisible(false); setNotice(member ? "Изменения сохранены." : "");
    } catch (error) { setNotice((error as Error).message); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try {
      await request("/api/account/logout", { method: "POST" });
      setMember(null); setOrders(null); setNotice(""); setRegister(false); setVisible(false);
    } catch (error) { setNotice((error as Error).message); }
    finally { setBusy(false); }
  }
  return <main className="salon page-shell">
    <p className="overline">Time Watch / Кабинет</p><h1>{member ? "Мой кабинет" : "Личный кабинет"}</h1>
    {!loaded ? <p role="status">{notice || "Загружаем кабинет…"} {notice && <button onClick={load}>Повторить</button>}</p> :
    <div className="desk-grid"><section className="paper">
      <h2>{member ? "Мои данные" : register ? "Создать аккаунт" : "Добро пожаловать"}</h2>
      {member ? <p>{member.email}</p> : <div className="switches">{["Вход", "Регистрация"].map((label, i) =>
        <button key={label} aria-pressed={register === Boolean(i)} onClick={() => { setRegister(Boolean(i)); setNotice(""); setVisible(false); }}>{label}</button>)}</div>}
      <form className="shop-form" onSubmit={submit} key={member?.id || String(register)}>
        {(member || register) && <label>Имя<input autoComplete="name" name="name" required minLength={2} maxLength={120} defaultValue={member?.name}/></label>}
        {!member && <><label>Электронная почта<input autoComplete="email" type="email" name="email" required maxLength={254}/></label>
          <label>Пароль{register && " · минимум 8 символов"}<span className="secret-entry"><input autoComplete={register ? "new-password" : "current-password"} type={visible ? "text" : "password"} name="password" required minLength={8} maxLength={128}/>
          <button type="button" aria-label={visible ? "Скрыть пароль" : "Показать пароль"} aria-pressed={visible} onClick={() => setVisible(!visible)}><svg viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2 12q10-15 20 0-10 15-20 0Z"/><circle cx="12" cy="12" r="3"/>{!visible && <path d="m3 3 18 18"/>}</svg></button></span></label></>}
        {member && <><label>Телефон<input name="phone" type="tel" autoComplete="tel" maxLength={40} defaultValue={member.phone}/></label>
          <label>Адрес доставки<textarea name="address" autoComplete="street-address" maxLength={500} defaultValue={member.address}/></label></>}
        <button className="solid" disabled={busy}>{busy ? "Подождите…" : member ? "Сохранить изменения" : register ? "Создать аккаунт" : "Войти"}</button>
        {member && <button type="button" className="under" onClick={logout} disabled={busy}>Выйти из кабинета</button>}
        <span role="status">{notice}</span>
      </form>{member && <PasswordSettings/>}</section>
      <section className="ledger"><h2>История заказов</h2>
      {!member ? <p>Войдите перед оформлением, чтобы следить за статусом заказа.</p> : historyError ? <p>{historyError} <button onClick={loadOrders}>Повторить</button></p> : orders === null ? <p>Получаем заказы…</p> : orders.length === 0 ? <p>Здесь появится ваш первый заказ. <a href="/#catalog">Выбрать часы →</a></p> :
        orders.map(order => <article className="receipt" key={order.id}><div><strong>Заказ №{order.id}</strong><span>{statuses[order.status] || order.status}</span></div>
          <small>{new Date(order.created_at).toLocaleDateString("ru-RU")}</small>{order.items.map(item => <p key={item.product_name}>{item.product_name} × {item.quantity} · {money(item.unit_price)}</p>)}
          {order.address && <p>{order.address}</p>}<b>{money(order.total)}</b></article>)}</section></div>}
  </main>;
}
