import {decide} from "./house/tower";
import {advance,enter,initial,lines,machine,sceneOf,scenes,solve,turn as rotate,visit} from "./house/model";
import {houseViews,feedback} from "./house/view";
import "./house/house.css";
import { Soundscape } from "./audio";
import { DialogueVoice, localVoice } from "./voice";
import { panorama } from "./engine/explore";
import { world } from "./engine/camera";
import { Controls } from "./controller";
import { conduct, turnTile } from "./lightpath";
import { optics } from "./optics";
import { bindDial, updateBrass } from "./brass";
import { moveStar } from "./starchart";
import { nextHint, levels, hintLabel } from "./hints";
import { views } from "./panels";
import { checkLock, clues, hintStage, locations, nearest, puzzle, record, room, checkDrawing, missingStudy, setStar, turn, type Spot } from "./puzzle";
import { align, turnRing, nextLine, pressSymbol, talking, takeKit, useKit } from "./attic";
import { actorFor, animateSpeech, loadDialogueArt, mountBackdrop, shiftFocus } from "./performance";
import { newJourney, loadSave, listSaveSlots, selectSaveSlot, saveIssue, writeSave, type SaveSlot } from "./save";
import type { mountRoom } from "./room";
import "./style.css";
import "./inspection.css";
import "./conversation.css";

const ui = document.querySelector<HTMLElement>("#ui")!;
const gameRoot = document.querySelector<HTMLElement>("#game")!;
const sound = new Soundscape();
const voice = new DialogueVoice();
let save = loadSave();
let v = views(save);
let engine: ReturnType<typeof mountRoom> | undefined;
type Page = "title" | "loading" | "error" | "room";
type Panel = "house" | "settings" | "controls" | "pause" | "restart" | "slots" | "slot-confirm" | "intro" | "object" | "door" | "lock" | "notes" | "unlocked" | "finish" | "dialogue";
let page: Page = "title";
let panels: Panel[] = [];
let slotMode: "choose" | "new" = "choose";
let pendingSlot: SaveSlot | undefined;
let item = "";
let added = false;
let wheelCursor = 0;
let lastVolume = [save.music || .55, save.sfx || .7];
const topPanel = () => panels.at(-1);
const playing = () => page === "room" && !panels.length;

function speakLine() {
  voice.stop();
  sound.hush();
  const panel = topPanel();
  const story = ui.querySelector<HTMLElement>(".story");
  if (save.house && topPanel()==="house"){
    const a=save.house, line=lines(a)?.[a.line];
    if(line && !["narrator","home"].includes(line[0])){
      const role=line[0], words=line[save.language==="ar"?1:2];
      if(role==="qamar"&&save.readAloud&&voice.read(words,save.language,save.sfx))return;
      sound.speak(role==="qamar"?"qamar":role==="azar"?"azar":role==="nimr"?"nimr":role==="bern"?"bern":role==="eileen"?"eileen":role==="nuh"?"nuh":"whisper",words,a.line);
    }
    return;
  }
  if (!story) return;
  mountBackdrop(story);
  if (document.hidden) return;
  animateSpeech(story, save.reducedMotion);
  const speaker = story.dataset.speaker;
  const role = speaker === "whisper" ? "whisper" : actorFor(speaker ?? "");
  if (!role) return;
  const text = story.querySelector(".speech p")!.textContent!;
  if (role === "qamar" && save.readAloud && voice.read(text, save.language, save.sfx)) return;
  if (panel === "intro" && room.intro[save.introLine].cue === "thud") sound.react("startle");
  else sound.speak(role, text, save.upstairs ? save.attic.line : save.introLine);
}

