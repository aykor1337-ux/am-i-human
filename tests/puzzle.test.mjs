import { test } from "node:test";
import assert from "node:assert/strict";
import { checkLock, clues, hintStage, nearest, puzzle, record, spots, setStar, checkDrawing, turn, clampX } from "../src/puzzle.ts";
import { emptySave } from "../src/save.ts";

test("every hotspot can be reached on foot and the two walls bound movement", () => {
  for (const spot of spots) {
    assert.equal(clampX(spot.x), spot.x);
    assert.equal(nearest(spot.x), spot);
  }
  assert.equal(clampX(-40), 80);
  assert.equal(clampX(1940), 1840);
  assert.equal(nearest(790), undefined);
});
test("hints change when evidence is found and no answer bypasses a missing clue", () => {
  const state = emptySave();
  state.digits = [1, 2, 7];
  assert.equal(checkLock(state), "missing");
  for (const stage of ["window", "bed", "journal"]) {
    assert.equal(hintStage(state), stage);
    record(state, stage);
    record(state, stage);
    assert.equal(checkLock(state), "missing");
  }
  assert.equal(hintStage(state), "drawing");
  assert.equal(state.examined.length, 3);
  for (const hints of Object.values(puzzle.hints)) {
    assert.equal(hints.length, 4);
    assert.ok(hints.every(h => h.ar && h.en && !h.ar.includes("127") && !h.en.includes("127")));
  }
});
test("marks can be corrected until the full sheet has been exposed", () => {
  const state = emptySave();
  for (const clue of ["bed", "journal", "window"]) record(state, clue);
  assert.equal(setStar(state,5,1),false);
  assert.equal(setStar(state,1,3),false);
  [0,0,2,1,0].forEach((row,i)=>setStar(state,i,row));
  assert.equal(checkDrawing(state),"wrong");
  assert.ok(setStar(state,0,2));
  assert.equal(checkDrawing(state),"solved");
  assert.equal(setStar(state,0,0),false);
  assert.deepEqual(clues(state), ["journal","drawing"]);
});
test("all orders of visiting the clock, journal and drawing lead to the same unique combination", () => {
  for (const order of ["cjd", "cdj", "jcd", "jdc", "dcj", "djc"]) {
    const save = emptySave();
    for (const key of order) {
      if (key === "d") {
        record(save, "window");
        record(save,"bed");
        [2,0,2,1,0].forEach((row,i)=>setStar(save,i,row));
      } else record(save, key === "c" ? "clock" : "journal");
    }
    assert.equal(checkDrawing(save),"solved");
    assert.equal(hintStage(save), "lock");
    const solutions = [];
    for (let i = 0; i < 1000; i++) {
      const digits = Array.from(String(i).padStart(3, "0"), Number);
      if (checkLock({ ...save, digits }) === "open") solutions.push(i);
    }
    assert.deepEqual(solutions, [127]);
    assert.equal(checkLock(save), "wrong");
    assert.equal(save.attempts, 1);
    for (const wheel of [0,1,1]) turn(save, wheel, 1);
    for (let i = 0; i < 3; i++) turn(save, 2, -1);
    assert.equal(checkLock(save), "open");
    turn(save, 1, 1);
    assert.deepEqual(save.digits, [1, 2, 7]);
  }
});
