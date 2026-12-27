import {atHome,ending,statueMoves,nextPulse} from "./tower";
import {same,lamps,boards,done,goal,lines,machine,meshes,missing,nodeOf,radii,scenes,sceneOf,type House,type Pair,type Board} from "./model.ts";
import {icon} from "../icons";
import type {GameSave} from "../save";
import {translate} from "../locale";
import {houseText as text} from "./words";
import { assetUrl } from "../assets.ts";

export function houseViews(save:GameSave) {
  const a=save.house!,scene=sceneOf(a),lang=save.language;
  const t=(p:Pair)=>p[lang==="ar"?0:1];
  const button=(id:string,title:string,css="solid")=>`<button class="${css}" data-action="${id}" ${id==="pause"||id==="back"?`aria-label="${translate(lang,id)}"`:""}>${title}</button>`;
  const close=button("back",icon("close")+translate(lang,"back"),"minor");
  const next=button("house-next",translate(lang,"next"));
  const pause=button("pause",icon("pause")+translate(lang,"pause"),"minor");
  const note=(label:Pair,p:Pair)=>`<p><b>${t(label)}</b> · ${t(p)}</p>`;
  function evidence(){
    return scenes.slice(0,a.scene+1).map(s=>s.spots.filter(n=>n.note&&done(a,n))
      .map(n=>note(n.name,n.note!)).join("")+(s.reward&&s.journal&&s.spots.some(n=>n.board&&done(a,n))?note(s.reward,s.journal):"")).join("");
  }
  function hint(b:Board){
    let message=t(b.hints[a.hint-1]);
    if(a.hint===4 && (b.kind==="triple"||b.kind==="pulse")){
      const move=b.kind==="triple"?statueMoves(b.target).get(a.values.join(""))!:nextPulse(a.values,b.target);
      return message+" · "+(move<0?t(text.test):move+1);
    }
    if(a.hint===4&&b.kind==="path"){
      const at=b.target.findIndex((x,i)=>a.values[i]!==x);
      if(at<0)return t(text.test);
      if(at<a.values.length)return t(text.rewind)+" "+(at?b.target[at-1]+1:t(text.reset));
      message+=" · "+(b.target[at]+1);
    }
    return message;
  }
  const panel=(title:string,body:string,css="")=>`<div class="veil realm-veil"><section role="dialog" aria-modal="true" aria-label="${title}" class="panel realm-panel ${css}">
    <header>${close}<h2>${title}</h2>${pause}</header>${body}</section></div>`;
  const notebook=()=>panel(translate(lang,"notes"),`<h3>${t(scene.title)} · ${t(goal(a))}</h3>${evidence()}`);
  function render(){
    const n=nodeOf(a),script=lines(a);
    if(a.ending&&!script){
      const state=a.ending;
      const choice=(id:string,p:Pair)=>`<button class="solid" data-decide="${id}">${t(p)}</button>`;
      const options=state==="definition"?ending.answers.map((p,i)=>choice("abcd"[i],p)).join(""):
        state==="decision"?choice("alone",ending.solo)+choice("open",ending.all)+choice("preview",ending.explore):
        state.endsWith("End")?choice("again",ending.again)+button("home",translate(lang,"home")):
        choice("again",state==="preview"?[translate("ar","back"),translate("en","back")]:[translate("ar","next"),translate("en","next")]);
      const question=state==="definition"?ending.definition:state==="decision"?ending.decision:state==="preview"?ending.preview:
        state.endsWith("End")?(state==="openEnd"?ending.openTitle:ending.soloTitle):ending.echoes[Number(state.at(-1))];
      return `<div class="veil decision ${atHome(a)?"returned":""}"><section role="dialog" class="panel" aria-label="${t(question)}">
        ${state.endsWith("End")?t(ending.end):pause}<h2>${t(question)}</h2>
        ${state.endsWith("End")?`<p>${t(state==="openEnd"?ending.closing:ending.quiet)}</p>`:""}
        <div class="menu">${options}</div></section></div>`;
    }
    if(script){
      const [role,ar,en]=script[a.line];
      const actor=["qamar","azar","other"].includes(role);
      const photo=actor?assetUrl("characters/"+(role==="other"?"qamar":role)+"-speech.webp"):assetUrl("house/"+role+".webp");
      const label=t(text[role]);
      return `<div class="realm-talk ${atHome(a)?"returned":""}" role="dialog" aria-modal="true" aria-label="${label}" data-role="${role}">
      ${save.showPortraits&&!["narrator","mother","whisper","home"].includes(role)?`<div class="realm-face ${role==="other"?"reflection":""} ${actor?"atlas":role}" style="background-image:url('${photo}')"></div>`:""}
      <section><header><b>${label}</b>${pause}</header><p>${lang==="ar"?ar:en}</p>
      <footer>${!a.ending&&n?.exit&&a.line===script.length-1&&!scenes[a.scene+1]?button("house-next",t(text.stay)):next}</footer></section></div>`;
    }
    if(!n)return notebook();
    if(missing(a,n).length)return panel(t(n.name),`<p>${t(text.missing)}</p>${missing(a,n).map(o=>`<p>${icon("star")} ${t(o.name)}</p>`).join("")}`);
    if(n.note)return panel(t(n.name),`<blockquote>${t(n.note)}</blockquote><small>${t(text.saved)}</small>`);
    const b=boards[n.board!];
    return panel(t(b.title),`<p>${t(b.rule)}</p>${board(a,b,t)}
       <div class="answer" role="status"></div>
       <div class="actions">${["mirrors","circle"].includes(b.kind)&&same(a.values.slice(0,6),b.target.slice(0,6))?"":button("house-check",t(text.test))}${button("house-reset",t(text.reset),"minor")}
       ${a.hint<4?button("house-hint",translate(lang,a.hint?"hintNext":"hint"),"minor"):""}</div>
       ${a.hint?`<p class="guide">${a.hint}/4 · ${hint(b)}</p>`:""}
       <details><summary>${translate(lang,"notes")}</summary>${evidence()}</details>`,"mechanical");
  }
  return {render,notebook};
}

