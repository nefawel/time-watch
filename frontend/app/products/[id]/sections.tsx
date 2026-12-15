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
  const specs = product.specs_verified ? [
    ["Механизм", product.mechanism ? mechanismName[product.mechanism] : ""],
    ["Диаметр корпуса", product.diameter ? `${product.diameter} мм` : ""],
    ["Материал корпуса", product.case_material],
    ["Ремешок", product.strap_material],
    ["Водозащита", product.water_resistance],
    ["Стекло", product.crystal],
    ["Гарантия", product.warranty_terms],
    ["Страна производства", product.country],
  ].filter(([, value]) => Boolean(value)) : [];
  const content: Record<Section, React.ReactNode> = {
    description: <p>{product.description}</p>,
    specs: specs.length ? <dl className="accordion-specs">{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : <p>Проверенные характеристики пока не указаны.</p>,
    fit: <p>Укажите обхват запястья и оцените примерные пропорции корпуса на странице посадки.</p>,
    delivery: <><p>Доступные способы оплаты и доставки, их стоимость и инструкции показаны в корзине.</p><a href="/payment-delivery">Оплата и доставка <span>↗</span></a><a href="/returns">Возврат и обмен <span>↗</span></a></>,
    reviews: <p>Опубликованных отзывов об этой модели пока нет.</p>,
  };
  const visibleSections = Object.entries(sections).filter(([key]) => {
    if (key === "description") return Boolean(product.description.trim());
    if (key === "specs") return specs.length > 0;
    if (key === "fit") return Boolean(product.specs_verified && product.diameter);
    return true;
  });
  return <section className="product-accordions" aria-label="Информация о модели" data-reveal="true">
    {visibleSections.map(([key, title]) => {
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
