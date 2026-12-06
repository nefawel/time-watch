export const API = process.env.NEXT_PUBLIC_API_URL || "";
export type Product = { id: number; name: string; brand: string; description: string; price: number; stock: number; mechanism: "automatic" | "quartz" | "mechanical"; image: string; gallery: string[]; video: string | null; active: boolean; diameter: number; case_material: string; strap_material: string; water_resistance: string; crystal: string; dial_color: string; condition: string; country: string; gender: string; category: string; collection_slug: string | null; featured: boolean };
export type Customer = { id: number; email: string; name: string; phone: string; address: string };
export type Order = { address: string | null; id: number; customer_name: string; phone: string; total: number; status: string; created_at: string; items: { product_name: string; unit_price: number; quantity: number }[] };
export type CatalogBackground = { url: string | null; kind: "image" | "video" | null };
export const money = (value: number) => new Intl.NumberFormat("ru-RU").format(value) + " ₽";
export const mechanismName: Record<Product["mechanism"], string> = { automatic: "Автоматика", quartz: "Кварц", mechanical: "Механика" };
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