const knob=(i:number,body:string,css="",attrs="")=>`<button data-turn="${i}" class="${css}" ${attrs}>${body}</button>`;
function board(a:House,b:Board,t:(p:Pair)=>string){
  const v=a.values,p=b.pieces.map(t);
  if(b.kind==="triple")return `<div class="statues" dir="ltr">${v.map((id,i)=>`<span><i style="--pos:${[32,37,42,47,52,57,62][id]}%"></i>${i+1} · ${p[id]}</span>`).join("")}</div>
    <div class="actions" dir="ltr">${v.slice(0,5).map((_,i)=>knob(i,`↺ ${i+1}–${i+3}`,"solid",`aria-label="${t(text.handle)} ${i+1}"`)).join("")}</div>`;
  if(b.kind==="pulse")return `<div class="pillars final-seals" dir="ltr">${v.slice(0,5).map((id,i)=>`<div style="--i:${i}">${knob(i,`<span>${i+1} · ${p[id]}</span>`,"",`aria-pressed="${i===a.selection}"`)}
      ${knob(5+i,`✦ ${v[i+5]}`,"solid",`aria-label="${p[5]} ${i+1} · ${v[i+5]}"`)}</div>`).join("")}</div>`;
  if(b.kind==="faces")return `<div class="masks" dir="ltr">${v.slice(0,3).map((r,i)=>knob(i,
      `<i style="--face:${[43.1,55.8,68.3][i]}%"></i><span dir="auto">${p[i+3]}</span><b>${p[r]}</b>`)).join("")}</div>
      ${knob(3,icon("key")+p[6]+" · "+p[7+v[3]],"solid")}`;
  if(b.kind==="gears"){
    const rs=[3,radii[v[0]],radii[v[1]],4],active=meshes(v);
    return `<bdi dir="ltr">${active?p[2]:p[0]}</bdi><div class="gear-bed ${active?"mesh":""}" dir="ltr">
    ${rs.map((r,i)=>knob(i+2,`<svg viewBox="-60 -60 120 120" aria-hidden="true">
      ${Array.from({length:r*4},(_,j)=>`<rect transform="rotate(${360*j/(r*4)})" x="-5" y="-55" width="10" height="16"/>`).join("")}
      <circle r="46"/><circle r="34" fill="#241827"/><path d="M0 -28L-13 -7H-4V25H4V-7H13Z" fill="#ffdf97" transform="rotate(${v[i+2]*90})"/></svg>
      <small>${r} · ${p[3+v[i+2]]}</small>`,"wheel",`style="left:${[4,12,19,25][i]*100/30}%;--size:${r*7.1}%" ${active?"":"disabled"}`)).join("")}</div>
      <div class="actions" dir="ltr">${[0,1].map(i=>knob(i,p[1]+" <bdi dir=ltr>"+(i+1)+" · "+rs[i+1]+"</bdi>","solid")).join("")}</div>`;
  }
  if(b.kind==="mirrors"||b.kind==="circle"){
    const mirrors=b.kind==="mirrors";
    const locked=same(v.slice(0,6),b.target.slice(0,6));
    const count=mirrors?3:6;
    const buttons=v.slice(0,count).map((piece,i)=>knob(i,`<small>${mirrors?p[3+i]:i+1}</small><span dir="auto">${p[piece]}</span>`,"",`style="--i:${i}" aria-pressed="${i===a.selection}"`));
    const layout=mirrors?`<div class="mirrors" dir="ltr">${buttons.map((s,i)=>`<div>${s}${knob(i+3,["↑","→","↓","←"][v[i+3]],"solid",`aria-label="${p[3+i]} ${["↑","→","↓","←"][v[i+3]]}"`)}</div>`).join("")}</div>`:
      `<div class="pillars ${locked?"awake":""}" dir="ltr">${buttons.join("")}</div>`;
    return layout+(locked?`<p>${mirrors?t(text.trueFace):p[6]}</p>${knob(6,mirrors?p[6]:p[7],"solid")}`:"");
  }
  if(b.kind==="bridge"){
    const ends=[["◇","△"],["✦","◇"],["○","△"]];
    return `<div class="planks" dir="ltr">${v.slice(0,3).map((piece,i)=>{
      const [l,r]=v[i+3]?[...ends[piece]].reverse():ends[piece];
      return `<div>${knob(i,`<span>${l} · ${r}</span>${p[piece]}`,"",`aria-pressed="${i===a.selection}"`)}${knob(i+3,p[3]+" "+(i+1),"solid")}</div>`;
    }).join("")}</div>`;
  }
  if(b.kind==="path"){
    const points=v.map(i=>(i%4*25+12.5)+","+(Math.floor(i/4)*25+12.5)).join(" ");
    return `<div class="trail" dir="ltr"><svg aria-hidden="true" viewBox="0 0 100 100"><polyline points="${points}" fill="none" stroke="#ffdf88" stroke-width="1.6"/></svg>
    ${Array.from({length:16},(_,i)=>knob(i,`<small>${i+1}</small>${p[lamps.indexOf(i)]??"·"}`,v.includes(i)?"lit":"","aria-pressed="+v.includes(i))).join("")}</div>`;
  }
  if(b.kind==="paired"){
    const half=v.length/2;
    return `<div class="folio" dir="ltr" style="--cols:${half}">${v.map((n,i)=>knob(i,`<small>${1+i%half}</small><span dir="auto">${p[n]}</span>`,"",`aria-pressed="${i===a.selection}"`)).join("")}</div>`;
  }
  return `<div class="fragments" dir="ltr">${v.map((n,i)=>knob(i,`<small>${i+1}</small><span dir="auto">${p[n]}</span>`,"",`aria-pressed="${i===a.selection}"`)).join("")}</div>`;
}
export function feedback(a:House,lang:"ar"|"en"){
  return boards[machine(a)!.board!].fail[lang==="ar"?0:1];
}
