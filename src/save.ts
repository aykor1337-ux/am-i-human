import { emptyChart, reflection, matches, validPositions, alignment } from "./mechanisms.ts";
import { initialPath, solution } from "./lightpath.ts";
import { room } from "./puzzle.ts";
import { attic, arrival, validAttic, type AtticState } from "./attic.ts";

import { freshHouse,validHouse,type House } from "./house/model.ts";
export const houseTrial=typeof location!=="undefined" && new URLSearchParams(location.search).has("house");
type SharedFields = {
  started: boolean;
  clockSolved: boolean;
  examined: string[];
  language: "ar" | "en";
  textScale: number;
};

export type GameSave = SharedFields & {
  house?: House;
  version: 2;
  music: number;
  readAloud: boolean;
  showPortraits: boolean;
  sfx: number;
  reducedMotion: boolean;
  highContrast: boolean;
  x: number;
  facing: 1 | -1;
  digits: number[];
  hintLevel: number;
  introDone: boolean;
  introLine: number;
  checkpoint: "room" | "drawing" | "lock" | "door" | "unlocked";
  attempts: number;
  completed: boolean;
  chart: number[];
  upstairs: boolean;
  attic: AtticState;
};

// Separate storage for the review link, including its backup and restart.
export const preview = typeof location !== "undefined" && new URLSearchParams(location.search).has("attic");
const SAVE_KEY = houseTrial ? "am-i-human.house.review" : preview ? "am-i-human.attic.review" : "am-i-human.save.v2";
const BACKUP_KEY = SAVE_KEY + ".backup";
const LEGACY_KEY = "am-i-human.save.v1";
export type SaveSlot = 1 | 2 | 3;
export type SaveSlotInfo = { id: SaveSlot; save?: GameSave; savedAt?: number; corrupt: boolean };
const SLOT_KEY = (slot: SaveSlot) => `${SAVE_KEY}.slot.${slot}`;
const SLOT_TIME_KEY = (slot: SaveSlot) => `${SLOT_KEY(slot)}.saved-at`;
const ACTIVE_SLOT_KEY = "am-i-human.save.active-slot";
let activeSlot: SaveSlot = 1;
const validSlot = (value: number): value is SaveSlot => value === 1 || value === 2 || value === 3;
export const currentSaveSlot = () => activeSlot;
export function selectSaveSlot(slot: SaveSlot) {
  if (houseTrial || preview) return false;
  try { localStorage.setItem(ACTIVE_SLOT_KEY, String(slot)); activeSlot = slot; return true; }
  catch { saveIssue = "unavailable"; return false; }
}
const objects = new Set(["window", "clock", "journal", "drawing", "attic-door", "bed"]);
export let saveIssue: "corrupt" | "unavailable" | null = null;

// A new run keeps accessibility, language and volume preferences only.
export const emptySave = (previous?: GameSave): GameSave => ({
  version: 2,
  started: false,
  clockSolved: false,
  examined: [],
  language: previous?.language ?? "ar",
  textScale: previous?.textScale ?? 1,
  music: previous?.music ?? 0.55,
  readAloud: previous?.readAloud ?? false,
  showPortraits: previous?.showPortraits ?? true,
  sfx: previous?.sfx ?? 0.7,
  reducedMotion: previous?.reducedMotion ?? (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false),
  highContrast: previous?.highContrast ?? false,
  x: 930,
  facing: 1,
  digits: [0, 0, 0],
  hintLevel: 0,
  introDone: false,
  introLine: 0,
  checkpoint: "room",
  attempts: 0,
  completed: false,
  chart: emptyChart(),
  upstairs: false,
  attic: arrival(),
});

function inRange(n: unknown, min: number, max: number): n is number {
  return typeof n === "number" && n >= min && n <= max;
}

function integer(n: unknown, max: number): boolean {
  return inRange(n, 0, max) && Number.isInteger(n);
}

function hasSharedFields(value: unknown): value is SharedFields & Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  return typeof r.started === "boolean" && typeof r.clockSolved === "boolean" &&
    (!r.clockSolved || r.started) && Array.isArray(r.examined) &&
    r.examined.length <= objects.size && r.examined.every(id => objects.has(id)) &&
    new Set(r.examined).size === r.examined.length &&
    (r.language === "ar" || r.language === "en") && inRange(r.textScale, 0.9, 1.4);
}

