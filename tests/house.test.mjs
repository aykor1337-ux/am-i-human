import {test} from "node:test";
import assert from "node:assert/strict";
import {boards,validBoard,solve,turn,visit,advance,lines,meshes,freshHouse,validHouse,scenes,enter} from "../src/house/model.ts";
import {emptySave,writeSave,loadSave} from "../src/save.ts";
import {arrival} from "../src/attic.ts";
import {alignment} from "../src/mechanisms.ts";
import {solution} from "../src/lightpath.ts";
function* combos(limits,arr=[]){
  if(!limits.length){yield arr;return;}
  for(let i=0;i<limits[0];i++)yield* combos(limits.slice(1),[...arr,i]);
}
test("a single consistent testimony and a single timed gear train",()=>{
  for(const [id,dims] of [["faces",[3,3,3,3]],["gears",[3,3,4,4,4,4]]]){
    const b=boards[id],accepted=[];
    for(const v of combos(dims)){
      if(!validBoard(b,v))continue;
      const a={...freshHouse(id==="faces"?0:1),panel:id,values:v,seen:["ledger","nimr","sand","bench","bern"]};
      const deduced=id==="faces"?v[0]===0&&v[1]===1&&v[2]===2&&v[3]===0:
        meshes(v)&&v[2]===0&&v.slice(3).every((x,i)=>x===(v[i+2]+3)%4);
      assert.equal(solve(a),deduced);
      if(a.solved.length)accepted.push(v);
    }
    assert.deepEqual(accepted,[b.target]);
  }
});
export function setup(){
  const save={...emptySave(),started:true,introDone:true,upstairs:true,clockSolved:true,completed:true,
    attic:{...arrival(),stage:"done",pressed:2,aligned:true,read:true,path:[...solution],rings:[...alignment]}};
  enter(save,0);return save;
}
function read(save){while(lines(save.house))advance(save)}
test("blocking conditions, both scenes and reloading a half-calibrated clock",()=>{
  const save=setup();
  read(save);const a=save.house;
  visit(a,"faces");assert.equal(solve(a),false);assert.equal(a.values.length,0);
  for(const id of ["sand","ledger","nimr"]){visit(a,id);read(save)}
  visit(a,"faces");for(const i of [0,1,2,3,3])turn(a,i);
  assert.equal(solve(a),true);read(save);
  visit(a,"pass");read(save);assert.equal(save.house.scene,1);
  const c=save.house;
  for(const id of ["bern","bench"]){visit(c,id);read(save)}
  visit(c,"gears");turn(c,0);turn(c,1);turn(c,0);turn(c,1);
  assert.equal(meshes(c.values),true);
  turn(c,2);turn(c,2);
  const prev=globalThis.localStorage;
  try{
    const map=new Map();
    globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
    save.language="en";
    assert.equal(writeSave(save),true);const resumed=loadSave();assert.deepEqual(resumed,save);
    for(let i=3;i<=5;i++)for(let j=0;j<4&&resumed.house.values[i]!==boards.gears.target[i];j++)turn(resumed.house,i);
    assert.equal(solve(resumed.house),true);read(resumed);
    assert.ok(validHouse(resumed.house));assert.ok(writeSave(resumed));
    assert.ok(!validHouse({...c,values:[1,1,0,3,2,1]}));
  }finally{if(prev)globalThis.localStorage=prev;else delete globalThis.localStorage}
});
test("all house nodes and four help levels have both translations",()=>{
  for(const s of scenes)for(const n of s.spots){
    for(const key of n.needs??[])assert.ok(s.spots.some(o=>o.id===key));
    if(n.board)assert.equal(boards[n.board].hints.length,4);
    for(const p of [n.name,...(n.lines??[]),...(n.after??[]),...(n.board?boards[n.board].hints:[])])assert.ok(p.length>=2&&p.every(Boolean));
  }
});

