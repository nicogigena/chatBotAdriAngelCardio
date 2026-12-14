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
// 1.9.478. Caso real (14/12, anonimizado): turno de primera vez que pasó a control (ya se había atendido), la sobrina completó la ficha del tío
// (peso, estado civil, estudios, dirección) y no quedó anotado ningún dato; "por zoom" se borró como modalidad inventada; "08/15/1947" no se tomó.
let ok=0, mal=0; const it=(n,c)=>{ if(c){ok++;console.log('ok   '+n);} else {mal++;console.log('MAL  '+n);} };
const R=(x)=>vm.runInContext(x,ctx);
// mergeDatos_ en control: los datos de la ficha van a la ficha
let d=R(`var d={control:{}}; mergeDatos_(__CAT, d, 'control', {peso:'75 kg', altura:'1,75 m', estado_civil:'Separado', escolaridad:'Secundario', direccion:'Calle Falsa 123, CABA', modalidad:'Virtual'}); JSON.stringify(d)`);
d=JSON.parse(d);
it('control: peso en la ficha', d.ficha_clinica && d.ficha_clinica.peso==='75 kg');
it('control: estado civil, estudios y dirección en la ficha', d.ficha_clinica && d.ficha_clinica.estado_civil==='Separado' && d.ficha_clinica.escolaridad==='Secundario' && /Falsa/.test(d.ficha_clinica.direccion));
it('control: la modalidad sigue en control', d.control.modalidad==='Virtual');
// Camino feliz: en primera vez siguen yendo a primera_vez
d=JSON.parse(R(`var d2={}; mergeDatos_(__CAT, d2, 'primera_vez', {peso:'60 kg', estado_civil:'Casada'}); JSON.stringify(d2)`));
it('primera vez: sigue en primera_vez', d.primera_vez && d.primera_vez.peso==='60 kg' && !d.ficha_clinica);
// pasarAControl_: lo de la ficha pasa a la ficha
d=JSON.parse(R(`var C2={wa_id:'549',tramite:'primera_vez',datos:JSON.stringify({primera_vez:{peso:'75 kg',estado_civil:'Separado',modalidad:'Virtual'}})}; pasarAControl_(C2, __CAT); C2.datos`));
it('a control: modalidad pasa a control', d.control.modalidad==='Virtual');
it('a control: peso y estado civil pasan a la ficha', d.ficha_clinica && d.ficha_clinica.peso==='75 kg' && d.ficha_clinica.estado_civil==='Separado' && !d.primera_vez);
// fichaSync_ en control con datos de ficha: escribe la ficha
const s=R(`var __up=null; fichaFila_=function(){return null;}; fichaUpsert_=function(f,id,af,val){ __up=val; return 5; }; fichaDeducir_=function(){};
 var C3={wa_id:'549',tramite:'control',sesion_ts:1}; var d3={ficha_clinica:{peso:'75 kg'}}; fichaSync__sinCandado(C3, __CAT, d3, {nro_afiliado:'150000000000',par:'00',nombre_apellido:'Juan Pérez'}); JSON.stringify(__up)`);
it('control: la ficha se guarda en la hoja', /75 kg/.test(s||''));
const s2=R(`__up=null; var d4={control:{modalidad:'Virtual'}}; fichaSync__sinCandado(C3, __CAT, d4, {nro_afiliado:'150000000000',par:'00',nombre_apellido:'Juan Pérez'}); JSON.stringify(__up)`);
it('control sin datos de ficha: no escribe nada', s2==='null');
// Fechas
it('08/15/1947 es 15/08/1947', R(`fechaNorm_('08/15/1947')`)==='15/08/1947');
it('15/08/1947 sigue igual', R(`fechaNorm_('15/08/1947')`)==='15/08/1947');
it('05/08/1947 no se da vuelta', R(`fechaNorm_('05/08/1947')`)==='05/08/1947');
// Modalidad: "por zoom" no es inventada
it('zoom cuenta como que habló de la modalidad', /zoom/.test(require('fs').readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8').match(/const hablo = \/[^\n]*/)[0]));
console.log(ok+' ok, '+mal+' mal'); if(mal) process.exitCode=1;
