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
var __cerrar=cerrarTramite_; mailSolicitud_=function(){}; encuestaProgramar_=function(){}; pruebaAviso_=function(){}; botButtons_=function(c,t,b){ __env.push({text:{body:t+' ['+b.map(function(x){return x.title;}).join('|')+']'}}); return true; };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
// 1.9.479. Casos reales (14/12, anonimizados):
// 1) Control: "Si puede indíqueme en qué horario le viene mejor" (sin "?") cerró el turno y salieron 4 mails a Pablo.
// 2) "Ok hablamos ahí entonces, gracias" y "Lo mas pronto posible. Gracias" no contaban como cortesía.
// 3) "Fui a retirar y estaban todos menos el Aturen": se ofreció la lista entera de la vez anterior y a Natalia le llegaron los 5.
let ok=0, mal=0; const it=(n,c)=>{ if(c){ok++;console.log('ok   '+n);} else {mal++;console.log('MAL  '+n);} };
const R=(x)=>vm.runInContext(x,ctx);
vm.runInContext(require('fs').readFileSync(require('path').join(__dirname,'..','Medicamentos.gs'),'utf8'),ctx);
ctx.__t=''; const pide=(t)=>{ ctx.__t=t; return R('PIDE_DATO_RE.test(__t)'); };
it('"indíqueme en qué horario" pide un dato', pide('Anotado, no tiene turno mañana. Si puede indíqueme en qué horario le viene mejor, así Pablo le asigna el turno.'));
it('"dígame qué días" pide un dato', pide('Dígame qué días puede.'));
it('cierre normal no pide nada', !pide('Listo, con esto Pablo le asigna el turno virtual. Le escribe por este chat.'));
it('el cierre sin marcar mira PIDE_DATO_RE', /!pideDato && r\.datos && cat\[t\]\.campos\.some/.test(require('fs').readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8')));
const cort=(t)=>{ ctx.__t=t; return R('soloCortesia_(__t)'); };
it('"Ok hablamos ahí entonces, gracias" es cortesía', cort('Ok hablamos ahí entonces,   gracias'));
it('"Lo mas pronto posible. Gracias" es cortesía', cort('Lo mas pronto posible. Gracias'));
it('"Gracias, necesito otra receta" no es cortesía', !cort('Gracias, necesito otra receta'));
// Receta: solo lo nombrado de la lista anterior
R(`var __ant=[{nombre:'Zarator',droga:'atorvastatina'},{nombre:'Solifen',droga:'solifenacina'},{nombre:'Aturen',droga:'diosmina hesperidina'},{nombre:'Aspirina Prevent',droga:'aspirina'},{nombre:'Aucic plus',droga:'trehalosa'}];`);
const sub=(t)=>{ ctx.__t=t; return R('(function(){var s=rcSoloDeAnt_(__ant,__t); return s?s.map(function(x){return x.nombre;}).join(","):null;})()'); };
it('"todos menos el Aturen" ofrece solo Aturen', sub('Hola, fui a retirar los medicamentos y estaban todos menos el Aturen 500mg')==='Aturen');
it('"solo el aturen necesito" ofrece solo Aturen', sub('Solo el aturen necesito')==='Aturen');
it('"necesito todos menos el Aturen" no se toca', sub('Necesito todos menos el Aturen')===null);
it('pedir recetas sin nombrar nada no se toca', sub('Hola, necesito mis recetas')===null);
it('nombrar todos no se toca', sub('Me faltan Zarator, Solifen, Aturen, Aspirina y Aucic')===null);
it('mal escrito ("Aturem") igual', sub('Me faltó el Aturem')==='Aturen');
R(`var __st={ant:[__ant[2]],antTs:'',antSolo:true};`);
it('el texto dice "anoté solo"', /anoté solo:\n1\. /.test(R('rcPreguntaRepetir_(__st)')));
it('sin antSolo sigue igual', /^La última vez pidió/.test(R('rcPreguntaRepetir_({ant:__ant,antTs:""})')));
console.log(ok+' ok, '+mal+' mal'); if(mal) process.exitCode=1;
