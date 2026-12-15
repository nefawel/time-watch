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
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "Time Watch",
    title: "Time Watch — часы для вашего времени",
    description: "Каталог наручных часов Time Watch",
  },
  robots: process.env.STORE_CONTENT_READY === "true" ? { index: true, follow: true } : { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body className="shop-font"><ShopFrame>{children}</ShopFrame></body></html>;
}
