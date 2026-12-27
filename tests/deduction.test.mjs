import { solution } from "../src/lightpath.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptySave } from "../src/save.ts";
import { checkDrawing, record, setStar } from "../src/puzzle.ts";
import { align, arrival, pressSymbol, turnRing } from "../src/attic.ts";

// Expected positions come from the clues, independently of the game's answer keys.
const evidence = ["bed", "window", "journal"];
const reflection = [2, 0, 2, 1, 0];
const dateAndOpposite = [12, 7, 1];
const chest = () => ({ ...arrival(), stage: "search", read: true });

test("a correct guess cannot replace any of the three observations", () => {
  for (const missing of evidence) {
    const save = emptySave();
    for (const id of evidence) if (id !== missing) record(save, id);
    save.chart = [...reflection];
    assert.equal(checkDrawing(save), "missing", missing);
    assert.ok(!save.examined.includes("drawing"));
  }
});

test("all 243 drawings accept every mark, but only the vertical reflection reveals the date", () => {
  const solutions = [];
  for (let pattern = 0; pattern < 3 ** 5; pattern++) {
    const save = emptySave();
    for (const id of evidence) record(save, id);
    const rows = Array.from({ length: 5 }, (_, i) => Math.floor(pattern / 3 ** i) % 3);
    for (const col of [2, 4, 0, 3, 1]) {
      assert.equal(checkDrawing(save), "incomplete");
      assert.equal(setStar(save, col, rows[col]), true);
    }
    assert.ok(!save.examined.includes("drawing"));
    const result = checkDrawing(save);
    if (result === "solved") solutions.push(rows);
    else {
      assert.equal(result, "wrong");
      assert.deepEqual(save.chart, rows);
      assert.ok(!save.examined.includes("drawing"));
      rows.forEach((row, i) => { if (row !== reflection[i]) setStar(save, i, reflection[i]); });
      assert.equal(checkDrawing(save), "solved");
    }
    assert.ok(save.examined.includes("drawing"));
  }
  assert.deepEqual(solutions, [reflection]);
});

test("only one alignment works and all 1728 starting positions can reach it from outside in", () => {
  const solutions = [];
  for (let key = 1; key <= 12; key++) for (let moon = 1; moon <= 12; moon++) for (let star = 1; star <= 12; star++) {
    const a = chest();
    a.rings = [key, moon, star];
    if (align(a)) solutions.push([key, moon, star]);
    else {
      assert.equal(a.aligned, false);
      assert.deepEqual(a.rings, [key, moon, star]);
      for (const [i, target] of dateAndOpposite.entries()) {
        const delta = target - a.rings[i];
        if (!delta) continue;
        const before = [...a.rings];
        turnRing(a, i, delta);
        assert.deepEqual(a.rings, before.map((hour, j) => j < i ? hour : (hour + delta + 11) % 12 + 1));
      }
      assert.equal(align(a), true);
    }
    assert.equal(a.aligned, true);
  }
  assert.deepEqual(solutions, [dateAndOpposite]);
});

test("both prerequisites gate the symbols and no first press discloses correctness", () => {
  const a = chest();
  a.rings = [...dateAndOpposite];
  a.read = false;
  assert.equal(align(a), false);
  a.read = true;
  assert.equal(pressSymbol(a, "star"), "blocked");
  assert.equal(align(a), true);
  const symbols = ["eye", "flower", "key", "moon", "star"];
  for (const first of symbols) for (const second of symbols) {
    const attempt = structuredClone(a);
    attempt.path = [...solution];
    assert.equal(pressSymbol(attempt, first), "hit");
    const opens = first === "star" && second === "moon";
    assert.equal(pressSymbol(attempt, second), opens ? "opened" : "miss");
    assert.equal(attempt.aligned, true);
    assert.equal(attempt.stage, opens ? "kit" : "search");
    assert.equal(attempt.pressed, opens ? 2 : 0);
  }
});
