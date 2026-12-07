"use client";
import { useEffect, useRef, useState } from "react";
import { CatalogBackground } from "./lib";
export default function Hero({ background, poster }: { background: CatalogBackground; poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(()=>{});
  }, [background.url]);
  if (!background.url) return null;
  return <section className="film salon" aria-label="Часовое искусство">
    {background.kind === "video" && !failed ? <video ref={video} src={background.url} poster={poster} autoPlay loop muted playsInline preload="metadata" aria-label="Фильм о часах"
    onError={()=>setFailed(true)} /> :
    <img src={failed ? poster : background.url} alt="Обложка коллекции часов"/>}</section>;
}
