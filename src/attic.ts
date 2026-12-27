import story from "../story/attic.json" with { type: "json" };

import { conduct, initialPath, validPath } from "./lightpath.ts";
import { alignment, hour, matches, validPositions } from "./mechanisms.ts";

export const attic = story;
export type Conversation = "meet" | "name" | "glass";
export type Stage = "arrived" | Conversation | "search" | "kit" | "aid" | "mirror" | "done";
export type AtticState = {
  stage: Stage;
  line: number;
  read: boolean;
  pressed: number;
  first: string;
  path: number[];
  rings: number[];
  aligned: boolean;
  selected: number;
  chestVisible: boolean;
};
export function arrival(): AtticState {
  return { stage: "arrived", line: 0, read: false, pressed: 0, first: "", chestVisible: false,
    path: initialPath(), rings: [4, 2, 9], aligned: false, selected: 0 };
}
export function talking(stage: Stage): stage is Conversation {
  return stage === "meet" || stage === "name" || stage === "glass";
}
export function currentLine(a: AtticState) {
  return talking(a.stage) ? attic[a.stage][a.line] : undefined;
}
export function validAttic(value: unknown): value is AtticState {
  if (!value || typeof value !== "object") return false;
  const a = value as AtticState;
  if (!["arrived","meet","search","kit","aid","name","mirror","glass","done"].includes(a.stage) ||
      !Number.isInteger(a.line) || a.line < 0 || typeof a.read !== "boolean" ||
      typeof a.chestVisible !== "boolean" || !Number.isInteger(a.pressed) || a.pressed < 0) return false;
  if (!validPositions(a.rings, 3, 1, 12) || !Number.isInteger(a.selected) || a.selected < 0 || a.selected > 2 ||
      typeof a.aligned !== "boolean" || (a.aligned && (!a.read || !matches(a.rings, alignment))) ||
      (a.pressed && !a.aligned) || (a.pressed === 1 ? !attic.symbols.includes(a.first) : a.first !== "")) return false;
  if (!validPath(a.path) || (a.pressed && !conduct(a.path).complete)) return false;
  if (talking(a.stage) ? !currentLine(a) : a.line !== 0) return false;
  if (a.chestVisible && a.stage !== "search" && a.stage !== "kit") return false;
  if (a.stage === "arrived" || a.stage === "meet") return !a.aligned && a.pressed === 0;
  if (a.stage === "search") return a.pressed < attic.sequence.length && (!a.pressed || a.read);
  return a.pressed === attic.sequence.length && a.read;
}

export function nextLine(a: AtticState) {
  if (!talking(a.stage)) return;
  if (++a.line < attic[a.stage].length) return;
  a.stage = ({ meet: "search", name: "mirror", glass: "done" } as const)[a.stage];
  a.line = 0;
}

export function turnRing(a: AtticState, index: number, delta: number) {
  if (a.stage !== "search" || !a.read || a.aligned || !Number.isInteger(index) ||
      index < 0 || index >= a.rings.length || !Number.isInteger(delta)) return false;
  for (let i = index; i < a.rings.length; i++) a.rings[i] = hour(a.rings[i] + delta);
  return true;
}

export function align(a: AtticState) {
  if (a.stage !== "search" || !a.read || !matches(a.rings, alignment)) return false;
  a.aligned = true;
  return true;
}

export function pressSymbol(a: AtticState, symbol: string) {
  if (a.stage !== "search" || !a.read || !a.aligned || !conduct(a.path).complete || !attic.symbols.includes(symbol)) return "blocked";
  if (!a.pressed) {
    a.first = symbol;
    a.pressed = 1;
    return "hit";
  }
  const correct = a.first === attic.sequence[0] && symbol === attic.sequence[1];
  a.first = "";
  a.pressed = correct ? 2 : 0;
  if (!correct) return "miss";
  a.stage = "kit";
  return "opened";
}

export function atticGoal(a: AtticState) {
  if (a.stage === "arrived" || a.stage === "meet") return "meet";
  if (a.stage === "search") return a.read ? "chest" : "poem";
  if (a.stage === "kit") return "kit";
  if (a.stage === "aid") return "aid";
  return "mirror";
}

export function revisitLine(a: AtticState) {
  const goal = atticGoal(a);
  return goal === "meet" || talking(a.stage) || a.stage === "done" ? undefined : attic.revisit[goal];
}

// A single source for the room sprite, the close-up and the notebook.
export function chestState(a: AtticState) {
  if (a.stage === "kit") return "full";
  return a.pressed === attic.sequence.length ? "empty" : "locked";
}

export function takeKit(a: AtticState) {
  if (a.stage !== "kit") return false;
  a.stage = "aid";
  a.chestVisible = false;
  return true;
}

export function useKit(a: AtticState) {
  if (a.stage !== "aid") return false;
  a.stage = "name";
  a.line = 0;
  return true;
}
