import { test } from "node:test";
import assert from "node:assert/strict";
import { actorFor, animateSpeech, speechBeats } from "../src/performance.ts";
import { inflection, vocalSamples } from "../src/timbre.ts";
import { attic, arrival, revisitLine } from "../src/attic.ts";
import { room, spots, approachX, nearest } from "../src/puzzle.ts";
import { conversationShot, inspectPose, walkSpeed } from "../src/motion.ts";
import { emptySave, loadSave } from "../src/save.ts";

test("every spoken line has a portrait and a finite rhythm in both languages, except the supernatural cues", () => {
  const lines = [...attic.meet, ...attic.name, ...attic.glass, ...Object.values(attic.revisit),
    ...[...room.intro, room.door, room.unlocked].map(line => ["qamar", line.ar, line.en])];
  for (const [speaker, ...translations] of lines) {
    if (speaker === "mirror" || speaker === "whisper") {
      assert.equal(actorFor(speaker), undefined);
      continue;
    }
    assert.equal(actorFor(speaker), speaker === "qamar" ? "qamar" : "azar");
    for (const text of translations) {
      const beats = speechBeats(text);
      assert.ok(beats.some(b => b.mouth > 0));
      assert.equal(beats.at(-1).mouth, 0);
      assert.ok(beats.every(b => b.ms > 0));
    }
  }
});

test("the name reveal keeps one voice, with separate silent writing and unseen whisper", () => {
  const introduction = attic.name.findIndex(([, ar, en]) => ar.includes("آزر") && en.includes("Azar"));
  assert.ok(introduction >= 0);
  const before = [...attic.meet, ...attic.name.slice(0, introduction + 1)];
  const after = [...attic.name.slice(introduction + 1), ...attic.glass];
  assert.equal(before.some(([who]) => who === "azar"), false);
  assert.equal(after.some(([who]) => who === "stranger"), false);
  assert.equal(attic.name[introduction][0], "stranger");
  assert.ok(after.some(([who]) => who === "azar"));
  assert.deepEqual(attic.glass.filter(([who]) => !actorFor(who)).map(([who]) => who), ["mirror", "whisper"]);
  for (const scene of [attic.meet, attic.name, attic.glass]) {
    for (const [i, [speaker, ar, en]] of scene.entries()) {
      const role = speaker === "whisper" ? speaker : actorFor(speaker);
      if (speaker === "stranger" || speaker === "azar") assert.equal(role, "azar");
      for (const text of [ar, en]) {
        assert.ok(text.trim());
        if (speaker === "mirror") continue;
        const samples = vocalSamples(role, inflection(text, i), i % 3);
        const peak = samples.reduce((max, n) => Math.max(max, Math.abs(n)), 0);
        assert.ok(peak > 0 && peak < 1);
      }
    }
  }
});

test("only the current actor talks, reduced motion disables the track, punctuation adds a pause", () => {
  let played = 0;
  const scene = {querySelector(selector) {
    if (selector === ".speech p") return {textContent:"آزر… أين أنت؟"};
    assert.equal(selector, ".speaking .mouth");
    return {animate(frames) {
      assert.ok(frames.some(f => f.opacity === 1));
      assert.equal(frames.at(-1).opacity, 0);
      played++;
    }};
  }};
  animateSpeech(scene, true);
  assert.equal(played, 0);
  animateSpeech(scene, false);
  assert.equal(played, 1);
  assert.ok(speechBeats("أنت…").some(b => b.ms >= 300 && !b.mouth));
});

test("a repeat conversation follows the objective without advancing the story", () => {
  const a = {...arrival(), stage:"search"};
  assert.deepEqual(revisitLine(a), attic.revisit.poem);
  a.read = true;
  assert.deepEqual(revisitLine(a), attic.revisit.chest);
  for (const stage of ["kit","aid","mirror"]) {
    a.stage = stage;
    assert.deepEqual(revisitLine(a), attic.revisit[stage]);
    assert.equal(a.stage, stage);
  }
});

test("walking from either side leaves the chosen clue within reach, even at high refresh rates", () => {
  for (const list of [spots, attic.hotspots]) for (const spot of list) for (const start of [80,1840]) {
    const end = approachX(start, spot);
    assert.equal(nearest(end, list), spot);
    assert.ok(Math.abs(end - spot.x) >= 80);
    for (const fps of [20,60,144]) {
      let x = start, v = 0;
      for (let i = 0; i < fps * 7 && Math.abs(end - x) > 3; i++) {
        v = walkSpeed(v, Math.sign(end-x), 1/fps, end-x);
        x += Math.sign(v) * Math.min(Math.abs(v)/fps, Math.abs(end-x));
      }
      assert.ok(Math.abs(end-x) <= 3);
    }
  }
  assert.ok(walkSpeed(365, 0, 1/60) < 365);
  assert.ok(walkSpeed(365, -1, 1/60) < 0);
});

test("the stranger stays in reach from both sides with room for both faces and the floor", () => {
  const spot = attic.hotspots.find(s => s.id === "stranger");
  for (const start of [545, 1342]) {
    const x = approachX(start, spot);
    assert.equal(Math.sign(x - spot.x), Math.sign(start - spot.x));
    assert.ok(Math.abs(x - spot.x) >= 160);
    assert.equal(nearest(x, attic.hotspots), spot);
    assert.equal(approachX(x, spot), x);
    for (const [w,h] of [[390,844],[844,390],[1280,720]]) {
      const camera = conversationShot(x,spot.x,w,h,Math.max(w/1920,h/1080));
      for (const subject of [x,spot.x]) assert.ok((Math.abs(subject-camera.x)+70)*camera.zoom < w/2);
      for (const y of [450,880]) assert.ok(Math.abs(camera.y-y)*camera.zoom < h/2);
    }
  }
  assert.equal(inspectPose("stranger",false,.25),"listen");
  assert.equal(inspectPose("stranger"),"concern");
  assert.equal(inspectPose("stranger",true,.15),"carry");
  assert.equal(inspectPose("stranger",true),"offer");
});

test("earlier attic saves default to visible portraits and a restart retains an opt-out", () => {
  const {showPortraits, ...old} = emptySave();
  Object.assign(old, {started:true, clockSolved:true, introDone:true, upstairs:true,
    attic:{stage:"search",read:true,pressed:1,line:0,chestVisible:true}});
  const prev = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  try {
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:()=>JSON.stringify(old)}});
    const save = loadSave();
    assert.equal(save.showPortraits, true);
    assert.equal(save.attic.pressed, 1);
    assert.equal(save.attic.first, "star");
    assert.equal(save.attic.aligned, true);
    assert.equal(emptySave({...save,showPortraits:false}).showPortraits,false);
  } finally {
    if (prev) Object.defineProperty(globalThis,"localStorage",prev);
    else delete globalThis.localStorage;
  }
});
