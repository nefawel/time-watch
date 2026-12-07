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
const stages = ["Часы в сборе", "Сапфировое стекло", "Комплект стрелок", "Циферблат", "Колёсная передача", "Корпус и крышка"];
const dialImage = (id: string, layer: "" | "-plate" | "-hands" = "") => `/dials/${id}${layer}.png`;
const assemblyStage = (progress: number) => stages[Math.ceil(progress * (stages.length - 1) / 100)];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
function Gear({ x, y, r, rotation }: { x: number; y: number; r: number; rotation: number }) {
  const teeth = Array.from({ length: 64 }, (_, i) => {
    const a = i * Math.PI / 32, radius = i % 4 < 2 ? r : r * .90;
    return [(radius * Math.cos(a)).toFixed(3), (radius * Math.sin(a)).toFixed(3)].join(",");
  }).join(" ");
  return <g transform={`translate(${x} ${y}) rotate(${rotation})`}><polygon points={teeth} fill="url(#tw-brass)" stroke="#655033"/>
    <circle r={r * .68} fill="#4a463c"/>{[0,60,120].map(a => <path key={a} d={`M0 ${-r*.75}V${r*.75}`} transform={`rotate(${a})`} stroke="#c7aa79" strokeWidth={r*.16}/>)}
    <circle r={r*.2} fill="#d1bd8f"/><circle r={r*.08} fill="#783e49"/></g>;
}
function Timepiece({ dial, progress }: { dial: typeof dials[number]; progress: number }) {
  const spread = progress/100;
  const tilt = 1 - .57 * clamp(progress/48);
  const zoom = 1 - .18 * clamp(progress/55);
  // An upper layer travels with the layers beneath it until they separate.
  const lifts = [0,1,2,3,4].map(i => clamp((progress-i*17)/30) * 63);
  const handsLifted = lifts[1] > 0;
  const base = lifts.reduce((a,b) => a+b, 0)/2;
  const layer = (i: number) => `translate(250 ${218+base-lifts.slice(i).reduce((a,b)=>a+b,0)}) scale(${zoom} ${zoom*tilt})`;
  return <svg className="timepiece" viewBox="0 0 500 440" role="img" aria-label={`${assemblyStage(progress)}. Циферблат ${dial.name}`}>
    <defs>
      <linearGradient id="tw-metal" x2=".94" y2=".34" gradientUnits="objectBoundingBox"><stop stopColor="#575851"/><stop offset=".15" stopColor="#faf8ef"/><stop offset=".32" stopColor="#767973"/><stop offset=".49" stopColor="#e2e0d6"/><stop offset=".76" stopColor="#767972"/><stop offset=".9" stopColor="#d5d5cd"/><stop offset="1" stopColor="#4b4e49"/></linearGradient>
      <linearGradient id="tw-brass" x2="1" y2="1"><stop stopColor="#72583a"/><stop offset=".35" stopColor="#ecdbad"/><stop offset=".7" stopColor="#927147"/><stop offset="1" stopColor="#c9ac79"/></linearGradient>
      <linearGradient id="tw-glass" x2="1" y2="1"><stop stopColor="#fff" stopOpacity=".25"/><stop offset=".38" stopColor="#fff" stopOpacity=".01"/><stop offset=".66" stopColor="#c2d5dc" stopOpacity=".05"/><stop offset="1" stopColor="#fff" stopOpacity=".24"/></linearGradient>
      <pattern id="tw-grain" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0h4" stroke="white" opacity=".18" strokeWidth=".65"/></pattern>
    </defs>
    <g transform={layer(5)}>
      <path d="M-57-93-45-215H45L57-93M-57 93-45 215H45L57 93" fill="#292a26" stroke="#55564e"/>
      {[-1,1].map(sign => <g key={sign} transform={`scale(1 ${sign})`}>{Array.from({length:6},(_,i)=><g key={i} transform={`translate(0 ${106+i*20})`}>
        <rect x={-53+i} y="-9" width={106-i*2} height="19" rx="4" fill="url(#tw-metal)" stroke="#5d6059"/>
        <rect x="-23" y="-9" width="46" height="19" rx="3" fill="url(#tw-metal)" stroke="#85857d"/></g>)}</g>)}
      <circle r="100" fill="url(#tw-metal)" stroke="#969890"/><circle r="82" fill="#73776e" stroke="#d6d3c7"/>
      <circle r="66" fill="url(#tw-grain)"/></g>
    <g transform={layer(4)}><path d="M-83-58-69-131-46-133-43-103H43L46-133 69-131 83-58M-83 58-69 131-46 133-43 103H43L46 133 69 131 83 58" fill="url(#tw-metal)" stroke="#7c7d75"/>
      <rect x="91" y="-12" width="27" height="24" rx="5" fill="url(#tw-metal)" stroke="#686a61"/>{[100,103,106,109,112].map(x=><path key={x} d={`M${x}-10v20`} stroke="#66685e"/>)}
      <path fillRule="evenodd" d="M108 0a108 108 0 1 1-216 0 108 108 0 1 1 216 0ZM84 0a84 84 0 1 0-168 0 84 84 0 1 0 168 0Z" fill="url(#tw-metal)" stroke="#aaa99d"/></g>
    <g transform={layer(3)}><circle r="86" fill="url(#tw-metal)" stroke="#81837b" strokeWidth="3"/><circle r="78" fill="#45473f"/>
      <Gear x={-34} y={-20} r={32} rotation={spread*42}/><Gear x={17} y={-13} r={23} rotation={-spread*65}/>
      <Gear x={36} y={24} r={22} rotation={spread*64}/><Gear x={-10} y={31} r={29} rotation={-spread*48}/>
      <path d="M-70 19Q-29 74 26 56L18 44Q-22 54-53 12Z" fill="url(#tw-metal)" stroke="#777970"/>
      {[-58,58].map(x=><g key={x}><circle cx={x} cy="18" r="5" fill="#b6b5aa"/><path d={`M${x-3} 19l6-2`} stroke="#393b35"/></g>)}</g>
    <image transform={layer(2)} href={dialImage(dial.id, handsLifted ? "-plate" : "")}
      x="-94" y="-94" width="188" height="188"/>
    {handsLifted && <image transform={layer(1)} href={dialImage(dial.id, "-hands")}
      x="-94" y="-94" width="188" height="188"/>}
    <g transform={layer(0)}><circle r="96" fill="url(#tw-glass)" stroke="#e2e7df" strokeOpacity=".65" strokeWidth="2"/>
      <path d="M-79-36Q-56-87 0-89" fill="none" stroke="white" strokeOpacity=".55" strokeWidth="1.5"/></g>
  </svg>;
}
export default function Atelier() {
  const [dial,setDial] = useState(dials[0]);
  const [progress,setProgress] = useState(0);
  const [scrollEnabled, setScrollEnabled] = useState(false);
  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bounds = useRef({ start: 0, travel: 0 });

  useEffect(() => {
    const mode = window.matchMedia("(min-width: 801px) and (min-height: 600px) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const updateMode = () => setScrollEnabled(mode.matches);
    updateMode();
    mode.addEventListener("change", updateMode);
    return () => mode.removeEventListener("change", updateMode);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!scrollEnabled || !track || !stage) return;

    let frame = 0;
    function syncProgress() {
      frame = 0;
      const { start, travel } = bounds.current;
      if (travel > 0) setProgress(Math.round(100 * clamp((window.scrollY - start) / travel)));
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(syncProgress);
    }
    const measure = () => {
      const rect = track.getBoundingClientRect();
      bounds.current = { start: window.scrollY + rect.top, travel: rect.height - stage.offsetHeight };
      onScroll();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    observer.observe(stage);
    observer.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(frame);
      bounds.current = { start: 0, travel: 0 };
    };
  }, [scrollEnabled]);

  function seek(value: number) {
    setProgress(value);
    const { start, travel } = bounds.current;
    if (scrollEnabled && travel > 0) {
      window.scrollTo({ top: start + travel * value / 100, behavior: "instant" });
    }
  }

  return <section id="atelier" ref={trackRef} className="atelier atelier-track" data-scroll={scrollEnabled || undefined}>
    <div ref={stageRef} className="atelier-stage"><div className="salon atelier-inner"><div className="atelier-head"><p className="overline">Мастерская Time Watch</p><h2>Анатомия часов</h2></div>
    <div className="bench"><div className="instrument"><Timepiece dial={dial} progress={progress}/>
      <div className="assembly-control"><label htmlFor="assembly">Разборка часов <output>{assemblyStage(progress)}</output></label>
      {scrollEnabled && <p className="assembly-hint" id="assembly-hint">Прокрутите вниз, чтобы разобрать часы, или вверх, чтобы собрать.</p>}
      <input id="assembly" type="range" min="0" max="100" value={progress} aria-describedby={scrollEnabled ? "assembly-hint" : undefined} aria-valuetext={assemblyStage(progress)} onChange={e=>seek(e.currentTarget.valueAsNumber)}/>
      <div><span>В сборе</span><span>По деталям</span></div></div></div>
      <div className="dial-drawer"><p className="overline">Палитра циферблатов</p><h3 aria-live="polite">{dial.name}</h3><p>Выберите циферблат, чтобы увидеть его на часах.</p>
      <div className="dial-grid">
        {dials.map(option => (
          <button key={option.id} type="button" aria-pressed={dial === option} onClick={() => setDial(option)}>
            <img className="swatch" src={dialImage(option.id)} width="56" height="56" alt="" />
            <small>{option.name}</small>
          </button>
        ))}
      </div></div>
    </div></div></div></section>;
}
