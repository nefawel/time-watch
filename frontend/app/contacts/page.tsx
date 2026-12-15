import type { Metadata } from "next";
import { InfoPage } from "../_components/info-page";

const publicContentReady = process.env.STORE_CONTENT_READY === "true";

export const metadata: Metadata = {
  title: "Контакты — Time Watch",
  description: "Контактная информация магазина Time Watch.",
  robots: { index: publicContentReady, follow: true },
};

export default function ContactsPage() {
  return (
    <InfoPage
      eyebrow="Time Watch / Контакты"
      title="Связаться с магазином"
      introduction="На сайте указан город Кострома, Россия. Контактные данные продавца нужно заполнить перед запуском продаж."
      notice="Заполните отмеченные поля подтверждёнными данными магазина. Не публикуйте страницу с незаполненными контактами."
      sections={[
        {
          title: "Электронная почта и телефон",
          paragraphs: ["Электронная почта магазина — [укажите рабочий адрес].", "Телефон для вопросов по заказам — [укажите рабочий номер]."],
        },
        {
          title: "Адрес и график работы",
          paragraphs: ["Юридический или почтовый адрес — [укажите подтверждённый адрес продавца].", "Часы работы службы поддержки — [укажите дни и время работы]."],
        },
      ]}
    />
  );
}
