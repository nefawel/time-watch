"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "./cart";

export default function ShopFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { cart } = useCart();
  const [favoriteCount, setFavoriteCount] = useState(0);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".mast");
    if (!header) return;
    const updateScrollState = () => header.toggleAttribute("data-scrolled", window.scrollY > 12);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, [path]);
  useEffect(() => {
    const groups = Array.from(document.querySelectorAll<HTMLDetailsElement>("[data-responsive-footer]"));
    const breakpoint = window.matchMedia("(min-width: 701px)");
    const syncFooterGroups = () => { groups.forEach(group => { group.open = breakpoint.matches; }); };
    syncFooterGroups();
    breakpoint.addEventListener("change", syncFooterGroups);
    return () => breakpoint.removeEventListener("change", syncFooterGroups);
  }, [path]);
  useEffect(() => {
    const syncFavorites = () => {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem("timewatch-favorites") || "[]");
        setFavoriteCount(Array.isArray(saved) ? saved.filter(id => Number.isInteger(id)).length : 0);
      } catch {
        setFavoriteCount(0);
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
    const root = document.querySelector<HTMLElement>(".boutique");
    if (!root) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!("IntersectionObserver" in window)) {
      root.querySelectorAll<HTMLElement>("[data-reveal='true']").forEach(element => element.setAttribute("data-visible", "true"));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.setAttribute("data-visible", "true");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0, rootMargin: "0px 0px -36px 0px" });
    const revealElements = () => {
      root.querySelectorAll<HTMLElement>("[data-reveal='true']").forEach(element => {
        if (motion.matches) element.setAttribute("data-visible", "true");
        else if (!element.dataset.visible) observer.observe(element);
      });
      root.dataset.motionReady = motion.matches ? "false" : "true";
    };
    revealElements();
    const mutationObserver = new MutationObserver(revealElements);
    mutationObserver.observe(root, { childList: true, subtree: true });
    const onMotionChange = () => revealElements();
    motion.addEventListener("change", onMotionChange);
    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
      motion.removeEventListener("change", onMotionChange);
      delete root.dataset.motionReady;
    };
  }, [path]);
  if (path.startsWith("/admin")) return children;
  const count = Object.values(cart).reduce((a,b)=>a+b,0);
  const openSearch = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (path !== "/") return;
    event.preventDefault();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("catalog")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    window.dispatchEvent(new Event("timewatch:open-search"));
  };
  return <div className="boutique"><header className="mast"><div className="salon mast-inner">
    <a className="wordmark" href="/" aria-label="Time Watch — на главную"><img className="wordmark-mark" src="/brand/time-watch-monogram.png" alt=""/><span className="wordmark-name">TIME WATCH</span></a>
    <nav aria-label="Разделы сайта"><a href="/#catalog">Каталог</a><a href="/#models">Коллекции</a><a href="/#atelier">Мастерская</a><a href="/#about">О бренде</a><a href="/contacts">Контакты</a></nav>
    <div className="mast-actions">
      <a className="mast-icon" href="/?search=1#catalog" onClick={openSearch} aria-label="Поиск часов" title="Поиск часов"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.7"/><path d="m16 16 4.4 4.4"/></svg></a>
      <a className="mast-icon mast-favorite" href="/?favorites=1" aria-label={`Избранное, ${favoriteCount}`} title="Избранное"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.3 8.8c0 4.2-8.3 10.1-8.3 10.1S3.7 13 3.7 8.8a4.3 4.3 0 0 1 7.8-2.5l.5.7.5-.7a4.3 4.3 0 0 1 7.8 2.5Z"/></svg><b>{favoriteCount}</b></a>
      <a className="mast-icon mast-account" href="/account" aria-label="Личный кабинет" title="Личный кабинет"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.7" r="3.4"/><path d="M5.2 20v-1.4a6.8 6.8 0 0 1 13.6 0V20"/></svg></a>
      <a className="mast-icon mast-cart" href="/cart" aria-label={`Корзина, ${count} товаров`} title="Корзина"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11.2h11.6L21 8H6"/><circle cx="9" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/></svg><b>{count}</b></a>
    </div>
  </div></header>{children}<footer className="colophon" id="location"><div className="salon">
    <div className="footer-layout"><div className="footer-brand"><a className="footer-word" href="/"><img src="/brand/time-watch-monogram.png" alt=""/><span>TIME WATCH</span></a><p>Наручные часы<br/>Кострома, Россия</p><a className="footer-contact" href="/contacts">Связаться с магазином <span>↗</span></a></div>
    <details className="footer-link-group" data-responsive-footer><summary>Магазин</summary><nav aria-label="Магазин"><a href="/#catalog">Каталог</a><a href="/#models">Коллекции</a><a href="/#atelier">Мастерская</a><a href="/#about">О бренде</a><a href="/account">Личный кабинет</a><a href="/cart">Корзина</a></nav></details>
    <details className="footer-link-group" data-responsive-footer><summary>Покупателям</summary><nav aria-label="Покупателям"><a href="/contacts">Контакты</a><a href="/payment-delivery">Оплата и доставка</a><a href="/returns">Возврат и обмен</a><a href="/privacy">Обработка данных</a><a href="/terms">Условия продажи</a></nav></details>
    <a className="city-map" href="https://www.openstreetmap.org/?mlat=57.767&amp;mlon=40.927#map=11/57.767/40.927" aria-label="Посмотреть Кострому на карте"><img src="/russia-kostroma.svg" alt="Россия. На карте отмечена Кострома"/></a></div>
    <div className="credits"><span>© 2026 Time Watch</span><details><summary>Авторы материалов</summary>
    <p><a href="https://commons.wikimedia.org/wiki/File:St%C3%BChrling_Original_Imperial_Tourbillon_in_Midnight_Blue_-_Movement_Spinning.webm">Stührling Original Imperial Tourbillon in Midnight Blue – Movement Spinning</a> · Eric Kilby · <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a>. Видео и кадр обложки показаны с кадрированием.</p>
    <p>Карта России по данным <a href="https://www.naturalearthdata.com/">Natural Earth</a>.</p></details></div>
  </div></footer></div>;
}
