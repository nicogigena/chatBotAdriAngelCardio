const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx); vm.runInContext('padron_=function(){return {};}',ctx);
const N=x=>{const r=vm.runInContext('normAfiliado_('+JSON.stringify(x)+')',ctx); return r.ok? r.afiliado+'|'+r.par : 'MAL'};
const casos=[['178417841784','178417841784|'],['178417841784/00','178417841784|00'],['17841784178400','178417841784|00'],['178417841784 00','178417841784|00'],['178417841784/0','178417841784|00'],['142089279329 - 00','142089279329|00'],['1784178417840','178417841784|00'],['15-20479604-21/00','152047960421|00'],['N° 178417841784/01','178417841784|01'],['1234','MAL'],['17841784178','017841784178|'],['123412341234567','MAL']];
let ok=0; casos.forEach(([i,e])=>{const g=N(i); if(g===e) ok++; else console.log('FALLA',i,g);}); console.log(ok+'/'+casos.length);
