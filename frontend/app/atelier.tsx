"use client";
import { useEffect, useRef, useState } from "react";

const dials = [
  { name: "Перламутр", id: "pearl" },
  { name: "Звёздное небо", id: "starfield" },
  { name: "Изумруд", id: "emerald" },
  { name: "Индиго", id: "navy" },
  { name: "Чёрный", id: "black" },
  { name: "Олива", id: "olive" },
  { name: "Кофе", id: "coffee" },
  { name: "Серебро", id: "silver" },
  { name: "Римские цифры", id: "roman" },
  { name: "Оникс", id: "onyx" },
  { name: "Шалфей", id: "sage" },
];
type Dial = typeof dials[number];

function DialPreview({ dial }: { dial: Dial }) {
  const faceClip = `tw-face-${dial.id}`;

  return <svg className="dial-preview" viewBox="125 0 250 440" role="img" aria-label={`Часы с циферблатом «${dial.name}»`}>
    <defs>
      <linearGradient id="tw-steel" x1="0" y1="0" x2="1" y2=".25">
        <stop stopColor="#444740"/><stop offset=".12" stopColor="#f5f4eb"/><stop offset=".24" stopColor="#777a73"/>
        <stop offset=".43" stopColor="#e9e8df"/><stop offset=".58" stopColor="#92958d"/><stop offset=".78" stopColor="#f4f2e9"/><stop offset="1" stopColor="#4c5049"/>
      </linearGradient>
      <linearGradient id="tw-brushed-steel" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#555951"/><stop offset=".18" stopColor="#eeece2"/><stop offset=".42" stopColor="#a5a79f"/>
        <stop offset=".62" stopColor="#f8f6ec"/><stop offset=".82" stopColor="#858981"/><stop offset="1" stopColor="#363a34"/>
      </linearGradient>
      <linearGradient id="tw-bezel" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#454943"/><stop offset=".2" stopColor="#f4f2e8"/><stop offset=".38" stopColor="#999c94"/>
        <stop offset=".58" stopColor="#faf8ef"/><stop offset=".8" stopColor="#777b74"/><stop offset="1" stopColor="#3d423c"/>
      </linearGradient>
      <linearGradient id="tw-crystal" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#fff" stopOpacity=".2"/><stop offset=".28" stopColor="#fff" stopOpacity=".015"/>
        <stop offset=".68" stopColor="#d7e0dc" stopOpacity=".025"/><stop offset="1" stopColor="#fff" stopOpacity=".16"/>
      </linearGradient>
      <linearGradient id="tw-crown" x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#4c5049"/><stop offset=".28" stopColor="#f5f3e8"/><stop offset=".55" stopColor="#92958d"/><stop offset=".78" stopColor="#f8f6ee"/><stop offset="1" stopColor="#42463f"/>
      </linearGradient>
      <filter id="tw-case-shadow" x="-.35" y="-.16" width="1.7" height="1.4" colorInterpolationFilters="sRGB">
        <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#20231e" floodOpacity=".24"/>
      </filter>
      <clipPath id={faceClip}><circle cx="250" cy="218" r="92"/></clipPath>
    </defs>
    <ellipse cx="250" cy="333" rx="57" ry="95" fill="#242720" opacity=".13"/>
    <g filter="url(#tw-case-shadow)">
      {[-1, 1].map(sign => <g key={sign} transform={`translate(250 218) scale(1 ${sign})`}>
        <path d="M-47-102-39-214H39L47-102Z" fill="#2b2e29" stroke="#454941" strokeWidth="2"/>
        <path d="M-43-106-36-207H36L43-106Z" fill="url(#tw-brushed-steel)" stroke="#a9aaa1" strokeWidth="1.2"/>
        {Array.from({ length: 5 }, (_, i) => <g key={i} transform={`translate(0 ${-126 - i * 16})`}>
          <path d="M-40-7H40L37 7H-37Z" fill="url(#tw-brushed-steel)" stroke="#555951" strokeWidth="1"/>
          <path d="M-39-6H-21L-19 6H-36Z" fill="url(#tw-steel)"/>
          <rect x="-20" y="-6" width="40" height="12" rx="2" fill="url(#tw-steel)" stroke="#777a72" strokeWidth=".7"/>
          <path d="M21-6H39L36 6H19Z" fill="url(#tw-steel)"/>
          <path d="M-37-4H-22M-18-4H18M22-4H37" stroke="#fff" strokeOpacity=".35" strokeWidth=".7"/>
        </g>)}
      </g>)}
      <g transform="translate(250 218)">
        <path d="M-82-56-72-105-49-125-39-101H39L49-125 72-105 82-56M-82 56-72 105-49 125-39 101H39L49 125 72 105 82 56" fill="url(#tw-steel)" stroke="#666a62" strokeWidth="2"/>
        <path d="M-71-62-63-101-48-113-42-91M71-62 63-101 48-113 42-91M-71 62-63 101-48 113-42 91M71 62 63 101 48 113 42 91" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.3"/>
        <path d="M94-10H111V10H94Z" fill="#353a34" stroke="#51564e" strokeWidth="1.5"/>
        <rect x="99" y="-12" width="23" height="24" rx="5" fill="url(#tw-crown)" stroke="#666a62" strokeWidth="1.2"/>
        {[102, 106, 110, 114, 118].map(x => <path key={x} d={`M${x}-9v18`} stroke="#444840" strokeOpacity=".65" strokeWidth="1"/>)}
        <circle r="108" fill="#343832" stroke="#4a4f47" strokeWidth="2"/>
        <circle r="104" fill="url(#tw-bezel)" stroke="#f4f3eb" strokeOpacity=".6" strokeWidth="1.2"/>
        <circle r="99" fill="#282c27" stroke="#4e534b" strokeWidth="1.3"/>
        <circle r="96" fill="url(#tw-steel)" stroke="#d6d5cb" strokeWidth="1"/>
      </g>
    </g>
    <image href={`/dials/${dial.id}.png`} x="158" y="126" width="184" height="184" clipPath={`url(#${faceClip})`} />
    <g transform="translate(250 218)" pointerEvents="none">
      <circle r="93" fill="url(#tw-crystal)" stroke="#fff" strokeOpacity=".78" strokeWidth="1.2"/>
      <circle r="96" fill="none" stroke="#333832" strokeOpacity=".52" strokeWidth="1.2"/>
      <path d="M-77-42C-65-72-39-87-7-91" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M61 58C72 45 82 27 87 7" fill="none" stroke="#fff" strokeOpacity=".26" strokeWidth="1" strokeLinecap="round"/>
    </g>
  </svg>;
}

