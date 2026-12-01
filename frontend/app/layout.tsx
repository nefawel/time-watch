import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "Time Watch — часы для вашего времени",
  description: "Каталог наручных часов Time Watch",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body>{children}</body></html>;
}
