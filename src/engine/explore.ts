import type { View } from "./camera.ts";

export class ExploreGesture {
  private press?: {id:number; x:number; y:number; view:View; dragged:boolean};

  begin(id:number,x:number,y:number,view:View) {
    this.press={id,x,y,view,dragged:false};
  }
  cancel() { this.press=undefined; }
  move(id:number,x:number,y:number) {
    const start=this.press;
    if (!start || id!==start.id) return;
    const dx=x-start.x;
    if (!start.dragged && Math.hypot(dx,y-start.y)<10) return;
    start.dragged=true;
    return start.view.x-dx/start.view.s;
  }
  end(id:number) {
    const start=this.press;
    if (!start || id!==start.id) return;
    this.cancel();
    if (start.dragged) return;
    return {x:start.view.x+start.x/start.view.s, y:start.view.y+start.y/start.view.s};
  }
}

// The miniature, like the painting, keeps its physical left-to-right axis in both languages.
export function panorama(view:View, width:number, actorX:number, worldWidth:number) {
  const percent=(x:number)=>Math.max(0,Math.min(100,x/worldWidth*100));
  const start=percent(view.x);
  return {start,span:percent(view.x+width/view.s)-start,actor:percent(actorX)};
}
