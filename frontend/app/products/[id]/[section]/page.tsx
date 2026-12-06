"use client";
import { useEffect, useState } from "react";
import { notFound, useParams } from "next/navigation";
import { mechanismName, Product, request } from "../../../lib";
import { sections, Section, SectionLinks } from "../sections";
export default function SectionPage() {
  const { id, section } = useParams<{ id:string; section:string }>();
  const [p,setProduct] = useState<Product | null>(null);
  const [error,setError] = useState("");
  const [wrist,setWrist] = useState(17);
  useEffect(()=>{ let active=true;
    request<Product>("/api/products/"+id).then(value=>{if(active)setProduct(value);}).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[id]);
  if (!Object.hasOwn(sections, section)) notFound();
  return <main className="salon page-shell"><a className="back-link" href={"/products/"+id}>← {p ? p.brand+" "+p.name : "К модели"}</a>
    <h1>{sections[section as Section]}</h1>{!p ? <p role="status">{error || "Загружаем данные…"}</p> :
    <div className="section-layout"><div className="section-body">
      {section === "description" && <><img className="model-photo" src={p.image} alt={p.name}/><h2>{p.name}</h2><p>{p.description || [p.brand,mechanismName[p.mechanism],p.diameter+" мм",p.dial_color].join(" · ")}</p></>}
      {section === "specs" && <dl className="spec-list">{Object.entries({"Механизм":mechanismName[p.mechanism],"Диаметр корпуса":p.diameter+" мм","Корпус":p.case_material,"Ремешок":p.strap_material,"Стекло":p.crystal,"Циферблат":p.dial_color,"Водозащита":p.water_resistance,"Состояние":p.condition,"Страна":p.country}).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {section === "fit" && <><h2>Корпус {p.diameter} мм</h2><p>Измерьте запястье сантиметровой лентой и передвиньте ползунок. Схема показывает примерные пропорции.</p>
        <label className="wrist-control">Обхват запястья · {wrist} см<input type="range" min="12" max="25" step=".5" value={wrist} onChange={e=>setWrist(Number(e.target.value))}/></label>
        <div className="fit-diagram"><i style={{width:Math.min(95,p.diameter/(wrist*10/Math.PI)*100)+"%"}}>{p.diameter} мм</i></div></>}
      {section === "delivery" && <><h2>Оформление заказа</h2><p>В корзине укажите имя, телефон и адрес получателя. Магазин получит заказ и сможет согласовать с вами способ оплаты, стоимость и срок доставки.</p><a href="/cart">Открыть корзину →</a></>}
      {section === "reviews" && <><h2>Отзывы о {p.name}</h2><p>Опубликованных отзывов об этой модели пока нет.</p></>}
    </div><SectionLinks id={id} current={section}/></div>}</main>;
}
