export type Pose = "idle" | "blink" | "look" | "startle" | "reach";
export const stepLength = 154;

// Ease into each stride. Automatic walking slows before contact, while a
// released direction key has a short, bounded stopping distance.
export function walkSpeed(speed: number, direction: number, dt: number, gap?: number) {
  if (speed * direction < 0) speed = 0;
  const cruise = 365;
  const target = direction * (gap === undefined ? cruise : Math.min(cruise, Math.sqrt(Math.abs(gap) * 1360)));
  const next = target + (speed - target) * Math.exp(-dt * (direction ? 15 : 29));
  return !direction && Math.abs(next) < 9 ? 0 : next;
}

// Distance, not the render rate, advances the feet. Frame 2 is the passing
// pose, so a short tap can stop before the first audible heel strike.
export class Gait {
  private distance = 0;
  private direction = 0;

  advance(delta: number) {
    const direction = Math.sign(delta);
    if (this.direction !== direction) this.reset();
    this.direction = direction;
    const previous = Math.floor(this.distance / stepLength + .5);
    this.distance += Math.abs(delta);
    const contacts = Math.floor(this.distance / stepLength + .5);
    const frame = (Math.floor(this.distance * 4 / stepLength) + 2) % 8;
    const phase = this.distance / stepLength;
    // Lift the shoulders over the planted foot without lifting the sole.
    const lift = 4.5 * (1 + Math.cos(2 * Math.PI * phase)) / 2;
    return { frame, lift, foot: contacts === previous ? null : (frame === 0 ? 0 : 1) as 0 | 1 };
  }

  reset() {
    this.distance = 0;
    this.direction = 0;
  }
}

export function idlePose(elapsed: number, reduced: boolean): Pose {
  if (reduced) return "idle";
  const t = elapsed % 9100;
  if ((t >= 2150 && t < 2270) || (t >= 5760 && t < 5890)) return "blink";
  if (t >= 7050 && t < 8540) return "look";
  return "idle";
}

export function inspectPose(id: string, givingKit = false, progress = 1) {
  if (id === "stranger") {
    if (givingKit) return progress < .43 ? "carry" : "offer";
    return progress < .58 ? "listen" : "concern";
  }
  if (progress < .18) return "idle";
  return id === "clock" || id === "window" ? "look" : "reach";
}

// Keep both actors in frame even on tall phones. The centre of the shot
// sits between their faces, with room for the boots and the floor shadow.
export function conversationShot(x: number, target: number, w: number, h: number, zoom: number) {
  return {
    x: (x + target) / 2,
    y: 650,
    zoom: Math.max(zoom, Math.min(zoom * 1.78, w / 390, h / 510)),
  };
}
