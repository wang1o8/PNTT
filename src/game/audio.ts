import {ui} from '../core/state'
let ctx:AudioContext|undefined
export function unlock(){
try{ctx??=new AudioContext();if(ctx.state==='suspended')void ctx.resume()}catch{}
}
export function sound(hz=500,d=.12,to=hz*.6,type:OscillatorType='sine',volume=.048){
if(!ctx||ui.muted||document.hidden)return
const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime
osc.type=type;osc.frequency.setValueAtTime(hz,now);osc.frequency.exponentialRampToValueAtTime(to,now+d)
gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.0001,now+d)
osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(now+d)
}
export function chime(){[440,660,880].forEach((v,i)=>setTimeout(()=>sound(v,.5,v),i*110))}
