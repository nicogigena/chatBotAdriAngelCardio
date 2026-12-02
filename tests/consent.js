const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const store={}; let envOk=false; const sent=[];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v})},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},
 Utilities:{formatDate:()=> '2026-11-19 12:00:00'}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`api_=function(p){__s.push((p.interactive?p.interactive.body.text:p.text.body).slice(0,30)); return {ok:__ok()};};
logMsg_=function(){}; logError_=function(){}; alerta_=function(){}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
transcribirAudio_=function(){return {ok:false}};`,ctx);
ctx.__s=sent; ctx.__ok=()=>envOk;
const C={c:{wa_id:'549',estado:'bot',ultimo_ts:Date.now(),sesion_ts:1}};
const hola=()=>vm.runInContext(`onInbound_(__C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'x'+Math.random()},{tipo:'text',texto:'hola',btn:'',media_id:''})`,Object.assign(ctx,{__C:C}));
hola(); console.log('1) envío falla:', sent.slice(-2), 'nota=', C.c.nota||'');
envOk=true; sent.length=0; hola(); console.log('2) envío ok, manda bienvenida completa:', sent, 'nota=', C.c.nota);
sent.length=0; hola(); hola(); console.log('3) más hola enseguida, silencio:', sent);
delete store['cons_549']; sent.length=0; hola(); console.log('4) pasados 2 min, recordatorio corto:', sent);
const msg=(t)=>vm.runInContext(`onInbound_(__C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'x'+Math.random()},{tipo:'text',texto:${JSON.stringify(t)},btn:'',media_id:''})`,Object.assign(ctx,{__C:C}));
// caso Nico: bienvenida recién mandada y responde con todos sus datos
for (const k in store) delete store[k]; store['cons_549']='1'; sent.length=0;
msg('Buenas tardes\nPrueba Ruiz Hugo\nDNI 4197970\nNecesito derivación para Dermatología.');
console.log('5) mensaje con datos enseguida, contesta:', sent);
sent.length=0; msg('Aguardo vtra. respuesta gracias'); console.log('6) otro seguido (<20 s), silencio:', sent);
sent.length=0; msg('hola'); console.log('7) un hola, silencio:', sent);
