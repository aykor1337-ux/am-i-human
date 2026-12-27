import { icon } from "./icons";
import { conduct, ports } from "./lightpath.ts";
import { translate, type Label } from "./locale";
import type { GameSave } from "./save";
import "./optics.css";

const directions: Label[] = ["north","right","south","left"];
const strokes = ["M32 32V0","M32 32H64","M32 32V64","M32 32H0"];
export function optics(save: GameSave) {
  const t = (id:Label) => translate(save.language,id);
  const path = save.attic.path;
  const {live,leaks,star,moon,complete} = conduct(path);
  return `<div class="optics" dir="ltr">
    <span class="source">${icon("hint")}</span>
    <span class="outlet top ${star?"on":""}">${icon("star")}</span>
    <span class="outlet bottom ${moon?"on":""}">${icon("moon")}</span>
    <div class="plate">${path.map((mask,i)=>{
      const beam = ports.map((p,k)=> mask&p ? strokes[k] : "").join("");
      const desc = directions.filter((_,k)=>mask & ports[k]).map(t).join(" · ");
      const label = t("tile")+" "+(i+1)+" · "+desc+" · "+t(leaks.has(i)?"leak":live.has(i)?"lit":"dark");
      return `<button ${complete ? "disabled" : ""} data-tile="${i}" class="${live.has(i)?"on":""}" aria-label="${label}">
        <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" stroke-dasharray="1 4" fill="none" stroke="#e1b26b"/>
        <path d="${beam}" stroke="#af7d4b" stroke-width="14"/>
        <path d="${beam}" stroke="#150d1e" stroke-width="10"/>
        <path d="${beam}" stroke="currentColor" stroke-width="${live.has(i)?6:2}"/>
        <circle cx="32" cy="32" r="8" fill="#51322a" stroke="#cf9a60"/>
        <path d="M32 25 38 32 32 39 26 32Z" fill="currentColor"/>
        </svg><small>${i+1}</small></button>`;
    }).join("")}</div></div>`;
}
