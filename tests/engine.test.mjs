import { test } from "node:test";
import assert from "node:assert/strict";
import { CameraRig,world } from "../src/engine/camera.ts";
import { Locomotion } from "../src/engine/locomotion.ts";
import { ExploreGesture, panorama } from "../src/engine/explore.ts";
import { attic } from "../src/attic.ts";
import { approachX } from "../src/puzzle.ts";

const actor = () => ({x:243,facing:1,upstairs:true,reducedMotion:false});
const nothing = ()=>{};
const book=attic.hotspots.find(s=>s.id==="poem");
const mirror=attic.hotspots.find(s=>s.id==="mirror");

test("two seconds of travel and heel strikes match at 15–144 Hz and uneven frame times",()=>{
  const runs=[];
  for(const fps of [15,30,60,90,120,144,0]) {
    const motor=new Locomotion(), player=actor(), contacts=[];
    const record=(x,foot)=>contacts.push([x,foot]);
    const frames=fps?Array(2*fps).fill(1000/fps):Array(20).fill([11,39,50]).flat();
    for(const frame of frames) motor.advance(player,1,frame,record);
    runs.push({x:player.x,contacts});
  }
  assert.ok(runs[0].x>943 && runs[0].contacts.length>3);
  for(const run of runs) assert.deepEqual(run,runs[0]);
});

test("bounded catch-up, pause, retarget and one arrival event",()=>{
  const motor=new Locomotion(), player=actor();
  motor.go(player,mirror);
  motor.advance(player,0,7000,nothing);
  assert.ok(player.x>243 && player.x<280);
  motor.stop();
  const stopped=player.x;
  motor.advance(player,0,17,nothing);
  assert.equal(player.x,stopped);
  motor.go(player,mirror);
  for(let i=0;i<19;i++) motor.advance(player,0,60,nothing);
  const expected=approachX(player.x,book);
  motor.go(player,book);
  const events=[];
  for(let i=0;i<90;i++){
    const result=motor.advance(player,0,30,nothing);
    if(result) events.push(result);
  }
  assert.deepEqual(events,[{spot:book,stopped:true}]);
  assert.equal(player.x,expected);
});

test("a tap is anchored to the visible world and a drag or cancellation never selects a clue",()=>{
  const gesture=new ExploreGesture(), view={x:400,y:20,s:2};
  gesture.begin(1,100,220,view);
  assert.equal(gesture.move(1,104,217),undefined);
  assert.deepEqual(gesture.end(1),{x:450,y:130});
  gesture.begin(3,100,20,view);
  assert.equal(gesture.move(2,150,20),undefined);
  assert.equal(gesture.move(3,150,20),375);
  assert.equal(gesture.end(3),undefined);
  gesture.begin(1,100,220,view);
  gesture.cancel();
  assert.equal(gesture.end(1),undefined);
});

test("camera pans stay bounded and settle back onto Qamar at different aspect ratios",()=>{
  for(const [w,h] of [[390,844],[844,390],[1280,720],[1920,720]]){
    const rig=new CameraRig();
    const follow=()=>rig.follow(w,h,true,798,1/60,false);
    const origin=rig.follow(w,h,true,798,0,true);
    assert.equal(rig.detached,false);
    rig.pan(1e4);
    assert.equal(rig.detached,true);
    const end=follow();
    assert.ok(end.x+w/end.s<=world.width+.01 || end.x<0);
    rig.interrupt(end);
    for(let i=0;i<32;i++) follow();
    assert.deepEqual(follow(),origin);
    rig.beginFocus(origin);
    const focus=rig.inspect(book,798,w,h,1);
    rig.release(focus,true);
    for(let i=0;i<55;i++) follow();
    const shot=follow();
    assert.ok(shot.x<=mirror.x && shot.x+w/shot.s>=mirror.x);
    assert.equal(rig.detached,true);
    rig.interrupt(shot);
    assert.equal(rig.detached,true);
    for(let i=0;i<32;i++) follow();
    assert.deepEqual(follow(),origin);
    assert.equal(rig.detached,false);
    rig.pan(200);
    rig.interrupt(follow(),true);
    assert.equal(rig.detached,false);
    assert.deepEqual(follow(),origin);
  }
});

test("overview locates Qamar independently of a panned or letterboxed viewport",()=>{
  assert.deepEqual(panorama({x:960,y:0,s:.5},480,240,1920),{start:50,span:50,actor:12.5});
  assert.deepEqual(panorama({x:-40,y:0,s:1},2000,1440,1920),{start:0,span:100,actor:75});
  const a=actor(),motor=new Locomotion();
  motor.go(a,mirror);
  motor.advance(a,1,50,nothing);
  for(let i=0;i<200;i++) assert.equal(motor.advance(a,0,50,nothing)?.spot,undefined);
  assert.ok(a.x<book.x);
});

import { Controls } from "../src/controller.ts";
test("one owner per direction, no repeat after dialog, blur cancels navigation",()=>{
  const old=globalThis.window;
  const win=globalThis.window=new EventTarget();
  const send=(name,fields)=>win.dispatchEvent(Object.assign(new Event(name),fields));
  const player=actor(), motor=new Locomotion();
  try{
    const c=new Controls({active:()=>true,gesture:nothing,interrupt:()=>motor.stop()});
    c.steer(1,7);
    send("pointerup",{pointerId:2});
    assert.equal(c.axis(),1);
    send("lostpointercapture",{pointerId:7});
    assert.equal(c.axis(),0);
    send("keydown",{code:"KeyA"});assert.equal(c.axis(),-1);
    c.clear();
    send("keydown",{code:"KeyA",repeat:true});assert.equal(c.axis(),0);
    motor.go(player,mirror);
    send("blur",{});
    motor.advance(player,0,100,nothing);
    assert.equal(player.x,243);
    send("keydown",{code:"KeyD"});assert.equal(c.axis(),1);
    c.steer(-1,9);send("pointercancel",{pointerId:9});
    assert.equal(c.axis(),0);
  }finally{if(old) globalThis.window=old;else delete globalThis.window}
});
