import endings from "../../story/endings.json" with {type:"json"};
import type {House} from "./model.ts";

export const ending=endings;
export const endingStates=["","definition","wrong0","wrong1","wrong2","decision","preview","open","alone","openEnd","aloneEnd"];
export function endingScript(a:House){
  return a.ending==="open"?ending.open:a.ending==="alone"?ending.alone:undefined;
}
export const atHome=(a:House)=>a.ending.endsWith("End")||
  (endingScript(a)?.slice(0,a.line+1).some(l=>l[0]==="home")??false);

export function decide(a:House,id:string){
  if(a.panel!=="choice"||!a.solved.includes("seals"))return false;
  const transitions:Record<string,Record<string,string>>={
    definition:{a:"wrong0",b:"wrong1",c:"wrong2",d:"decision"},
    wrong0:{again:"definition"},wrong1:{again:"definition"},wrong2:{again:"definition"},
    decision:{alone:"alone",open:"open",preview:"preview"},preview:{again:"decision"},
    aloneEnd:{again:"decision"},openEnd:{again:"decision"},
  };
  const next=transitions[a.ending]?.[id];
  if(!next)return false;
  a.ending=next;a.line=0;
  return true;
}

export function cycle(v:number[],i:number,reverse=false){
  if(i<0||i+2>=v.length)return;
  const [x,y,z]=v.slice(i,i+3);
  v.splice(i,3,...(reverse?[z,x,y]:[y,z,x]));
}
// Search backwards. Each stored move is a legal forward turn toward the solution.
let moves:Map<string,number>|undefined;
export function statueMoves(goal:number[]){
  if(moves)return moves;
  const queue=[goal];
  moves=new Map([[goal.join(""),-1]]);
  for(let i=0;i<queue.length;i++)for(let j=0;j<5;j++){
    const v=[...queue[i]];cycle(v,j,true);
    const key=v.join("");
    if(!moves.has(key)){moves.set(key,j);queue.push(v)}
  }
  return moves;
}
export function reachable(v:number[],goal:number[]){
  let inversions=0;
  for(let i=0;i<v.length;i++)for(let j=0;j<i;j++)
    if(goal.indexOf(v[i])<goal.indexOf(v[j]))inversions++;
  return inversions%2===0;
}
export function pulse(v:number[],i:number){
  for(const j of [i,(i+1)%5])v[5+j]=(v[5+j]+1)%5;
}
export function nextPulse(v:number[],target:number[]){
  const delta=v.slice(5).map((x,i)=>(5+target[i+5]-x)%5);
  for(let first=0;first<5;first++){
    const count=[first];
    for(let i=1;i<5;i++)count.push((5+delta[i]-count[i-1])%5);
    if((first+count[4])%5===delta[0])return count.findIndex(x=>x>0);
  }
  return -1;
}
