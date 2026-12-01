"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Keep the diagnostic in the browser console while showing a useful recovery action.
    console.error("Time Watch page error", error);
  }, [error]);

  return <main className="error-page"><p className="eyebrow dark">TIME WATCH / СИСТЕМА</p><h1>Страница временно<br/><em>недоступна.</em></h1><p>Обновите страницу или попробуйте ещё раз. Корзина и выбранные товары сохраняются на этом устройстве.</p><div><button className="button dark-button" onClick={() => reset()}>Повторить ↗</button><a className="button outline-button" href="/">На главную</a></div></main>;
}
