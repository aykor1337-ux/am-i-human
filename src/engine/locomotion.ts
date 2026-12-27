import { Gait, walkSpeed } from "../motion.ts";
import { approachX, clampX, type Spot } from "../puzzle.ts";
import type { GameSave } from "../save.ts";

type Actor = Pick<GameSave, "x" | "facing" | "upstairs" | "reducedMotion">;
const hz = 120;
const dt = 1 / hz;

// The input source (pointer, pad, keyboard) never advances the simulation.
// Accumulate fractional ticks across frames. Discard long background stalls.
export class Locomotion {
  private ticks = 0;
  private gait = new Gait();
  private destination?: { x: number; spot?: Spot };
  private moving = false;
  speed = 0;
  lift = 0;
  frame = 0;
  pivotTime = 0;
  plant = 0;
  stillTime = 0;

  go(actor: Actor, target: number | Spot) {
    this.destination = typeof target === "number" ? { x: clampX(target) }
      : { x: approachX(actor.x,target), spot: target };
  }

  get ahead() {
    const lead = this.speed * .12;
    return this.destination ? Math.sign(lead)*Math.min(Math.abs(lead),this.remaining) : lead;
  }
  private remaining = 0;

  stop() {
    this.destination = undefined;
    this.speed = this.lift = this.ticks = this.pivotTime = this.plant = 0;
    this.moving = false;
    this.frame = this.remaining = this.stillTime = 0;
    this.gait.reset();
  }

  advance(actor: Actor, axis: number, elapsed: number, onStep: (x:number, foot:0|1)=>void) {
    if (axis) this.destination = undefined;
    this.ticks += Math.min(100, Math.max(0,elapsed)) * hz / 1000;
    const steps = Math.floor(this.ticks + 1e-8);
    this.ticks -= steps;
    for (let i=0;i<steps;i++) {
      const gap = this.destination ? this.destination.x - actor.x : 0;
      const wanted = axis || Math.sign(gap);
      this.plant = Math.max(0,this.plant-dt*1000);
      if (actor.upstairs && !actor.reducedMotion && wanted && !this.pivotTime &&
          actor.facing!==wanted && Math.abs(this.speed)>95) this.pivotTime=120;
      if (this.pivotTime) {
        this.pivotTime = Math.max(0,this.pivotTime-dt*1000);
        this.speed = this.lift = 0;
        if (wanted && this.pivotTime<60) actor.facing=wanted<0?-1:1;
        continue;
      }
      this.speed = walkSpeed(this.speed,wanted,dt,this.destination ? gap : undefined);
      if (wanted) actor.facing=wanted<0?-1:1;
      const before = actor.x;
      const reached = this.destination && Math.abs(gap)<=Math.max(1,Math.abs(this.speed*dt));
      actor.x = reached ? this.destination!.x : clampX(actor.x+this.speed*dt);
      this.remaining = this.destination ? Math.abs(this.destination.x-actor.x) : 0;
      const delta = actor.x-before;
      this.stillTime = delta ? 0 : this.stillTime+dt*1000;
      if (delta) {
        this.plant = 0;
        this.moving = true;
        const {frame,lift,foot} = this.gait.advance(delta);
        this.frame=frame;
        this.lift=lift;
        if (foot!==null) onStep(actor.x,foot);
      }
      if (reached || (!delta && (this.moving || this.speed))) {
        const spot = reached ? this.destination?.spot : undefined;
        const stopped=this.moving;
        this.stop();
        if (stopped && actor.upstairs && !actor.reducedMotion) this.plant=120;
        return {spot,stopped};
      }
    }
  }
}
