const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='HORARIO_PABLO'?'9-13,16-18':null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-11-19 10:00')}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`
var __env=[], __resp=[];
catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:'hola'}];}; iaLlamar_=function(w,m,s,t,ms,rol){__rol.push(m.id+':'+rol);return __resp.shift();};var __rol=[];
api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){}; guardarSolicitud_=function(){}; guardarPaciente_=function(){};
txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};
`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp)=>{ R(`__env.length=0; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env[__env.length-1]`); };

const R2=x=>vm.runInContext(x,ctx);
R2("C.c.tramite='control'; C.c.ia_turnos=2");
let e=turno({escalar:true,respuesta:'MALA',listo:false,derivar:false}); // la primera respuesta (Haiku) se descarta
// preparar: dos respuestas en la cola
R2("__rol.length=0; __env.length=0; __resp.push({escalar:true,respuesta:'HAIKU',listo:false,derivar:false},{escalar:false,respuesta:'SONNET',listo:false,derivar:false}); pasoIA_(C)");
eq(R2("__env[__env.length-1].text.body"),'SONNET','si Haiku escala, sale la respuesta de Sonnet');
eq(R2("__rol.join('|')"),'claude-haiku-5-5:conversación|claude-sonnet-5-5:escalado','llamó a Haiku y después a Sonnet');
R2("__rol.length=0; __env.length=0; __resp.push({escalar:false,respuesta:'HAIKU',listo:false,derivar:false}); pasoIA_(C)");
eq(R2("__env[__env.length-1].text.body"),'HAIKU','si no escala, queda Haiku');
eq(R2("__rol.length"),1,'una sola llamada');
console.log(ok+' ok, '+fail+' fallas');
