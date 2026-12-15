import type { Metadata } from "next";
import { InfoPage } from "../_components/info-page";

const publicContentReady = process.env.STORE_CONTENT_READY === "true";

export const metadata: Metadata = {
  title: "Условия продажи — Time Watch",
  description: "Информация об условиях оформления и исполнения заказа Time Watch.",
  robots: { index: publicContentReady, follow: true },
};

export default function TermsPage() {
  return (
    <InfoPage
      eyebrow="Time Watch / Условия"
      title="Условия продажи"
      introduction="Условия должны описывать реальный порядок оформления и исполнения заказов в магазине."
      notice="Юридические и коммерческие условия не заданы. Перед публикацией заполните текст с учётом модели работы магазина и проверьте его у ответственного специалиста."
      sections={[
        {
          title: "Продавец и заказ",
          paragraphs: ["[Укажите продавца, момент принятия заказа и порядок подтверждения наличия и стоимости товара.]"],
        },
        {
          title: "Цена, оплата и доставка",
          paragraphs: ["[Опишите только настроенные способы оплаты, расчёт доставки, сроки и порядок изменения заказа.]"],
        },
        {
          title: "Гарантия и обращения",
          paragraphs: ["[Добавьте подтверждённые условия гарантии, возврата, обмена и рассмотрения обращений.]"],
        },
        {
          title: "Контакты продавца",
          paragraphs: ["[Укажите юридические сведения и рабочие контакты продавца.]"],
        },
      ]}
    />
  );
}
