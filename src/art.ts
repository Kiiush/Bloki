import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {skin,dyes,face} from './faces'
import type {Look} from './shared'
import type {Player} from './core'
export const group=(parent:T.Object3D,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
export class Kit{
geos=new Map<string,T.BufferGeometry>();mats=new Map<string,T.Material>();textures:T.Texture[]=[]
geo(key:string,fn:()=>T.BufferGeometry){if(!this.geos.has(key))this.geos.set(key,fn());return this.geos.get(key)!}
mat(c:string){if(!this.mats.has(c))this.mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.75}));return this.mats.get(c)!}
stamp(id:string,canvas:HTMLCanvasElement){
if(!this.mats.has(id)){let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;this.textures.push(map);this.mats.set(id,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))}return this.mats.get(id)!}
mesh(p:T.Object3D,g:T.BufferGeometry,c:string|T.Material,x:number,y:number,z:number){const o=new T.Mesh(g,typeof c==='string'?this.mat(c):c);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o}
box(p:T.Object3D,c:string|T.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=.08){
return this.mesh(p,this.geo([w,h,d,r].join('/'),()=>r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)),c,x,y,z)}
disc(p:T.Object3D,c:string|T.Material,x:number,y:number,z:number,r:number,h:number,n=48,r2=r){return this.mesh(p,this.geo('c'+[r,h,n,r2].join('/'),()=>new T.CylinderGeometry(r,r2,h,n)),c,x,y,z)}
ball(p:T.Object3D,c:string,x:number,y:number,z:number,r:number){let o=this.mesh(p,this.geo('ball',()=>new T.SphereGeometry(1,14,10)),c,x,y,z);o.scale.setScalar(r);return o}
plane(p:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number){let o=this.mesh(p,this.geo('p'+w+'/'+h,()=>new T.PlaneGeometry(w,h)),m,x,y,z);o.castShadow=o.receiveShadow=false;return o}
dispose(){for(let g of this.geos.values())g.dispose();for(let m of this.mats.values())m.dispose();this.textures.forEach(t=>t.dispose());this.geos.clear();this.mats.clear();this.textures=[]}
}
export class Doll{
root:T.Group;body:T.Group;head:T.Group;arms:T.Group[]=[];feet:T.Group[]=[]
constructor(k:Kit,scene:T.Object3D,public look:Look){
let {skin:s,hair,hat,shirt,pants,shoes,extra}=look,c=skin[s],cloth=dyes[look.cloth],hairC=dyes[look.dye],accent=dyes[look.tint],jean=dyes[look.legs],milk='#fff9e9',dark='#242041'
let b=k.box.bind(k),f=k.ball.bind(k),d=k.disc.bind(k)
this.root=group(scene);let torso=this.body=group(this.root),head=this.head=group(torso,0,1.49,0)
b(head,c,0,0,0,1.17,.97,.99,.18)
k.plane(head,k.stamp('face'+look.face,face(look.face)),0,-.035,.499,1.04,.69)
for(let sign of [-1,1]){
b(head,c,.58*sign,-.06,0,.12,.24,.2)
let arm=group(torso,sign*.461,.928,0),leg=group(torso,.188*sign,.55,0)
this.arms.push(arm);this.feet.push(leg)
b(arm,shirt===4?milk:cloth,0,-.135,0,.235,shirt%3===0?.28:.42,.335)
b(arm,c,0,-.38,0,.25,.246,.31)
if(shirt===7||shirt===9)b(arm,accent,0,-.27,0,.254,.09,.35)
b(leg,pants===1||pants===4?c:jean,0,-.235,0,.293,.42,.36)
b(leg,jean,0,-.11,0,.33,pants%3===1?.22:.39,.39)
if(pants>1)b(leg,pants%2?milk:accent,sign*.151,-.142,0,.055,pants<5?.14:.31,pants===6?.28:.12)
if(pants>=6)b(leg,accent,0,-.29,0,.34,.07,.4)
b(leg,[milk,accent,dark,cloth,'#b95531',accent][shoes],0,-.416,.048,.345,shoes===4?.34:.24,.51)
b(leg,shoes===2?accent:milk,0,-.51,.048,.356,.08,.52,.035)
if(shoes===1||shoes===5)b(leg,dark,0,-.37,.249,.26,.04,.11)
if(hair&&hair!==3&&hair!==8)b(head,hairC,sign*.525,.15,-.06,.2,hair>5?.82:.42,.67)
}
b(torso,cloth,0,.755,0,.76,.63,.52,.105)
if(shirt===1||shirt===5||shirt===7)for(let j=0;j<3;j++)b(torso,shirt===1?milk:accent,0,.55+j*.15,0,.767,.073,.53,.02)
if([2,3,8,11].includes(shirt)){b(torso,shirt===8?accent:milk,0,.77,.26,shirt===2?.12:.32,.56,.025,.005);for(let j=0;j<3;j++)f(torso,dark,0,.59+j*.115,.279,.029)}
if([4,6,9,10].includes(shirt)){b(torso,shirt===6?accent:milk,0,.76,.267,.238,.238,.026,.026).rotation.z=shirt===10?0:.78;if(shirt===9)for(let t of [-1,1])b(torso,accent,t*.23,.816,.26,.047,.32,.04)}
if(shirt===3||shirt===5||shirt===10)b(torso,cloth,0,.91,-.29,.84,.36,.41,.15)
if(hair){
b(head,hairC,0,.408,-.034,1.223,.265,1.045,.132)
b(head,hairC,0,.08,-.438,1.2,hair===6?.99:.66,.25)
if(hair%3===0)for(let i=0;i<5;i++)b(head,hairC,(i-2)*.21,.363+Math.sin(i*4)*.044,.437,.268,.26,.2)
else if(hair!==8)b(head,hairC,hair%2?-.24:.21,.357,.418,.69,.23,.25).rotation.z=hair%2?.21:-.21
if(!hat){
if([1,4,7].includes(hair))for(let i=-2;i<=2;i++)f(head,hairC,i*.227,.49+.068*Math.cos(i),.14,.196)
if(hair===2||hair===8)for(let i=-1;i<=1;i++)b(head,hairC,i*.19,.567,0,.195,.37-.1*Math.abs(i),.88)
if(hair===5||hair===10)for(let t of [-1,1])f(head,hairC,t*.57,.48,-.16,.29)
if(hair===7||hair===9)f(head,hairC,0,.68,-.18,.31)
}}
let cap=group(head,0,hair?.54:.46,0)
if(hat===1||hat===8){b(cap,accent,0,.073,0,1.31,.39,1.08,.18);b(cap,accent,0,-.052,hat===1?.49:-.49,1.16,.106,.61);f(cap,milk,0,.274,0,.074);b(cap,milk,0,.102,.538,.156,.156,.036).rotation.z=.78}
if([2,3,9].includes(hat)){let hue=hat===9?'#ffc451':accent;d(cap,hue,0,0,0,.91,.093);d(cap,hue,0,.22,0,.51,hat===3?.68:.44,12,.58);d(cap,hat===9?'#ff5542':milk,0,.103,0,.591,.106,12)}
if(hat===4){d(cap,'#ffbe18',0,.1,0,.64,.23,10);for(let i=0;i<7;i++){let a=i*6.283/7;d(cap,'#ffce26',.52*Math.sin(a),.29,.52*Math.cos(a),.046,.36,4,.216);f(cap,i%2?'#fff1a1':accent,.52*Math.sin(a),.476,.52*Math.cos(a),.07)}}
if(hat===5||hat===6){b(cap,accent,0,.05,0,1.34,.45,1.19,.22);b(cap,hat===5?milk:accent,0,-.056,.05,1.399,.166,1.25);if(hat===6)f(cap,milk,0,.328,0,.163);else b(cap,accent,0,.18,0,.173,.31,1.22)}
if(hat===7||hat===12){d(cap,accent,0,.281,0,.03,.85,16,.5);f(cap,milk,0,.703,0,.095);if(hat===12)d(cap,accent,0,0,0,.94,.084);else d(cap,milk,0,.238,0,.31,.09,16,.376)}
if(hat===10||hat===11){b(cap,accent,0,.031,0,1.31,.28,1.07);for(let s of [-1,1]){let e=group(cap,s*.44,.26,0);e.rotation.z=-s*.23;b(e,accent,0,0,0,.271,hat===10?.715:.34,.29);b(e,'#ffacbd',0,0,.148,.127,hat===10?.48:.184,.026)}}
if(extra>0&&extra<=4){
for(let s of [-1,1]){let x=.266*s;if(extra%2===0)b(head,extra===2?dark:accent,x,.013,.525,.477,.266,.063);else{let ring=k.mesh(head,k.geo('ring',()=>new T.TorusGeometry(.19,.035,6,22)),extra===1?dark:accent,x,0,.523)}}
b(head,dark,0,.02,.525,.17,.05,.049)}
if(extra===5)b(head,accent,0,-.218,.518,.78,.29,.056)
if(extra===6)for(let s of [-1,1])b(head,dark,s*.14,-.121,.523,.32,.096,.053).rotation.z=s*.24
if(extra===7)f(head,'#ff2c45',0,-.08,.54,.125)
if(extra===8)for(let s of [-1,1])b(head,accent,s*.658,.01,0,.222,.473,.436)
}
pose(t:number,p?:Player,mode='idle'){
let s=p?Math.min(1,Math.hypot(p.vx,p.vz)/4):0,walk=Math.sin(p?.stride||0)*s
let up=p&&!p.ground,pop=p?.spawn??0,landing=(p?.land??0)*1.1
let happy=mode==='win',bad=mode==='lose',i=this.look.win,v=t*5+i
this.body.position.y=.02*Math.sin(t*3)+Math.abs(walk)*.085+pop*pop*6+(happy?Math.abs(Math.sin(v))*(i%2?.26:.51):0)
this.body.scale.set(1+landing*.42,1-landing,1+landing*.42)
this.body.rotation.set(p?.dash?.57:p?.hit?-.46:bad?.36:s*.099,happy&&i===3?t*4:0,p?.hit?.42*Math.sin(t*24):bad?.19*Math.sin(t*6):happy?.17*Math.sin(v):walk*.084)
this.head.rotation.set(bad?.32:up?-.1:Math.sin(t*2)*.036,Math.sin(t*1.67)*.09,Math.sin(t*2.8)*.037)
this.arms.forEach((o,j)=>{let sign=j?1:-1;o.rotation.set(p?.dash?-1.5:walk*sign*.9,0,sign*(happy?[2.65,1.5+Math.sin(v),j?2.7:.2,1.74,2+Math.sin(v+sign)][i]:up?(p!.vy>0?2.5:1.44):p?.hit?2:.135+.057*Math.cos(t*3)));this.feet[j].rotation.x=happy?.41*Math.sin(v)*sign:up?sign*.52:-walk*.83*sign})
}
}

