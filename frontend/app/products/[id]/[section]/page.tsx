"use client";
import { useEffect, useState } from "react";
import { notFound, useParams } from "next/navigation";
import { isVideoMediaUrl, mechanismName, Product, request } from "../../../lib";
import { ProductMedia } from "../../../product-media";
import { sections, Section, SectionLinks } from "../sections";
export default function SectionPage() {
  const { id, section } = useParams<{ id:string; section:string }>();
  const [p,setProduct] = useState<Product | null>(null);
  const [error,setError] = useState("");
  const [wrist,setWrist] = useState(17);
  const [reviews, setReviews] = useState<{ rating: number; title: string; body: string; created_at: string; customer_name: string }[]>([]);
  useEffect(()=>{ let active=true;
    request<Product>("/api/products/"+id).then(value=>{if(active)setProduct(value);}).catch(e=>{if(active)setError(e.message);});
    if (section === "reviews") request<typeof reviews>("/api/products/"+id+"/reviews").then(value=>{if(active)setReviews(value);}).catch(()=>setReviews([]));
    return ()=>{active=false;};
  },[id,section]);
  const specs = p?.specs_verified ? Object.entries({
    "Артикул": p.sku || "",
    "Механизм": p.mechanism ? mechanismName[p.mechanism] : "",
    "Диаметр корпуса": p.diameter ? `${p.diameter} мм` : "",
    "Корпус": p.case_material,
    "Ремешок": p.strap_material,
    "Стекло": p.crystal,
    "Циферблат": p.dial_color,
    "Водозащита": p.water_resistance,
    "Гарантия": p.warranty_terms,
    "Состояние": p.condition,
    "Страна": p.country,
  }).filter(([, value]) => Boolean(value)) : [];
  if (!Object.hasOwn(sections, section)) notFound();
  return <main className="salon page-shell"><a className="back-link" href={"/products/"+id}>← {p ? p.brand+" "+p.name : "К модели"}</a>
    <h1>{sections[section as Section]}</h1>{!p ? <p role="status">{error || "Загружаем данные…"}</p> :
    <div className="section-layout"><div className="section-body">
      {section === "description" && <><ProductMedia className="model-photo" src={p.image} alt="" poster={p.gallery.find((image) => !isVideoMediaUrl(image))} loading="lazy"/><h2>{p.name}</h2><p>{p.description || (p.specs_verified ? [p.brand,p.mechanism ? mechanismName[p.mechanism] : "",p.diameter ? p.diameter+" мм" : "",p.dial_color].filter(Boolean).join(" · ") : "") || "Описание модели будет добавлено после проверки данных."}</p></>}
      {section === "specs" && (specs.length ? <dl className="spec-list">{specs.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl> : <p>Проверенные характеристики пока не указаны.</p>)}
      {section === "fit" && (p.specs_verified && p.diameter ? <><h2>Корпус {p.diameter} мм</h2><p>Измерьте запястье сантиметровой лентой и передвиньте ползунок. Схема показывает примерные пропорции.</p>
        <label className="wrist-control">Обхват запястья · {wrist} см<input type="range" min="12" max="25" step=".5" value={wrist} onChange={e=>setWrist(Number(e.target.value))}/></label>
        <div className="fit-diagram"><i style={{width:Math.min(95,p.diameter/(wrist*10/Math.PI)*100)+"%"}}>{p.diameter} мм</i></div></> : <><h2>Посадка на запястье</h2><p>Диаметр корпуса пока не указан, поэтому схема посадки недоступна.</p></>)}
      {section === "delivery" && <><h2>Оформление заказа</h2><p>В корзине выберите доступные способы доставки и оплаты. Итоговая стоимость проверяется сервером перед оформлением.</p><a href="/cart">Открыть корзину →</a></>}
      {section === "reviews" && <><h2>Отзывы о {p.name}</h2>{reviews.length ? <div className="review-list">{reviews.map((review) => <article key={`${review.created_at}-${review.customer_name}`}><b>{"★".repeat(review.rating)}</b><h3>{review.title}</h3><p>{review.body}</p><small>{review.customer_name}</small></article>)}</div> : <p>Опубликованных отзывов об этой модели пока нет. Оставить отзыв можно после завершённой покупки в личном кабинете.</p>}</>}
    </div><SectionLinks id={id} current={section}/></div>}</main>;
}
