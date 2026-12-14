// A22 (1.9.480): el aviso de mensaje no soportado (131051) sale una sola vez por día, corto.
const fs=require('fs'),vm=require('vm');
const store={}; let logs=[];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},Utilities:{formatDate:()=>'2026-11-30 20:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__l=logs;
vm.runInContext(`var __s=[], __ia=0; botText_=function(c,t){__s.push(t); return true;}; logMsg_=function(){}; logError_=function(w,o,c){__l.push(o+'|'+c);}; excedeMensajes_=function(){return false;}; actualizarTextoMsg_=function(){};
 txt_=function(k){return k;}; quienHoy_=function(){return false;}; pasoIA_=function(){__ia++;}; esperaMs_=function(){return 0;};
 var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',ultimo_ts:Date.now(),sesion_ts:1,datos:''}};`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const R=c=>vm.runInContext(c,ctx);
let p=R("parseMsg_({from:'549',type:'unsupported',errors:[{code:131051,title:'Message type unknown',error_data:{details:'Message type is currently not supported.'}}]})");
const ts=()=>Math.floor(Date.now()/1000);
R(`onInbound_(C,{timestamp:'${ts()}',id:'a1'},parseMsg_({from:'549',type:'unsupported',errors:[{code:131051}]}))`);
eq(R('__s.slice()'),['no_soportado'],'primero del día: contesta');
R('__s.length=0'); R(`onInbound_(C,{timestamp:'${ts()}',id:'a2'},parseMsg_({from:'549',type:'unsupported',errors:[{code:131051}]}))`);
eq(R('__s.length'),0,'segundo del mismo día: no contesta');
R(`__s.length=0; var dd=JSON.parse(C.c.datos); dd._noSop='2026-11-29'; C.c.datos=JSON.stringify(dd); delete C.c._datos;`);
R(`onInbound_(C,{timestamp:'${ts()}',id:'a3'},parseMsg_({from:'549',type:'unsupported',errors:[{code:131051}]}))`);
eq(R('__s.slice()'),['no_soportado'],'otro día: contesta de nuevo');
eq(R('TXT.no_soportado.length < 120'),true,'el texto es una frase corta');
console.log(ok+' ok, '+f+' fallas'); if(f) process.exitCode=1;
