import {packager} from '@electron/packager'
import {mkdirSync,cpSync,writeFileSync,readFileSync} from 'node:fs'
const dir='out/stage'
mkdirSync(dir,{recursive:true})
cpSync('dist',dir+'/dist',{recursive:true})
cpSync('desktop.cjs',dir+'/desktop.cjs')
const info=JSON.parse(readFileSync('package.json'))
writeFileSync(dir+'/package.json',JSON.stringify({name:'van-hanh',main:'desktop.cjs',version:info.version}))
await packager({dir,out:'out',name:'VanHanh',electronVersion:JSON.parse(readFileSync('node_modules/electron/package.json')).version,platform:'win32',arch:'x64',overwrite:true,asar:true,prune:false})
