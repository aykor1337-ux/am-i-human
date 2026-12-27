import {test} from "node:test";
import assert from "node:assert/strict";
import {rotate,conduct,solution,turnTile,validPath} from "../src/lightpath.ts";
import {align, arrival, pressSymbol} from "../src/attic.ts";
import {emptySave, loadSave, writeSave} from "../src/save.ts";
import {nextHint} from "../src/hints.ts";

test("only one physical orientation lights every tile and both exits without leaks",()=>{
  let count=0;
  const wins=[];
  function check(path){
    if(path.length===9){
      count++;
      if(conduct(path).complete) wins.push(path);
      return;
    }
    const first=solution[path.length];
    let tile=first;
    do {check([...path,tile]);tile=rotate(tile);} while(tile!==first);
  }
  check([]);
  assert.equal(count,65536);
  assert.deepEqual(wins,[[6,12,6,13,3,9,3,10,10]]);
  assert.equal(validPath([1,2,3]),false);
});

test("light cannot be bypassed and each rotation resumes, including an older aligned chest",()=>{
  const data=new Map();
  const old=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  try {
    const a={...arrival(), stage:"search", read:true, chestVisible:true,rings:[12,7,1]};
    const save={...emptySave(),started:true,introDone:true,upstairs:true,clockSolved:true,attic:a};
    assert.ok(align(a));
    assert.equal(pressSymbol(a,"star"),"blocked");
    for(const language of ["ar","en"]){
      save.language=language;
      save.hintLevel=3;
      assert.match(nextHint(save),/1/);
    }
    for(let i=0;i<9;i++){
      for(let k=0;k<3 && a.path[i]!==solution[i];k++){
        assert.ok(turnTile(a.path,i));
        assert.ok(writeSave(save));
        assert.deepEqual(loadSave().attic,a);
      }
    }
    assert.ok(conduct(a.path).complete);
    assert.equal(turnTile(a.path,0),false);
    delete a.path;
    data.set("am-i-human.save.v2",JSON.stringify(save));
    assert.equal(pressSymbol(loadSave().attic,"star"),"hit");
  } finally {
    if(old) Object.defineProperty(globalThis,"localStorage",old);
    else delete globalThis.localStorage;
  }
});

test("the review link never reads or replaces main journey saves", async()=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  const location=Object.getOwnPropertyDescriptor(globalThis,"location");
  const slots=new Map();
  Object.defineProperty(globalThis,"location",{configurable:true,value:{search:"?attic"}});
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    getItem(key){assert.ok(key.startsWith("am-i-human.attic.review"));return slots.get(key)??null;},
    setItem(key,v){assert.ok(key.startsWith("am-i-human.attic.review"));slots.set(key,v);}
  }});
  try {
    const review=await import("../src/save.ts?trial");
    const state=review.loadSave();
    assert.equal(review.saveIssue,null);
    assert.ok(state.upstairs && state.clockSolved);
    state.started=true;
    assert.ok(review.writeSave(state));
    assert.deepEqual(review.loadSave(),state);
  } finally {
    if(location) Object.defineProperty(globalThis,"location",location);
    else delete globalThis.location;
    if(prior) Object.defineProperty(globalThis,"localStorage",prior);
    else delete globalThis.localStorage;
  }
});