function message(text: string, persistent = false) {
  const kind = persistent ? "storage-warning" : "notice";
  document.querySelector("." + kind)?.remove();
  const node = document.createElement("aside");
  node.className = kind;
  node.textContent = text;
  node.setAttribute("role", "status");
  document.body.append(node);
  if (!persistent) window.setTimeout(() => node.remove(), 4100);
}
function persist() {
  if (writeSave(save)) document.querySelector(".storage-warning")?.remove();
  else message(v.t("unavailable"), true);
}
function layout() {
  v = views(save);
  const root = document.documentElement;
  root.lang = save.language;
  root.dir = save.language === "ar" ? "rtl" : "ltr";
  root.style.setProperty("--scale", String(save.textScale));
  root.classList.toggle("still", save.reducedMotion);
  root.classList.toggle("contrast", save.highContrast);
  const dialogue = save.upstairs && topPanel() === "dialogue";
  const hush = dialogue && (save.attic.stage === "glass" || (save.attic.stage === "name" && save.attic.line >= 7));
  sound.setLevels(save.music * (hush ? 0 : dialogue ? .34 : 1), save.sfx);
}

const controls = new Controls({
  interrupt: () => { if (playing()) { engine?.scene.stop(); render();persist(); } },
  active: playing, gesture: () => sound.unlock(), action: examineNearby,
  back, pause: pauseGame, notes: () => open("notes"),
});

function panelBody(panel: Panel) {
  if(panel==="house")return houseViews(save).render();
  if(save.house && panel==="notes")return houseViews(save).notebook();
  switch (panel) {
    case "intro": return v.line(room.intro[save.introLine], true, !!room.intro[save.introLine].cue);
    case "object": return save.upstairs ? v.upstairsObject(item) : v.examine(item, added);
    case "door": return v.line(room.door);
    case "slots": return v.saveSlots(slotMode);
    case "slot-confirm": return v.confirmSlot(pendingSlot??1);
    default: return v[panel]();
  }
}

function render() {
  controls.clear();
  layout();
  const panel = topPanel();
  const body = page === "title" ? v.title() : page === "loading" ?
    `<div class="wait" role="status">${v.t("loading")}</div>` : page === "error" ?
    v.sheet(v.t("loadError"), v.button("retry", "retry"), "", false) : v.hud();
  const previous = ui.querySelector<HTMLElement>(".encounter")?.dataset.speaker;
  ui.innerHTML = `<div class="base" ${panel ? "inert" : ""}>${body}</div>${panel ? panelBody(panel) : ""}`;
  ui.classList.remove("reveal");
  if (panel) document.querySelector(".notice")?.remove();
  if (previous && !save.reducedMotion) shiftFocus(ui, actorFor(previous));
  gameRoot.hidden = page === "title" || page === "error";
  document.body.classList.toggle("exploring", page === "room");
  document.body.classList.toggle("upstairs", page === "room" && save.upstairs);
  document.body.classList.toggle("house",page==="room"&&!!save.house);
  sound.chapter=page==="room"&&save.house ? sceneOf(save.house).chapter:0;
  sound.setAttic(page === "room" && save.upstairs);
  sound.setPaused(document.hidden || panels.includes("pause"));
  speakLine();
  if (page === "room" && !(save.upstairs && panel && engine?.scene.holdingShot)) engine?.scene.resetView();
  if (panel) {
    const dialog = ui.querySelector<HTMLElement>("[role=dialog]")!;
    dialog.tabIndex = -1;
    dialog.focus({ preventScroll: true });
  }
  if (panel === "lock") {
    wheelCursor = 0;
    ui.querySelectorAll<HTMLButtonElement>(".wheels button").forEach((btn, i) => {
      btn.setAttribute("aria-label", btn.title + " " + v.t("wheel") + " " + (1 + Math.floor(i / 2)));
    });
  }
}
function open(panel: Panel) {
  controls.clear();
  engine?.scene.stop();
  panels.push(panel);
  render();
}
function back(): void {
  if (!panels.length && ui.classList.contains("reveal")) return toggleMap();
  if (!panels.length) return pauseGame();
  if (topPanel() === "dialogue" || topPanel() === "intro") return pauseGame();
  if(topPanel()==="house" && save.house){
    if(lines(save.house)||save.house.ending)return pauseGame();
    save.house.panel="";save.house.line=0;persist();
  }
  if (topPanel() === "finish") return home();
  panels.pop();
  if (playing() && (save.checkpoint !== "room" || save.attic.chestVisible)) {
    save.checkpoint = "room";
    save.attic.chestVisible = false;
    persist();
  }
  controls.clear();
  render();
}
function pauseGame(): void {
  if (page !== "room" || topPanel() === "finish") return;
  if (topPanel() === "pause") return back();
  if (!panels.includes("pause")) {
    persist();
    open("pause");
  }
}
function home() {
  persist();
  page = "title";
  panels = [];
  controls.clear();
  engine?.scene.stop();
  engine?.game.loop.sleep();
  render();
}

