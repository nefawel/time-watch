export const API = process.env.NEXT_PUBLIC_API_URL || "";
export type Product = { id: number; name: string; brand: string; description: string; price: number; stock: number; reserved_stock: number; available_stock: number; specs_verified: boolean; is_demo: boolean; mechanism: "automatic" | "quartz" | "mechanical" | null; image: string; gallery: string[]; video: string | null; active: boolean; diameter: number | null; case_material: string; strap_material: string; water_resistance: string; crystal: string; dial_color: string; condition: string; country: string; gender: string; category: string; collection_slug: string | null; featured: boolean; sku: string | null; seo_title: string | null; seo_description: string | null; warranty_terms: string };
export type Customer = { id: number; email: string; name: string; phone: string; address: string };
export type Order = { address: string | null; id: number; customer_name: string; phone: string; subtotal: number; shipping_name: string | null; shipping_cost: number; total: number; status: string; payment_status: string; payment_code: string | null; payment_instructions: string; inventory_state: string; tracking_number: string | null; created_at: string; items: { product_id: number; product_name: string; unit_price: number; quantity: number }[] };
export type CatalogBackground = { url: string | null; kind: "image" | "video" | null };
export const money = (value: number) => new Intl.NumberFormat("ru-RU").format(value) + " ₽";
export function isVideoMediaUrl(value: string | null | undefined): boolean {
  return typeof value === "string" && /\.(?:mp4|webm|mov)(?:[?#].*)?$/i.test(value);
}
export const mechanismName: Record<NonNullable<Product["mechanism"]>, string> = { automatic: "Автоматика", quartz: "Кварц", mechanical: "Механика" };
export function structuredDataJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`${API}${path}`, { credentials: "include", ...options, headers, cache: "no-store", signal: options.signal || controller.signal });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(typeof body?.detail === "string" ? body.detail : response.status === 422 ? "Проверьте введённые данные" : "Не удалось выполнить запрос");
    }
    return response.json() as Promise<T>;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("Сервер не ответил вовремя. Проверьте backend и повторите попытку.");
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}
