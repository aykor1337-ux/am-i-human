import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { emptySave, listSaveSlots, loadSave, saveIssue, selectSaveSlot, writeSave } from "../src/save.ts";
import {confirmSlotMarkup,saveSlotsMarkup} from "../src/saveSlots.ts";
import { checkDrawing, checkLock, setStar, turn } from "../src/puzzle.ts";

const key = "am-i-human.save.v2";
const legacy = "am-i-human.save.v1";
const slot1 = `${key}.slot.1`;
const records = new Map();

beforeEach(() => {
  records.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: name => records.get(name) ?? null,
      setItem: (name, data) => records.set(name, data),
    },
  });
  selectSaveSlot(1);
});

test("a fresh start and a complete checkpoint round-trip", () => {
  assert.deepEqual(loadSave(), emptySave());
  assert.equal(saveIssue, null);
  const run = {
    ...emptySave(), started: true, introDone: true, x: 1131.5, facing: -1,
    examined: ["journal", "window"], chart: [0,0,1,-1,-1],
    digits: [1, 2, 4], hintLevel: 2, attempts: 4, music: 0, sfx: 1,
    language: "en", highContrast: true, reducedMotion: true, textScale: 1.4,
  };
  assert.equal(writeSave(run), true);
  assert.deepEqual(loadSave(), run);
  const solved = { ...run, digits: [1, 2, 7], chart: [2,0,2,1,0], examined: [...run.examined,"drawing","bed"], clockSolved: true, completed: true };
  assert.equal(writeSave(solved), true);
  assert.deepEqual(loadSave(), solved);
  assert.deepEqual(emptySave(solved), {
    ...emptySave(), music: 0, sfx: 1, language: "en",
    highContrast: true, reducedMotion: true, textScale: 1.4,
  });
});

test("old v2 resumes in the room and the introduction resumes at the saved line", () => {
  const previous = { ...emptySave(), started: true, introDone: true, x: 745 };
  const { introLine, checkpoint, ...legacyV2 } = previous;
  records.set(key, JSON.stringify(legacyV2));
  assert.deepEqual(loadSave(), previous);
  const midIntro = { ...emptySave(), started: true, introLine: 3 };
  assert.ok(writeSave(midIntro));
  assert.deepEqual(loadSave(), midIntro);
});

test("reload during drawing, at a partly turned lock and after unlocking", () => {
  let run = { ...emptySave(), started: true, introDone: true, checkpoint: "drawing",
    examined: ["window", "bed", "clock", "journal"], x: 1592 };
  for (let i = 0; i < 5; i++) {
    assert.ok(setStar(run, i, [2,0,2,1,0][i]));
    assert.ok(writeSave(run));
    run = loadSave();
    assert.equal(run.checkpoint, "drawing");
    assert.equal(run.chart.filter(n=>n>=0).length, i + 1);
  }
  assert.equal(checkDrawing(run),"solved");
  run.examined.push("attic-door");
  run.checkpoint = "lock";
  turn(run, 0, 1);
  assert.ok(writeSave(run));
  run = loadSave();
  assert.equal(run.checkpoint, "lock");
  assert.deepEqual(run.digits, [1, 0, 0]);
  run.digits = [1, 2, 7];
  assert.equal(checkLock(run), "open");
  run.checkpoint = "unlocked";
  assert.ok(writeSave(run));
  assert.deepEqual(loadSave(), run);
  assert.equal(emptySave(run).checkpoint, "room");
});

test("v1 migration keeps the original, then prefers later v2 progress", () => {
  const old = JSON.stringify({
    version: 1, started: true, clockSolved: true, language: "en", textScale: 1.2, examined: ["clock"],
  });
  records.set(legacy, old);
  const run = loadSave();
  assert.deepEqual(run, { ...emptySave(), started: true, introDone: true, clockSolved: true,
    language: "en", textScale: 1.2, examined: ["clock"] });
  assert.deepEqual(JSON.parse(records.get(slot1)), run);
  assert.equal(writeSave(emptySave(run)), true);
  assert.equal(loadSave().clockSolved, false);
  assert.equal(records.get(legacy), old);
});

test("corrupt checkpoints recover the last good state without destructive reads", () => {
  const old = { ...emptySave(), started: true, digits: [1, 0, 0] };
  writeSave(old);
  writeSave({ ...old, digits: [1, 2, 0] });
  records.set(slot1, "{");
  assert.deepEqual(loadSave(), old);
  assert.equal(saveIssue, "corrupt");
  assert.equal(records.get(slot1), "{");
  assert.equal(writeSave(old), true);
  assert.equal(saveIssue, null);
});

