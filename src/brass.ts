import { icon, type Icon } from "./icons";
import { translate, type Label } from "./locale";
import { ringNames } from "./hints";
import type { GameSave } from "./save";
import "./brass.css";

const sigils: Icon[] = ["key","moon","star"];
const polar = (n: number, radius: number) => {
  const angle = n * Math.PI / 6;
  return `left:${50+Math.sin(angle)*radius}%;top:${50-Math.cos(angle)*radius}%`;
};
const hours = Array.from({length:12},(_,i)=>i+1);
const marks = Array.from({length:60},(_,i)=>
  `<path transform="rotate(${6*i})" d="M0 -104v${i%5 ? 3 : 8}" stroke-width="${i%5 ? .8 : 1.8}"/>`).join("");

export function brass(rings: number[], selected: number, language: GameSave["language"]) {
  const t = (id: Label) => translate(language, id);
  return `<div class="brass" dir="ltr">
    <div class="dial">
      <svg aria-hidden="true" viewBox="-150 -150 300 300" fill="none" stroke="currentColor">
        <circle r="146"/><circle r="108"/>${marks}
        ${[90,61,32].map(r => `<circle r="${r}" stroke="#9b6e47" stroke-width="24" opacity=".14"/>
          <circle r="${r}" stroke-dasharray="1 6" opacity=".6"/><circle r="${r-13}" opacity=".56"/>`).join("")}
        <path d="M-17 0 0-17 17 0 0 17Z"/><circle r="10"/><circle r="5" fill="#f4d69c"/>
      </svg>
      ${sigils.map((symbol,i)=>`<div aria-hidden="true" class="track" style="--inset:${20+i*9.65}%;--deg:${rings[i]*30}deg"><i>${icon(symbol)}</i></div>`).join("")}
      ${hours.map(n=>`<button data-hour="${n}" style="${polar(n,42)}" aria-label="${n}">${n}</button>`).join("")}
    </div>
    <div class="selector">
      <button data-step="-1" aria-label="${t("down")}">−</button>
      ${sigils.map((symbol,i)=>`<button data-ring="${i}" aria-pressed="${i===selected}">
        <span>${icon(symbol)}<bdi>${rings[i]}</bdi></span><small>${t(ringNames[i])}</small></button>`).join("")}
      <button data-step="1" aria-label="${t("up")}">+</button>
    </div>
  </div>`;
}

export function updateBrass(root: ParentNode, rings: number[], selected: number) {
  root.querySelectorAll<HTMLElement>(".track").forEach((track,i)=>{
    const angle = parseFloat(track.style.getPropertyValue("--deg"));
    const delta = rings[i]*30-angle;
    track.style.setProperty("--deg", (angle+delta-360*Math.round(delta/360))+"deg");
  });
  root.querySelectorAll<HTMLElement>("[data-ring]").forEach((button,i)=>{
    button.setAttribute("aria-pressed", String(i === selected));
    button.querySelector("bdi")!.textContent = String(rings[i]);
  });
}

// Drag relative to the point grabbed, including across the 12 o'clock seam.
export function bindDial(root: HTMLElement, change: (data: DOMStringMap) => void) {
  let held: {face:HTMLElement; start:number; id:number; last:number; steps:number} | undefined;
  function polarInput(e: PointerEvent, face: HTMLElement) {
    const b = face.getBoundingClientRect();
    const x=e.clientX-b.left-b.width/2, y=e.clientY-b.top-b.height/2;
    return { radius:Math.hypot(x,y)/b.width, angle:Math.atan2(y,x)*6/Math.PI };
  }
  root.addEventListener("pointerdown",e=>{
    const face=(e.target as Element).closest<HTMLElement>(".dial");
    if (!face || !e.isPrimary || e.button!==0 || (e.target as Element).closest("button")) return;
    const {radius,angle}=polarInput(e,face);
    if (radius<.055 || radius>.36) return;
    change({ring:String(radius>.25?0:radius>.155?1:2)});
    face.setPointerCapture(e.pointerId);
    face.parentElement!.classList.add("dragging");
    held={face,start:angle,id:e.pointerId,last:angle,steps:0};
  });
  root.addEventListener("pointermove",e=>{
    if (!held || held.id!==e.pointerId) return;
    const {angle,radius}=polarInput(e,held.face);
    if (radius<.05) return;
    held.start+=12*Math.round((angle-held.last)/12);
    held.last=angle;
    const steps=Math.round(angle-held.start);
    if (steps!==held.steps) change({step:String(steps-held.steps)});
    held.steps=steps;
  });
  const end=(e:PointerEvent)=>{
    if (held?.id!==e.pointerId) return;
    held.face.parentElement?.classList.remove("dragging");
    held=undefined;
  };
  for (const type of ["pointerup","pointercancel","lostpointercapture"] as const) root.addEventListener(type,end);
}
