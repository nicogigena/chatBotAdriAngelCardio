// Mensajes que WhatsApp no deja leer ("unsupported") y contactos compartidos (1.9.278)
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
eq([p.tipo, /ver una vez/.test(p.texto)],['unsupported',true],'unsupported: nota clara para el hub');
eq(logs[0],'no_soportado|131051','queda en Errores con el código');
R(`onInbound_(C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'u1'},parseMsg_({from:'549',type:'unsupported',errors:[]}))`);
eq([R('__s.slice()'),R('__ia')],[['no_soportado'],0],'el bot le pide que lo mande de otra forma, sin IA');
R("C.c.estado='humano'; __s.length=0;"); R(`onInbound_(C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'u2'},parseMsg_({from:'549',type:'unsupported'}))`);
eq(R('__s.length'),0,'con el equipo: no contesta el bot');
p=R("parseMsg_({type:'contacts',contacts:[{name:{formatted_name:'Hija Laura'},phones:[{phone:'+54 9 11 5555-1234'}]}]})");
eq(p.texto,'[compartió un contacto] Hija Laura +54 9 11 5555-1234','contacto: nombre y teléfono');
p=R("parseMsg_({type:'document',document:{id:'d1',filename:'receta.pdf'}})"); eq([p.tipo,p.media_id,p.texto],['document','d1','receta.pdf'],'un PDF llega como documento');
console.log(ok+' ok, '+f+' fallas');
