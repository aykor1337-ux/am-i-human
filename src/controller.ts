type Callbacks = {
  active(): boolean;
  action(): void;
  pause(): void;
  notes(): void;
  back(): void;
  gesture(): void;
  interrupt(): void;
};

// Keyboard, touch and controller produce one axis, independent of frame rate.
export class Controls {
  private held = new Set<string>();
  private touch = 0;
  private pointer?: number;
  private pad = 0;
  private padBlocked = false;
  private previous = new Set<number>();
  private callbacks: Callbacks;

  constructor(callbacks: Callbacks) {
    this.callbacks = callbacks;
    window.addEventListener("keyup", e => this.held.delete(e.code));
    window.addEventListener("blur", () => { this.clear(); callbacks.interrupt(); });
    const release = (e: PointerEvent) => {
      if (this.pointer === e.pointerId) { this.touch = 0; this.pointer = undefined; }
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("lostpointercapture", release);
    window.addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      callbacks.gesture();
      if (e.code === "Escape" && !e.repeat) return callbacks.back();
      if (!callbacks.active()) return;
      if (["ArrowRight", "ArrowLeft", "KeyA", "KeyD"].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) {
          if (!this.held.size) this.clear();
          this.held.add(e.code);
        }
      } else if (!e.repeat) {
        if (e.code === "KeyE") callbacks.action();
        if (e.code === "KeyJ") callbacks.notes();
        if (e.code === "KeyP") callbacks.pause();
      }
    });
    if (typeof navigator.getGamepads === "function") {
      window.addEventListener("gamepadconnected", this.connect);
      this.connect();
    }
  }
  clear() {
    this.held.clear();
    this.pointer = undefined;
    this.padBlocked = true;
    this.pad = this.touch = 0;
  }
  steer(n: number, pointer: number) {
    this.clear();
    this.pointer = pointer;
    this.touch = n;
  }
  axis() {
    const right = this.held.has("KeyD") || this.held.has("ArrowRight");
    const left = this.held.has("KeyA") || this.held.has("ArrowLeft");
    return this.touch || this.pad || Number(right) - Number(left);
  }
  private polling = false;
  private connect = () => {
    if (!this.polling) this.poll();
  };
  private poll = () => {
    let pad: Gamepad | undefined;
    try { pad = Array.from(navigator.getGamepads()).find(p => p?.connected) ?? undefined; }
    catch { this.pad = 0; this.polling = false; return; }
    this.polling = !!pad;
    if (pad) requestAnimationFrame(this.poll);
    if (!pad || document.hidden) { this.pad = 0; this.previous.clear(); return; }
    const now = new Set(pad.buttons.flatMap((b, i) => b.pressed ? [i] : []));
    const fresh = (id: number) => now.has(id) && !this.previous.has(id);
    const cb = this.callbacks;
    const x = pad.axes[0] || 0;
    const playing = cb.active();
    const axis = Math.sign(Number(now.has(15)) - Number(now.has(14)) || (Math.abs(x) > .32 ? x : 0));
    if (!axis) this.padBlocked = false;
    else if (!playing || this.held.size || this.touch) this.padBlocked = true;
    this.pad = playing && !this.padBlocked ? axis : 0;
    if ([...now].some(fresh)) cb.gesture();
    if (fresh(9)) cb.pause();
    else if (fresh(1)) cb.back();
    else if (playing) {
      if (fresh(0)) cb.action();
      else if (fresh(3)) cb.notes();
    } else {
      const items = Array.from(document.querySelectorAll<HTMLElement>("#ui button:enabled, #ui input:enabled, #ui summary"))
        .filter(el => el.offsetWidth && !el.closest("[inert]"));
      const defaultItem = items.find(el => el.matches(".main-button,[data-action=next],[data-action=try],[data-action=open],[data-action=aid]"))
        ?? items.find(el => el.matches("[data-action=back]:not(.round)")) ?? items[0];
      const selected = items.indexOf(document.activeElement as HTMLElement);
      const focused = items[selected];
      const delta = Number(fresh(13) || fresh(15)) - Number(fresh(12) || fresh(14));
      if (focused instanceof HTMLInputElement && focused.type === "range" && (fresh(14) || fresh(15))) {
        focused.stepUp(delta);
        focused.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (delta && items.length) {
        items[selected < 0 ? 0 : (selected + delta + items.length) % items.length].focus();
      } else if (fresh(0)) (focused ?? defaultItem)?.click();
    }
    this.previous = now;
  };
}
