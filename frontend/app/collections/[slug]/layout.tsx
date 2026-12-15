import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { modelLines } from "../../models";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const model = modelLines.find(item => item.slug === slug);
  if (!model) notFound();

  const url = `/collections/${model.slug}`;
  return {
    title: `Коллекция ${model.name} — Time Watch`,
    description: model.description,
    alternates: { canonical: url },
    openGraph: { type: "website", title: `Коллекция ${model.name} — Time Watch`, description: model.description, url, images: [model.image] },
  };
}

export default function CollectionLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
