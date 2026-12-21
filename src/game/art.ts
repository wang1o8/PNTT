import Phaser from 'phaser'
import {ui} from '../core/state'
export class Figure{
body:Phaser.GameObjects.Image
shade:Phaser.GameObjects.Ellipse
attack=0
inv=0
face=1
constructor(public scene:Phaser.Scene,public x:number,public y:number,public row:number,public size:number,public tint=0xffffff){
this.body=scene.add.image(x,y,'actors',row*4).setOrigin(.5,.92).setDisplaySize(size,size)
this.shade=scene.add.ellipse(x,y,size*.59,size*.16,0x122322,.32)
this.draw(0,false,0)
}
draw(time:number,moving:boolean,dt:number){
this.attack=Math.max(0,this.attack-dt);this.inv=Math.max(0,this.inv-dt)
const f=this.row===3?Math.floor(time*9)%4:this.attack>0?3:moving?1+Math.floor(time*10)%2:0
this.body.setFrame(this.row*4+f).setPosition(this.x,this.y+(this.row===3?-19:0)+Math.sin(time*(moving?16:3))*2).setFlipX(this.face<0).setDepth(this.y).setTint(this.tint).setAlpha(this.inv>0?.55:1)
this.shade.setPosition(this.x,this.y).setDepth(this.y-1)
}
remove(){this.body.destroy();this.shade.destroy()}
}
export function burst(s:Phaser.Scene,x:number,y:number,c:number,n=10){
for(let i=0;i<(ui.reduced?2:n);i++){
const a=Math.random()*6.28,r=18+Math.random()*46
const p=s.add.ellipse(x,y,3,11,c).setRotation(a+1.57).setDepth(810)
s.tweens.add({targets:p,x:x+Math.cos(a)*r,y:y+Math.sin(a)*r,alpha:0,scale:.15,duration:200+Math.random()*210,onComplete:()=>p.destroy()})
}}
export function label(s:Phaser.Scene,x:number,y:number,t:string,color='#fff8c3',size=18){
return s.add.text(x,y,t,{fontFamily:'"Noto Serif", Cambria, "Times New Roman", serif',fontSize:size+'px',fontStyle:'bold',color,stroke:'#102327',strokeThickness:4}).setOrigin(.5).setDepth(840)
}
export function float(s:Phaser.Scene,x:number,y:number,t:string,color?:string){
const b=label(s,x,y,t,color,24)
s.tweens.add({targets:b,y:y-45,alpha:0,duration:730,onComplete:()=>b.destroy()})
}
export function slash(s:Phaser.Scene,x:number,y:number,a:number,c:number,r=100){
const g=s.add.graphics().setDepth(802).setPosition(x,y).setRotation(a)
for(const [width,color,alpha] of [[18,c,.2],[8,c,.88],[3,0xffffff,1]])g.lineStyle(width,color,alpha).beginPath().arc(0,0,r,-1.05,1.05).strokePath()
s.tweens.add({targets:g,alpha:0,scale:1.3,rotation:a+.45,duration:255,onComplete:()=>g.destroy()})
}
export function bolt(s:Phaser.Scene,x:number,y:number,c:number){
const g=s.add.graphics().setDepth(803)
for(let i=0;i<3;i++){
g.lineStyle(i===2?3:7,i===2?0xffffff:c,.95).beginPath().moveTo(x,y)
for(let j=1;j<=9;j++)g.lineTo(x+Math.random()*60-30,y-35*j)
g.strokePath()}
g.lineStyle(4,c).strokeEllipse(x,y,260,180)
s.tweens.add({targets:g,alpha:0,duration:365,onComplete:()=>g.destroy()})
}
