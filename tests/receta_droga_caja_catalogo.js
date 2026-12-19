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
// A20/A13 (1.9.480): la droga de la caja con la grafía del catálogo antes de elegir. Casos reales (anonimizados): "atorvastatin" y "gabapentin"
// quedaron así en el pedido porque "gana la caja". Ahora: atorvastatina y gabapentina; lo que no está en el catálogo queda "a confirmar".
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Medicamentos.gs'),'utf8'),ctx);
let ok=0, mal=0; const it=(n,c)=>{ if(c){ok++;console.log('ok   '+n);} else {mal++;console.log('MAL  '+n);} };
const R=(x)=>vm.runInContext(x,ctx);
R(`medTabla_=function(){ return [{droga:'ATORVASTATINA'},{droga:'GABAPENTINA'},{droga:'LOSARTAN'}]; }; MED_DROGAS=null;`);
let y=JSON.parse(R(`var yy={droga:'Atorvastatina',mg:'20 mg'}; rcDrogaDeFoto_(yy,{droga:'Lipitor (atorvastatin)',principio:'atorvastatin',genFoto:true,mg:'20 mg',foto:'si'}); JSON.stringify(yy)`));
it('atorvastatin queda atorvastatina', y.principio==='atorvastatina' && /\(atorvastatina\)/.test(y.droga||'Atorvastatina'));
it('sin "a confirmar" si está en el catálogo', !y.drogaConf);
y=JSON.parse(R(`var yy={droga:'Neurontin'}; rcDrogaDeFoto_(yy,{droga:'Neurontin (gabapentin)',genFoto:true,foto:'si'}); JSON.stringify(yy)`));
it('gabapentin queda gabapentina', y.principio==='gabapentina' && /\(gabapentina\)/.test(y.droga));
y=JSON.parse(R(`var yy={droga:'Raro'}; rcDrogaDeFoto_(yy,{droga:'Raro (xyzquinol)',genFoto:true,foto:'si'}); JSON.stringify(yy)`));
it('la que no está en el catálogo queda la de la caja, a confirmar', /xyzquinol/.test(y.droga) && y.drogaConf===true);
y=JSON.parse(R(`var yy={droga:'Cozaar'}; rcDrogaDeFoto_(yy,{droga:'Cozaar (losartan)',genFoto:true,foto:'si'}); JSON.stringify(yy)`));
it('la que ya está bien no cambia', y.principio==='losartan' && !y.drogaConf);
y=JSON.parse(R(`var x={droga:'Atorvastatin',genFoto:true,principio:'atorvastatin'}; rcDrogaCatFoto_(x); JSON.stringify(x)`));
it('la droga sola (sin marca) también', y.droga==='Atorvastatina');
R(`MED_DROGAS=[];`);
y=JSON.parse(R(`var yy={droga:'Lipitor'}; rcDrogaDeFoto_(yy,{droga:'Lipitor (atorvastatin)',genFoto:true,foto:'si'}); JSON.stringify(yy)`));
it('sin catálogo no toca nada', /atorvastatin\)/.test(y.droga) && !y.drogaConf);
// 1.9.554 (examen de recetas N4): el catálogo de PAMI dice "atorvastatín"; la caja ya dice "Atorvastatina" en castellano y no se cambia
R(`medTabla_=function(){ return [{droga:'ATORVASTATÍN'},{droga:'GABAPENTINA'}]; }; MED_DROGAS=null;`);
y=JSON.parse(R(`var x={droga:'Atorvastatina',genFoto:true,principio:'Atorvastatina'}; rcDrogaCatFoto_(x); JSON.stringify(x)`));
it('la caja en castellano queda: '+y.droga, y.droga==='Atorvastatina' && !y.drogaConf);
y=JSON.parse(R(`var x={droga:'Gabapentin',genFoto:true,principio:'gabapentin'}; rcDrogaCatFoto_(x); JSON.stringify(x)`));
it('camino feliz: la del inglés sigue pasando a la del catálogo: '+y.droga, y.droga==='Gabapentina');
// 1.9.558 (examen de recetas J9 y J10): al leer la caja "marca | droga | mg | forma | unidades", "Atorvastatina" no se cambia por "atorvastatín" del catálogo
R(`medTabla_=function(){ return [{droga:'ATORVASTATIN'},{droga:'LOSARTAN'}]; }; MED_DROGAS=null;`);
y=JSON.parse(R(`JSON.stringify(rcFotoTexto_(' | Atorvastatina | 20 mg | comprimidos | 30'))`));
it('la caja en castellano no cambia a la grafía del catálogo', y.length===1 && /atorvastatina/i.test(y[0].droga) && !y[0].drogaConf);
console.log(ok+' ok, '+mal+' mal'); if(mal) process.exitCode=1;
