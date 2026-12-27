import { test } from "node:test";
import assert from "node:assert/strict";
import { Gait, idlePose, inspectPose, stepLength } from "../src/motion.ts";
import { DialogueVoice } from "../src/voice.ts";
import { Soundscape } from "../src/audio.ts";
import { inflection, vocalSamples } from "../src/timbre.ts";

test("the same distance lands on alternating heel poses at different frame rates", () => {
  for (const delta of [1, 4, 11, 18, -7]) {
    const gait = new Gait(), contacts = [], seen = new Set();
    let remaining = stepLength * 4;
    while (remaining > 0) {
      const distance = Math.min(remaining, Math.abs(delta));
      const { frame, foot } = gait.advance(Math.sign(delta) * distance);
      seen.add(frame);
      if (foot !== null) contacts.push([frame, foot]);
      remaining -= distance;
    }
    assert.equal(seen.size, 8);
    assert.deepEqual(contacts, [[4, 1], [0, 0], [4, 1], [0, 0]]);
  }
});

test("short turns, stops and walls do not accumulate phantom footsteps", () => {
  const gait = new Gait();
  for (const n of [40,-40,40,0,0,40]) assert.equal(gait.advance(n).foot, null);
  gait.reset();
  assert.equal(gait.advance(40).foot, null);
  assert.equal(idlePose(2200, false), "blink");
  assert.equal(idlePose(7300, false), "look");
  assert.equal(idlePose(7300, true), "idle");
  assert.equal(inspectPose("clock"), "look");
  assert.equal(inspectPose("journal"), "reach");
});

test("voice playback only selects matching local voices and stops on skip", () => {
  const lines = [];
  let stops = 0;
  globalThis.speechSynthesis = {
    getVoices: () => [{ lang: "ar-EG", localService: false }, { lang: "en_US", localService: true }],
    speak: line => lines.push(line), cancel: () => stops++,
  };
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  try {
    const voice = new DialogueVoice();
    assert.equal(voice.read("قمر", "ar", 1), false);
    assert.equal(voice.read("Qamar", "en", 0), false);
    assert.equal(voice.read("Qamar", "en", .4), true);
    assert.equal(lines.length, 1);
    assert.equal(lines[0].volume, .4);
    voice.stop();
    voice.stop();
    assert.equal(stops, 1);
  } finally {
    delete globalThis.speechSynthesis;
    delete globalThis.SpeechSynthesisUtterance;
  }
});

test("a muted or paused soundscape emits no character cues", () => {
  const sound = new Soundscape();
  // An empty audio graph would throw if any cue tried to create nodes.
  sound.setLevels(.5, 0);
  sound.room = {};
  sound.footstep(100, 1);
  sound.react("wonder");
  sound.play("rustle");
  sound.speak("qamar", "؟", 0, true);
  sound.sfx = .7;
  sound.paused = true;
  sound.footstep(920, 0);
  sound.react("startle");
  sound.speak("azar", "…");
});

test("wordless voices have different waveforms, headroom and a quiet tail", () => {
  assert.equal(inflection("من أنت؟"), inflection("Who are you?"));
  assert.equal(inflection("انتظري!"), "urgent");
  for (const mood of ["ask", "soft", "reply", "urgent"]) {
    const signals = ["qamar","azar","whisper"].map(role => vocalSamples(role,mood,1));
    for (const data of signals) {
      assert.ok(data.every(s => Math.abs(s) < .8));
      assert.ok(Math.sqrt(data.reduce((n,s) => n+s*s, 0)/data.length) > .015);
      assert.ok(Math.abs(data.at(-1)) < .01);
    }
    assert.equal(new Set(signals.map(data => data[794])).size, 3);
  }
});

test("the attic adds a wooden heel impact to each carpet footstep", () => {
  const notes = [], air = [];
  const param = {setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  const ctx = {currentTime:0, createGain:()=>({gain:param,connect(){}}),
    createOscillator:()=>({frequency:param,connect(node){return node},start(t){notes.push(t)},stop(){}})};
  const sound = new Soundscape();
  sound.room = {ctx,air(t){air.push(t)},sfx:{context:ctx}};
  sound.footstep(800, 0);
  sound.setAttic(true);
  ctx.currentTime = 1;
  sound.footstep(800, 1);
  assert.deepEqual(notes,[0,1,1.008]);
  assert.equal(air.length,6);
});

test("fast dialogue and puzzle taps do not layer duplicate chimes", () => {
  const starts = [];
  const param = {setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  const ctx = {
    currentTime:10, createGain:()=>({gain:param,connect(){}}),
    createOscillator:()=>({frequency:param,connect(node){return node},start(t){starts.push(t)},stop(){}}),
  };
  const sound = new Soundscape();
  sound.room = {ctx,air(){},sfx:{context:ctx}};
  for (let i = 0; i < 5; i++) {
    sound.play("portal");
    sound.play("wrong");
    ctx.currentTime += .05;
  }
  assert.equal(starts.length, 5); // One four-note chord and one mistake.
  ctx.currentTime += 4;
  sound.play("portal");
  assert.equal(starts.length, 9);
  sound.sfx = 0;
  sound.play("click");
  assert.equal(starts.length, 9);
});
