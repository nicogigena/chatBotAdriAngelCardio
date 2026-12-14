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
// A23 (1.9.480): la red de pide_dato_cargado deja una sola pregunta y no repite "vamos de a poco". Caso real (14/12 12:37, anonimizado): la respuesta
// rehecha juntaba dos preguntas y volvía a decir "Vamos de a poco, le voy pidiendo algunos datos por partes" a mitad del trámite.
let ok=0, mal=0; const it=(n,c)=>{ if(c){ok++;console.log('ok   '+n);} else {mal++;console.log('MAL  '+n);} };
ctx.__t=''; const S=(t,p)=>{ ctx.__t=t; ctx.__p=!!p; return vm.runInContext('sinEmpalme_(__t,__p)',ctx); };
it('dos preguntas: queda la primera', S('Gracias. ¿Cuál es el estado civil de su tío? ¿Y cuánto pesa?')==='Gracias. ¿Cuál es el estado civil de su tío?');
it('"vamos de a poco" ya dicho se saca', S('Bien. Vamos de a poco, le voy pidiendo algunos datos por partes. ¿Cuánto pesa?', true)==='Bien. ¿Cuánto pesa?');
it('"vamos de a poco" la primera vez queda', /de a poco/.test(S('Bien. Vamos de a poco. ¿Cuánto pesa?', false)));
it('con || : la segunda pregunta en otra parte se saca', S('Gracias, Lorena. || ¿Me dice la fecha de nacimiento? || ¿Y el teléfono?')==='Gracias, Lorena. || ¿Me dice la fecha de nacimiento?');
it('una sola pregunta no cambia', S('Perfecto. ¿Qué días puede?')==='Perfecto. ¿Qué días puede?');
it('está enganchada en la red', /sinEmpalme_\(respuesta, yaPoco\)/.test(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8')));
console.log(ok+' ok, '+mal+' mal'); if(mal) process.exitCode=1;
