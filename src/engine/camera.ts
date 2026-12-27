import { conversationShot } from "../motion.ts";
import type { Spot } from "../puzzle.ts";

export const world = {width:1920, height:1080};
export type View = {x:number; y:number; s:number};
const ease = (t:number) => t*t*(3-2*t);
const bound = (start:number, size:number, limit:number) =>
  size>=limit ? (limit-size)/2 : Math.min(limit-size, Math.max(0,start));

function centered(x:number,y:number,s:number,w:number,h:number): View {
  return {x:bound(x-w/(2*s),w/s,world.width), y:bound(y-h/(2*s),h/s,world.height), s};
}

// Interpolate the centre rather than the top-left so zoom never drifts.
function blend(a:View,b:View,t:number,w:number,h:number):View {
  if (t>=1) return b;
  const u=ease(t);
  const mid=(x:number,y:number,n:number)=>
    (x+n/(2*a.s))*(1-u)+(y+n/(2*b.s))*u;
  return centered(mid(a.x,b.x,w),mid(a.y,b.y,h),a.s+(b.s-a.s)*u,w,h);
}

export class CameraRig {
  private look = 0;
  private from?: View;
  private elapsed = 0;
  private reveal = false;
  private survey?: number;
  private base:View = {x:0,y:0,s:1};

  release(view:View, reveal:boolean) {
    this.survey=undefined;
    this.from=view;
    this.elapsed=0;
    this.reveal=reveal;
  }
  cancel() { this.from=undefined; this.reveal=false; this.survey=undefined; }
  pan(x:number) {
    this.cancel();
    this.survey=x;
  }
  get surveying() { return this.survey!==undefined; }
  get detached() { return this.surveying || this.from!==undefined; }
  interrupt(view:View,reduced=false) {
    if (reduced) this.cancel();
    else if (this.reveal || this.surveying) this.release(view,false);
  }

  follow(w:number,h:number,attic:boolean,target:number,dt:number,snap:boolean) {
    const ratio=w/h;
    const zoom=Math.max(Math.min(w/world.width,h/830),h/world.height) *
      (attic && ratio>1.18 ? Math.min(1.22,ratio*1.01) : ratio>=1.25 && ratio<1.97 ? 1.055 : 1);
    this.look=snap ? target : this.look+(target-this.look)*(1-Math.exp(-dt*6));
    if (Math.abs(this.look-target)<.1) this.look=target;
    this.base=centered(this.look,(world.height-h/zoom)*.64+h/(2*zoom),zoom,w,h);
    if (this.survey!==undefined) return {...this.base,x:bound(this.survey,w/zoom,world.width)};
    if (!this.from) return this.base;
    this.elapsed+=dt;
    if (this.reveal) {
      const focus=centered(1684,550,Math.max(zoom,Math.min(zoom*1.32,h/630)),w,h);
      if (this.elapsed<1.36) return blend(this.from,focus,this.elapsed/.72,w,h);
      this.from=focus;
      this.elapsed-=1.36;
      this.reveal=false;
    }
    const current=blend(this.from,this.base,this.elapsed/.47,w,h);
    if (current===this.base) this.cancel();
    return current;
  }

  beginFocus(view:View) { this.release(view,false); }

  inspect(spot:Spot, x:number, w:number,h:number, progress:number) {
    const focus=spot.id==="stranger" ? conversationShot(x,spot.x,w,h,this.base.s)
      : {x:spot.x,y:spot.y,zoom:this.base.s*1.84};
    return blend(this.from ?? this.base,centered(focus.x,focus.y,focus.zoom,w,h),progress,w,h);
  }
}
