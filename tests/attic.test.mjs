import { solution } from "../src/lightpath.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { align, turnRing, arrival, attic, atticGoal, chestState, currentLine, nextLine, pressSymbol, takeKit, talking, useKit, validAttic } from "../src/attic.ts";
import { emptySave, loadSave, writeSave } from "../src/save.ts";
import { locations, nearest } from "../src/puzzle.ts";

function checkpoint(run) {
  assert.equal(writeSave(run), true);
  assert.deepEqual(loadSave(), run);
}
function storage() {
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable:true, value:{
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }});
  return data;
}
test("legacy chapter preview resumes upstairs with original settings and evidence", () => {
  const data = storage();
  const {upstairs, attic, ...old} = emptySave();
  Object.assign(old, { started:true, introDone:true, clockSolved:true, completed:true, language:"en", examined:["clock"] });
  data.set("am-i-human.save.v2", JSON.stringify(old));
  const run = loadSave();
  assert.equal(run.completed, false);
  assert.equal(run.upstairs, true);
  assert.equal(run.language, "en");
  assert.deepEqual(run.examined, ["clock"]);
  for (const spot of locations(run)) assert.equal(nearest(spot.x, locations(run)), spot);
  checkpoint(run);
});
test("only the witness and follower open the chest, without losing an early poem", () => {
  for (const first of attic.symbols) for (const second of attic.symbols) {
    const a = arrival();
    assert.equal(pressSymbol(a, first), "blocked");
    a.stage = "search";
    assert.equal(pressSymbol(a, first), "blocked");
    a.read = true;
    a.rings = [12,7,1];
    assert.ok(align(a));
    a.path = [...solution];
    pressSymbol(a, first);
    pressSymbol(a, second);
    assert.equal(a.stage === "kit", first === "star" && second === "moon");
  }
});
test("every dialogue line, chest step, item and return trip supports a reload", () => {
  storage();
  const run = { ...emptySave(), started:true, introDone:true, clockSolved:true, upstairs:true };
  const a = run.attic;
  const conversation = stage => {
    a.stage = stage;
    while (talking(a.stage)) {
      assert.ok(currentLine(a).every(Boolean));
      checkpoint(run);
      nextLine(a);
    }
  };
  assert.equal(atticGoal(a), "meet");
  assert.equal(chestState(a), "locked");
  assert.equal(takeKit(a), false);
  conversation("meet");
  assert.equal(atticGoal(a), "poem");
  a.read = true;
  a.chestVisible = true;
  for (const [index, hour] of [12,7,1].entries()) {
    a.selected = index;
    assert.ok(turnRing(a,index,hour-a.rings[index]));
    checkpoint(run);
  }
  assert.ok(align(a));
  a.path = [...solution];
  checkpoint(run);
  assert.equal(pressSymbol(a,"flower"),"hit");
  checkpoint(run);
  assert.equal(pressSymbol(a,"moon"),"miss");
  assert.equal(pressSymbol(a, "star"), "hit");
  checkpoint(run);
  assert.equal(pressSymbol(a, "eye"), "miss");
  assert.equal(pressSymbol(a, "star"), "hit");
  assert.equal(pressSymbol(a, "moon"), "opened");
  checkpoint(run);
  assert.equal(chestState(loadSave().attic), "full");
  assert.equal(useKit(a), false);
  assert.equal(takeKit(a), true);
  assert.equal(takeKit(a), false);
  checkpoint(run);
  assert.equal(chestState(loadSave().attic), "empty");
  assert.equal(pressSymbol(a, "star"), "blocked");
  run.upstairs = false;
  checkpoint(run);
  run.upstairs = true;
  assert.equal(useKit(a), true);
  assert.equal(useKit(a), false);
  conversation("name");
  assert.equal(useKit(a), false);
  assert.equal(takeKit(a), false);
  assert.equal(chestState(a), "empty");
  assert.equal(atticGoal(a), "mirror");
  conversation("glass");
  run.completed = true;
  checkpoint(run);
  assert.equal(loadSave().attic.stage, "done");
  assert.deepEqual(emptySave(run).attic, arrival());
});
test("corrupt dialogue and inconsistent chest progress are rejected", () => {
  for (const patch of [{stage:"glass", line:99}, {stage:"aid"}, {stage:"meet",line:-1}, {stage:"search",pressed:1}, {stage:"invalid"}]) {
    assert.equal(validAttic({...arrival(), ...patch}),false);
  }
});
