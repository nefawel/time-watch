"use client";

import { useState } from "react";
import { Product, mechanismName } from "../../lib";

export const sections = { description: "Описание", specs: "Характеристики", fit: "Посадка на запястье", delivery: "Доставка и оплата", reviews: "Отзывы" };
export type Section = keyof typeof sections;

export function SectionLinks({ id, current }: { id: string; current?: string }) {
  return <nav className="section-links" aria-label="О модели">{Object.entries(sections).map(([key,title])=>
    <a href={`/products/${id}/${key}`} aria-current={current===key ? "page" : undefined} key={key}>{title}<span>↗</span></a>)}</nav>;
}

export function ProductAccordions({ product, id }: { product: Product; id: string }) {
  const [open, setOpen] = useState<Section | null>("description");
  const specs = [
    ["Механизм", mechanismName[product.mechanism]],
    ["Диаметр корпуса", `${product.diameter} мм`],
    ["Материал корпуса", product.case_material],
    ["Ремешок", product.strap_material],
    ["Водозащита", product.water_resistance],
    ["Стекло", product.crystal],
  ];
  const content: Record<Section, React.ReactNode> = {
    description: <p>{product.description || "Модель с выверенными пропорциями и характером, который раскрывается в деталях."}</p>,
    specs: <dl className="accordion-specs">{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>,
    fit: <p>Укажите обхват запястья на странице посадки, чтобы оценить пропорции корпуса и понять, как модель будет выглядеть на руке.</p>,
    delivery: <p>Добавьте часы в корзину и укажите имя, телефон и адрес. После оформления магазин согласует с вами способ оплаты и доставки.</p>,
    reviews: <p>Опубликованных отзывов об этой модели пока нет.</p>,
  };
  return <section className="product-accordions" aria-label="Информация о модели">
    {Object.entries(sections).map(([key, title]) => {
      const section = key as Section;
      const isOpen = open === section;
      return <div className={`accordion-item ${isOpen ? "is-open" : ""}`} key={section}>
        <button type="button" className="accordion-trigger" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : section)}>
          <span>{title}</span><b aria-hidden="true">{isOpen ? "−" : "+"}</b>
        </button>
        <div className="accordion-panel" aria-hidden={!isOpen}><div>{content[section]}<a href={`/products/${id}/${section}`}>Открыть раздел полностью <span>↗</span></a></div></div>
      </div>;
    })}
  </section>;
}
