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
// A24 (1.9.480): las partes que pueden tardar dejan su paso en el rastro. Caso real: "atender el mensaje" tardó 131 s sin ningún paso intermedio.
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Medicamentos.gs'),'utf8'),ctx);
let ok=0, mal=0; const it=(n,c)=>{ if(c){ok++;console.log('ok   '+n);} else {mal++;console.log('MAL  '+n);} };
const R=(x)=>vm.runInContext(x,ctx);
R(`RASTRO.length=0; LockService={getScriptLock:function(){return {waitLock:function(){},tryLock:function(){return true;},releaseLock:function(){}};}};
EN_TURNO_CHAT=true; G_HELD=0; conCandado_(function(){ return 1; }); EN_TURNO_CHAT=false;`);
it('esperar el candado general', /esperar el candado general/.test(R('rastroTxt_(20)')));
R(`RASTRO.length=0; try { fichaFila_({nro_afiliado:'150000000000'}); } catch(e){}`);
it('buscar la ficha', /buscar la ficha/.test(R('rastroTxt_(20)')));
R(`RASTRO.length=0; MED_MEMO=null; try { medTabla_(); } catch(e){}`);
it('leer Medicamentos', /leer Medicamentos/.test(R('rastroTxt_(20)')));
R(`RASTRO.length=0; try { transcribirBytes_('549',[1],'audio/ogg','audio'); } catch(e){}`);
it('audio: Gemini', /audio: Gemini/.test(R('rastroTxt_(20)')));
const src=fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8');
it('leer Padron, Tramites, esperar mensajes y candado del paciente están en el código', ["leer Padron","leer Tramites","esperar más mensajes","esperar el candado del paciente","guardar la solicitud","foto: leer (sin caché)"].every(function(k){ return src.indexOf("paso_('"+k+"')")>=0; }));
console.log(ok+' ok, '+mal+' mal'); if(mal) process.exitCode=1;
