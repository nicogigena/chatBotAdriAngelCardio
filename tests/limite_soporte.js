// Caso real (anonimizado): un paciente llegó al tope diario de IA (80 llamadas o US$ 0,60) con una receta y a Natalia le llegó "Te derivan un chat"
// con un motivo técnico que no le sirve. Desde la 1.9.362 va a Soporte (NOTIFY_EMAIL) y los topes de base son 150 y US$ 1,5.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'2026-12-02 12:00:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=x=>vm.runInContext(x,ctx);
R(`var __a=[]; prop_=function(){return '';}; notify_=function(c,asunto,dest){__a.push(dest);}; botText_=function(){return true;}; guardarSolicitud_=function(){}; pruebaAviso_=function(){};
 txt_=function(k){return k;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; catalogo_=function(){return {identificacion:{campos:[]},receta:{destino:'Natalia',campos:[]}};};
 iaActiva_=function(){return true;}; iaLimiteDia_=function(){return true;};
 var C={c:{wa_id:'5491100000009',estado:'bot',tramite:'receta',datos:'{}',ia_turnos:0}}; pasoIA_(C);`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
eq(R('__a'),['Soporte'],'tope diario: el aviso va a Soporte, no a Natalia');
eq(R("C.c.estado"),'humano','el chat queda con el equipo, como antes');
eq([R('LIMITE_IA_DIA'),R('LIMITE_USD_CLIENTE_DIA')],[150,1.5],'topes de base más altos');
console.log(ok+' ok, '+f+' fallas');