function valid(r: unknown): r is GameSave {
  return hasSharedFields(r) && r.version === 2 &&
    inRange(r.music, 0, 1) && inRange(r.sfx, 0, 1) && typeof r.readAloud === "boolean" &&
    typeof r.showPortraits === "boolean" && typeof r.reducedMotion === "boolean" && typeof r.highContrast === "boolean" &&
    inRange(r.x, 80, 1840) && (r.facing === 1 || r.facing === -1) &&
    Array.isArray(r.digits) && r.digits.length === 3 && r.digits.every(n => integer(n, 9)) &&
    integer(r.hintLevel, 4) && integer(r.attempts, Number.MAX_SAFE_INTEGER) &&
    validPositions(r.chart, reflection.length, -1, 2) && typeof r.introDone === "boolean" &&
    (!r.examined.includes("drawing") || matches(r.chart, reflection)) &&
    integer(r.introLine, room.intro.length - 1) &&
    (r.checkpoint === "room" ||
      (r.started && r.introDone && !r.completed &&
       (r.checkpoint === "drawing" ||
        (r.examined.includes("attic-door") &&
         (r.clockSolved ? r.checkpoint === "unlocked" : r.checkpoint === "lock" || r.checkpoint === "door"))))) &&
    (r.house===undefined || (r.completed===true && r.upstairs===true && validHouse(r.house))) &&
    typeof r.completed === "boolean" && (!r.completed || r.clockSolved) &&
    typeof r.upstairs === "boolean" && validAttic(r.attic) &&
    (!r.upstairs || (r.started && r.introDone && r.clockSolved && r.checkpoint === "room")) &&
    (!r.upstairs || r.completed === (r.attic.stage === "done"));
}

// Upgrade both the main slot and its backup in memory. A previous
// accepted prefix is known, so no one loses stars or has to redo the lock.
function upgrade(data: object) {
  const old = data as Partial<GameSave> & {traced?: number};
  const candidate = { introLine: 0, checkpoint: "room", readAloud: false, showPortraits: true,
    upstairs: false, attic: arrival(), ...old };
  if (!("chart" in old)) {
    const count = old.traced ?? 0;
    if (!integer(count, reflection.length) || !Array.isArray(old.examined) ||
        (count && !old.examined.includes("window")) ||
        (count === reflection.length && !old.examined.includes("drawing"))) return null;
    candidate.chart = reflection.map((row,i) => i < count ? row : -1);
    delete candidate.traced;
  }
  const a = candidate.attic;
  if (a && typeof a === "object" && !Object.hasOwn(a, "aligned") &&
      !Object.hasOwn(a, "rings") && !Object.hasOwn(a, "first") && !Object.hasOwn(a, "selected")) {
    Object.assign(a, { selected: 0, first: a.pressed === 1 ? attic.sequence[0] : "",
      aligned: a.pressed > 0, rings: a.pressed ? [...alignment] : arrival().rings });
  }
  if (a && typeof a === "object" && !Object.hasOwn(a, "path"))
    a.path = a.aligned ? [...solution] : initialPath();
  // Early previews ended at the threshold of the attic.
  if (!("attic" in old) && old.completed === true && old.clockSolved === true)
    Object.assign(candidate, { completed: false, upstairs: true, x: 242, facing: 1, hintLevel: 0 });
  return valid(candidate) ? candidate : null;
}

function decode(raw: string): unknown {
  try { return JSON.parse(raw); } catch { return null; }
}

export function newJourney(previous?: GameSave): GameSave {
  const fresh = emptySave(previous);
  if (houseTrial) return {...fresh,started:true,upstairs:true,clockSolved:true,introDone:true,completed:true,
    x:190,digits:[1,2,7],chart:[...reflection],examined:[...objects],house:freshHouse(),
    attic:{...arrival(),stage:"done",read:true,pressed:2,aligned:true,rings:[...alignment],path:[...solution]}};
  if (!preview) return fresh;
  return { ...fresh, upstairs:true, introDone:true, clockSolved:true, x:243, digits:[1,2,7],
    chart:[...reflection], examined:[...objects] };
}

