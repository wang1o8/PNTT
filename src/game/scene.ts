import Phaser from 'phaser'
import {Area} from '../Area'
import {Character} from '../Character'
import {w,ui,maxHP,notify,save} from '../core/state'
import {aim,Combat,move} from './combat'
import {FieldInput} from './input'
import {Figure,label,burst} from './art'
import {chime,sound} from './audio'
export class Field extends Phaser.Scene{
preload(){
for(const a of Object.values(Area))this.load.image(a.image,a.image+'.png')
this.load.image('actors','sprites.png');this.load.image('props','props.png')
}
rev=-1
fight!:Combat
controls!:FieldInput
npc?:Figure
items:{x:number,y:number,name:string,action:string,obj:Phaser.GameObjects.Container}[]=[]
async create(){
for(const key of ['actors','props']){
const tex=this.textures.get(key),n=key==='actors'?4:3
const xs=n===4?[0,310,615,927,1254]:[0,418,836,1254]
const ys=n===4?[0,311,634,942,1254]:xs
for(let y=0;y<n;y++)for(let x=0;x<n;x++)tex.add(y*n+x,0,xs[x],ys[y],xs[x+1]-xs[x],ys[y+1]-ys[y])
}
if(typeof document!=='undefined'&&document.fonts){
await Promise.allSettled([
document.fonts.load('400 18px "Noto Serif"'),
document.fonts.load('700 18px "Noto Serif"'),
document.fonts.load('italic 400 32px "Noto Serif"'),
])
await document.fonts.ready
}
this.controls=new FieldInput(this)
ui.ready=true
}
spot(x:number,y:number,name:string,action:string,icon:number){
const children:Phaser.GameObjects.GameObject[]=[]
if(icon>=0)children.push(this.add.image(0,-40,'props',icon).setDisplaySize(96,96))
children.push(label(this,0,-111,name,'#ffe7a6',19))
this.items.push({x,y,name,action,obj:this.add.container(x,y,children).setDepth(y+2)})
}
setup(){
this.rev=ui.nonce
this.controls.reset()
this.tweens.killAll();this.children.removeAll(true);this.items=[];this.npc=undefined
const a=Area[w.area]
this.add.image(640,360,a.image).setDisplaySize(1280,720)
const h=new Figure(this,a.x,a.y,0,96)
const squad=w.team.filter(id=>w.worker!==id).map((id,i)=>new Figure(this,h.x-74-i*36,h.y+64+i*36,Character[id].row,82,Character[id].tint))
this.fight=new Combat(this,h,squad)
ui.hp=maxHP();ui.mp=100;ui.boss=0;ui.cd=[0,0,0,0];ui.near='';ui.interact='';ui.cast=-1
if(w.area==='Town'){
if(!w.team.includes('Dao')){this.npc=new Figure(this,670,357,1,98);this.spot(670,357,'Đào Chi · Dược sư','dao',-1)}
this.spot(945,413,'Đại bản đồ','map',1);this.spot(320,378,'Chiêu mộ','gacha',6)
}else if(w.area==='Home')this.spot(685,408,'Lò luyện đan','brew',0)
else if(!w.herbs)this.spot(382,276,'Linh thảo','pick',2)
for(let i=0;i<18;i++){
const l=this.add.ellipse(Math.random()*1280,Math.random()*620,10,4,w.area==='Home'?0xffb1c0:0xfdf9a1,.7).setDepth(690)
this.tweens.add({targets:l,x:l.x+120,y:l.y+165,angle:310,duration:3200+i*226,alpha:0,repeat:-1})
}
}
update(_time:number,delta:number){
if(!ui.started)return
if(this.rev!==ui.nonce)this.setup()
if(ui.screen||document.hidden){this.controls.reset();this.tweens.pauseAll();return}
this.tweens.resumeAll()
const dt=Math.min(delta/1000,.045),f=this.fight,h=f.hero
const {x,y}=this.controls.axis()
const p=this.input.activePointer
const target={x:p.x,y:p.y+30}
const enemy=f.nearest(h)
const auto=w.farm&&w.win&&w.area==='Forest'&&enemy
if(x||y)move(h,Math.atan2(y,x),Character.Van.speed*dt)
else if(auto&&Phaser.Math.Distance.BetweenPoints(auto,h)>300)move(h,aim(h,auto),dt*160)
if(this.controls.attackHeld())f.strike(target)
else if(auto)f.strike(auto)
;(['Q','E','R','SPACE'] as const).forEach((key,i)=>{
const manual=this.controls.justPressed(key)||ui.cast===i
if(manual||(auto&&i<3&&ui.cd[i]<=0&&ui.mp>40))f.cast(i,i===3&&(x||y)?{x:h.x+x,y:h.y+y}:manual&&ui.cast!==i?target:enemy||target)
})
ui.cast=-1
f.step(dt);h.draw(f.time,Boolean(x||y||f.dash),dt)
this.npc?.draw(f.time,false,dt)
const nearby=this.items.find(i=>i.obj.active&&Math.hypot(h.x-i.x,h.y-i.y)<128)
ui.near=nearby?.name||''
if(nearby&&(this.controls.justPressed('F')||ui.interact)){
if(nearby.action==='pick'){w.grass+=2;w.flower++;w.herbs++;burst(this,h.x,h.y-30,0x77ffbb);nearby.obj.destroy();chime();notify('+2 Linh thảo · +1 Vân hoa');void save()}
else{ui.screen=nearby.action;sound()}
}
ui.interact=''
}
}
export function mountGame(){
return new Phaser.Game({type:Phaser.CANVAS,parent:'field',width:1280,height:720,backgroundColor:'#102827',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:Field,disableContextMenu:true,banner:false})
}
