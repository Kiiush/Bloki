import {aim,dist,ground,island,type Game,type World} from '../core'
export const goldRules={bronze:.70,silver:.25,max:22,interval:.44}
function spawn(w:World,rain=false){
if(w.coins.length>=goldRules.max+(rain?10:0))return
for(let n=0;n<15;n++){
let x=rain?w.zone+(Math.random()-.5)*4:(Math.random()-.5)*12.8,z=(Math.random()-.5)*(rain?5:10.4),r=Math.random()
if(w.coins.some(c=>dist(c,{x,z})<.65))continue
w.coins.push({x,z,y:ground({x,z})+.66,value:rain?5:r<goldRules.bronze?1:r<goldRules.bronze+goldRules.silver?3:5});break
}}
export const gold:Game={id:'gold',theme:'mine',time:45,angle:.77,width:19,action:'dash',track:5,floor:island,finish:()=>false,metric:p=>p.score,
setup(w){for(let i=0;i<16;i++)spawn(w);w.zone=Math.random()<.5?-3.5:3.5},
step(w){
if(w.time>=35&&!w.rain){w.rain=true;w.event('rain');for(let i=0;i<8;i++)spawn(w,true)}
if(w.time>w.next){spawn(w,w.rain);w.next=w.time+(w.rain?.2:goldRules.interval)}
for(let c of [...w.coins]){
let p=w.players.filter(p=>!p.dead&&Math.abs(p.y+.66-c.y)<.97&&dist(p,c)<.85).sort((a,b)=>dist(a,c)-dist(b,c))[0]
if(p){p.score+=c.value;w.coins.splice(w.coins.indexOf(c),1);w.event('coin',p)}
}},
bot(w,p){
const cost=(c:World['coins'][number])=>(dist(c,p)+.2+Math.max(0,c.y-p.y-.7)*.4)/(c.value**(.34*w.level))
let c=[...w.coins].sort((a,b)=>cost(a)-cost(b))[0]||{x:0,z:0,y:0},i=aim(p,c)
i.a=c.y>p.y+1||ground({x:p.x+i.x,z:p.z+i.z})>p.y+.15;i.b=dist(p,c)>3.7&&!i.a;return i
}}