function* permutations(values){
  if(!values.length)yield [];
  for(const v of values)for(const suffix of permutations(values.filter(x=>x!==v)))yield [v,...suffix];
}
test("paired memories retain their row, resolve both constraints and restore after a partial swap",()=>{
  for(const id of ["shelf","pages"]){
    const b=boards[id],half=b.target.length/2;
    const valid=[];
    for(const row of permutations(b.initial.slice(half))){
      if(id==="shelf"?row.at(-1)===5&&row.indexOf(7)===row.indexOf(4)+1&&row.indexOf(6)<row.indexOf(4):
        row[0]===7&&row.at(-1)===6&&row.indexOf(9)===row.indexOf(8)-1&&row.indexOf(5)===row.indexOf(8)+1)valid.push(row);
    }
    assert.deepEqual(valid,[b.target.slice(half)]);
    const a=freshHouse(scenes.findIndex(s=>s.spots.some(n=>n.id===id)));
    a.seen=scenes[a.scene].spots.find(n=>n.id===id).needs;
    visit(a,id);assert.equal(solve(a),false);
    turn(a,0);turn(a,half);assert.deepEqual(a.values,b.initial);
    turn(a,half);
    for(let i=0;i<b.target.length;i++){
      turn(a,i);assert.ok(validHouse(JSON.parse(JSON.stringify(a))));
      turn(a,a.values.indexOf(b.target[i]));
    }
    assert.ok(solve(a));
  }
});
import {adjacent,lamps} from "../src/house/model.ts";
test("the bridge and the lantern trace each have exactly one witness",()=>{
  const wins=[];
  for(const planks of permutations([0,1,2]))for(const flips of combos([2,2,2])){
    const contacts=planks.flatMap((v,i)=>{
      const ends=[[2,1],[3,2],[0,1]][v];return flips[i]?ends.reverse():ends;
    });
    if(contacts.join("")==="011223")wins.push([...planks,...flips]);
  }
  assert.deepEqual(wins,[boards.bridge.target]);
  const routes=[];
  function trace(path){
    const i=path.at(-1);
    if(i===0){
      if(path.length===16&&path.indexOf(lamps[1])<path.indexOf(lamps[2]))routes.push(path);
      return;
    }
    for(let j=0;j<16;j++)if(!path.includes(j)&&adjacent(i,j))trace([...path,j]);
  }
  trace([12,13]);
  assert.deepEqual(routes,[boards.lanterns.target]);
  const a={...freshHouse(5),seen:["cups","trail"]};visit(a,"lanterns");
  assert.ok(validHouse(a));
  for(const i of [12,8,4,12,3])turn(a,i);
  assert.deepEqual(a.values,[12]);assert.equal(solve(a),false);
  for(const i of routes[0])turn(a,i);
  assert.ok(solve(a));
});
test("reflections and pillars need both correct placement and a voluntary second action",()=>{
  for(const id of ["masks","circle"]){
    const b=boards[id],count=id==="masks"?3:6;
    const a=freshHouse(id==="masks"?6:7);
    a.seen=scenes[a.scene].spots.find(s=>s.id===id).needs;
    visit(a,id);turn(a,6);assert.equal(a.values[6],0);
    let accepted=0;
    for(const row of permutations(b.initial.slice(0,count)))for(const rest of combos(Array(6-count).fill(4))){
      a.values=[...row,...rest,0];
      assert.equal(solve(a),false);turn(a,6);
      if(a.values[6]){
        accepted++;assert.ok(solve(a));a.solved=[];
      }
    }
    assert.equal(accepted,1);
  }
});
import {statueMoves,nextPulse,cycle,pulse,decide,endingScript} from "../src/house/tower.ts";
test("every reachable triple and every pulse combination can be recovered without reset",()=>{
  const b=boards.names,m=statueMoves(b.target);
  assert.equal(m.size,2520);
  for(const row of permutations(b.initial)){
    assert.equal(m.has(row.join("")),validBoard(b,row));
    if(!validBoard(b,row))continue;
    for(let k=0;k<30;k++){
      const i=m.get(row.join(""));if(i<0)break;
      cycle(row,i);
    }
    assert.deepEqual(row,b.target);
  }
  for(const row of combos([5,5,5,5,5])){
    const target=boards.seals.target;
    const v=[...target.slice(0,5),...row];
    for(let k=0;k<21;k++){
      const i=nextPulse(v,target);if(i<0)break;
      pulse(v,i);
    }
    assert.deepEqual(v,target);
  }
});
test("both finales are reachable through real actions and the saved last decision is replayable",()=>{
  const save=setup();
  for(const [i,s] of scenes.entries()){
    assert.equal(save.house.scene,i);read(save);
    const a=save.house;
    for(const n of s.spots.filter(n=>!n.board&&!n.exit).reverse()){
      if(n.needs?.length)continue;
      visit(a,n.id);read(save);
    }
    for(const n of s.spots.filter(n=>!n.exit&&!n.board&&n.needs?.length)){visit(a,n.id);read(save)}
    const n=s.spots.find(n=>n.board);visit(a,n.id);
    assert.ok(validHouse(a));
    const b=boards[n.board];
    if(n.id==="names"){
      const moves=statueMoves(b.target);
      for(let i=0;i<25;i++){
        const j=moves.get(a.values.join(""));if(j<0)break;turn(a,j)
      }
    }else if(n.id==="seals"){
      for(let i=0;i<5;i++){turn(a,i);turn(a,a.values.indexOf(b.target[i],0))}
      for(let i=0;i<21;i++){
        const j=nextPulse(a.values,b.target);if(j<0)break;turn(a,j+5);
      }
    }else a.values=[...b.target];
    assert.ok(solve(a),n.id);read(save);
    visit(a,s.spots.find(n=>n.exit).id);read(save);
  }
  const a=save.house;
  assert.equal(a.ending,"definition");
  for(const id of ["a","b","c"]){
    assert.ok(decide(a,id));assert.ok(validHouse(a));assert.ok(decide(a,"again"));
  }
  for(const id of ["d","preview","again"])assert.ok(decide(a,id));
  for(const branch of ["alone","open"]){
    assert.ok(decide(a,branch));
    assert.ok(endingScript(a).some(l=>l[0]==="home"));
    while(endingScript(a)){
      assert.ok(validHouse(JSON.parse(JSON.stringify(a))));advance(save);
    }
    assert.equal(a.ending,branch+"End");assert.ok(validHouse(a));
    assert.ok(decide(a,"again"));assert.equal(a.ending,"decision");
  }
  enter(save,8,true);assert.equal(save.house.solved.length,8);
});
