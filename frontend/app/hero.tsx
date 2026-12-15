"use client";
import { useEffect, useRef, useState } from "react";
import { CatalogBackground } from "./lib";
export default function Hero({ background, poster }: { background: CatalogBackground; poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    if (background.kind === "video" && background.url) video.current?.play().catch(() => {});
  }, [background.kind, background.url]);
  const fallbackPoster = poster || "/assets/model-oak-green.png";
  const videoEnabled = background.kind === "video" && Boolean(background.url) && !failed;
  const imageUrl = background.kind === "image" && background.url ? background.url : fallbackPoster;
  function tiltWatch(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    event.currentTarget.style.setProperty("--watch-rotate-x", `${-y * 11}deg`);
    event.currentTarget.style.setProperty("--watch-rotate-y", `${x * 16}deg`);
  }
  function resetWatchTilt(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.setProperty("--watch-rotate-x", "0deg");
    event.currentTarget.style.setProperty("--watch-rotate-y", "0deg");
  }
  return <section className="film film-hero" aria-label="Часовое искусство" data-reveal="true">
    <img className="film-backdrop" src={imageUrl} alt="" fetchPriority="high" />
    {videoEnabled && <video ref={video} src={background.url || undefined} poster={fallbackPoster} autoPlay loop muted playsInline preload="metadata" aria-label="Фильм о часах"
      onError={() => setFailed(true)} />}
    <div className="film-shade" aria-hidden="true" />
    <div className="film-watch-scene" aria-hidden="true" onPointerMove={tiltWatch} onPointerLeave={resetWatchTilt}>
      <span className="film-watch-orbit" />
      <span className="film-watch-platform" />
      <span className="film-watch-art"><img src="/assets/model-monarch-blue.png" alt="" fetchPriority="high" /></span>
      <span className="film-watch-caption">Time Watch <i /> Monarch Blue</span>
    </div>
    <div className="film-content salon">
      <p className="film-eyebrow">Time Watch / часовой магазин</p>
      <h1>Часы для вашего времени</h1>
      <p>Стиль. Надёжность. Престиж.</p>
      <div className="film-actions"><a href="#catalog">Перейти в каталог <span>↗</span></a><a href="#atelier">Открыть мастерскую <span>↓</span></a></div>
    </div>
    <a className="film-index" href="#models" aria-label="Перейти к коллекциям">Коллекции <span>↓</span></a>
  </section>;
}
