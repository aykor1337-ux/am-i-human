// Original, wordless vocal cues. Synthesize short gestures locally, even
// on devices without speechSynthesis. No microphone or network needed.
export type VoiceRole = "qamar" | "azar" | "nimr" | "bern" | "eileen" | "nuh" | "whisper";
export type Inflection = "ask" | "soft" | "urgent" | "reply";

// Approximate vocal-tract resonances in Hz for ah, oh, ee, eh, mm and oo.
const vowels = [
  [770,1190,2690], [490,910,2480], [305,2120,2860],
  [590,1740,2510], [265,1030,2200], [355,800,2170],
];
const cast = {
  qamar: { root:246, tract:1.16, pace:1, breath:.055, phrases:[[4,2,0],[4,1],[0,3],[3,0,2]] },
  azar: { root:108, tract:.93, pace:1.24, breath:.105, phrases:[[1,0],[4,5],[0,1,0],[4,0,1]] },
  nimr:{ root:195, tract:1.07, pace:.82, breath:.08, phrases:[[3,2,1],[4,3],[2,0],[5,1,3]] },
  bern:{ root:131, tract:.88, pace:1.12, breath:.16, phrases:[[4,0,5],[5,0],[1,0,3],[4,1]] },
  eileen:{root:210,tract:1.09,pace:1.18,breath:.18,phrases:[[2,0,3],[3,5],[2,1],[4,2]]},
  nuh:{root:91,tract:.82,pace:1.38,breath:.21,phrases:[[1,3],[4,5],[5,1],[4,0]]},
  whisper: { root:314, tract:1.25, pace:1.42, breath:.62, phrases:[[5,2],[5,3],[2,0],[5,2]] },
};
const contours = {
  ask:[.92,1.06,1.27], soft:[1.04,.98,.79], urgent:[1.29,1.15,.97], reply:[1,1.12,.89],
};

export function inflection(text: string, variant = 0): Inflection {
  if (/[!?؟]/.test(text)) return /[?؟]/.test(text) ? "ask" : "urgent";
  return /…|\.\.\./.test(text) || variant % 3 === 1 ? "soft" : "reply";
}

export function vocalSamples(role: VoiceRole, mood: Inflection, variation: number, rate = 24000) {
  const {root, tract, pace, breath, phrases} = cast[role];
  const pitch = contours[mood];
  const notes = phrases[Object.keys(contours).indexOf(mood)];
  const total = Math.round(rate * pace * (mood === "urgent" ? .46 : notes.length === 3 ? .78 : .6));
  const data = new Float32Array(total + Math.round(rate * .25));
  let phase = 0, peak = 0, noise = 27 + variation;
  const last = [0,0,0], prior = [0,0,0];
  const decay = [90,128,185].map(bw => Math.exp(-Math.PI * bw / rate));
  const tau = 2 * Math.PI;
  for (let i = 0; i < total; i++) {
    const t = i / total, position = t * notes.length;
    const n = Math.floor(position), u = position - n;
    const vowel = vowels[notes[n]], prev = vowels[notes[Math.max(0,n-1)]];
    const f = t < .5 ? pitch[0] + (pitch[1]-pitch[0])*2*t : pitch[1] + (pitch[2]-pitch[1])*(2*t-1);
    const vibrato = .013*Math.sin(t*22) + .006*Math.sin(t*43);
    phase = (phase + root*(f + vibrato + (variation-1)*.04)/rate) % 1;
    noise = Math.imul(1664525,noise) + 1013904223 | 0;
    const pulse = phase < .46 ? Math.sin(tau * phase / .46) : 0;
    const source = pulse * (1-breath) + breath * noise / 2147483648;
    let sum = 0;
    for (let k = 0; k < 3; k++) {
      const freq = tract * (prev[k] + (vowel[k]-prev[k])*Math.min(1,u*3.8));
      const r = decay[k];
      const y = (1-r)*source + 2*r*Math.cos(tau*freq/rate)*last[k] - r*r*prior[k];
      prior[k] = last[k];
      last[k] = y;
      sum += y * (k === 0 ? 1 : k === 1 ? .82 : .45);
    }
    const shape = Math.min(1,t*17,(1-t)*6)*(.22+.78*Math.pow(Math.sin(Math.PI*u),.68));
    data[i] = sum*shape;
    peak = Math.max(peak,Math.abs(data[i]));
  }
  const level = (role === "whisper" ? .28 : .53) / Math.max(.001,peak);
  const echo = Math.round(rate*(role === "whisper" ? .148 : .073));
  for (let i=0;i<data.length;i++) {
    data[i] *= level;
    if (i >= echo) data[i] += data[i-echo]*(role === "whisper" ? .29 : .095);
  }
  return data;
}
