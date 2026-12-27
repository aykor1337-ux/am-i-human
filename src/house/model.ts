import {cycle,endingScript,endingStates,pulse,reachable} from "./tower.ts";
import chapters from "../../story/house.json" with {type:"json"};
import type {GameSave} from "../save.ts";

export type Pair=string[];
export type Node = {
  id:string; name:Pair; x:number; y:number; w:number; h:number; actor?:string; height?:number;
  note?:Pair; lines?:string[][]; board?:string; needs?:string[]; after?:string[][]; exit?:boolean;
};
export type Board = {
  title:Pair; rule:Pair; hints:Pair[]; pieces:Pair[]; initial:number[]; target:number[];
  kind:string; fail:Pair; extra?:Pair;
};
export type Scene = {
  title:Pair; chapter:number; art:string; spots:Node[]; goals:Pair[];
  entry?:string[][]; reward?:Pair; journal?:Pair;
};
export const scenes:Scene[]=chapters.scenes;
export const boards:Record<string,Board>=chapters.boards;
export type House = {
  scene:number; seen:string[]; solved:string[]; line:number; panel:string;
  values:number[]; hint:number; selection:number; ending:string;
};
export const freshHouse=(scene=0):House=>({scene,seen:[],solved:[],line:0,panel:scenes[scene].entry?"entry":"",
  values:[],hint:0,selection:-1,ending:""});
