import type { GameSave } from "./save";
import { icon, sigil, type Icon } from "./icons";
import { clues, puzzle, room, locations, type Spot } from "./puzzle";
import { attic, atticGoal, chestState, currentLine, revisitLine } from "./attic";
import { actorFor, type Actor, type SetName } from "./performance";
import { translate, type Label, type Words } from "./locale";
import chapter from "../story/chapter1.json";
import { starChart, detailArt } from "./starchart";
import { conduct } from "./lightpath";
import { optics } from "./optics";
import {sceneOf,goal as houseGoal} from "./house/model";
import { currentSaveSlot, houseTrial, preview } from "./save";
import {saveSlotsMarkup,confirmSlotMarkup} from "./saveSlots";
import { brass } from "./brass";
import { hintLabel } from "./hints";
import { localVoice } from "./voice";
import { creatorCredit } from "./creatorCredit";
import { assetUrl } from "./assets.ts";

export function views(save: GameSave) {
  const t = (key: Label) => translate(save.language, key);
  const local = (words: Words) => words[save.language];
  const ar = save.language === "ar";
  const button = (action: string, label: Label, glyph?: Icon, css = "minor") =>
    `<button data-action="${action}" class="${css}">${glyph ? icon(glyph) : ""}<span>${t(label)}</span></button>`;
  const circle = (action: string, label: Label, glyph: Icon) =>
    `<button class="round" data-action="${action}" ${action==="reveal" ? 'aria-pressed="false"' : ""} aria-label="${t(label)}" title="${t(label)}">${icon(glyph)}</button>`;
  const primary = (action: string, label: Label) => button(action, label, "star", "main-button");
  const language = `<button data-action="language" class="lang" lang="${ar ? "en" : "ar"}">${icon("globe")}${ar ? "English" : "العربية"}</button>`;
  const close = circle("back", "close", "close");
  const evidence = clues(save);
  const a = save.attic;
  const chest = chestState(a);
  const task = atticGoal(a);
  const routing = task === "chest" && a.aligned && !conduct(a.path).complete;
  const upstairsGoal = routing ? t("pathTask") : task === "chest" && !a.aligned ? t("rings") : t(({ meet: "meet", poem: "findPoem", chest: "solveChest", kit: "take", aid: "aid", mirror: "examineMirror" } as const)[task]);
  const house=save.house, area=house&&sceneOf(house);
  const pair=(p:string[])=>p[ar?0:1];
  const goal = house?pair(houseGoal(house)):save.upstairs ? upstairsGoal : t(save.clockSolved ? "goalOpen" : evidence.length === 3 ? "goalLock" : "goal");
  const spotLabel = (id: string) => area?pair(area.spots.find(n=>n.id===id)!.name):t(id === "stranger" && task === "mirror" ? "azar" : id as Label);
  const title = () => `<section class="title-screen">
    <div class="title-art"></div><div class="stardust" aria-hidden="true">${Array.from({ length: 22 }, (_, i) =>
      `<i style="left:${(i * 73 + 10) % 97}%;top:${(i * 37 + 25) % 96}%;animation-delay:-${i * .83}s"></i>`).join("")}</div>
    <div class="utilities">${language}${circle("audio", save.music + save.sfx ? "mute" : "unmute", save.music + save.sfx ? "sound" : "mute")}
      ${document.fullscreenEnabled ? circle("fullscreen", document.fullscreenElement ? "restore" : "fullscreen", "full") : ""}</div>
    <div class="title-copy">${sigil}
      <h1>${t("title")}</h1>
      <div class="subtitle" lang="${ar ? "en" : "ar"}" dir="${ar ? "ltr" : "rtl"}">${ar ? "AM I HUMAN?" : "هل أنا إنسان؟"}</div>
      <nav class="menu">${primary("start", houseTrial&&house&&!house.seen.length ? "houseStart" : save.started ? "resume" : preview ? "atticTrial" : "begin")}
        ${!houseTrial&&!preview ? `<small class="active-slot">${t("slot")} ${currentSaveSlot()}</small>${button("save-slots","saveSlots","book")}${button("new-slot","new","moon")}` : save.started ? button("restart",house?"restart":"new", "moon") : ""}
        ${button("settings", "settings", "settings")}${button("controls", "controls", "pad")}</nav>
      <small class="creator-credit" lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}">${creatorCredit[save.language]}</small>
    </div>
  </section>`;
  const landmarks: Record<string,Icon> = {stairs:"stairs", poem:"book", stranger:"figure", chest:"chest", mirror:"mirror"};
  const shortNames: Record<string,Label> = {stairs:"mapStairs",poem:"mapBook",chest:"mapChest"};
  const panorama = () => `<nav class="panorama" dir="ltr" aria-label="${t("panorama")}">
    <div class="vista" ${area?`style="background-image:url('${assetUrl(`house/${area.art}.webp`)}')"`:""} aria-hidden="true"><i></i>${icon("moon")}</div>
    ${locations(save).map(o=>`<button data-travel="${o.id}" dir="auto" aria-label="${spotLabel(o.id)}">${icon(landmarks[o.id]??"star")}<span>${!area && shortNames[o.id] ? t(shortNames[o.id]) : spotLabel(o.id)}</span></button>`).join("")}
  </nav>`;
  const hud = () => `<header class="hud"><div class="objective">
    <span>${t("chapter")} <i>✦</i> ${area?pair(area.title):save.upstairs ? t("attic") : local(room.title)}</span><strong>${area?`<small>${pair(area.title)} · </small>`:""}${goal}</strong>
  </div><nav>${save.upstairs ? circle("reveal","inspectAll","eye") : ""}<button data-action="notes" aria-label="${t("notes")}" class="round notes">${icon("book")}<small dir="ltr">${house?house.solved.reduce((sum,id)=>sum+(id==="circle"?2:Number(["gears","pages","lanterns"].includes(id))),0):save.upstairs ? (a.stage === "aid" ? "✚" : a.stage === "search" ? a.aligned && !routing ? a.pressed + "/2" : "◷" : "✦") : evidence.length + "/3"}</small></button>${circle("pause", "pause", "pause")}</nav></header>
    ${save.upstairs ? panorama() : ""}
    <nav class="pins">${locations(save).map(o => `<button class="pin ${save.examined.includes(o.id) ? "seen" : ""}" aria-label="${spotLabel(o.id)}" data-spot="${o.id}">${icon("star")}<span>${spotLabel(o.id)}</span></button>`).join("")}</nav>
    <div class="controls" dir="ltr"><div class="arrows">${circle("left", "left", "left")}${circle("right", "right", "right")}</div>
    ${save.upstairs ? button("recenter", "recenter","eye","recenter") : ""}
    <span class="instruction" dir="auto">${t("move")}</span>
    <button class="examine" data-action="examine" hidden>${icon("eye")}<span></span><kbd>E</kbd></button></div>`;
  const sheet = (title: string, content: string, css = "", allowBack = true) =>
    `<div class="veil"><section class="panel ${css}" role="dialog" aria-modal="true" aria-label="${title}">
    ${allowBack ? close : ""}${sigil}<h2>${title}</h2>${content}</section></div>`;
  const range = (name: "music" | "sfx" | "textScale", label: Label) =>
    `<label class="row"><span>${t(label)}</span><input type="range" min="${name === "textScale" ? .9 : 0}" max="${name === "textScale" ? 1.4 : 1}" step="${name === "textScale" ? .1 : .05}" value="${save[name]}" data-option="${name}"><output>${Math.round(save[name] * 100)}%</output></label>`;
  const toggle = (name: "reducedMotion" | "highContrast" | "showPortraits", label: Label) =>
    `<label class="row"><span>${t(label)}</span><input type="checkbox" data-option="${name}" ${save[name] ? "checked" : ""}></label>`;
  const settings = () => sheet(t("settings"), `<div class="options"><div class="row"><span>${t("language")}</span>${language}</div>
    ${range("music", "music")}${range("sfx", "sfx")}
    <div class="row demo"><span>${t("testSound")}</span>${button("test-qamar","qamar","sound")}${button("test-azar","stranger","sound")}</div>
    <label class="row"><span>${t("readAloud")}<small class="voice-note" ${localVoice(save.language) ? "hidden" : ""}>${t("noVoice")}</small></span>
    <input type="checkbox" data-option="readAloud" ${save.readAloud ? "checked" : ""} ${localVoice(save.language) ? "" : "disabled"}></label>
    ${toggle("showPortraits", "portraits")}${range("textScale", "size")}${toggle("reducedMotion", "motion")}${toggle("highContrast", "contrast")}</div>${button("back", "back")}`);
  const controls = () => sheet(t("controls"), `<div class="help"><p>${t("survey")}</p><p>${t("controlMove")}</p><p>${t("controlAct")}</p><p>${t("controlPad")}</p></div>${button("back", "back")}`);
  const pause = () => sheet(t("paused"), `<div class="menu">${primary("back", "play")}${button("settings", "settings", "settings")}${button("controls", "controls", "pad")}${button("restart", "restart", "moon")}${button("home", "home")}</div>`);
  const restart = () => sheet(t("restartChapter"), `<p>${t(house?"houseReset":preview ? "resetTrial" : "resetChapter")}</p><div class="actions">${button("back", "cancel")}${button("reset", "restartChapter", "moon", "solid")}</div>`);
  const saveSlots = (mode:"choose"|"new") => sheet(t("saveSlots"),saveSlotsMarkup(save,mode));
  const confirmSlot = (id:number) => sheet(`${t("slot")} ${id}`,confirmSlotMarkup(save,id));
  const next = () => button("next", "next", ar ? "left" : "right", "solid");
  function conversation(scene: SetName, who: Label, text: string, actions: string, cue = false) {
    const actor = actorFor(who);
    const portrait = (id: Actor) => `<div class="portrait ${id} ${actor === id ? "speaking" : "listening"}">
      <div class="cel"><i class="mouth"></i><i class="blink"></i></div></div>`;
    const cast = save.showPortraits ? (["qamar", "azar"] as const)
      .filter(id => scene === "encounter" || actor === id).map(portrait).join("") : "";
    const beat = a.stage==="name" && (a.line===7 || a.line===8) ? "recognition" :
      who==="qamar" && /[؟?]/.test(text) ? "question" :
      who==="stranger" && (a.line===0 || a.line===4) ? "guarded" : "neutral";
    return `<div data-beat="${beat}" class="story ${scene}${cue ? " shock" : ""}" data-set="${scene}" data-speaker="${who}">
      <div class="cinema" aria-hidden="true"></div>
      <div class="cast" dir="ltr" aria-hidden="true">${cast}</div>
      <div class="speech" role="dialog" aria-modal="true" aria-label="${t(who)}">
        <header><strong>${icon("moon")} ${t(who)}</strong>${circle("pause", "pause", "pause")}</header>
        ${cue ? `<em>${t("thud")}</em>` : ""}<p>${text}</p><div class="actions">${actions}</div>
      </div></div>`;
  }
  const line = (words: Words, intro = false, cue = false) =>
    conversation(intro ? "bedroom" : "threshold", "qamar", local(words),
      (intro ? button("skip", "skip") : "") + next(), cue);
  const unlocked = () => conversation("threshold", "qamar", local(room.unlocked),
    button("back", "back") + button("open", "open", "star", "solid"));
  const hint = () => `<div class="hint-zone">${button("hint", hintLabel(save.hintLevel), "hint")}<div class="feedback" role="status"></div></div>`;
  const study = () => `<details class="study"><summary>${t("evidence")}</summary>
    ${save.examined.includes("window") ? starChart(save) : `<p>${t("window")} · ${t("unknown")}</p>`}
    <p>${t("bed")} · ${t(save.examined.includes("bed") ? "threadHint" : "unknown")}</p>
    <p>${t("journal")} · ${t(save.examined.includes("journal") ? "margin" : "unknown")}</p></details>`;
  const date = () => `<p>${local(room.drawing)}</p>`;
  const closeup = (id: string, title: string, content: string, exit = true) => {
    const working = id === "chest" && task === "chest";
    const exposed = id === "drawing" && evidence.includes("drawing");
    const asset = id === "mirror" ? "backgrounds/attic" :
      "inspect/" + (id === "poem" ? "journal" : id);
    const hands = id === "clock" ? `<svg class="hands" viewBox="0 0 764 508" aria-hidden="true"><g transform="translate(384 230)" fill="#251522">
      <path transform="rotate(3.5)" d="M0-56 -7-34 -3-18V12H3V-18L7-34Z"/>
      <path transform="rotate(42)" d="M0-87 -5-59 -2-39V18H2V-39L5-59Z"/><circle r="7" stroke="#c6a574" stroke-width="2"/></g></svg>` : "";
    const art = id === "bed" || id === "window" ? detailArt(id === "window") : `<img src="${assetUrl(`${asset}.webp`)}" alt="${title}">${hands}`;
    return `<div class="veil zoom-veil"><section class="panel closeup${working ? " working" : exposed ? " exposed" : ""}" role="dialog" aria-modal="true" aria-label="${title}" data-art="${id}">
      ${exit ? close : ""}<div class="illustration"><div class="art-frame">${art}</div>${working ? a.aligned ? optics(save) : brass(a.rings,a.selected,save.language) : ""}</div>
      <div class="detail-copy">${sigil}<h2>${title}</h2>${content}</div></section></div>`;
  };
  const examine = (id: Spot["id"], added: boolean) => {
    const details = id === "clock" ? `<p>${t("clockText")}</p><bdi class="time">12:07</bdi>` :
      id === "journal" ? `<blockquote>${local(room.journal)}</blockquote><p>${t("margin")}</p>` :
      id === "window" ? `<p>${t("windowText")}</p>${starChart(save)}<small>${t("observed")}</small>${button("trace-sky","seeSky","star","solid")}` :
      id === "bed" ? `<p>${t("bedText")}</p>${button("trace-thread","followThread","star","solid")}<p class="thread-hint" hidden>${t("threadHint")}</p><small>${t("observedBed")}</small>` :
      evidence.includes("drawing") ? `<blockquote>${local(room.drawing)}</blockquote>` :
      `<p>${t("trace")}</p>${starChart(save,true)}${button("expose","expose","star","solid")}
        <div class="result" role="status"></div>${study()}${hint()}`;
    return closeup(id, t(id as Label), `${details}${added ? `<small class="added">${icon("check")}${t("clueAdded")}</small>` : ""}${button("back", "back")}`);
  };
  const notes = () => save.upstairs ? sheet(t("notes"), `<p>${goal}</p><small>${icon("check")} ${t("quest")}</small>
    ${chest !== "locked" ? `<small class="added">${icon("check")} ${t("chestDone")}</small>` : ""}
    ${a.stage === "mirror" ? `<small class="added">${icon("check")} ${t("helped")}</small>` : ""}
    ${date()}
    ${a.read ? `<blockquote class="verse">${local(attic.poem)}</blockquote>` : ""}
    ${a.stage === "aid" ? `<p>✚ ${t("kit")}</p>` : ""}${hint()}${button("back", "back")}`) : sheet(t("notes"), `<p>${goal}</p>
    <div class="entries">${puzzle.clues.map((id, i) => `<article><small>0${i + 1}　${evidence.includes(id) ? t(id as Label) : t("unknown")}</small>
      ${evidence.includes(id) ? `<p>${id === "clock" ? "12:07" : local(id === "journal" ? room.journal : room.drawing)}</p>` : ""}</article>`).join("")}</div>
    ${study()}
    ${save.clockSolved ? `<p>${t("quest")}</p>` : hint()}${button("back", "back")}`);
  const lock = () => closeup("door", t("lock"), `<div class="wheels" dir="ltr">${save.digits.map((digit, i) =>
    `<div>${circle("up-" + i, "up", "up")}<output aria-label="${t("wheel")} ${i+1}">${digit}</output>${circle("down-" + i, "down", "down")}</div>`).join("")}</div>
    <div class="actions">${button("notes", "notes", "book")}${button("try", "use", "lock", "solid")}</div>
    <div role="status" class="result">${evidence.length < 3 ? t("missing") : ""}</div>${hint()}`);
  const upstairsObject = (id: string) => {
    const leave = button("back", "back");
    if (id === "poem") return closeup(id, t("poem"), `<blockquote class="verse">${local(attic.poem)}</blockquote>${leave}`);
    if (id === "mirror") return closeup(id, t("mirror"), `<p>${t("asleep")}</p>${leave}`);
    if (id === "stranger") {
      const [who, arabic, english] = revisitLine(a)!;
      return conversation("encounter", who as Label, ar ? arabic : english,
        leave + (a.stage === "aid" ? button("aid", "useKit", "star", "solid") : ""));
    }
    if (chest === "full") return closeup("kit", t("chestDone"), `<p>${t("kit")}</p>${button("take", "take", "star", "solid")}`);
    if (chest === "empty") return closeup("open-chest", t("chest"), `<p>${t("spent")}</p>${leave}`);
    if (a.stage !== "search") return closeup("chest", t("chest"), `<p>${goal}</p>${leave}`);
    if (routing) return closeup("chest",t("pathTitle"),`
      <blockquote>${t("pathRule")}</blockquote>
      <p>«${local(attic.inscription)}»</p>
      <details class="study"><summary>${t("poem")}</summary><blockquote class="verse">${local(attic.poem)}</blockquote></details>
      ${hint()}${leave}`);
    if (a.read && !a.aligned) return closeup("chest", t("rings"), `
      <blockquote>${t("engraving")}</blockquote><small>${t("drag")} ${t("coupling")}</small>
      <details class="study"><summary>${t("evidence")}</summary>${date()}<blockquote class="verse">${local(attic.poem)}</blockquote></details>
      ${button("align","setRings","lock","solid")}<div class="result" role="status"></div>${hint()}${leave}`);
    const keys = attic.symbols.map(symbol => {
      const label = t(symbol === "star" ? "starSymbol" : symbol as Label);
      return `<button data-symbol="${symbol}" aria-label="${label}" aria-pressed="${a.first === symbol}">${icon(symbol as Icon)}<small>${label}</small></button>`;
    }).join("");
    return closeup("chest", t("chest"), `${a.read ? `<small>${t("revealed")}</small><p>«${local(attic.inscription)}»</p>` : ""}
      ${a.read ? `<div class="symbols" dir="ltr">${keys}</div><div class="result" role="status">${a.pressed ? t("second") : ""}</div>` : `<p>${goal}</p>`}
      ${button("notes", "notes", "book")}${leave}${hint()}`);
  };
  const dialogue = () => {
    const [who, arabic, english] = currentLine(a)!;
    const glass = a.stage === "glass";
    const contact = glass && a.line === attic.glass.length - 1;
    return conversation(glass ? "portal" : "encounter", who as Label, ar ? arabic : english,
      contact ? button("next", "touch", "star", "solid") : next());
  };
  const finish = () => sheet(t("chapterDone"), `<p>${local(chapter.title)}</p><strong>${icon("check")} ${t("both")}</strong>
    <p>${save.completed && !document.querySelector(".storage-warning") ? t("endNote") : t("unavailable")}</p>
    <div class="actions">${primary("enter-house","houseStart")}${button("restart", "restart")}${button("home", "home", "moon", "solid")}</div>`, "ending", false);
  return { title, hud, sheet, settings, controls, pause, restart, saveSlots, confirmSlot, line, examine, notes, lock, finish, t, button, local, dialogue, unlocked, upstairsObject, spotLabel, closeup };
}