// Both sources contain the same 121 frames at 24 fps.
const frameRate = 24;
const lastFrame = 120;

function Disassembly() {
  const instrument = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const requestedFrame = useRef(0);
  const [frame, setFrame] = useState(0);
  const [failed, setFailed] = useState(false);
  const [sourceReady, setSourceReady] = useState(false);
  const percent = Math.round(frame / lastFrame * 100);

  useEffect(() => {
    const element = instrument.current;
    if (!element) return;
    const desktop = window.matchMedia("(min-width: 801px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const limitedHardware = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
      || (memory !== undefined && memory <= 4);
    if (!desktop.matches || motion.matches || connection?.saveData || limitedHardware) return;
    if (!("IntersectionObserver" in window)) {
      setSourceReady(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setSourceReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "160px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (sourceReady) video.current?.load();
  }, [sourceReady]);

  function showRequestedFrame() {
    const clip = video.current;
    if (!clip || clip.readyState < HTMLMediaElement.HAVE_METADATA || clip.seeking) return;
    // Seek inside the frame, allowing for millisecond rounding in WebM.
    const time = (requestedFrame.current + 0.5) / frameRate;
    if (Math.abs(clip.currentTime - time) > 0.002) clip.currentTime = time;
  }

  function scrub(value: number) {
    requestedFrame.current = value;
    setFrame(value);
    if (!sourceReady) setSourceReady(true);
    showRequestedFrame();
  }

  return <div className="instrument" ref={instrument}>
    <video ref={video} className="assembly-film" width="1280" height="720"
      poster="/assets/atelier-assembled.webp" preload={sourceReady ? "metadata" : "none"} muted playsInline
      disablePictureInPicture aria-label="Покадровая разборка часов"
      onLoadedMetadata={showRequestedFrame} onSeeked={showRequestedFrame} onError={() => setFailed(true)}>
      {sourceReady && <>
        <source src="/assets/atelier-disassembly.mp4" type="video/mp4" />
        <source src="/assets/atelier-disassembly.webm" type="video/webm; codecs=vp9" />
      </>}
    </video>
    <div className="assembly-control">
      <div className="assembly-heading"><label htmlFor="assembly">Разборка часов</label><span aria-hidden="true">{percent}%</span></div>
      <input id="assembly" type="range" min={0} max={lastFrame} step={1} value={frame} disabled={failed}
        style={{ backgroundSize: `${percent}% 2px, 100% 2px` }}
        aria-valuetext={frame === 0 ? "Часы в сборе" : frame === lastFrame ? "Часы разобраны" : `Разборка на ${percent}%`}
        onChange={event => scrub(event.currentTarget.valueAsNumber)} />
      <div className="assembly-limits"><span>В сборе</span><span>По деталям</span></div>
      {failed && <p role="status">Не удалось загрузить видео. <button type="button" className="under"
        onClick={() => { setFailed(false); video.current?.load(); }}>Повторить</button></p>}
    </div>
  </div>;
}

export default function Atelier() {
  const [dial, setDial] = useState(dials[0]);

  return <section id="atelier" className="atelier">
    <div className="salon atelier-inner">
      <div className="atelier-head"><p className="overline">Мастерская Time Watch</p><h2>Анатомия часов</h2></div>
      <div className="bench">
        <Disassembly />
        <div className="dial-drawer">
          <div className="dial-choice">
            <div><p className="overline">Палитра циферблатов</p><h3 aria-live="polite">{dial.name}</h3></div>
            <DialPreview dial={dial} />
          </div>
          <div className="dial-grid">
            {dials.map(option => (
              <button key={option.id} type="button" aria-pressed={dial === option} onClick={() => setDial(option)}>
                <img className="swatch" src={`/dials/${option.id}.png`} width="56" height="56" alt="" />
                <small>{option.name}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
