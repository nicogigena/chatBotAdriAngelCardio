// 1.9.374: la copia a MAIL_TODO ("[Para Natalia] …", "Copia del aviso que le llegó a Natalia") salía sin los adjuntos, aunque el original los llevaba:
// el que mira la copia creía que no se habían mandado (caso real: orden de estudios con 4 fotos, anonimizado).
const fs=require('fs'),vm=require('vm');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'03/12/2026'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`var __m=[]; prop_=function(k){return k==='MAIL_TODO'?'copia@ejemplo.com':'';}; mail_=function(o){__m.push(o);}; logError_=function(){};`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,'got',JSON.stringify(a),'exp',JSON.stringify(b));} };
const adj=[{m:'F1',n:'Foto del chat 03-12 11.44'},{m:'F2',n:'Foto del chat 03-12 11.45'}];
vm.runInContext(`copiaTodo_('natalia@ejemplo.com','Natalia','Estudios complementarios','cuerpo','<b>x</b>',${JSON.stringify(adj)});`,ctx);
eq([vm.runInContext('__m.length',ctx),vm.runInContext('__m[0].to',ctx),vm.runInContext('__m[0]._adj',ctx)],[1,'copia@ejemplo.com',adj],'la copia lleva los mismos adjuntos');
vm.runInContext(`__m.length=0; copiaTodo_('natalia@ejemplo.com','Natalia','Aviso','cuerpo','');`,ctx);
eq(vm.runInContext('__m[0]._adj',ctx),undefined,'sin adjuntos: como antes');
console.log(ok+' ok, '+f+' fallas');
