import { vocalSamples, inflection, type VoiceRole } from "./timbre.ts";
type Cue = "gear" | "latch" | "inspect" | "dial" | "wrong" | "unlock" | "paper" | "click" | "thud" | "rustle" | "stairs" | "portal" | "twinkle";
export type Reaction = "wonder" | "startle" | "curious" | "relief";

// Short nonverbal vocal gestures. Pitch, vowel resonances and air share a clock.
const gestures = {
  wonder:  { pitch: [275, 343, 313], vowel: [430, 1070, 2920], length: .53 },
  startle: { pitch: [326, 471, 383], vowel: [860, 1430, 3200], length: .24 },
  curious: { pitch: [265, 240, 332], vowel: [310, 1140, 2500], length: .39 },
  relief:  { pitch: [321, 279, 224], vowel: [595, 1260, 2720], length: .55 },
};

// Eight beats per phrase. The upper voice answers the opening D–A–E figure.
// Zero leaves space for the room to be heard between notes.
const phrases = [
  [50, 0, 69, 76, 0, 65, 0, 0],
  [46, 0, 65, 72, 0, 69, 0, 0],
  [53, 0, 69, 76, 0, 72, 0, 69],
  [48, 0, 67, 74, 0, 64, 0, 0],
  [43, 0, 62, 69, 0, 70, 0, 0],
  [45, 0, 64, 70, 0, 69, 0, 0],
];
const volume = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
// Use audio time, so pause/resume cannot start a duplicate of a frozen cue.
const separation: Partial<Record<Cue, number>> = {
  gear:.066, latch:.52, click: .085, wrong: .34, portal: 3.22, dial: .12, rustle: .24, inspect: .15, twinkle:1.4,
};

function bus(ctx: AudioContext, target: AudioNode, level: number) {
  const gain = ctx.createGain();
  gain.gain.value = level;
  gain.connect(target);
  return gain;
}

// Schedule the attack and decay on the audio clock, independently of frame rate.
function strike(target: GainNode, time: number, hz: number, duration: number,
                level: number, attack = 0.005, endHz = hz) {
  const ctx = target.context;
  const voice = ctx.createOscillator();
  const envelope = ctx.createGain();
  voice.frequency.setValueAtTime(hz, time);
  if (endHz !== hz) voice.frequency.exponentialRampToValueAtTime(endHz, time + duration);
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(level, time + attack);
  envelope.gain.exponentialRampToValueAtTime(0.00001, time + duration);
  voice.connect(envelope).connect(target);
  voice.start(time);
  voice.stop(time + duration);
}

function makeRoom(ctx: AudioContext) {
  const master = bus(ctx, ctx.destination, 0);
  const music = bus(ctx, master, 0);
  const sfx = bus(ctx, master, 0);
  // The dry notes and their quiet echoes share the same volume control.
  const notes = bus(ctx, music, 1);
  const delay = ctx.createDelay();
  delay.delayTime.value = 0.37;
  notes.connect(delay);
  delay.connect(bus(ctx, music, 0.16));

  // Reuse one mono buffer for distant air, brushed paper and wooden impacts.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function air(time: number, hz: number, level: number, duration?: number) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    const gain = bus(ctx, sfx, 0);
    source.connect(filter).connect(gain);
    if (duration) {
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(level, time + duration * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.00001, time + duration);
      source.start(time, Math.random() * 2, duration);
    } else {
      source.loop = true;
      gain.gain.value = level;
      const wind = ctx.createOscillator();
      wind.frequency.value = 0.083;
      const depth = ctx.createGain();
      depth.gain.value = 110;
      wind.connect(depth).connect(filter.frequency);
      wind.start();
      source.start();
    }
  }
  air(ctx.currentTime, 360, 0.067);

  function beat(index: number, time: number, upstairs: boolean, chapter: number) {
    if(chapter){
      const root=[0,0,146.83,164.81,110,130.81,196][chapter];
      const harmonic=[1,0,1.5,2.25,0,1.2,0,1.5][index%8];
      if(index%8===0) strike(notes,time,root/2,9,.058,1.2);
      if(harmonic)strike(notes,time,root*harmonic,4,.041,.12);
      if(chapter===2) strike(sfx,time,index%2?870:1140,.054,.023,.003,720);
      return;
    }
    if (upstairs) {
      if (index % 8 === 0) {
        strike(notes, time, 87.31, 11, .066, 1.4);
        strike(notes, time, 131, 10, .038, 1.8);
      }
      if (index % 4 === 2) strike(notes, time, [349.23, 329.63, 220, 293.66][(index >> 2) % 4], 5, .035, .26);
      return;
    }
    // A far-off tick, then a slightly lower answering tock.
    strike(sfx, time, index % 2 ? 1130 : 1420, 0.036, 0.019, 0.0015, 800);
    const note = phrases[Math.floor(index / 8) % phrases.length][index % 8];
    if (!note) return;
    const hz = 440 * 2 ** ((note - 69) / 12);
    if (index % 8 === 0) {
      strike(notes, time, hz, 9, 0.09, 0.65);
      strike(notes, time, hz * 1.498, 7, 0.046, 0.89);
    } else {
      strike(notes, time, hz, 3.9, 0.079, 0.024);
      strike(notes, time, hz * 2.003, 1.1, 0.022, 0.009);
    }
  }
  return { ctx, master, music, sfx, air, beat };
}

