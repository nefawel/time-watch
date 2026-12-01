export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export type Product = { id: number; name: string; brand: string; description: string; price: number; stock: number; mechanism: "automatic" | "quartz" | "mechanical"; image: string; active: boolean; diameter: number; case_material: string; strap_material: string; water_resistance: string; crystal: string; dial_color: string; condition: string; country: string; gender: string; category: string; featured: boolean };
export type Order = { id: number; customer_name: string; phone: string; total: number; status: string; created_at: string; items: { product_name: string; unit_price: number; quantity: number }[] };
export const money = (value: number) => new Intl.NumberFormat("ru-RU").format(value) + " ₽";
export const mechanismName: Record<Product["mechanism"], string> = { automatic: "Автоматика", quartz: "Кварц", mechanical: "Механика" };
export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, { ...options, headers: { "Content-Type": "application/json", ...options.headers }, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === "string" ? body.detail : "Не удалось выполнить запрос");
  }
  return response.json() as Promise<T>;
}
