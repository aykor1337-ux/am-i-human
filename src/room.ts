import {houseStage,loadHouse} from "./house/stage";
import {sceneOf} from "./house/model";
import { mountStage } from "./atticStage";
import Phaser from "phaser";
import { nearest, locations, type Spot } from "./puzzle";
import type { GameSave } from "./save";
import { chestState } from "./attic";
import { idlePose, inspectPose } from "./motion";
import { ExploreGesture } from "./engine/explore";
import { Locomotion } from "./engine/locomotion";
import { CameraRig, world, type View } from "./engine/camera";
import { assetUrl } from "./assets.ts";

type Hooks = {
  state(): GameSave;
  active(): boolean;
  direction(): number;
  reached(spot: Spot): void;
  onCommand(): void;
  onStop(): void;
  onStep(x: number, foot: 0 | 1): void;
  onInspect(): void;
  ready(): void;
  failed(): void;
  updateMap(): void;
  pins(left: number, top: number, scale: number, near?: Spot): void;
};

const {width,height} = world;
const floor = 868;
const focusTime = 560;
// Each cel has its own boot baseline and centre of mass in the source atlas.
const actions = { blink: [20, 202], look: [450, 658], startle: [880, 1083], reach: [1300, 1492] };
// Atlas crops and boot pivots in source pixels. Keep the standing foot
// anchored between the listening, carrying and offering drawings.
const encounter = {
  listen: [14, 206, 398], concern: [430, 613, 410],
  carry: [870, 1064, 399], offer: [1280, 1466, 492],
};
const hips = [263, 688, 1117, 1545, 261, 689, 1116, 1545];
// Near hand in each stride cel, relative to the hip and floor.
const hand = [[-48, -191], [4, -187], [14, -189], [76, -215],
  [77, -216], [62, -203], [31, -190], [-56, -201]];

// The painted background, feet and interaction markers share world coordinates.
export class Bedroom extends Phaser.Scene {
  private hooks: Hooks;
  private girl!: Phaser.GameObjects.Image;
  private satchel!: Phaser.GameObjects.Image;
  private shade!: Phaser.GameObjects.Image;
  private houseArt!:ReturnType<typeof houseStage>;
  private artKey="";
  private stageArt!: ReturnType<typeof mountStage>;
  private motor = new Locomotion();
  private rig = new CameraRig();
  private gesture = new ExploreGesture();
  private focusRoom?: GameSave;
  private focusTarget?: string;
  holdingShot = false;
  private glint!: Phaser.GameObjects.Image;
  private lantern!: Phaser.GameObjects.Image;
  private background!: Phaser.GameObjects.Image;
  private clockFace!: Phaser.GameObjects.Image;
  private moon!: Phaser.GameObjects.Image;
  private stranger!: Phaser.GameObjects.Image;
  private openChest!: Phaser.GameObjects.Image;
  private glass!: Phaser.GameObjects.Image;
  private upstairs?: boolean;
  private dust: Phaser.GameObjects.Image[] = [];
  private inspecting?: { spot: Spot; remaining: number; duration: number };
  private loaded = false;
  private failed = false;
  private previous?: Spot;
  private previousX?: number;
  private frames = 0;
  private sampleStart = 0;
  private sample = new URLSearchParams(location.search).has("perf");
  private view = { x: 0, y: 0, s: 0 };

