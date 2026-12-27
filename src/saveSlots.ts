import {listSaveSlots,type GameSave} from "./save.ts";
import {sceneOf} from "./house/model.ts";
import {translate} from "./locale.ts";

export type SlotMode="choose"|"new";
export function saveSlotsMarkup(save:GameSave,mode:SlotMode){
  const t=(key:Parameters<typeof translate>[1])=>translate(save.language,key);
  const ar=save.language==="ar";
  const rows=listSaveSlots().map(slot=>{
    const run=slot.save;
    const chapterLabel=`${t("chapterNumber")} ${run?.house?sceneOf(run.house).chapter:1}`;
    const location=run?.house ? `${chapterLabel} · ${sceneOf(run.house).title[ar?0:1]}` :
      run?.upstairs ? `${chapterLabel} · ${t("attic")}` : run?.started ? `${chapterLabel} · ${t("saveRoom")}` : t("emptySlot");
    const saved=slot.savedAt?new Intl.DateTimeFormat(save.language,{dateStyle:"medium",timeStyle:"short"}).format(slot.savedAt):"";
    const savedLine=saved?`<small>${t("lastSaved")}: <bdi>${saved}</bdi></small>`:"";
    const actions=run ? `${mode==="choose"?`<button data-slot-continue="${slot.id}" class="solid">${t("continueSlot")}</button>`:""}<button data-slot-new="${slot.id}" class="minor">${t("replaceSlot")}</button>` :
      slot.corrupt?`<small role="status">${t("slotUnreadable")}</small><button data-slot-new="${slot.id}" class="minor">${t("replaceSlot")}</button>`:
      `<button data-slot-new="${slot.id}" class="solid">${t("startHere")}</button>`;
    return `<article class="save-slot"><header><h3>${t("slot")} <bdi>${slot.id}</bdi></h3><span>${run?t("continueSlot"):slot.corrupt?t("corrupt"):t("emptySlot")}</span></header><p>${location}</p>${savedLine}<div>${actions}</div></article>`;
  }).join("");
  return `<p>${mode==="new"?t("new"):t("resume")}</p><div class="save-slots">${rows}</div>`;
}

export function confirmSlotMarkup(save:GameSave,id:number){
  const t=(key:Parameters<typeof translate>[1])=>translate(save.language,key);
  return `<p><b>${t("slot")} ${id}</b><br>${t("slotReplaceAsk")}</p><div class="actions"><button data-action="back" class="minor"><span>${t("cancel")}</span></button><button data-action="confirm-slot-new" class="solid"><span>${t("new")}</span></button></div>`;
}
