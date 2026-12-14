import {Miniflare} from 'miniflare'
import {networkInterfaces} from 'node:os'
const port=Number(process.env.PORT||8787)
const ip=Object.values(networkInterfaces()).flat().find(x=>x.family==='IPv4'&&!x.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))?.address||'127.0.0.1'
const mf=new Miniflare({host:'0.0.0.0',port,compatibilityDate:'2026-11-01',modules:true,scriptPath:'.build/room.mjs',durableObjects:{ROOMS:{className:'Room',useSQLite:true}},assets:{directory:'dist',binding:'ASSETS',routerConfig:{has_user_worker:true}},bindings:{LAN:'http://'+ip+':'+port}})
await mf.ready
console.log('Bloki • Rede Wi-Fi / LAN http://'+ip+':'+port+' • Local http://localhost:'+port+' • Dev http://localhost:'+port+'/?dev')
process.on('SIGINT',async()=>{await mf.dispose();process.exit()})