function chooseSlot(slot:SaveSlot,fresh:boolean) {
  const listed=listSaveSlots().find(row=>row.id===slot);
  if(!listed)return;
  if(!fresh&&!listed.save){message(v.t("slotUnreadable"));return;}
  const previous=save;
  if(!selectSaveSlot(slot)){message(v.t("unavailable"),true);return;}
  const selected=loadSave(slot);
  save=fresh?newJourney(listed.save??previous):selected;
  if(fresh&&!writeSave(save)){message(v.t("unavailable"),true);return;}
  pendingSlot=undefined;panels=[];page="title";render();void start();
}

function updateMap() {
  if (!ui.classList.contains("reveal") || !engine) return;
  const {view,width}=engine.scene.frameBounds;
  const map=ui.querySelector<HTMLElement>(".vista");
  if (!map || !view.s) return;
  const {start,span,actor}=panorama(view,width,save.x,world.width);
  map.style.setProperty("--start",start+"%");
  map.style.setProperty("--span",span+"%");
  map.style.setProperty("--actor",actor+"%");
}
function toggleMap() {
  const shown=ui.classList.toggle("reveal");
  ui.querySelector("[data-action=reveal]")?.setAttribute("aria-pressed",String(shown));
  updateMap();
}
function pins(left: number, top: number, scale: number, near?: Spot) {
  const buttons = ui.querySelectorAll<HTMLButtonElement>(".pin");
  buttons.forEach((btn, i) => {
    const spot = locations(save)[i];
    const x = left + spot.x * scale;
    const y = top + spot.y * scale;
    btn.style.transform = `translate3d(${x - 24}px,${y - 24}px,0)`;
    btn.classList.toggle("near", near === spot);
    btn.tabIndex = x < 0 || x > window.innerWidth ? -1 : 0;
  });
  const action = ui.querySelector<HTMLButtonElement>(".examine");
  if (action && (action.hidden !== !near || action.dataset.near !== near?.id)) {
    if (near) action.dataset.near=near.id;
    else delete action.dataset.near;
    action.hidden = !near;
    const text = near ? v.spotLabel(near.id) : "";
    action.setAttribute("aria-label", v.t("inspect") + " " + text);
    const label = action.querySelector("span")!;
    if (label.textContent !== text) label.textContent = text;
  }
}
async function start() {
  controls.clear();
  panels = [];
  const ready = () => {
    page = "room";
    save.started = true;
    if (!save.introDone) panels.push("intro");
    else if(save.house){if(save.house.panel)panels.push("house");}
    else if (save.completed) panels.push("finish");
    else if (save.upstairs && talking(save.attic.stage)) panels.push("dialogue");
    else if (save.upstairs && save.attic.chestVisible) { item = "chest"; panels.push("object"); }
    else if (save.checkpoint === "drawing") {
      item = "drawing";
      added = false;
      panels.push("object");
    } else if (save.checkpoint !== "room") panels.push(save.checkpoint);
    persist();
    render();
  };
  if (engine) {
    gameRoot.hidden = false;
    engine.game.loop.wake();
    engine.game.scale.refresh();
    return ready();
  }
  page = "loading";
  render();
  const failed = () => { page = "error"; render(); };
  try {
    const [module] = await Promise.all([import("./room"), loadDialogueArt()]);
    engine = module.mountRoom(gameRoot, {
      state: () => save, active: playing, direction: () => controls.axis(), reached: inspect,
      onStep: (x, foot) => sound.footstep(x, foot),
      onInspect: () => {
        // Rendering the next panel replaces the HUD after the camera push.
        ui.querySelector(".base")?.classList.add("focusing");
        sound.play("rustle");
      },
      onCommand: () => controls.clear(), onStop: persist, ready, failed, pins, updateMap,
    });
  } catch { failed(); }
}
function endIntro() {
  save.introDone = true;
  persist();
  panels = [];
  render();
}
function examineNearby() {
  if (!playing()) return;
  if (engine?.scene.lookingAway) return engine.scene.recenter();
  const spot = nearest(save.x, locations(save));
  if (spot) {
    controls.clear();
    engine?.scene.go(spot);
  }
}
function inspect(spot: Spot) {
  if (!playing()) return;
  item = spot.id;
  if (save.house) {
    visit(save.house,item);persist();sound.play("inspect");return open("house");
  }
  if (save.upstairs) return inspectAttic();
  const first = !save.examined.includes(item);
  const stage = hintStage(save);
  if (item !== "drawing") record(save, item);
  if (stage !== hintStage(save)) save.hintLevel = 0;
  added = first && puzzle.clues.includes(item) && item !== "drawing";
  if (item === "attic-door") save.checkpoint = save.clockSolved ? "unlocked" : first ? "door" : "lock";
  else save.checkpoint = item === "drawing" ? "drawing" : "room";
  persist();
  sound.play(item === "bed" ? "rustle" :
    item === "journal" || item === "drawing" ? "paper" : "inspect");
  if (save.checkpoint === "door" || save.checkpoint === "lock" || save.checkpoint === "unlocked") {
    open(save.checkpoint);
  }
  else open("object");
}

