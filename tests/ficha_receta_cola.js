// Pedido en medio de la ficha del turno.
// 1) Un turno fuera de cápita: dio la fecha de nacimiento (lo último que faltaba) y la IA, en vez de cerrar, preguntó "¿Y en qué le puedo ayudar hoy?".
// 2) La pregunta por la fecha salía sola ("Listo. ¿Cuál es su fecha de nacimiento?"): ahora dice para qué es y trae un ejemplo.
// 3) Mandó la foto de la credencial, el número no está en el padrón (extra cápita) y salieron tres mensajes preguntando lo mismo.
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
var __cerrar=cerrarTramite_; cerrarTramite_=function(ctx,t,r){ __cerro.push(t); };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp,hist)=>{ R(`__env.length=0; __cerro.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };

// 1.9.364: en medio de la ficha del turno de primera vez dice que necesita recetas. Antes, si la IA ponía tramite = receta, el turno se cortaba
// (la receta pedía la ficha y el turno quedaba colgado); y si solo lo anotaba en pedidos = [receta], no quedaba en ninguna cola.
const id={quien_escribe:'paciente',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'no'};
const pon=(pv,pend)=>R(`C.c.tramite='primera_vez'; C.c.pendientes=${JSON.stringify(pend||'')}; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:id,primera_vez:pv,_ficha_intro:'1'}))}; delete C.c._datos;`);
const pv={sexo:'Femenino',peso:'60',altura:'1,60',estado_civil:'Viuda',escolaridad:'Primario',direccion:'Calle Falsa 123'};
pon(pv);
turno({respuesta:'Anotado, las recetas las vemos al terminar. ¿Qué enfermedades tiene o tuvo?',listo:false,derivar:false,tramite:'receta',datos:{medicacion:'Sí, necesita recetas'}},[{role:'user',content:'si tomo y necesito las recetas'}]);
eq([R('C.c.tramite'),R('C.c.pendientes')],['primera_vez','["receta"]'],'la IA pasó a receta: sigue el turno y la receta queda en la cola');
pon(pv);
turno({respuesta:'¿Qué enfermedades tiene o tuvo?',listo:false,derivar:false,pedidos:['receta'],datos:{}},[{role:'user',content:'y necesito recetas'}]);
eq([R('C.c.tramite'),R('C.c.pendientes')],['primera_vez','["receta"]'],'solo en pedidos: también queda en la cola');
pon(pv,'["estudios"]');
turno({respuesta:'¿Qué enfermedades tiene o tuvo?',listo:false,derivar:false,tramite:'receta',datos:{}},[{role:'user',content:'y recetas'}]);
eq(R('C.c.pendientes'),'["estudios","receta"]','con otro pendiente, la receta va al final');
// camino de siempre: sin ficha a medias (turno de control) el cambio de trámite sigue igual
R(`C.c.tramite='control'; C.c.pendientes=''; C.c.datos=JSON.stringify({identificacion:${JSON.stringify(Object.assign({},id,{ficha_clinica:"si (bot)"}))},control:{}}); delete C.c._datos;`);
turno({respuesta:'Bien, vamos con la receta.',listo:false,derivar:false,tramite:'receta',datos:{}},[{role:'user',content:'mejor primero la receta'}]);
eq(R('C.c.tramite'),'receta','fuera de la ficha de primera vez, cambia de trámite como antes');
console.log(ok+' ok, '+fail+' fallas');
