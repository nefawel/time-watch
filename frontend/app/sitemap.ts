import type { MetadataRoute } from "next";
import { modelLines } from "./models";

type CatalogProduct = { id: number };
type CatalogPage = { items: CatalogProduct[]; total: number; limit: number; offset: number };

const siteOrigin =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : undefined);

const staticRoutes = [
  "/",
  "/contacts",
  "/payment-delivery",
  "/returns",
  "/privacy",
  "/terms",
  ...modelLines.flatMap((model) => [`/models/${model.slug}`, `/collections/${model.slug}`]),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteOrigin) return [];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: new URL(route, siteOrigin).toString(),
    changeFrequency: route === "/" ? "daily" : "weekly",
    priority: route === "/" ? 1 : route.startsWith("/collections/") ? 0.8 : 0.5,
  }));

  if (process.env.STORE_CONTENT_READY !== "true") {
    const placeholderRoutes = new Set([
      "/contacts",
      "/payment-delivery",
      "/returns",
      "/privacy",
      "/terms",
    ]);
    return entries.filter((entry) => !placeholderRoutes.has(new URL(entry.url).pathname));
  }

  const apiOrigin =
    process.env.API_URL?.replace(/\/+$/, "") ||
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
    (process.env.NODE_ENV !== "production" ? "http://127.0.0.1:8000" : undefined);

  if (!apiOrigin) return entries;

  try {
    const productEntries: MetadataRoute.Sitemap = [];
    let offset = 0;
    let total = 1;
    while (offset < total && productEntries.length < 50_000) {
      const response = await fetch(`${apiOrigin}/api/catalog?limit=100&offset=${offset}`, { cache: "no-store" });
      if (!response.ok) return entries;
      const page = (await response.json()) as CatalogPage;
      total = page.total;
      productEntries.push(...page.items
        .filter((product) => Number.isSafeInteger(product.id) && product.id > 0)
        .map((product) => ({
          url: new URL(`/products/${product.id}`, siteOrigin).toString(),
          changeFrequency: "weekly" as const,
          priority: 0.7,
        })));
      if (!page.items.length) break;
      offset += page.items.length;
    }

    return [...entries, ...productEntries];
  } catch {
    return entries;
  }
}
