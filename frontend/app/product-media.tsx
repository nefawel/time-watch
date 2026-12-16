"use client";

import { useEffect, useRef } from "react";
import { isVideoMediaUrl } from "./lib";

type ProductMediaProps = {
  src: string;
  alt?: string;
  className?: string;
  poster?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  controls?: boolean;
  autoPlay?: boolean;
  loop?: boolean;
  preload?: "none" | "metadata" | "auto";
};

export function ProductMedia({
  src,
  alt = "",
  className,
  poster,
  loading = "lazy",
  fetchPriority = "auto",
  controls = false,
  autoPlay = true,
  loop = true,
  preload = "metadata",
}: ProductMediaProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !autoPlay) return;

    if (typeof IntersectionObserver === "undefined") {
      void video.play().catch(() => undefined);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) void video.play().catch(() => undefined);
        else video.pause();
      }
    }, { rootMargin: "160px", threshold: 0.01 });

    observer.observe(video);
    return () => observer.disconnect();
  }, [autoPlay, src]);

  if (!src) return null;

  if (isVideoMediaUrl(src)) {
    return <video ref={videoRef} className={className} src={src} poster={poster} muted loop={loop} playsInline preload={autoPlay && !controls ? "none" : preload} controls={controls} aria-label={alt || undefined} />;
  }

  return <img className={className} src={src} alt={alt} loading={loading} decoding="async" fetchPriority={fetchPriority} onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />;
}