function travel(upstairs: boolean) {
  save.upstairs = upstairs;
  save.checkpoint = "room";
  save.x = upstairs ? 243 : 1757;
  save.facing = upstairs ? 1 : -1;
  save.hintLevel = 0;
  save.attic.chestVisible = false;
  controls.clear();
  panels = [];
  persist();
  sound.play("stairs");
  render();
}

function talk(stage: "meet" | "name" | "glass") {
  if (stage === "name") {
    if (!useKit(save.attic)) return;
  } else Object.assign(save.attic, { stage, line: 0, chestVisible: false });
  save.hintLevel = 0;
  controls.clear();
  panels = ["dialogue"];
  persist();
  render();
  sound.play(stage === "glass" ? "portal" : "rustle");
}

function inspectAttic() {
  const a = save.attic;
  if (item === "stairs") return travel(false);
  if (item === "stranger" && a.stage === "arrived") return talk("meet");
  if (item === "mirror" && a.stage === "mirror") return talk("glass");
  if (item === "poem" && !a.read) {
    a.read = true;
    save.hintLevel = 0;
  }
  a.chestVisible = item === "chest" && (a.stage === "search" || a.stage === "kit");
  sound.play(item === "poem" ? "paper" : "inspect");
  persist();
  open("object");
}

function symbolPress(symbol: string) {
  const result = pressSymbol(save.attic, symbol);
  if (result === "blocked") return;
  if (result === "opened") save.hintLevel = 0;
  persist();
  sound.play(result === "miss" ? "wrong" : result === "opened" ? "unlock" : "dial");
  if (result === "opened") return render();
  ui.querySelector(".feedback")!.textContent = "";
  for (const key of ui.querySelectorAll<HTMLElement>("[data-symbol]")) {
    key.setAttribute("aria-pressed", String(result === "hit" && key.dataset.symbol === symbol));
  }
  ui.querySelector(".result")!.textContent = v.t(result === "hit" ? "second" : "miss");
}

function advanceConversation() {
  const a = save.attic;
  nextLine(a);
  if (!talking(a.stage)) save.hintLevel = 0;
  if (a.stage === "done") {
    save.completed = true;
    sound.play("portal");
    panels = ["finish"];
  } else if (!talking(a.stage)) {
    panels = [];
    if (a.stage === "mirror") sound.play("portal");
  }
  persist();
  render();
}