export function loadSave(slot?: SaveSlot): GameSave {
  saveIssue = null;
  try {
    const isolated = houseTrial || preview;
    if (!isolated) {
      const storedSlot = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
      activeSlot = slot ?? (validSlot(storedSlot) ? storedSlot : 1);
      // Move the existing one-slot journey into slot 1 without deleting its source.
      if (localStorage.getItem(SLOT_KEY(1)) === null) {
        const previous = localStorage.getItem(SAVE_KEY);
        if (previous !== null) {
          localStorage.setItem(SLOT_KEY(1), previous);
          const backup = localStorage.getItem(BACKUP_KEY);
          if (backup !== null) localStorage.setItem(SLOT_KEY(1) + ".backup", backup);
        }
      }
      if (slot !== undefined) localStorage.setItem(ACTIVE_SLOT_KEY, String(activeSlot));
    }
    const keys = isolated ? [SAVE_KEY, BACKUP_KEY] : [SLOT_KEY(activeSlot), SLOT_KEY(activeSlot) + ".backup", ...(activeSlot === 1 ? [LEGACY_KEY] : [])];
    for (const key of keys) {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      const data = decode(raw);
      if (key !== LEGACY_KEY && data && typeof data === "object") {
        const candidate = upgrade(data);
        if (candidate) return candidate;
      }
      if (!isolated && key === LEGACY_KEY && hasSharedFields(data) && data.version === 1) {
        const { started, clockSolved, language, textScale, examined } = data;
        const migrated = { ...emptySave(), started, clockSolved, language, textScale, examined, introDone: started,
          chart: examined.includes("drawing") ? [...reflection] : emptyChart() };
        // Keep the v1 key intact and never overwrite damaged slots during recovery.
        if (!saveIssue) writeSave(migrated);
        return migrated;
      }
      saveIssue = "corrupt";
    }
  } catch {
    saveIssue = "unavailable";
  }
  return newJourney();
}

export function writeSave(save: GameSave): boolean {
  if (!valid(save)) {
    saveIssue = "corrupt";
    return false;
  }
  try {
    const raw = JSON.stringify(save);
    const key = houseTrial || preview ? SAVE_KEY : SLOT_KEY(activeSlot);
    const backupKey = key + ".backup";
    const previous = localStorage.getItem(key);
    if (previous !== raw) {
      const older = previous && decode(previous);
      if (previous && older && typeof older === "object" && upgrade(older)) {
        // Even at the storage quota, replacing the main slot may still succeed.
        try { localStorage.setItem(backupKey, previous); } catch { /* Optional backup. */ }
      }
      localStorage.setItem(key, raw);
    }
    if (!(houseTrial || preview)) {
      try { localStorage.setItem(SLOT_TIME_KEY(activeSlot), String(Date.now())); } catch { /* Timestamp is optional. */ }
    }
    saveIssue = null;
    return true;
  } catch {
    saveIssue = "unavailable";
    return false;
  }
}

export function listSaveSlots(): SaveSlotInfo[] {
  if (houseTrial || preview) return [];
  return ([1,2,3] as const).map(id => {
    try {
      let raw = localStorage.getItem(SLOT_KEY(id));
      let corrupt = raw !== null;
      let candidate = raw ? decode(raw) : null;
      let save = candidate && typeof candidate === "object" ? upgrade(candidate) ?? undefined : undefined;
      if (!save && raw !== null) {
        raw = localStorage.getItem(SLOT_KEY(id) + ".backup");
        candidate = raw ? decode(raw) : null;
        save = candidate && typeof candidate === "object" ? upgrade(candidate) ?? undefined : undefined;
      }
      if (save) corrupt = false;
      const timestamp = Number(localStorage.getItem(SLOT_TIME_KEY(id)));
      return { id, save, savedAt: Number.isFinite(timestamp) && timestamp > 0 ? timestamp : undefined, corrupt };
    } catch { return { id, corrupt: true }; }
  });
}
