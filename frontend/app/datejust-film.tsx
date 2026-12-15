"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./datejust-film.module.css";

export default function DatejustFilm() {
  const player = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = player.current;
    if (!video) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    function syncPlayback() {
      if (!video) return;
      if (!visible || document.hidden || motion.matches) video.pause();
      else void video.play().catch(() => {});
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.3;
      syncPlayback();
    }, { threshold: [0, 0.3] });
    observer.observe(video);
    motion.addEventListener("change", syncPlayback);
    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncPlayback);
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  }, []);

  return <section id="datejust-film" className={styles.section} aria-labelledby="datejust-film-title">
    <div className="salon">
      <div className={styles.header}>
        <div>
          <p className="overline">Seiko</p>
          <h2 id="datejust-film-title">DateJust</h2>
        </div>
      </div>
      <video id="datejust-video" ref={player} className={styles.video} width="2560" height="1440"
        poster="/assets/datejust-studio.webp?v=1440p-2" preload="none" autoPlay loop muted playsInline
        aria-label="Seiko DateJust с серым циферблатом. Безель крупным планом, поворот корпуса, заводная головка и вид спереди."
        onError={() => setFailed(true)}>
        <source src="/assets/datejust-studio.mp4?v=1440p-2" type="video/mp4" />
        <source src="/assets/datejust-studio.webm?v=1440p-2" type="video/webm" onError={() => setFailed(true)} />
      </video>
      {failed && <p role="status">Не удалось воспроизвести фильм.</p>}
    </div>
  </section>;
}
