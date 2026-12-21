import {get,update} from 'idb-keyval'
import {valid,type World} from '../core/world'
const key='van-hanh-v1'
export async function load(){
const data=await get(key)
if(!data)return
if(valid(data.current))return data.current as World
if(valid(data.previous))return data.previous as World
throw Error('Bản lưu không hợp lệ')
}
export function persist(w:World){
const current=JSON.parse(JSON.stringify(w))
if(!valid(current))throw Error('Dữ liệu không hợp lệ')
return update(key,data=>({current,previous:valid(data?.current)?data.current:data?.previous}))
}
