import {sceneOf} from "./house/model.ts";
import chapter from "../story/chapter1.json" with { type: "json" };
import { code, matches, reflection } from "./mechanisms.ts";
import type { GameSave } from "./save.ts";
import { attic } from "./attic.ts";

export const room = chapter.scenes.bedroom;
export const puzzle = chapter.puzzles["grandfather-clock"];
export const spots = room.hotspots;
export type Spot = typeof spots[number];
export const clampX = (x: number) => Math.max(80, Math.min(x, 1840));
export const locations = (save: GameSave) => save.house ? sceneOf(save.house).spots : save.upstairs ? attic.hotspots : spots;
// Leave space for both silhouettes around the seated figure, including
// when returning from the chest on the right.
const conversationDistance = 172;
export function nearest(x: number, list = spots) {
  let found: Spot | undefined;
  let best = Infinity;
  for (const spot of list) {
    const distance = Math.abs(spot.x - x);
    const reach = spot.id === "stranger" ? conversationDistance + 8 : Math.min(spot.w / 2 + 18, 114);
    if (distance < best && distance <= reach) {
      found = spot;
      best = distance;
    }
  }
  return found;
}

// Stop on the approach side with a clear view of the prop. Closely spaced
// objects (the drawings and clock) must keep distinct interaction ranges.
export function approachX(x: number, spot: Spot) {
  if (spot.id === "stranger") return spot.x + (x < spot.x ? -conversationDistance : conversationDistance);
  const side = spot.id === "attic-door" ? -1 : spot.id === "stairs" ? 1 : x <= spot.x ? -1 : 1;
  const distance = spot.id === "drawing" || spot.id === "clock" ? 82 : 108;
  return clampX(spot.x + side * distance);
}

export function record(save: GameSave, id: string) {
  if (!save.examined.includes(id)) save.examined.push(id);
}
export const clues = (save: GameSave) => puzzle.clues.filter(id => save.examined.includes(id) &&
  (id !== "drawing" || matches(save.chart, reflection)));

export function missingStudy(save: GameSave) {
  return (["window", "bed", "journal"] as const).find(id => !save.examined.includes(id));
}

export function hintStage(save: GameSave): keyof typeof puzzle.hints {
  if (!clues(save).includes("drawing")) return missingStudy(save) ?? "drawing";
  if (!save.examined.includes("clock")) return "clock";
  if (!save.examined.includes("journal")) return "journal";
  return "lock";
}

// A pin can be moved at any time. Do not judge individual positions.
export function setStar(save: GameSave, col: number, row: number) {
  if (!Number.isInteger(col) || col < 0 || col >= reflection.length ||
      !Number.isInteger(row) || row < 0 || row > 2 || clues(save).includes("drawing")) return false;
  save.chart[col] = row;
  return true;
}

export function checkDrawing(save: GameSave) {
  if (clues(save).includes("drawing")) return "solved";
  if (missingStudy(save)) return "missing";
  if (save.chart.includes(-1)) return "incomplete";
  if (!matches(save.chart, reflection)) return "wrong";
  record(save, "drawing");
  save.hintLevel = 0;
  return "solved";
}

export function turn(save: GameSave, wheel: number, change: 1 | -1) {
  if (save.clockSolved || !Number.isInteger(wheel) || wheel < 0 || wheel >= save.digits.length) return;
  save.digits[wheel] = (save.digits[wheel] + change + 10) % 10;
}
export function checkLock(save: GameSave) {
  if (save.clockSolved) return "open";
  if (clues(save).length !== puzzle.clues.length) return "missing";
  if (save.digits.join("") !== code) {
    save.attempts++;
    return "wrong";
  }
  save.clockSolved = true;
  return "open";
}
