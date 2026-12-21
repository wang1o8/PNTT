import {reactive} from 'vue'
import {fresh} from './world'
import {Character} from '../Character'
import {persist} from '../platform/save'
export const w=reactive(fresh())
export const orders=['Tập kích','Hộ chủ','Thủ vị','Rút lui','Tuyệt kỹ']
export const ui=reactive({screen:'start',ready:false,started:false,order:0,notice:'',near:'',interact:'',boss:0,bossMax:0,hp:160,mp:100,cd:[0,0,0,0],remaining:0,goal:'',report:'',muted:false,reduced:false,error:'',cast:-1,nonce:0,selected:'',pause:false,signal:0,offline:false})
export const maxHP=()=>Character.Van.hp+60*w.level
let timer:number
export function notify(s:string){ui.notice=s;clearTimeout(timer);timer=window.setTimeout(()=>ui.notice='',3200)}
export function save(){if(ui.started){w.stamp=Math.max(w.stamp,Date.now());return persist(w).catch(()=>{ui.error='Không lưu được. Hãy xuất bản lưu trong Cài đặt.'})}}
