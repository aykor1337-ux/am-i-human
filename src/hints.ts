import { conduct, solution, rotate } from "./lightpath.ts";
import { attic, atticGoal } from "./attic.ts";
import { hintStage, puzzle } from "./puzzle.ts";
import { reflection, alignment, matches } from "./mechanisms.ts";
import { translate, type Label } from "./locale.ts";
import type { GameSave } from "./save.ts";

export const rows = ["rowTop","rowMiddle","rowBottom"] as const;
export const ringNames = ["key", "moon", "starSymbol"] as const;
export const levels = 4;

export function hintLabel(level: number): Label {
  if (level === levels) return "moreHelp";
  if (level === levels - 1) return "direct";
  return level ? "hintNext" : "hint";
}

export function nextHint(save: GameSave) {
  const a = save.attic;
  const lang = save.language;
  const t = (id: Label) => translate(lang, id);
  const level = save.hintLevel = Math.min(levels, save.hintLevel + 1);
  if (save.upstairs) {
    const goal = atticGoal(a);
    const task = goal !== "chest" ? goal : !a.aligned ? "rings" : !conduct(a.path).complete ? "path" : goal;
    const hint = attic.hints[task][level - 1][lang === "ar" ? 0 : 1];
    if (level < levels) return hint;
    if (task === "path") {
      const i = solution.findIndex((m,i)=>m!==a.path[i]);
      let turns = 1, mask = rotate(a.path[i]);
      while (mask!==solution[i] && turns<4) { turns++; mask=rotate(mask); }
      return hint.replace("{tile}",String(i+1)).replace("{turns}",String(turns));
    }
    if (task === "rings") {
      const i = alignment.findIndex((n, index) => a.rings[index] !== n);
      return i < 0 ? t("setRings") : hint.replace("{ring}", t(ringNames[i])).replace("{hour}", String(alignment[i]));
    }
    if (task === "chest" && a.first) return t(a.first === attic.sequence[0] ? "moonNext" : "retryPair");
    return hint;
  }
  const task = hintStage(save);
  const line = puzzle.hints[task][level - 1][lang];
  if (task !== "drawing" || level < levels) return line;
  if (matches(save.chart, reflection)) return t("expose");
  const col = reflection.findIndex((row, i) => row !== save.chart[i]);
  return line.replace("{n}", String(col + 1)).replace("{row}", t(rows[reflection[col]]));
}