export class Soundscape {
  private upstairs = false;
  chapter=0;
  setAttic(value: boolean) { this.upstairs = value; }
  private room?: ReturnType<typeof makeRoom>;
  private music = 0.65;
  private sfx = 0.75;
  private paused = false;
  private nextBeat = 0;
  private index = 0;
  private timer?: number;
  private vocal?: GainNode;
  private samples = new Map<string,AudioBuffer>();
  private preview?: AudioBufferSourceNode;
  private nextCue: Partial<Record<Cue, number>> = {};

  // Called by a trusted player gesture. A rejected resume can be retried later.
  unlock(): void {
    if (typeof AudioContext === "undefined") return;
    if (!this.room) {
      let ctx: AudioContext | undefined;
      try {
        ctx = new AudioContext();
        this.room = makeRoom(ctx);
        this.setLevels(this.music, this.sfx);
        ctx.onstatechange = () => { if (!this.paused) this.schedule(); };
      } catch {
        void ctx?.close().catch(() => {});
        return;
      }
    }
    if (this.paused) return;
    const { ctx, master } = this.room;
    if (this.timer !== undefined && ctx.state === "running") return;
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    master.gain.setTargetAtTime(1, ctx.currentTime, 0.055);
    if (this.timer === undefined) this.schedule();
  }

  private schedule(): void {
    if (!this.room || this.paused) return;
    window.clearTimeout(this.timer);
    this.timer = undefined;
    const now = this.room.ctx.currentTime;
    if (this.room.ctx.state !== "running") return;
    // After throttling, continue the phrase without playing overdue notes at once.
    this.nextBeat = Math.max(now + 0.025, this.nextBeat);
    while (this.nextBeat < now + 1.5) {
      this.room.beat(this.index++, this.nextBeat, this.upstairs,this.chapter);
      this.nextBeat += 1;
    }
    this.timer = window.setTimeout(() => this.schedule(), 900);
  }

