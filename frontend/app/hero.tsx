"use client";
import { useEffect, useRef, useState } from "react";
import { CatalogBackground } from "./lib";
export default function Hero({ background, poster }: { background: CatalogBackground; poster: string }) {
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [failed,setFailed] = useState(false);
  const [videoAllowed,setVideoAllowed] = useState(false);
  const [inView,setInView] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (background.kind !== "video" || !background.url) {
      setVideoAllowed(false);
      return;
    }

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 801px)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; addEventListener?: (name: string, listener: () => void) => void; removeEventListener?: (name: string, listener: () => void) => void } }).connection;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const syncPreference = () => {
      const limitedHardware = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
        || (memory !== undefined && memory <= 4);
      setVideoAllowed(desktop.matches && !motion.matches && !connection?.saveData && !limitedHardware && !document.hidden);
    };

    syncPreference();
    motion.addEventListener("change", syncPreference);
    desktop.addEventListener("change", syncPreference);
    connection?.addEventListener?.("change", syncPreference);
    document.addEventListener("visibilitychange", syncPreference);
    return () => {
      motion.removeEventListener("change", syncPreference);
      desktop.removeEventListener("change", syncPreference);
      connection?.removeEventListener?.("change", syncPreference);
      document.removeEventListener("visibilitychange", syncPreference);
    };
  }, [background.kind, background.url]);

  useEffect(() => {
    setInView(false);
    const element = section.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fallbackPoster = poster || "/assets/model-oak-green.webp";
  const videoEnabled = videoAllowed && inView && background.kind === "video" && Boolean(background.url) && !failed;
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
  return <section ref={section} className="film film-hero" aria-label="Часовое искусство" data-reveal="true" data-in-view={inView && videoAllowed ? "true" : undefined}>
    {!videoEnabled && <img className="film-backdrop" src={imageUrl} alt="" fetchPriority="high" decoding="async" />}
    {videoEnabled && <video ref={video} src={background.url || undefined} poster={fallbackPoster} autoPlay loop muted playsInline preload="metadata" aria-label="Фильм о часах"
      onError={() => setFailed(true)} />}
    <div className="film-shade" aria-hidden="true" />
    <div className="film-watch-scene" aria-hidden="true" onPointerMove={tiltWatch} onPointerLeave={resetWatchTilt}>
      <span className="film-watch-orbit" />
      <span className="film-watch-platform" />
      <span className="film-watch-art"><img src="/assets/model-monarch-blue.webp" alt="" decoding="async" fetchPriority="low" /></span>
      <span className="film-watch-caption">Time Watch <i /> Monarch Blue</span>
    </div>
    <div className="film-content salon">
      <p className="film-eyebrow">Time Watch / часовой магазин</p>
      <h1>Часы для вашего времени</h1>
      <p>Искусство точности. Стиль вне времени.</p>
      <div className="film-actions"><a href="#catalog">Перейти в каталог <span aria-hidden="true">↗</span></a><a href="#models">Наши коллекции <span aria-hidden="true">↓</span></a></div>
    </div>
    <a className="film-index" href="#models" aria-label="Перейти к коллекциям">Коллекции <span>↓</span></a>
  </section>;
}