export const sceneOf=(a:House)=>scenes[a.scene];
export const nodeOf=(a:House)=>sceneOf(a).spots.find(s=>s.id===a.panel);
export const done=(a:House,n:Node)=>n.board ? a.solved.includes(n.id) : a.seen.includes(n.id);
export const missing=(a:House,n:Node)=>sceneOf(a).spots.filter(s=>n.needs?.includes(s.id)&&!done(a,s));
export const machine=(a:House)=>sceneOf(a).spots.find(n=>n.board);
export const goal=(a:House)=>sceneOf(a).goals[sceneOf(a).spots.filter(n=>!n.exit && done(a,n)).length] ?? sceneOf(a).goals.at(-1)!;
export function lines(a:House){
  if(a.ending)return endingScript(a);
  if(a.panel==="entry") return sceneOf(a).entry;
  const n=nodeOf(a);
  if(!n || missing(a,n).length) return;
  return n.board && done(a,n) ? n.after : n.lines;
}
export const same=(x:number[],y:number[])=>x.length===y.length && x.every((n,i)=>n===y[i]);
export function initial(a:House){
  const n=machine(a);
  return n ? [...boards[n.board!].initial] : [];
}
export function validHouse(value:unknown):value is House {
  if(!value||typeof value!=="object")return false;
  const a=value as House;
  if(!Number.isInteger(a.scene)||!sceneOf(a)||typeof a.panel!=="string"||typeof a.ending!=="string")return false;
  const subset=(arr:string[],legal:string[])=>Array.isArray(arr)&&new Set(arr).size===arr.length&&arr.every(s=>legal.includes(s));
  const all=scenes.slice(0,a.scene+1).flatMap(s=>s.spots);
  if(!subset(a.seen,all.map(n=>n.id))||!subset(a.solved,all.filter(n=>n.board).map(n=>n.id)))return false;
  if(!endingStates.includes(a.ending))return false;
  if(a.ending&&(a.panel!=="choice"||!a.solved.includes("seals")))return false;
  if(a.panel==="choice"&&a.solved.includes("seals")&&!a.ending)return false;
  const n=machine(a),b=n&&boards[n.board!];
  if(!Array.isArray(a.values)||!a.values.every(Number.isInteger)||!Number.isInteger(a.hint)||a.hint<0||a.hint>4||
    !Number.isInteger(a.selection)||a.selection< -1||a.selection>=(b?.kind==="paired"?b.initial.length:b?.kind==="circle"?6:b?.kind==="mirrors"||b?.kind==="bridge"?3:b?.kind==="pulse"?5:0))return false;
  if(a.values.length && (!b||!validBoard(b,a.values)))return false;
  if((!a.values.length&&a.selection!==-1)||(a.panel===n?.id&&b?.kind!=="path"&&!missing(a,n).length&&!a.values.length))return false;
  if(a.panel && !nodeOf(a)&&!(a.panel==="entry"&&sceneOf(a).entry))return false;
  return Number.isInteger(a.line)&&a.line>=0&&a.line<(lines(a)?.length??1);
}
export function enter(save:GameSave,index:number,restart=false) {
  const prev=save.house;
  const next=freshHouse(index);
  if(prev){
    const keep=new Set(scenes.slice(0,index).flatMap(s=>s.spots.map(n=>n.id)));
    next.seen=prev.seen.filter(x=>keep.has(x));
    next.solved=prev.solved.filter(x=>keep.has(x));
  }
  save.house=next;
  save.x=190;save.facing=1;
  if(!restart) save.started=true;
}
export function visit(a:House,id:string){
  const n=sceneOf(a).spots.find(n=>n.id===id);
  if(!n)return;
  a.panel=id;a.line=0;
  if(missing(a,n).length)return;
  if(id==="choice"){a.ending="definition";return;}
  if(n.board&&!a.values.length)a.values=initial(a);
  if(!n.lines&&!n.board&&!a.seen.includes(id))a.seen.push(id);
}
export function advance(save:GameSave){
  const a=save.house!,n=nodeOf(a),script=lines(a);
  if(script && ++a.line<script.length)return;
  if(a.ending==="open"||a.ending==="alone"){a.ending+="End";a.line=0;return;}
  if(n && !missing(a,n).length && !a.seen.includes(n.id))a.seen.push(n.id);
  a.panel="";a.line=0;
  if(n?.exit&&!missing(a,n).length&&scenes[a.scene+1]) enter(save,a.scene+1);
}
export const adjacent=(x:number,y:number)=>Math.abs(x%4-y%4)+Math.abs(Math.floor(x/4)-Math.floor(y/4))===1;
export const lamps=[12,5,14,0];
export function validBoard(b:Board,v:number[]){
  if(b.kind==="pulse")return v.length===10&&same(v.slice(0,5).sort(),[0,1,2,3,4])&&v.slice(5).every(n=>n>=0&&n<5);
  if(b.kind==="triple")return same([...v].sort(),[0,1,2,3,4,5,6])&&reachable(v,b.target);
  if(b.kind==="circle"||b.kind==="mirrors"){
    const count=b.kind==="circle"?6:3;
    return v.length===7&&same(v.slice(0,count).sort(),b.initial.slice(0,count).sort())&&
      v.slice(count,6).every(x=>x>=0&&x<4)&&[0,1].includes(v[6]);
  }
  if(b.kind==="path")return new Set(v).size===v.length&&v.every((n,i)=>n>=0&&n<16&&(!i||adjacent(n,v[i-1])));
  if(b.kind==="bridge")return v.length===6&&same(v.slice(0,3).sort(),[0,1,2])&&v.slice(3).every(n=>n===0||n===1);
  if(v.length!==b.initial.length)return false;
  if(b.kind==="faces")return v.every(n=>n>=0&&n<3);
  if(b.kind==="gears")return v.every((n,i)=>n>=0&&n<(i<2?3:4))&&v[0]!==v[1];
  if(b.kind==="paired"){
    const half=v.length/2;
    if(v.some((value,i)=>(value<half)!==(i<half)))return false;
  }
  return same([...v].sort(),[...b.initial].sort());
}
export const radii=[4,2,5];
export function meshes(v:number[]){
  const [a,b]=v.map(i=>radii[i]);
  return a+3===8&&a+b===7&&b+4===6;
}
export function turn(a:House,i:number) {
  const n=nodeOf(a);
  if(!n?.board||done(a,n)||missing(a,n).length)return;
  const b=boards[n.board],v=a.values;
  if(!Number.isInteger(i)||i<0)return;
  if(b.kind==="path"){
    if(v.includes(i))v.splice(v.indexOf(i)+1);
    else if(i<16&&(!v.length||adjacent(v.at(-1)!,i)))v.push(i);
    return;
  }
  if(b.kind==="circle"||b.kind==="mirrors"){
    if(i===6){
      if(same(v.slice(0,6),b.target.slice(0,6)))v[6]=1;
      return;
    }
    if(i>5)return;
    v[6]=0;
    if(b.kind==="mirrors"&&i>=3){v[i]=(v[i]+1)%4;return;}
  }
  if(i>=v.length)return;
  if(b.kind==="triple"){cycle(v,i);return;}
  if(b.kind==="pulse"&&i>=5){pulse(v,i-5);return;}
  if(b.kind==="bridge"&&i>=3){v[i]=1-v[i];return;}
  if(b.kind==="faces")v[i]=(v[i]+1)%3;
  else if(b.kind==="gears"){
    if(i<2){do v[i]=(v[i]+1)%3;while(v[i]===v[1-i]);}
    else if(meshes(v)) for(let j=i;j<v.length;j++)v[j]=(v[j]+((j-i)%2?3:1))%4;
  }else if(a.selection<0)a.selection=i;
  else{
    const t=a.selection;
    if(b.kind==="paired" && (i<v.length/2)!==(t<v.length/2)){a.selection=i;return;}
    if(b.kind==="bridge")[v[i+3],v[t+3]]=[v[t+3],v[i+3]];
    [v[i],v[t]]=[v[t],v[i]];a.selection=-1;
  }
}
export function solve(a:House){
  const n=nodeOf(a);
  if(!n?.board||missing(a,n).length||done(a,n))return false;
  const b=boards[n.board];
  if(!same(a.values,b.target))return false;
  a.solved.push(n.id);a.hint=a.line=0;a.selection=-1;
  if(!n.after)a.panel="";
  return true;
}