test("malformed or impossible values never start an invalid run", () => {
  for (const fields of [
    { x: 79 }, { x: 1841 }, { language: "zz" }, { facing: 0 }, { version: 3 },
    { digits: [1, 2] }, { digits: [0, 10, 0] }, { chart: [0,-1] }, { hintLevel: 5 },
    { examined: ["unknown"] }, { examined: ["bed", "bed"] }, { attempts: -1 },
    { completed: true }, { music: 1.1 }, { reducedMotion: "yes" }, { sfx: null },
    { introLine: -1 }, { introLine: 5 }, { checkpoint: "unknown" },
    { checkpoint: "unlocked", started: true, introDone: true, examined: ["attic-door"] },
    { chart:[3,1,0,1,2] }, { examined:["drawing"] },
  ]) {
    records.set(slot1, JSON.stringify({ ...emptySave(), ...fields }));
    assert.deepEqual(loadSave(), emptySave(), JSON.stringify(fields));
    assert.equal(saveIssue, "corrupt");
  }
  records.set(slot1, "broken JSON");
  assert.deepEqual(loadSave(), emptySave());
  assert.equal(saveIssue, "corrupt");
});

test("storage denial and quota errors are visible without stopping play", () => {
  const old = { ...emptySave(), started: true, x: 80 };
  writeSave(old);
  localStorage.setItem = () => { throw new Error("quota"); };
  assert.equal(writeSave({ ...old, x: 1840 }), false);
  assert.equal(saveIssue, "unavailable");
  assert.deepEqual(loadSave(), old);
  localStorage.getItem = () => { throw new Error("blocked"); };
  assert.deepEqual(loadSave(), emptySave());
  assert.equal(saveIssue, "unavailable");
  assert.equal(writeSave(emptySave()), false);
});

test("previous drawing progress upgrades without modifying the old slot; all five means solved", () => {
  const {chart, ...old} = emptySave();
  Object.assign(old,{started:true,introDone:true,checkpoint:"drawing",examined:["window"],traced:2});
  const raw = JSON.stringify(old);
  records.set(slot1,raw);
  assert.deepEqual(loadSave().chart,[2,0,-1,-1,-1]);
  assert.equal(records.get(slot1),raw);
  old.traced = 5;
  old.examined.push("drawing","clock","journal");
  records.set(slot1,JSON.stringify(old));
  const run = loadSave();
  assert.equal(checkDrawing(run),"solved");
  run.digits=[1,2,7];
  assert.equal(checkLock(run),"open");
});

test("recovery rejects a malformed mechanism and restores the last good position", () => {
  const run={...emptySave(),started:true,introDone:true,clockSolved:true,upstairs:true};
  Object.assign(run.attic,{stage:"search",read:true,rings:[5,4,3],selected:1,chestVisible:true});
  writeSave(run);
  writeSave({...run,language:"en"});
  for(const patch of [{rings:[0,1,2]},{aligned:true},{selected:3},{first:"star",pressed:1}]) {
    records.set(slot1,JSON.stringify({...run,attic:{...run.attic,...patch}}));
    assert.deepEqual(loadSave(),run);
    assert.equal(saveIssue,"corrupt");
  }
});

test("three independent slots resume separately and expose their latest saved time",()=>{
  const first={...emptySave(),started:true,introDone:true,x:410};
  assert.ok(writeSave(first));
  assert.ok(selectSaveSlot(2));
  const second={...emptySave(),started:true,introDone:true,language:"en",x:1290};
  assert.ok(writeSave(second));
  assert.deepEqual(loadSave(1),first);
  assert.deepEqual(loadSave(2),second);
  assert.equal(selectSaveSlot(3),true);
  assert.deepEqual(loadSave(),emptySave());
  const slots=listSaveSlots();
  assert.deepEqual(slots.map(s=>Boolean(s.save)),[true,true,false]);
  assert.equal(slots[0].save.x,410);
  assert.equal(slots[1].save.x,1290);
  assert.ok(slots[0].savedAt>0);
  assert.ok(slots[1].savedAt>0);
});

test("the previous single save migrates to slot one without deleting its original",()=>{
  const old={...emptySave(),started:true,introDone:true,x:1444};
  const raw=JSON.stringify(old);records.set(key,raw);
  assert.deepEqual(loadSave(),old);
  assert.equal(records.get(slot1),raw);
  assert.equal(records.get(key),raw);
  assert.equal(listSaveSlots()[0].save.x,1444);
});

test("the slot chooser offers independent continue and new-game actions in both languages",()=>{
  const first={...emptySave(),started:true,introDone:true,x:410};
  assert.ok(writeSave(first));
  assert.ok(selectSaveSlot(2));
  assert.ok(writeSave({...emptySave(),started:true,introDone:true,language:"en",x:1290}));
  for(const language of ["ar","en"]){
    const save={...first,language};
    const choose=saveSlotsMarkup(save,"choose");
    assert.match(choose,/data-slot-continue="1"/);
    assert.match(choose,/data-slot-continue="2"/);
    assert.match(choose,/data-slot-new="1"/);
    assert.match(choose,/data-slot-new="2"/);
    assert.match(choose,/data-slot-new="3"/);
    const fresh=saveSlotsMarkup(save,"new");
    assert.doesNotMatch(fresh,/data-slot-continue=/);
    assert.equal((fresh.match(/data-slot-new=/g)??[]).length,3);
  }
  assert.match(confirmSlotMarkup(first,2),/data-action="confirm-slot-new"/);
});