  constructor(hooks: Hooks) {
    super("bedroom");
    this.hooks = hooks;
  }
  preload() {
    loadHouse(this);
    this.load.on("loaderror", () => { this.failed = true; });
    this.load.image("room", assetUrl("backgrounds/bedroom.webp"));
    this.load.image("portal-art",assetUrl("inspect/portal.webp"));
    this.load.image("attic", assetUrl("backgrounds/attic.webp"));
    this.load.image("azar", assetUrl("characters/azar.webp"));
    this.load.image("open-chest", assetUrl("inspect/open-chest.webp"));
    this.load.image("walk", assetUrl("characters/qamar-stride.webp"));
    this.load.image("actions", assetUrl("characters/qamar-actions.webp"));
    this.load.image("encounter", assetUrl("characters/qamar-aid.webp"));
    this.load.image("rest", assetUrl("characters/qamar-walk.webp"));
    this.load.svg("face", assetUrl("clock.svg"), { width: 208, height: 208 });
  }
  create() {
    if (this.failed) return this.hooks.failed();
    this.background = this.add.image(0, 0, "room").setOrigin(0).setDisplaySize(width, height);
    // Registered over the painted trunk, behind the actors and the lamp wash.
    this.openChest = this.add.image(1337, 784, "open-chest").setOrigin(.5, 1)
      .setDisplaySize(336, 286).setTint(0xc5c2e5);
    this.clockFace = this.add.image(1415, 268, "face").setDisplaySize(98, 98);
    // A single small soft texture powers all light washes, particles and haze.
    const light = this.textures.createCanvas("light", 128, 128)!;
    const c = light.context;
    const wash = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    wash.addColorStop(0, "#fff");
    wash.addColorStop(0.45, "#ffffff60");
    wash.addColorStop(1, "#ffffff00");
    c.fillStyle = wash;
    c.fillRect(0, 0, 128, 128);
    light.refresh();
    this.stageArt = mountStage(this);
    this.houseArt=houseStage(this);
    this.background.setDepth(-5);
    this.lantern = this.add.image(492, 535, "light").setDisplaySize(355, 354).setTint(0xffb060).setAlpha(.18);
    this.moon = this.add.image(1036, 266, "light").setDisplaySize(500, 584).setAlpha(.12).setTint(0xd6cbff);
    this.glass = this.add.image(1690, 532, "light").setDisplaySize(234, 514).setTint(0x7fbaff);
    this.stranger = this.add.image(968, 832, "azar").setOrigin(.5, 1).setDisplaySize(386, 386);
    this.glint = this.add.image(0, 0, "light").setTint(0xffb96c).setDisplaySize(198,170).setAlpha(.32);
    this.shade = this.add.image(0, floor-3, "light").setTint(0x080512).setAlpha(.78);
    this.textures.get("rest").add("idle", 0, 0, 54, 360, 789);
    for (const [name, [x]] of Object.entries(actions)) {
      this.textures.get("actions").add(name, 0, x, 54, 430, 789);
    }
    for (const [name, [x,,w]] of Object.entries(encounter)) {
      this.textures.get("encounter").add(name, 0, x, 39, w, 825);
    }
    hips.forEach((x, i) => {
      this.textures.get("walk").add(String(i), 0, x - 172, i < 4 ? 0 : 443, 331, 443);
    });
    this.girl = this.add.image(0, floor, "rest", "idle");
    // Isolate the handle and leather from the carrying pose for the eight walking frames.
    const bag = this.textures.createCanvas("satchel", 135, 150)!;
    const paint = bag.context;
    paint.clip(new Path2D("M19 56 Q20 48 43 46 L53 28 69 22 94 25 105 49 Q128 50 126 70 L124 97 119 108 116 130 Q113 146 65 136 L28 134 Q16 132 20 93Z"));
    paint.drawImage(this.textures.get("encounter").getSourceImage() as HTMLImageElement, -990, -452);
    bag.refresh();
    this.satchel = this.add.image(0, floor, "satchel").setOrigin(.58,.2).setScale(.51).setVisible(false);
    for (let i = 0; i < 32; i++) {
      const dot = this.add.image(0, 0, "light").setDisplaySize(3 + i % 6, 3 + i % 6).setAlpha(.4);
      this.dust.push(dot);
    }
    this.bindWorldInput();
    this.loaded = true;
    this.scale.on("resize", () => { this.gesture.cancel(); this.rig.cancel(); this.place(true); });
    this.place(true);
    this.hooks.ready();
  }
  private bindWorldInput() {
    const canvas=this.game.canvas;
    const listeners=new AbortController();
    const options={signal:listeners.signal};
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>listeners.abort());
    canvas.addEventListener("pointerdown",e=>{
      if (!e.isPrimary || e.button!==0 || !this.hooks.active() || this.inspecting) return;
      this.gesture.begin(e.pointerId,e.offsetX,e.offsetY,this.view);
      if (!this.upstairs) return select(e);
      canvas.setPointerCapture(e.pointerId);
    },options);
    canvas.addEventListener("pointermove",e=>{
      if (!this.hooks.active() || this.inspecting) return;
      const x=this.gesture.move(e.pointerId,e.offsetX,e.offsetY);
      if (x===undefined || !this.upstairs) return;
      if (!this.rig.surveying) {
        this.hooks.onCommand();
        this.motor.stop();
        this.hooks.onStop();
      }
      this.rig.pan(x);
    },options);
    const select=(e:PointerEvent)=>{
      const point=this.gesture.end(e.pointerId);
      if (!point || !this.hooks.active() || this.inspecting) return;
      const spot=locations(this.hooks.state()).find(o=>Math.abs(o.x-point.x)<o.w/2 && Math.abs(o.y-point.y)<o.h/2);
      this.go(spot ?? point.x);
    };
    canvas.addEventListener("pointerup",select,options);
    canvas.addEventListener("pointercancel",()=>this.gesture.cancel(),options);
    canvas.addEventListener("lostpointercapture",()=>this.gesture.cancel(),options);
  }
  get frameBounds() { return {view:this.view,width:this.scale.width}; }
  get lookingAway() { return this.rig.detached; }
  recenter() {
    this.rig.interrupt(this.view,this.hooks.state().reducedMotion);
  }
  go(to: number | Spot) {
    if (!this.hooks.active() || this.inspecting) return;
    this.recenter();
    this.hooks.onCommand();
    this.motor.go(this.hooks.state(),to);
  }
  private examine(spot: Spot) {
    if (!this.hooks.active() || this.inspecting) return;
    this.stop();
    const save = this.hooks.state();
    if (spot.id === "attic-door") save.facing = 1;
    else if (Math.abs(spot.x - save.x) > 10) save.facing = save.x < spot.x ? 1 : -1;
    if (save.reducedMotion) return this.hooks.reached(spot);
    const duration = spot.id === "stranger" ? (save.attic.stage === "aid" ? 940 : 740) : focusTime;
    this.rig.beginFocus(this.view);
    this.inspecting = { spot, duration, remaining: duration };
    this.hooks.onInspect();
  }
  stop() {
    this.gesture.cancel();
    this.inspecting = undefined;
    this.motor.stop();
  }
  resetView() {
    const save=this.hooks.state();
    if (this.holdingShot && save===this.focusRoom && save.upstairs && !save.reducedMotion) {
      this.rig.release(this.view,this.focusTarget==="stranger" && save.attic.stage==="mirror" && this.revealOnReturn);
    } else this.rig.cancel();
    this.focusRoom=undefined;
    this.holdingShot = false;
    this.stop();
    if (this.loaded) this.place(true);
  }
  private revealOnReturn=false;
  private applyView(view:View,snap=false) {
    const {x,y,s}=view;
    const {width:w,height:h}=this.scale;
    const save=this.hooks.state();
    const near=this.lookingAway ? undefined : nearest(save.x,locations(save));
    this.stageArt(save,x+w/(2*s),y,this.time.now);
    this.houseArt(save.house,this.time.now,save.reducedMotion,x+w/(2*s));
    this.game.canvas.classList.toggle("surveying",this.rig.surveying);
    if (snap || x!==this.view.x || y!==this.view.y || s!==this.view.s || near!==this.previous) {
      this.cameras.main.setZoom(s).centerOn(x+w/(2*s),y+h/(2*s));
      this.hooks.pins(-x*s,-y*s,s,near);
      this.previousX=undefined;
      this.view=view;
      this.previous=near;
    }
    if (save.upstairs && this.previousX!==save.x) {
      this.previousX=save.x;
      this.hooks.updateMap();
    }
    this.pose();
  }
  private place(snap = false, dt = 0) {
    const save = this.hooks.state();
    const { width: w, height: h } = this.scale;
    if (!w || !h) return;
    const artKey=save.house?"house-"+sceneOf(save.house).art:save.upstairs?"attic":"room";
    if (this.artKey!==artKey) {
      this.artKey=artKey;
      this.upstairs = save.upstairs;
      this.background.setTexture(artKey).setDisplaySize(width,save.house?976:height);
      this.lantern.visible=this.moon.visible=!save.house;
      this.clockFace.visible = !save.upstairs;
      this.stranger.visible = save.upstairs && !save.house;
      this.lantern.setPosition(save.upstairs ? 455 : 492, save.upstairs ? 474 : 535);
      this.moon.setPosition(save.upstairs ? 973 : 1036, save.upstairs ? 338 : 266);
      if (!save.reducedMotion) this.cameras.main.fadeIn(520, 8, 5, 17);
    }
    this.glass.visible = !save.house && save.upstairs && ["mirror", "glass", "done"].includes(save.attic.stage);
    this.openChest.visible = !save.house && save.upstairs && chestState(save.attic) !== "locked";
    const help = save.attic.stage === "aid";
    this.glint.visible = !save.house && save.upstairs && (help || save.attic.stage === "kit" ||
      (save.attic.stage === "search" && save.attic.aligned));
    if (this.glint.visible) this.glint.setPosition(help ? 906 : 1338, help ? 624 : 612);
    const target=save.x+(save.reducedMotion ? 0 : this.motor.ahead);
    this.applyView(this.rig.follow(w,h,save.upstairs,target,dt,snap || save.reducedMotion),snap);
  }
  private pose() {
    const { x, facing, reducedMotion, attic, upstairs } = this.hooks.state();
    const walk = this.motor.speed !== 0 && !this.motor.pivotTime;
    // Weight settles on the planted boot before a change of direction.
    const dip = this.motor.pivotTime ? Math.sin(Math.PI*this.motor.pivotTime/120) : this.motor.plant/120;
    const lean = this.inspecting ? Math.sin(Math.PI*this.inspecting.remaining/this.inspecting.duration) : 0;
    this.girl.setAngle(!upstairs || reducedMotion ? 0 : facing*(lean*2.2+this.motor.speed*facing*.003-dip*1.4));
    if (upstairs) {
      const cold = Math.min(1,Math.abs(x-950)/500);
      this.girl.setTint(Phaser.Display.Color.GetColor(255,Math.round(255-cold*16),Math.round(255-cold*(x<820?40:5))));
    } else this.girl.clearTint();
    // The lamp casts a short, soft shadow away from the supporting foot.
    const offset = Phaser.Math.Clamp((x-this.lantern.x)*.045,-38,38);
    this.shade.setPosition(x + offset, floor - 3)
      .setDisplaySize((walk ? 295-this.motor.lift*12 : 192) + 2*Math.abs(offset), 47);
    const carrying = attic.stage === "aid";
    this.satchel.visible = carrying && walk;
    if (this.satchel.visible) {
      const [dx, dy] = hand[this.motor.frame];
      this.satchel.setPosition(x + facing*dx*.956, floor + dy*.956 - this.motor.lift*.46)
        .setAngle(reducedMotion ? 0 : facing*dx*.14);
    }
    const progress = this.inspecting ? 1-this.inspecting.remaining/this.inspecting.duration : 0;
    const id = this.inspecting?.spot.id;
    const pose = walk ? "walk" : this.motor.pivotTime ? carrying ? "carry" : "blink" :
      carrying && id !== "stranger" ? "carry" :
      id==="mirror" && progress<.57 ? "startle" :
      id==="chest" && progress<.42 ? "concern" :
      id==="poem" && progress<.38 ? "listen" :
      id ? inspectPose(id,carrying,progress) : idlePose(this.motor.stillTime,reducedMotion);
    if (pose === "carry" || pose === "offer" || pose === "listen" || pose === "concern") {
      const [left, ankle, w] = encounter[pose];
      const pivot = (ankle - left) / w;
      const breathing = reducedMotion ? 0 : .003 * Math.sin(this.motor.stillTime * .002);
      if (this.girl.texture.key !== "encounter" || this.girl.frame.name !== pose) this.girl.setTexture("encounter", pose);
      this.girl.setOrigin(facing === 1 ? pivot : 1-pivot, 811 / 825)
        .setFlipX(facing === -1).setPosition(x, floor).setScale(.51, .51 + breathing - dip*.008);
      return;
    }
    const atlas = walk ? "walk" : pose === "idle" ? "rest" : "actions";
    const frame = walk ? String(this.motor.frame) : pose;
    if (this.girl.texture.key !== atlas || this.girl.frame.name !== frame) this.girl.setTexture(atlas, frame);
    const pivot = pose === "walk" ? 172 / 331 : pose === "idle" ? .56 : (actions[pose][1] - actions[pose][0]) / 430;
    const base = walk ? (this.motor.frame < 4 ? 438 : 436) / 443 : 783 / 789;
    const breathing = reducedMotion || walk ? 0 : Math.sin(this.motor.stillTime * .00185) * .006;
    const scale = walk ? .956 : .53;
    const rise = reducedMotion ? 0 : this.motor.lift / 408;
    this.girl.setOrigin(facing === 1 ? pivot : 1 - pivot, base)
      .setFlipX(facing === -1).setPosition(x, floor).setScale(scale, scale * (1 + breathing + rise - dip*.016));
  }
  update(time: number, elapsed: number) {
    if (!this.loaded || !this.hooks.active() || document.hidden) {
      this.sampleStart = this.frames = 0;
      return;
    }
    // Optional, one five-second sample of active play. No data leaves the browser.
    if (this.sample) {
      if (!this.sampleStart) this.sampleStart = performance.now();
      else this.frames++;
      const duration = performance.now() - this.sampleStart;
      if (duration >= 5000) {
        console.info(`Room ${this.scale.width}x${this.scale.height}: ${this.frames} frames / ${duration.toFixed(0)} ms, ${(this.frames * 1000 / duration).toFixed(1)} FPS`);
        this.sample = false;
      }
    }
    const save = this.hooks.state();
    const dt = Math.min(.1, elapsed / 1000);
    const direction = this.hooks.direction();
    if (this.inspecting) {
      this.inspecting.remaining = Math.max(0,this.inspecting.remaining-dt*1000);
      const progress = 1-this.inspecting.remaining/this.inspecting.duration;
      const {spot}=this.inspecting;
      this.applyView(this.rig.inspect(spot,save.x,this.scale.width,this.scale.height,progress));
      if (progress===1) {
        this.inspecting=undefined;
        this.holdingShot=save.upstairs;
        this.focusRoom=save;
        this.focusTarget=spot.id;
        this.revealOnReturn=save.attic.stage==="aid";
        this.hooks.reached(spot);
      }
      return;
    }
    if (direction) { this.gesture.cancel(); this.recenter(); }
    const arrival=this.motor.advance(save,direction,elapsed,this.hooks.onStep);
    this.place(false,dt);
    if (arrival?.stopped) this.hooks.onStop();
    if (arrival?.spot) this.examine(arrival.spot);
    if (this.stranger.visible) {
      this.stranger.displayHeight = save.reducedMotion ? 386 : 386 + 2 * Math.sin(time * .0023);
      this.glass.alpha = save.reducedMotion ? .38 : .42 + .18 * Math.sin(time * .003);
    }
    if (save.reducedMotion) {
      this.lantern.alpha = .15;
      this.dust.forEach(dot => dot.setVisible(false));
      return;
    }
    this.lantern.alpha = .16 + Math.sin(time * .005) * .025 + Math.sin(time * .013) * .009;
    this.dust.forEach((d, i) => {
      const t = time * .00043 + i * 2.4;
      d.visible = true;
      d.x = 320 + i * 41 + Math.cos(t) * 46 + this.view.x * .045;
      d.y = 802 - ((time * .009 * (1 + i % 3 * .35) + i * 211) % 707);
      d.alpha = .31 + .26 * Math.sin(t * 1.2);
    });
  }
}

export function mountRoom(parent: HTMLElement, hooks: Hooks) {
  const scene = new Bedroom(hooks);
  const game = new Phaser.Game({
    parent, type: Phaser.AUTO, backgroundColor: "#0c0914",
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    banner: false, audio: { noAudio: true }, input: { keyboard: false },
    scene: [scene],
  });
  return { game, scene };
}
