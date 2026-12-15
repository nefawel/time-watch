"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./datejust-film.module.css";

export default function DatejustFilm() {
  const player = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const video = player.current;
    if (!video) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 801px)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; addEventListener?: (name: string, listener: () => void) => void; removeEventListener?: (name: string, listener: () => void) => void } }).connection;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    let visible = false;
    function syncPlayback() {
      if (!video) return;
      const limitedHardware = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
        || (memory !== undefined && memory <= 4);
      const allowed = desktop.matches && !document.hidden && !motion.matches && !connection?.saveData && !limitedHardware;
      setActive(visible && allowed);
      if (!visible || !allowed) video.pause();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.3;
      syncPlayback();
    }, { threshold: [0, 0.3] });
    observer.observe(video);
    motion.addEventListener("change", syncPlayback);
    desktop.addEventListener("change", syncPlayback);
    connection?.addEventListener?.("change", syncPlayback);
    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncPlayback);
      desktop.removeEventListener("change", syncPlayback);
      connection?.removeEventListener?.("change", syncPlayback);
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  }, []);

  useEffect(() => {
    const video = player.current;
    if (!video) return;
    if (active) {
      video.load();
      void video.play().catch(() => {});
    } else {
      video.pause();
      video.load();
    }
  }, [active]);

  return <section id="datejust-film" className={styles.section} aria-labelledby="datejust-film-title">
    <div className="salon">
      <div className={styles.header}>
        <div>
          <p className="overline">Seiko</p>
          <h2 id="datejust-film-title">DateJust</h2>
        </div>
      </div>
      <video id="datejust-video" ref={player} className={styles.video} width="2560" height="1440"
        poster="/assets/datejust-studio-poster.webp" preload="none" loop muted playsInline
        aria-label="Seiko DateJust с серым циферблатом. Безель крупным планом, поворот корпуса, заводная головка и вид спереди."
        onError={() => setFailed(true)}>
        {active && <>
          <source src="/assets/datejust-studio.webm?v=1440p-2" type="video/webm" onError={() => setFailed(true)} />
          <source src="/assets/datejust-studio.mp4?v=1440p-2" type="video/mp4" />
        </>}
      </video>
      {failed && <p role="status">Не удалось воспроизвести фильм.</p>}
    </div>
  </section>;
}