function changeWheel(index: number, delta?: 1 | -1, digit?: number) {
  if (delta) turn(save, index, delta);
  else if (digit !== undefined) save.digits[index] = digit;
  const box = ui.querySelectorAll(".wheels output")[index];
  box.textContent = String(save.digits[index]);
  ui.querySelector(".result")!.textContent = clues(save).length < puzzle.clues.length ? v.t("missing") : "";
  persist();
  sound.play("dial");
}
function unlock() {
  const result = checkLock(save);
  if (result === "open") save.checkpoint = "unlocked";
  persist();
  if (result === "open") {
    sound.play("unlock");
    panels = ["unlocked"];
    render();
  } else {
    sound.play("wrong");
    ui.querySelector(".result")!.textContent = v.t(result === "wrong" && save.attempts > 1 ? "again" : result);
  }
}
function expose() {
  const result = checkDrawing(save);
  if (result === "solved") {
    added = true;
    sound.play("twinkle");
    persist();
    return render();
  }
  sound.play("wrong");
  const line = result === "missing" ? v.t(missingStudy(save)!) + " · " + v.t("unknown") :
    v.t(result === "incomplete" ? "incompleteChart" : "missed");
  ui.querySelector(".result")!.textContent = line;
}

function dial(data: DOMStringMap) {
  const a = save.attic;
  if (a.stage !== "search" || !a.read || a.aligned) return;
  if (data.ring !== undefined) a.selected = Number(data.ring);
  else {
    const delta = data.hour ? Number(data.hour) - a.rings[a.selected] : Number(data.step);
    if (!turnRing(a, a.selected, delta)) return;
    ui.querySelector(".feedback")!.textContent = "";
  }
  ui.querySelector(".result")!.textContent = "";
  updateBrass(ui,a.rings,a.selected);
  sound.play(data.ring ? "click" : "gear");
  persist();
}

bindDial(ui,dial);
function routeLight(index: number) {
  const a = save.attic;
  if (!a.aligned || a.stage !== "search" || !turnTile(a.path,index)) return;
  if (conduct(a.path).complete) {
    save.hintLevel=0;
    sound.play("latch");
    persist();
    return render();
  }
  persist();
  sound.play("gear");
  ui.querySelector(".feedback")!.textContent="";
  ui.querySelector(".optics")!.outerHTML=optics(save);
  const tile=ui.querySelector<HTMLElement>(`[data-tile="${index}"]`)!;
  tile.focus({preventScroll:true});
  if (!save.reducedMotion) tile.querySelector("svg")!.animate([
    {transform:"rotate(-90deg)"},{transform:"rotate(0deg)"}
  ],{duration:210,easing:"ease-out"});
}

function setRings() {
  if (!align(save.attic)) {
    sound.play("wrong");
    ui.querySelector(".result")!.textContent = v.t("stuck");
    return;
  }
  sound.play("latch");
  save.hintLevel = 0;
  persist();
  render();
}

function hint() {
  const line = nextHint(save);
  const feedback = ui.querySelector(".feedback")!;
  feedback.textContent = `${save.hintLevel}/${levels}　${line}`;
  ui.querySelector("[data-action=hint] span")!.textContent = v.t(hintLabel(save.hintLevel));
  feedback.scrollIntoView({ block: "nearest" });
  persist();
}

