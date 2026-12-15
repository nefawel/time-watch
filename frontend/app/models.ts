export type ModelLine = {
  slug: string;
  name: string;
  label: string;
  image: string;
  description: string;
};

export const modelLines: ModelLine[] = [
  {
    slug: "monarch-blue",
    label: "Автоматические",
    name: "Monarch Blue",
    image: "/assets/model-monarch-blue.webp",
    description: "Глубокий синий циферблат и открытый баланс в спокойном стальном корпусе.",
  },
  {
    slug: "arabic-gold",
    label: "Классические",
    name: "Arabic Gold",
    image: "/assets/model-arabic-gold.webp",
    description: "Тёплая золотистая линия с арабскими индексами и характерной геометрией корпуса.",
  },
  {
    slug: "datejust-black",
    label: "Повседневные",
    name: "Datejust Black",
    image: "/assets/model-datejust-black.webp",
    description: "Чёрный циферблат, контрастные метки и двухцветный браслет для собранного образа.",
  },
  {
    slug: "gmt-black",
    label: "Спортивные",
    name: "GMT Black",
    image: "/assets/model-gmt-black.webp",
    description: "Чёткая шкала GMT и выразительный чёрный безель в стальном исполнении.",
  },
  {
    slug: "oak-green",
    label: "Архитектурные",
    name: "Oak Green",
    image: "/assets/model-oak-green.webp",
    description: "Текстурированный зелёный циферблат и гранёный корпус с индустриальным характером.",
  },
];
