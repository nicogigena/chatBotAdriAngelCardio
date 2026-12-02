// Sin permiso aceptado no sale ningún recordatorio; con permiso y trámite a medias, el de 20 h sigue
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
vm.runInContext("__env=[]; botButtons_=function(c,t){__env.push(t);return true;}; botText_=function(c,t){__env.push(t);return true;}; writeChat_=function(){}; marcarSeguirFicha_=function(){}; txt_=function(k){return TXT[k]||k;};",ctx);
const now=Date.now(), R=c=>vm.runInContext(c,ctx);
ctx.__c={estado:'bot',consentimiento:'',baja:'',nota:'consentimiento_pedido',ultimo_in_ts:now-2*3600e3,ultimo_texto:'Bot: ¿Acepta...?',recordatorio_ts:0};
eq(R(`recordatorioChat_(__c,2,{},${now},true)`),false,'sin permiso: no hay recordatorio (2 h después)');
ctx.__c.ultimo_in_ts=now-21*3600e3; eq(R(`recordatorioChat_(__c,2,{},${now},false)`),false,'ni a las 21 h'); eq(R('__env.length'),0,'no mandó nada');
ctx.__c={estado:'bot',consentimiento:'si',baja:'',tramite:'estudios',ultimo_in_ts:now-21*3600e3,ultimo_texto:'Bot: ¿Qué estudio?',recordatorio_ts:0};
eq(R(`recordatorioChat_(__c,2,{},${now},false)`),true,'con permiso y trámite a medias: el de 20 h sigue');
console.log(ok+' ok, '+fail+' fallas');
