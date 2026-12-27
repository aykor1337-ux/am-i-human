import Phaser from "phaser";
import type { GameSave } from "./save";

// The playable plane stays registered to the painting. Hanging wisteria
// crosses the top of the shot at a nearer depth than the rafters.
function canopy(scene: Phaser.Scene) {
  const texture=scene.textures.createCanvas("eaves",2048,230)!;
  const c=texture.context;
  let seed=9;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for (const anchor of [50,230,610,1470,1820,2015]) {
    for (let branch=0;branch<6;branch++) {
      const x=anchor+rand()*190-95, h=40+rand()*170;
      c.strokeStyle="#120e20"; c.lineWidth=2;
      c.beginPath(); c.moveTo(anchor,0); c.quadraticCurveTo(x-20,0,x,h); c.stroke();
      for(let y=3;y<h;y+=7) {
        const side=rand()<.5?1:-1, size=4+rand()*11;
        c.save(); c.translate(x+(1-y/h)*(anchor-x),y); c.rotate(side*(.2+rand()));
        c.beginPath(); c.moveTo(0,0); c.bezierCurveTo(-size,3,-size*.25,size,0,size*1.7);
        c.quadraticCurveTo(size,5,0,0);
        c.fillStyle=rand()>.25?"#100d1c":"#22172b"; c.fill();
        c.strokeStyle="#544364"; c.lineWidth=.6; c.stroke(); c.restore();
      }
    }
  }
  texture.refresh();
  return scene.add.image(960,0,"eaves").setOrigin(.5,0).setDepth(8);
}

// Sample just the corridor from the established portal painting. Clip to
// the arched silver opening; leave the original frame and floor intact.
function corridor(scene: Phaser.Scene) {
  const tex=scene.textures.createCanvas("passage",144,395)!;
  const ctx=tex.context;
  ctx.clip(new Path2D("M72 0Q81 36 117 51Q142 64 136 121L136 332Q137 393 72 393Q6 393 8 328L8 116Q3 63 30 51Q62 35 72 0"));
  ctx.drawImage(scene.textures.get("portal-art").getSourceImage() as HTMLImageElement,765,170,305,573,0,0,144,395);
  tex.refresh();
  return scene.add.image(1697,532,"passage").setDisplaySize(136,394);
}

export function mountStage(scene: Phaser.Scene) {
  const passage=corridor(scene);
  const spill=scene.add.image(1660,852,"light").setDisplaySize(510,165).setTint(0x7eacff);
  const foreground=canopy(scene);
  const beam=scene.textures.createCanvas("shaft",740,910)!;
  const ctx=beam.context;
  const gradient=ctx.createLinearGradient(0,0,0,910);
  gradient.addColorStop(0,"#cadcff65"); gradient.addColorStop(.82,"#a1b9ff14"); gradient.addColorStop(1,"#cadcff00");
  ctx.fillStyle=gradient;
  for (const [x,w] of [[366,68],[449,17],[500,53]]) {
    ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+w,0);ctx.lineTo(x+w*3-208,910);ctx.lineTo(x-323,910);ctx.fill();
  }
  beam.refresh();
  const shaft=scene.add.image(960,444,"shaft").setDepth(5).setBlendMode(Phaser.BlendModes.ADD);
  let opened=false;
  return (save:GameSave, center:number, top:number, time:number)=>{
    const {attic,reducedMotion}=save;
    const upstairs=save.upstairs&&!save.house;
    const active=upstairs && ["mirror","glass","done"].includes(attic.stage);
    const drift=reducedMotion?0:Math.sin(time*.00081);
    foreground.visible=shaft.visible=upstairs;
    if (upstairs) {
      foreground.setPosition(960+(reducedMotion?0:(960-center)*.23),top-48);
      shaft.setPosition(960+drift*6,444).setAlpha((active ? .18 : .4)+drift*.045);
    }
    passage.visible=spill.visible=active;
    if (active && !opened && !reducedMotion) {
      passage.alpha=0;
      scene.tweens.add({ targets:passage, alpha:1, duration:1150,ease:"Sine.easeInOut" });
    }
    if (active && reducedMotion) passage.alpha=1;
    spill.alpha=passage.alpha*(.48+.08*drift);
    opened=active;
  };
}
