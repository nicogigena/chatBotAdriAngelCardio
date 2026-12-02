const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx); vm.runInContext('padron_=function(){return {};}',ctx);
const N=x=>{const r=vm.runInContext('normAfiliado_('+JSON.stringify(x)+')',ctx); return r.ok? r.afiliado+'|'+r.par : 'MAL'};
const casos=[['123412341234','123412341234|'],['123412341234/00','123412341234|00'],['12341234123400','123412341234|00'],['123412341234 00','123412341234|00'],['123412341234/0','123412341234|00'],['147036726876 - 00','147036726876|00'],['1234123412340','123412341234|00'],['15-70426904-71/00','157042690471|00'],['N° 123412341234/01','123412341234|01'],['1234','MAL'],['12341234123','012341234123|'],['123412341234567','MAL']];
let ok=0; casos.forEach(([i,e])=>{const g=N(i); if(g===e) ok++; else console.log('FALLA',i,g);}); console.log(ok+'/'+casos.length);
