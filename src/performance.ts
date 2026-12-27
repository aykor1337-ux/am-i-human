// A scene has one speaking part. The mirror and the unseen voice have no face.
import { assetUrl } from "./assets.ts";
export type Actor = "qamar" | "azar";
export function actorFor(speaker: string): Actor | undefined {
  if (speaker === "qamar") return speaker;
  if (speaker === "stranger" || speaker === "azar") return "azar";
}

const backdrops = {
  bedroom: "inspect/window", threshold: "inspect/door",
  encounter: "backgrounds/attic", portal: "inspect/portal",
};
export type SetName = keyof typeof backdrops;
const art = new Map<string, HTMLImageElement>();

// Keep the decoded assets alive across dialogue changes. Reuse the image
// itself so that the first frame cannot race a new CSS background request.
export async function loadDialogueArt() {
  const assets = ["characters/qamar-speech", "characters/azar-speech", ...Object.values(backdrops)];
  await Promise.all(assets.map(async path => {
    const image = new Image();
    image.src = assetUrl(path + ".webp");
    image.alt = "";
    image.decoding = "sync";
    await image.decode();
    art.set(path, image);
  }));
}

export function mountBackdrop(scene: HTMLElement) {
  const path = backdrops[scene.dataset.set as SetName];
  const image = art.get(path);
  if (image) scene.querySelector(".cinema")!.append(image);
}

export function shiftFocus(root: HTMLElement, previous?: Actor) {
  const scene = root.querySelector<HTMLElement>(".encounter");
  if (!scene || previous === actorFor(scene.dataset.speaker!)) return;
  const rest = { transform: "translateY(5%) scale(.92)", filter: "brightness(.62) saturate(.72)" };
  const active = { transform: "none", filter: "brightness(1) saturate(1)" };
  scene.querySelector(".speaking")?.animate([rest, active], {duration:260, easing:"ease-out"});
  scene.querySelector(".listening")?.animate([active, rest], {duration:260, easing:"ease-out"});
}

type Beat = { mouth: 0 | 1 | 2; ms: number };
// A reading rhythm, not phoneme recognition. Keep the text fully visible.
export function speechBeats(text: string): Beat[] {
  const beats: Beat[] = [{ mouth: 0, ms: 90 }];
  const words = text.normalize("NFC").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}’']+|[.,!…?،؟؛:]+/gu) ?? [];
  for (const word of words) {
    if (!/[\p{L}\p{N}]/u.test(word)) {
      beats.push({ mouth: 0, ms: /[…]/.test(word) ? 360 : 180 });
      continue;
    }
    // Open the jaw more on vowels and hold it briefly on stressed syllables.
    for (let i = 0; i < word.length; i += 3) {
      const open = /[اوأآعيaeiou]/i.test(word.slice(i, i + 3)) || i > 0;
      beats.push({ mouth: 1, ms: 76 }, { mouth: open ? 2 : 1, ms: open ? 115 : 85 });
      if (i + 3 < word.length) beats.push({ mouth: 1, ms: 64 });
    }
    beats.push({ mouth: 0, ms: 85 });
  }
  return beats;
}

// Only the mouth cels change. The eyes can blink independently on either face.
export function animateSpeech(root: HTMLElement, reduced: boolean) {
  if (reduced) return;
  const mouth = root.querySelector<HTMLElement>(".speaking .mouth");
  const line = root.querySelector(".speech p");
  if (!mouth || !line) return;
  const beats = speechBeats(line.textContent ?? "");
  const duration = beats.reduce((sum, beat) => sum + beat.ms, 0);
  let elapsed = 0;
  const frames = beats.map(({mouth, ms}) => {
    const offset = elapsed / duration;
    elapsed += ms;
    return { offset, opacity: mouth ? 1 : 0, backgroundPosition: mouth === 2 ? "0% 100%" : "100% 0%", easing: "steps(1,end)" };
  });
  mouth.animate(frames, { duration });
}
