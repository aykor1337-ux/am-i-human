import type Phaser from "phaser";
import {sceneOf,scenes,type House} from "./model.ts";
import { assetUrl } from "../assets.ts";

export function loadHouse(scene:Phaser.Scene){
  for(const name of new Set(scenes.flatMap(s=>[s.art,...s.spots.map(n=>n.actor).filter(Boolean)]))){
    if(name!=="azar"&&name!=="other")scene.load.image("house-"+name,assetUrl("house/"+name+".webp"));
  }
}

export function houseStage(scene:Phaser.Scene){
  const figures:Phaser.GameObjects.Image[]=[];
  let last=-1;
  const light=scene.add.image(0,0,"light").setTint(0xffd086).setDepth(1).setVisible(false);
  const fog=scene.add.image(0,885,"light").setTint(0xb4beff).setDepth(2).setDisplaySize(1450,214).setAlpha(.14);
  return (a:House|undefined,time:number,still:boolean,center:number)=>{
    if(last!==(a?.scene??-1)){
      last=a?.scene??-1;
      figures.splice(0).forEach(f=>f.destroy());
      if(a)for(const n of sceneOf(a).spots)if(n.actor){
        const f=(n.actor==="other" ? scene.add.image(n.x,872,"rest","idle").setFlipX(true).setTint(0xefe4ff)
          :scene.add.image(n.x,872,n.actor==="azar"?"azar":"house-"+n.actor)).setOrigin(.5,1).setDepth(-1);
        f.setScale((n.height??530)/f.height);
        figures.push(f);
      }
    }
    fog.visible=!!a;
    light.visible=!!a;
    if(!a)return;
    const pulse=still?0:Math.sin(time*.0016);
    fog.x=1000+(center-960)*.37+pulse*130;
    for(const f of figures){
      const floating=f.texture.key==="house-nimr";
      f.y=floating?710+pulse*16:872;
      f.scaleY=f.scaleX*(1+pulse*.005);
    }
    const target=sceneOf(a).spots.find(n=>n.board);
    if(!target){light.visible=false;return}
    const active=a.solved.includes(target.id);
    light.setPosition(target.x,target.y).setDisplaySize(active?780:360,active?720:460)
      .setAlpha((active?.42:.12)+pulse*.035).setTint(active?0xffdf94:0xc3acff);
  };
}