function action(id: string) {
  switch (id) {
    case "start":
      return void start();
    case "save-slots": slotMode="choose";return void open("slots");
    case "new-slot": slotMode="new";return void open("slots");
    case "confirm-slot-new": if(pendingSlot)return chooseSlot(pendingSlot,true);return;
    case "retry": return location.reload();
    case "reset":
      if(save.house){
        const chapter=sceneOf(save.house).chapter;
        enter(save,scenes.findIndex(s=>s.chapter===chapter),true);
      }else save = newJourney(save);
      return void start();
    case "enter-house":enter(save,0);sound.play("portal");return void start();
    case "house-next":case "house-hint":case "house-check":case "house-reset":return houseAction(id);
    case "back": return back();
    case "home": return home();
    case "pause": return pauseGame();
    case "notes": case "settings": case "controls": case "restart": return open(id);
    case "skip": return endIntro();
    case "next":
      if (topPanel() === "dialogue") return advanceConversation();
      if (topPanel() === "door") {
        save.checkpoint = "lock";
        persist();
        panels = ["lock"];
        return render();
      }
      if (save.introLine + 1 >= room.intro.length) return endIntro();
      save.introLine++;
      persist();
      if (room.intro[save.introLine].cue) sound.play("thud");
      return render();
    case "language":
      save.language = save.language === "ar" ? "en" : "ar";
      persist(); return render();
    case "audio":
      if (save.music || save.sfx) { lastVolume = [save.music, save.sfx]; save.music = save.sfx = 0; }
      else [save.music, save.sfx] = lastVolume;
      persist(); return render();
    case "test-qamar":
    case "test-azar":
      if (!save.sfx) return message(v.t("raiseSfx"));
      return sound.speak(id === "test-qamar" ? "qamar" : "azar", id === "test-qamar" ? "?" : "…", 0, true);
    case "fullscreen":
      void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
      return;
    case "recenter": return engine?.scene.recenter();
    case "reveal": {
      return toggleMap();
    }
    case "align": return setRings();
    case "expose": return expose();
    case "examine": return examineNearby();
    case "trace-sky":
    case "trace-thread": {
      const art = ui.querySelector(".discovery")!;
      art.getAnimations({subtree:true}).forEach(anim => { anim.currentTime = 0; });
      const hint = ui.querySelector<HTMLElement>(".thread-hint");
      if (hint) hint.hidden = false;
      sound.play(id === "trace-sky" ? "twinkle" : "rustle");
      return;
    }
    case "hint": return hint();
    case "try": return unlock();
    case "open": return travel(true);
    case "take":
      if (!takeKit(save.attic)) return;
      save.hintLevel = 0;
      persist();
      sound.play("paper");
      back();
      // The visible satchel and new objective already acknowledge pickup.
      return;
    case "aid": return talk("name");
    default:
      if (/^(up|down)-[012]$/.test(id)) changeWheel(Number(id.at(-1)), id.startsWith("up") ? 1 : -1);
  }
}

