import type { Metadata } from "next";
import "./fonts/font.css";
import "./styles.css";
import "./editorial.css";
import "./salon.css";
import ShopFrame from "./shop-frame";

export const metadata: Metadata = {
  icons: { icon: "/assets/timewatch-logo.png" },
  title: "Time Watch — часы для вашего времени",
  description: "Каталог наручных часов Time Watch",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body className="shop-font"><ShopFrame>{children}</ShopFrame></body></html>;
}
