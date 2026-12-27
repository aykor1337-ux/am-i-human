const paths = {
  stairs: '<path d="M2 19h5v-5h5V9h5V4h5M5 5v5m0 0L2 7m3 3 3-3"/>',
  figure: '<circle cx="12" cy="7" r="4"/><path d="M3 21q0-8 9-8t9 8Z"/>',
  chest: '<path d="M3 20V9q0-5 5-5h8q5 0 5 5v11ZM3 11h18M7 4v16m10-16v16m-5-9v3"/>',
  mirror: '<path d="M5 20V9q0-4 7-7 7 3 7 7v11ZM3 22h18M9 13l5-5m-3 8 4-4"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  full: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  settings: '<path d="m10 2-.6 2.8L7 6.2 4.2 5.4 2 9l2.3 2v2L2 15l2.2 3.6 2.8-.8 2.4 1.4L10 22h4l.6-2.8 2.4-1.4 2.8.8L22 15l-2.3-2v-2L22 9l-2.2-3.6-2.8.8-2.4-1.4L14 2z"/><circle cx="12" cy="12" r="3.6"/>',
  book: '<path d="M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14M6 9l2 0m8 0h2M6 12l2 0m8 0h2"/>',
  pad: '<path d="M6 6q-3 0-4 9t6 1h8q7 8 6-1T18 6ZM6 11h4m-2-2v4m8-1h.2m2-2h.2"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 0c1.7 9.5 2.5 10.3 12 12-9.5 1.7-10.3 2.5-12 12C10.3 14.5 9.5 13.7 0 12 9.5 10.3 10.3 9.5 12 0Z"/>',
  left: '<path d="m15 4-8 8 8 8"/>', right: '<path d="m9 4 8 8-8 8"/>',
  up: '<path d="m5 15 7-7 7 7"/>', down: '<path d="m5 9 7 7 7-7"/>',
  moon: '<path d="M18 18A10 10 0 0 1 7 3a10 10 0 1 0 11 15Z"/><path d="m15 3 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill="currentColor" stroke="none"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  hint: '<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Zm1 4h4"/>',
  eye: '<path d="M2 12q10-14 20 0-10 14-20 0Z"/><circle cx="12" cy="12" r="3"/>',
  key: '<circle cx="7" cy="7" r="4.5"/><path d="m10 10 11 11m-6-6 3-3m0 6 3-3"/>',
  flower: '<path d="M12 8C4-3 1 10 8 12c-11 6 2 12 4 4 5 10 13-2 4-4 10-6-2-13-4-4Z"/><circle cx="12" cy="12" r="2"/>',
};
export type Icon = keyof typeof paths;
export const icon = (name: Icon) => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
export const sigil = `<svg class="sigil" viewBox="0 0 290 70" fill="none" aria-hidden="true" stroke="currentColor">
  <path d="M1 41h94l21-5m-87 9h55l13-4m192 0h-94l-21-5m87 9h-55l-13-4M113 41l32-31 32 31-32 22Z" stroke-width=".7"/>
  <circle cx="145" cy="36" r="24" stroke-dasharray="1 4"/>
  <path d="M151 18a17 17 0 1 0 10 24 16 16 0 0 1-10-24Z" fill="currentColor" stroke="none"/>
  <path d="m151 24 1.8 7 6.2 1.6-6.2 1.6-1.8 7-1.8-7-6.2-1.6 6.2-1.6Z M101 41l5-3 5 3-5 3Zm78 0 5-3 5 3-5 3ZM145 1l2 4-2 3-2-3Z" fill="currentColor" stroke="none"/>
</svg>`;