function houseAction(id:string,index=-1){
  const a=save.house;
  if(!a||topPanel()!=="house")return;
  const details=ui.querySelector("details")?.open;
  const scroll=ui.querySelector(".realm-panel")?.scrollTop;
  if(id==="turn"){
    rotate(a,index);sound.play("gear");
    if(index===6&&["masks","circle"].includes(machine(a)?.id??"")&&solve(a))sound.play("unlock");
  }
  else if(id==="house-next"){advance(save);sound.play(a.ending.endsWith("End")?"twinkle":a!==save.house?"portal":"paper");}
  else if(id==="house-check"){
    if(!solve(a)){sound.play("wrong");ui.querySelector(".answer")!.textContent=feedback(a,save.language);return;}
    sound.play("unlock");
  }else if(id==="house-hint")a.hint=Math.min(4,a.hint+1);
  else {a.values=initial(a);a.selection=-1;}
  panels=save.house!.panel?["house"]:[];
  persist();render();
  const pane=ui.querySelector<HTMLElement>(".realm-panel");
  if(pane){
    if(details&&pane.querySelector("details"))pane.querySelector("details")!.open=true;
    if(scroll)pane.scrollTop=scroll;
    if(index>=0)pane.querySelector<HTMLElement>(`[data-turn="${index}"]`)?.focus({preventScroll:true});
    if(id==="house-hint")pane.querySelector(".guide")?.scrollIntoView({block:"nearest"});
  }
}
ui.addEventListener("click", e => {
  const btn = (e.target as Element).closest("button");
  if (!btn) return;
  sound.unlock();
  if(btn.dataset.slotContinue)return chooseSlot(Number(btn.dataset.slotContinue) as SaveSlot,false);
  if(btn.dataset.slotNew){
    const slot=Number(btn.dataset.slotNew) as SaveSlot;
    const info=listSaveSlots().find(row=>row.id===slot);
    if(!info)return;
    if(info.save||info.corrupt){pendingSlot=slot;return open("slot-confirm");}
    return chooseSlot(slot,true);
  }
  const { action: id, spot, col, row, ring, hour, step } = btn.dataset;
  if(btn.dataset.decide&&save.house&&topPanel()==="house"){
    if(decide(save.house,btn.dataset.decide)){
      sound.play(["alone","open"].includes(save.house.ending)?"portal":"paper");
      persist();render();
    }
    return;
  }
  if(btn.dataset.turn!==undefined)return houseAction("turn",Number(btn.dataset.turn));
  if (btn.dataset.tile !== undefined) return routeLight(Number(btn.dataset.tile));
  if (ring || hour || step) return dial(btn.dataset);
  if (col && row && setStar(save,Number(col),Number(row))) {
    moveStar(ui,save.chart,Number(col));
    ui.querySelector(".result")!.textContent = "";
    ui.querySelector(".feedback")!.textContent = "";
    sound.play("inspect");
    return persist();
  }
  if ((spot || btn.dataset.travel) && playing()) {
    const target=locations(save).find(s=>s.id===(spot || btn.dataset.travel));
    if (!target) return;
    if (ui.classList.contains("reveal")) toggleMap();
    if (btn.dataset.travel) sound.play("rustle");
    return engine?.scene.go(target);
  }
  if (btn.dataset.symbol) return symbolPress(btn.dataset.symbol);
  if (id) {
    if (!(save.upstairs && id === "next") && !["left", "right", "audio", "try"].includes(id) && !id.includes("-")) sound.play("click");
    action(id);
  }
});
window.addEventListener("pointerdown", () => sound.unlock(), {capture:true});
ui.addEventListener("pointerdown", e => {
  const btn = (e.target as Element).closest<HTMLButtonElement>(".arrows button");
  if (!btn || !playing()) return;
  e.preventDefault();
  btn.setPointerCapture(e.pointerId);
  controls.steer(btn.dataset.action === "left" ? -1 : 1,e.pointerId);
});
ui.addEventListener("input", e => {
  const field = e.target as HTMLInputElement;
  const key = field.dataset.option;
  if (key === "reducedMotion" || key === "highContrast" || key === "readAloud" || key === "showPortraits") save[key] = field.checked;
  else if (key === "music" || key === "sfx" || key === "textScale") {
    save[key] = field.valueAsNumber;
    field.parentElement!.querySelector("output")!.textContent = Math.round(save[key] * 100) + "%";
  } else return;
  layout();
  persist();
});
window.addEventListener("keydown", e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if(topPanel()==="house"&&save.house&&lines(save.house)&&["Enter"," "].includes(e.key)&&!(e.target instanceof HTMLButtonElement)){
    e.preventDefault();return houseAction("house-next");
  }
  if (ui.querySelector(".brass") && ["ArrowRight","ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    return dial({ step: e.key === "ArrowRight" ? "1" : "-1" });
  }
  if (topPanel() === "lock") {
    const digit = "٠١٢٣٤٥٦٧٨٩".indexOf(e.key);
    if (digit >= 0 || /^[0-9]$/.test(e.key)) {
      e.preventDefault();
      if (e.target instanceof HTMLButtonElement) ui.querySelector<HTMLElement>("[role=dialog]")?.focus({preventScroll:true});
      changeWheel(wheelCursor, undefined, digit >= 0 ? digit : Number(e.key));
      wheelCursor = (wheelCursor + 1) % 3;
      return;
    }
    if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); unlock(); }
  }
  if ((topPanel() === "intro" || topPanel() === "door" || topPanel() === "dialogue") &&
      ["Enter", " "].includes(e.key) && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault(); action("next");
  }
  if (e.key === "Tab" && panels.length) {
    const items = [...ui.querySelectorAll<HTMLElement>("[role=dialog] :is(button, input, summary)")].filter(el => el.offsetWidth);
    const first = items[0], last = items.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement?.getAttribute("role") === "dialog")) {
      e.preventDefault(); last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
if (typeof speechSynthesis !== "undefined") {
  speechSynthesis.addEventListener("voiceschanged", () => {
    const box = ui.querySelector<HTMLInputElement>("[data-option=readAloud]");
    if (!box) return;
    box.disabled = !localVoice(save.language);
    ui.querySelector<HTMLElement>(".voice-note")!.hidden = !box.disabled;
  });
}
document.addEventListener("fullscreenchange", () => { if (page === "title") render(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    voice.stop();
    sound.hush();
    controls.clear();
    if (playing() || ui.querySelector(".story")) pauseGame();
    if (save.started) persist();
  }
  sound.setPaused(document.hidden || panels.includes("pause"));
});
window.addEventListener("pagehide", () => { if (save.started) persist(); });
render();
if (saveIssue) message(v.t(saveIssue), saveIssue === "unavailable");