  setLevels(music: number, sfx: number): void {
    this.music = volume(music);
    this.sfx = volume(sfx);
    if (this.preview && this.vocal) this.vocal.gain.value = this.sfx;
    if (!this.room) return;
    const now = this.room.ctx.currentTime;
    this.room.music.gain.setTargetAtTime(this.music, now, 0.025);
    this.room.sfx.gain.setTargetAtTime(this.sfx, now, 0.025);
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (!this.room) return;
    window.clearTimeout(this.timer);
    this.timer = undefined;
    if (!paused) return this.unlock();
    this.hush();
    const { ctx, master } = this.room;
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.035);
    this.timer = window.setTimeout(() => { void ctx.suspend().catch(() => {}); }, 260);
  }

  hush() {
    if (this.preview) {
      this.preview.stop();
      this.preview = undefined;
      if (this.paused) void this.room?.ctx.suspend().catch(() => {});
    }
    if (!this.vocal) return;
    const now = this.vocal.context.currentTime;
    this.vocal.gain.cancelScheduledValues(now);
    this.vocal.gain.setTargetAtTime(0, now, .012);
    this.vocal = undefined;
  }

  // Preview routes directly to the output so it can be heard from the
  // paused settings panel without restarting music or overriding mute.
  speak(role: VoiceRole, text: string, index = 0, preview = false) {
    if (!this.room || (!preview && this.paused) || !this.sfx) return;
    this.hush();
    const {ctx,sfx} = this.room;
    const mood = inflection(text,index), variant = index % 3;
    const key = role + mood + variant;
    let buffer = this.samples.get(key);
    if (!buffer) {
      const data = vocalSamples(role,mood,variant);
      buffer = ctx.createBuffer(1, data.length, 24000);
      buffer.getChannelData(0).set(data);
      this.samples.set(key,buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const envelope = this.vocal = bus(ctx, preview ? ctx.destination : sfx, preview ? this.sfx : .88);
    source.connect(envelope);
    if (preview) {
      this.preview = source;
      if (this.paused) {
        window.clearTimeout(this.timer);
        this.timer = undefined;
      }
      void ctx.resume().catch(() => {});
    }
    source.onended = () => {
      envelope.disconnect();
      if (this.vocal === envelope) this.vocal = undefined;
      if (this.preview === source) {
        this.preview = undefined;
        if (this.paused) void ctx.suspend().catch(() => {});
      }
    };
    source.start(ctx.currentTime + .055);
  }

  react(kind: Reaction) {
    if (!this.room || this.paused || !this.sfx) return;
    this.hush();
    const { ctx, sfx, air } = this.room;
    const { pitch, vowel, length } = gestures[kind];
    const now = ctx.currentTime;
    const start = now + (kind === "startle" ? .105 : .055);
    const end = start + length;
    const envelope = this.vocal = bus(ctx, sfx, 0);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(.13, start + length * .19);
    envelope.gain.setValueAtTime(.1, start + length * .48);
    envelope.gain.exponentialRampToValueAtTime(.0001, end);
    air(now, kind === "startle" ? 1780 : 1170, kind === "startle" ? .14 : .044, length * .65);
    const voice = ctx.createOscillator();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(pitch[0], start);
    voice.frequency.exponentialRampToValueAtTime(pitch[1], start + length * .39);
    voice.frequency.exponentialRampToValueAtTime(pitch[2], end);
    vowel.forEach((frequency, i) => {
      const formant = ctx.createBiquadFilter();
      formant.type = "bandpass";
      formant.Q.value = [3.5, 6, 9][i];
      formant.frequency.value = frequency;
      voice.connect(formant).connect(bus(ctx, envelope, [1, .55, .26][i]));
    });
    voice.start(start);
    voice.stop(end);
    voice.onended = () => {
      envelope.disconnect();
      if (this.vocal === envelope) this.vocal = undefined;
    };
  }

  footstep(x: number, foot: 0 | 1) {
    if (!this.room || this.paused || !this.sfx) return;
    const { ctx, sfx, air } = this.room;
    const now = ctx.currentTime;
    const pitch = (foot ? 1.045 : .964) * (.98 + Math.random() * .04);
    // A muted sole on the rug, a sharper heel and short resonance at its edges.
    const wood = this.upstairs || x < 198 || x > 1760;
    air(now, (wood ? 1380 : 770) * pitch, wood ? .36 : .28, .11);
    strike(sfx, now, 190 * pitch, .16, wood ? .18 : .12, .004, 92);
    if (wood) strike(sfx, now + .008, 432 * pitch, .16, .09, .002, 276);
    air(now + .048, 895 * pitch, .19, .125);
    air(now + .119, 2360 * pitch, .072, .17);
  }

  play(cue: Cue): void {
    if (!this.room || this.paused || !this.sfx) return;
    const { ctx, sfx, air } = this.room;
    const now = ctx.currentTime;
    if (now < (this.nextCue[cue] ?? 0)) return;
    this.nextCue[cue] = now + (separation[cue] ?? 0);
    switch (cue) {
      case "twinkle":
        [587.33,880,1174.66,987.77,1318.5].forEach((hz,i) =>
          strike(sfx, now + .22*i, hz, .52, .065, .016));
        break;
      case "stairs":
        strike(sfx, now, 169, .79, .073, .05, 82);
        air(now, 367, .25, .67);
        strike(sfx, now + .38, 96, .46, .11, .007, 52);
        break;
      case "portal":
        air(now, 850, .15, 1.8);
        [220, 329.63, 659.25, 880].forEach((hz, i) =>
          strike(sfx, now + .105 * i, hz * .95, 2.9, .061, .24, hz));
        break;
      case "rustle":
        air(now, 1050, .055, .22);
        air(now + .068, 2150, .043, .18);
        break;
      case "paper":
        air(now, 1780, 0.14, 0.21);
        air(now + 0.09, 2980, 0.076, 0.26);
        break;
      case "inspect":
        strike(sfx, now, 587.33, 0.75, 0.054);
        strike(sfx, now + 0.06, 880, 0.63, 0.028);
        break;
      case "click":
        strike(sfx, now, 920, 0.085, 0.066, 0.002, 620);
        break;
      case "gear":
        strike(sfx, now, 744, .061, .091, .002, 311);
        air(now+.026,2100,.19,.081);
        strike(sfx,now+.038,1280,.091,.039,.002,1040);
        break;
      case "latch":
        air(now,570,.28,.34);
        strike(sfx,now+.09,257,.26,.18,.004,99);
        strike(sfx,now+.185,132,.5,.22,.004,68);
        strike(sfx,now+.29,987.77,1.8,.05,.022);
        break;
      case "dial":
        air(now, 2220, 0.25, 0.059);
        strike(sfx, now + 0.026, 540, 0.095, 0.088, 0.002, 310);
        break;
      case "wrong":
        strike(sfx, now, 177, 0.34, 0.12, 0.007, 125);
        air(now + 0.08, 490, 0.35, 0.18);
        break;
      case "unlock":
        air(now, 620, 0.49, 0.36);
        [293.66, 440, 659.25].forEach((hz, i) => strike(sfx, now + 0.13 * i, hz, 2.1, 0.095));
        break;
      case "thud":
        air(now, 230, 0.56, 0.56);
        strike(sfx, now, 119, 1.1, 0.32, 0.01, 43);
        strike(sfx, now + 0.16, 178, 0.52, 0.12, 0.01, 92);
    }
  }

  dispose(): void {
    this.hush();
    this.samples.clear();
    window.clearTimeout(this.timer);
    this.timer = undefined;
    if (this.room) {
      this.room.ctx.onstatechange = null;
      void this.room.ctx.close().catch(() => {});
      this.room = undefined;
      this.nextBeat = this.index = 0;
      this.nextCue = {};
    }
  }
}
