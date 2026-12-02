// Caso real: un paciente mandó un estudio mientras lo atendía el bot y a Natalia le llegó "Archivo recibido", que no le servía (el bot ya lo estaba
// manejando y la foto queda en el chat). Ya no sale ese mail; la foto se guarda igual.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'2026-12-02 12:00:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=x=>vm.runInContext(x,ctx);
R(`var __mails=[], __bot=[], __adj=0;
 notify_=function(ctx,a){__mails.push(a);}; botText_=function(ctx,t){__bot.push(t);return true;}; logMsg_=function(){}; actualizarTextoMsg_=function(){}; guardarAdjunto_=function(){__adj++;};
 prop_=function(){return '';}; catalogo_=function(){return {identificacion:{campos:[]},estudios:{destino:'Natalia',campos:[]}};}; excedeMensajes_=function(){return false;};
 iaActiva_=function(){return false;}; quienHoy_=function(){return false;}; logError_=function(){}; txt_=function(k){return k;};
 var C={c:{wa_id:'5491100000003',estado:'bot',consentimiento:'2026-12-02',tramite:'estudios',datos:'{}',ultimo_ts:Date.now()-60000,sesion_ts:1}};
 onInbound_(C,{id:'w1',type:'image',image:{id:'M1'},timestamp:String(Math.floor(Date.now()/1000))},{tipo:'image',media_id:'M1',texto:'',btn:''});`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
eq(R('__mails'),[],'con una foto ya no sale el mail "Archivo recibido"');
eq(R('__adj'),1,'la foto se guarda igual');
console.log(ok+' ok, '+f+' fallas');
