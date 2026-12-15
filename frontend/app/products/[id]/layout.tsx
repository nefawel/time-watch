import type { Metadata } from "next";

type ProductForMetadata = {
  name: string;
  brand: string;
  description: string;
  price: number;
  image: string;
  available_stock?: number;
  stock: number;
  seo_title?: string | null;
  seo_description?: string | null;
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const api = process.env.API_URL || process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
  try {
    const response = await fetch(`${api}/api/products/${encodeURIComponent(id)}`, { next: { revalidate: 300 } });
    if (!response.ok) throw new Error("Product not found");
    const product = await response.json() as ProductForMetadata;
    const title = product.seo_title || `${product.brand} ${product.name} — Time Watch`;
    const description = product.seo_description || product.description || `${product.brand} ${product.name}. Цена ${new Intl.NumberFormat("ru-RU").format(product.price)} ₽.`;
    return {
      title,
      description,
      alternates: { canonical: `/products/${id}` },
      openGraph: { title, description, type: "website", images: [{ url: product.image }] },
    };
  } catch {
    return { title: "Модель часов — Time Watch", robots: { index: false, follow: true } };
  }
}

export default function ProductLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
