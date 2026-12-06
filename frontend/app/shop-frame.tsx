"use client";
import { usePathname } from "next/navigation";
import { useCart } from "./cart";

export default function ShopFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { cart } = useCart();
  if (path.startsWith("/admin")) return children;
  const count = Object.values(cart).reduce((a,b)=>a+b,0);
  return <div className="boutique"><header className="mast"><div className="salon mast-inner">
    <a className="wordmark" href="/"><img src="/assets/timewatch-logo.png" alt=""/>Timewatch<span>.</span></a>
    <nav aria-label="Разделы сайта"><a href="/#catalog">Каталог</a><a href="/#atelier">Мастерская</a></nav>
    <div className="mast-actions"><a href="/account">Кабинет</a><a href="/cart">Корзина <b>{count}</b></a></div>
  </div></header>{children}<footer className="colophon" id="location"><div className="salon">
    <div className="footer-layout"><div><a className="footer-word" href="/">Timewatch.</a><p>Наручные часы<br/>Кострома, Россия</p></div>
    <nav aria-label="Ссылки в подвале"><a href="/#catalog">Коллекция</a><a href="/#atelier">Мастерская</a><a href="/account">Личный кабинет</a><a href="/cart">Корзина</a></nav>
    <a className="city-map" href="https://www.openstreetmap.org/?mlat=57.767&amp;mlon=40.927#map=11/57.767/40.927" aria-label="Посмотреть Кострому на карте"><img src="/russia-kostroma.svg" alt="Россия. На карте отмечена Кострома"/></a></div>
    <div className="credits"><span>© 2026 Time Watch</span><details><summary>Авторы материалов</summary>
    <p><a href="https://commons.wikimedia.org/wiki/File:St%C3%BChrling_Original_Imperial_Tourbillon_in_Midnight_Blue_-_Movement_Spinning.webm">Stührling Original Imperial Tourbillon in Midnight Blue – Movement Spinning</a> · Eric Kilby · <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a>. Видео и кадр обложки показаны с кадрированием.</p>
    <p>Карта России по данным <a href="https://www.naturalearthdata.com/">Natural Earth</a>.</p></details></div>
  </div></footer></div>;
}
