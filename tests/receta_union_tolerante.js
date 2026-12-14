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
// A19 (1.9.480): lo nombrado que coincide con uno de la lista (también las cajas de las fotos) por la búsqueda tolerante se une, no entra como nuevo.
// Caso inventado: la caja de "Plavix (clopidogrel) 75 mg" ya está en la lista y escribe "Clopidrogel 75, uno por día".
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Medicamentos.gs'),'utf8'),ctx);
let ok=0, mal=0; const it=(n,c)=>{ if(c){ok++;console.log('ok   '+n);} else {mal++;console.log('MAL  '+n);} };
const R=(x)=>vm.runInContext(x,ctx);
R(`var __logs=[]; logError_=function(w,k,a,b){ __logs.push(k+': '+a); };
var L=function(){ return [{droga:'Plavix (clopidogrel)',principio:'clopidogrel',mg:'75 mg',foto:'si'},{droga:'Clonazepam',mg:'0,5 mg'},{droga:'Losartán',mg:'50 mg'}]; };
function M(o){ return JSON.stringify(rcEnListaTolerante_(o, L())); }`);
it('"Clopidrogel" (2 errores) es el Plavix de la caja', /Plavix/.test(R(`M({droga:'Clopidrogel',mg:'75 mg'})`)));
it('"Clopidrogel 150" con otra dosis no se une', R(`M({droga:'Clopidrogel',mg:'150 mg'})`)==='null');
it('"Clobazam" no es el Clonazepam', R(`M({droga:'Clobazam',mg:'10 mg'})`)==='null');
it('"Lorazepam" no es el Clonazepam', R(`M({droga:'Lorazepam',mg:'1 mg'})`)==='null');
it('"Valsartán" no es el Losartán', R(`M({droga:'Valsartán',mg:'80 mg'})`)==='null');
it('"Metformina" nueva no coincide con nada', R(`M({droga:'Metformina',mg:'850 mg'})`)==='null');
// Por el camino real: rcNombradoFaltante_ con la lectura simulada
R(`var __items=[]; rcIA_=function(){ return {items:__items}; };
var C={wa_id:'549',datos:'{}'}; var ST={cola:L(),lista:[]};`);
R(`__items=[{droga:'Clopidrogel',mg:'75',por_dia:'uno por día'},{droga:'Metformina',mg:'850'}]; __logs.length=0; rcNombradoFaltante_(C, ST, 'Clopidrogel 75 uno por dia\\nMetformina 850 uno por dia');`);
const nombres=R(`ST.cola.map(function(x){return x.droga;}).join(',')`);
it('el Clopidrogel no entra como nuevo', !/Clopidrogel/.test(nombres));
it('la Metformina sí entra', /Metformina/.test(nombres));
it('el Plavix se quedó con el "uno por día"', R(`ST.cola[0].por_dia`)==='uno por día');
it('registro receta_repetido', R(`__logs.join('|')`).indexOf('receta_repetido')>=0);
console.log(ok+' ok, '+mal+' mal'); if(mal) process.exitCode=1;
