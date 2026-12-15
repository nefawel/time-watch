import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { modelLines } from "../../models";

export function generateStaticParams() {
  return modelLines.map(model => ({ slug: model.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const model = modelLines.find(item => item.slug === slug);
  if (!model) notFound();

  const url = `/models/${model.slug}`;
  return {
    title: `${model.name} — Time Watch`,
    description: model.description,
    alternates: { canonical: url },
    openGraph: { type: "website", title: `${model.name} — Time Watch`, description: model.description, url, images: [model.image] },
  };
}

export default async function ModelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const model = modelLines.find(item => item.slug === slug);
  if (!model) notFound();
  const related = modelLines.filter(item => item.slug !== model.slug);
  return <main className="salon model-page">
    <Link className="back-link" href="/#models">← Все модели</Link>
    <div className="model-page-intro"><div><p className="overline">{model.label}</p><h1>{model.name}</h1><p>{model.description}</p><Link className="solid model-catalog-link" href="/#catalog">Смотреть часы в каталоге</Link></div><div className="model-page-hero"><img src={model.image} alt={model.name} /></div></div>
    <section className="related-models" aria-labelledby="related-models-title"><p className="overline">Продолжить выбор</p><h2 id="related-models-title">Другие модели</h2><div className="related-models-grid">{related.map(item => <Link href={`/models/${item.slug}`} key={item.slug}><img src={item.image} alt="" /><span>{item.name} <b>↗</b></span></Link>)}</div></section>
  </main>;
}
