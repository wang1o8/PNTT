import {ui,w,save,notify,maxHP} from '../core/state'
import {fresh,recruit,valid,craft,transcend,resume,advance,type Ally} from '../core/world'
import {type AreaId} from '../Area'
import {Character} from '../Character'
import {load,persist} from '../platform/save'
import {chime,sound} from '../game/audio'
export function travel(id:AreaId){
w.area=id;ui.nonce++;ui.screen='';ui.notice='';ui.order=0;ui.signal++;sound(420,.35,810);void save()
}
export function open(p:string){ui.screen=p;sound()}
export function recruitOne(id:Ally){
if(!recruit(w,id))return
ui.selected=Character[id].name;ui.nonce++;ui.screen='joined';chime();void save()
}
export function brew(){if(craft(w)){notify('Đã nhóm lửa · 12 giây');sound();void save()}}
export function ascend(){if(transcend(w)){ui.hp=maxHP();chime();open('level');void save()}}
export function download(){
const a=document.createElement('a');a.download='VanHanh-'+Date.now()+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(w)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
export async function restore(e:Event){
const input=e.target as HTMLInputElement
const file=input.files?.[0];if(!file)return
try{const data=JSON.parse(await file.text());if(!valid(data)||file.size>100000)throw Error()
if(confirm('Thay tiến trình hiện tại bằng bản lưu này?')){await persist(data);location.reload()}}catch{notify('Tệp không hợp lệ hoặc không ghi được.')}finally{input.value=''}
}
export async function init(){
try{const old=await load();if(old)Object.assign(w,old);return !!old}
catch{ui.error='Không đọc được bản lưu. Kiểm tra quyền lưu trữ.';return false}
}
function catchup(){
const g=w.grass,b=w.flower,q=w.qi,n=w.npc
const t=resume(w)
if(t>=30){ui.report=Math.floor(t/3600)+' giờ '+Math.floor(t/60)%60+' phút '+t%60+' giây · Giới hạn '+w.limit+' giờ\n+'+(w.grass-g)+' Linh thảo   ·   +'+(w.flower-b)+' Vân hoa   ·   +'+(w.qi-q)+' Tu vi\nTu sĩ Thanh Khê đã tu luyện thêm '+(w.npc-n)+' chu kỳ.'
if(!ui.screen)ui.screen='report'}
void save()
}
export function start(has:boolean){
if(!has)Object.assign(w,fresh())
ui.started=true;ui.screen='';catchup();if(!has)ui.screen='help'
let time=Date.now()
setInterval(()=>{
if(document.hidden)return
const now=Date.now(),seconds=Math.floor((now-time)/1000);if(seconds<1)return
time+=seconds*1000;const left=w.forge
advance(w,Math.min(seconds,3600*w.limit))
if(left&&!w.forge){chime();notify('Đã luyện thành Tụ Linh Đan');void save()}
if(w.age%5===0)void save()
},500)
document.addEventListener('visibilitychange',()=>{
if(document.hidden)void save()
else{catchup();time=Date.now()}
})
window.addEventListener('pagehide',()=>{if(!document.hidden)void save()})
}
