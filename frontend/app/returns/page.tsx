import type { Metadata } from "next";
import { InfoPage } from "../_components/info-page";

const publicContentReady = process.env.STORE_CONTENT_READY === "true";

export const metadata: Metadata = {
  title: "Возврат и обмен — Time Watch",
  description: "Условия возврата и обмена товаров Time Watch.",
  robots: { index: publicContentReady, follow: true },
};

export default function ReturnsPage() {
  return (
    <InfoPage
      eyebrow="Time Watch / Поддержка"
      title="Возврат и обмен"
      introduction="Порядок возврата и обмена должен отражать утверждённые условия продавца и применимые требования законодательства."
      notice="В проекте нет подтверждённых правил возврата, сроков или адреса для отправки. Заполните этот раздел и проверьте текст перед публикацией."
      sections={[
        {
          title: "Условия и сроки",
          paragraphs: ["[Добавьте утверждённые правила, сроки, требования к состоянию товара и документы, необходимые для обращения.]"],
        },
        {
          title: "Как обратиться",
          paragraphs: ["[Укажите подтверждённый телефон или электронную почту службы поддержки.]", "[Укажите адрес и порядок передачи товара только после их проверки.]"],
        },
      ]}
    />
  );
}
