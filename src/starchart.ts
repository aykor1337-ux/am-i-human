import type { GameSave } from "./save";
import { translate, type Label } from "./locale";
import { icon } from "./icons";
import { rows } from "./hints";
import { skyline } from "./mechanisms";
import "./starchart.css";
import { assetUrl } from "./assets.ts";

export function starChart(save: GameSave, interactive = false) {
  const t = (id: Label) => translate(save.language,id);
  const map = interactive ? save.chart : skyline;
  const content = map.map((row,col) => {
    const column = t("column") + " " + (col+1);
    const holes = rows.map((label,i) => {
      if (!interactive) return `<span>${i === row ? icon("star") : row < 0 && i === 1 ? "?" : "·"}</span>`;
      return `<button data-col="${col}" data-row="${i}" aria-label="${column} · ${t(label)}" aria-pressed="${i===row}">${icon("star")}</button>`;
    }).join("");
    return `<div><b>${col+1}</b>${holes}</div>`;
  }).join("");
  const alt = map.map((r,i) => `${i+1} ${t(r < 0 ? "covered" : rows[r])}`).join(" · ");
  return `<div dir="ltr" class="constellation ${interactive ? "punched" : "sketch"}"
    ${interactive ? "" : `role="img" aria-label="${alt}"`}>
    <svg viewBox="0 0 10 6" preserveAspectRatio="none" aria-hidden="true"><path d="${thread(map)}" vector-effect="non-scaling-stroke"/></svg>
    ${content}</div>`;
}

// Never connect across an unobserved hole.
function thread(map: number[]) {
  return map.map((r,i)=>r<0 ? "" : `${i && map[i-1]>=0 ? "L" : "M"}${2*i+1} ${2*r+1}`).join(" ");
}

export function moveStar(root: ParentNode, map: number[], col: number) {
  root.querySelectorAll<HTMLElement>(`[data-col="${col}"]`).forEach(button =>
    button.setAttribute("aria-pressed", String(Number(button.dataset.row) === map[col])));
  root.querySelector(".punched path")!.setAttribute("d",thread(map));
}

// The cloud hides the same column in the landscape and the notebook.
export function detailArt(windowView: boolean) {
  const points = windowView ? skyline.map((row,i) => [242+135*i,180+row*85]) :
    [[322,247],[393,191],[525,240],[483,284],[350,311]];
  const cloud = `<path fill="#393766" stroke="#b6aad6" stroke-width="2"
    d="M457 281Q415 239 462 223C455 168 526 153 544 203Q588 183 587 232Q629 269 572 281Z"/>
    <text x="515" y="259" text-anchor="middle" font-size="55">?</text>`;
  return `<svg class="discovery" viewBox="0 0 1024 766" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <image href="${assetUrl(`inspect/${windowView ? "valley" : "thread"}.webp`)}" width="1024" height="766"/>
    <g class="tracing" fill="${windowView ? "#fffadb" : "#ffda83"}">
      ${windowView ? cloud : '<path d="M322 247Q425 112 525 240" fill="none" stroke="#ffdf88" stroke-width="4" stroke-dasharray="8 6"/>'}
      ${points.map(([x,y],i) => windowView && skyline[i]<0 ? "" :
        `<g transform="translate(${x} ${y})">
        ${!windowView && (i===0 || i===2) ? '<circle r="26" fill="none" stroke="#ffdf88" stroke-width="4"/>' : ""}
        <path class="stitch" style="animation-delay:${i*.19}s" d="M0-21 4-4 17 0 4 4 0 21 -4 4 -17 0 -4-4Z"/></g>`).join("")}
    </g></svg>`;
}
