// 1.9.456: la confusión con el bot en un pedido que no es receta (un turno de control): pasa a Pablo en un solo mensaje, sin seguir preguntando.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-02 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(){return '';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __cerro=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(){return __resp.shift();}; api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(){}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var __der=[]; derivar_=function(ctx,m,t,d){ ctx.c.estado='humano'; __der.push(d); if(t) __env.push({text:{body:t}}); }; etiquetaBot_=function(){}; txt_=function(k){return TXT[k]||k;}; var __e=[]; logError_=function(w,o){__e.push(o);};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'control',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp,hist)=>{ R(`__env.length=0; __der.length=0; __e.length=0; C.c.estado='bot'; C.c.tramite='control'; C.c.datos=JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'si',fecha_nacimiento:'01/02/1950'},control:{motivo_control:'rutina'}}); delete C.c._datos; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.length=0; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };
const ia={respuesta:'¿Prefiere virtual o presencial?',listo:false,derivar:false,datos:{}};
let t=turno(ia,[{role:'user',content:'¿Estoy hablando con una máquina? No termino de entender'}]);
eq([R('__der'),R('C.c.estado'),/asistente automático/.test(t),/Disculpe las vueltas\. Le paso todo a Pablo/.test(t),/virtual o presencial/.test(t)],[['Pablo'],'humano',true,true,false],'pasa a Pablo, dice la verdad, no sigue preguntando');
eq(R('__e').indexOf('frustracion_derivada')>=0,true,'queda el registro');
t=turno(ia,[{role:'user',content:'No entiendo la pregunta'}]);
eq([R('__der'),R('C.c.estado')],[[],'bot'],'"no entiendo la pregunta": sigue el bot');
const largo='Le cuento que tengo la presión alta desde hace años y tomo varias cosas, ya le dije a la doctora en la consulta pasada que me mareo a la mañana, y además mi hija me acompaña siempre porque vivo sola y no manejo, así que necesito un turno a la mañana si se puede, porque a la tarde no tengo quién me lleve y el colectivo me queda lejos de casa.';
t=turno(ia,[{role:'user',content:largo}]);
eq(R('__e').indexOf('frustracion_derivada'),-1,'un audio largo con un "ya le dije" suelto: sigue el bot');
console.log('frustracion_turno: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
