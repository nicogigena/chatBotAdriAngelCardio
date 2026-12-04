// 1.9.388: el examen de la evolución (ExamenEvolucion.gs) arma sus escenarios y los corrige sin romperse (con la IA simulada)
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}, Utilities:{formatDate:()=>'2026-12-04'}};
vm.createContext(ctx);
['Code.gs','ExamenModelos.gs','ExamenEvolucion.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
R(`catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; logError_=function(){}; var __mods=[];
 iaLlamar_=function(w,m,sis,t,ms,rol){ __mods.push(modeloPara_(rol,m).id); IA_USD+=0.001; return {}; }; gastoMes_=function(){return 0;}; topeMes_=function(){return 10;};`);
const n=R('exEvoEscenarios_().length'); eq(n>=31,true,'escenarios: recetas (20), sexo (6) y charla (6)');
const res=JSON.parse(R(`JSON.stringify(exEvoEscenarios_().map(function(e){ var out={n:e.n}; EX_MODELO_FORZADO=IA_MODELOS.haiku; try{ var s=e.run({wa_id:'examen'}); out.f=e.chk(s||{}); }catch(x){ out.err=String(x); } EX_MODELO_FORZADO=null; try{ out.prod=e.prod(); }catch(x){ out.perr=String(x); } return out; }))`));
eq(res.filter(x=>x.err||x.perr).map(x=>x.n+': '+(x.err||x.perr)),[],'ningún escenario rompe al correr ni al ver el modelo de producción');
eq(res.every(x=>Array.isArray(x.f)),true,'cada corrección devuelve la lista de fallas');
eq(R('__mods.every(function(m){return /haiku/.test(m);})'),true,'todo con Haiku');
eq(res.find(x=>x.n==='SX5').f,[],'ambiguo sin respuesta de la IA: queda desconocido (aprueba)');
eq(res.find(x=>x.n==='CH3').f.length,1,'sin respuesta de la IA, el dolor de pecho falla (el examen corrige de verdad)');

// 1.9.390: segunda vuelta con Sonnet solo en lo que Haiku falló, y el resumen dice si Sonnet lo resuelve
R(`var __props={}, __hojas={}; Logger={log:function(){}};
 PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return k in __props?__props[k]:null;},setProperty:function(k,v){__props[k]=String(v);},setProperties:function(o){for(var k in o)__props[k]=String(o[k]);},deleteProperty:function(k){delete __props[k];},getProperties:function(){return __props;}};}};
 prop_=function(k,d){ return k==='ANTHROPIC_KEY'?'x':(k in __props?__props[k]:(d||'')); };
 ScriptApp={getProjectTriggers:function(){return [];},deleteTrigger:function(){},newTrigger:function(){return {timeBased:function(){return {after:function(){return {create:function(){}};}};}};}};
 function __hoja(n){ var rows=[]; var h={rows:rows,getLastRow:function(){return rows.length;},appendRow:function(r){rows.push(r);},clear:function(){rows.length=0;},setFrozenRows:function(){},autoResizeColumns:function(){},
   getRange:function(r,c,nr,nc){ return {setValues:function(v){ v.forEach(function(x,i){rows[r-1+i]=x;}); return this; },getValues:function(){ return rows.slice(r-1,r-1+nr).map(function(x){return x.slice(c-1,c-1+nc);}); },setFontWeight:function(){return this;}}; } }; __hojas[n]=h; return h; }
 ss_=function(){ return {getSheetByName:function(n){return __hojas[n]||null;},insertSheet:function(n){return __hoja(n);}}; };
 var __h=__hoja('Examen_evolucion'); __h.appendRow(['escenario','grupo','qué se prueba','modelo','vuelta','aprueba','fallas','salida','costo US$','en producción']);
 __h.appendRow(['RP1','recetas','x','haiku',1,'NO','Coroval: droga "perindopril"','{}',0.001,'Sonnet']);
 __h.appendRow(['RP1','recetas','x','haiku',2,'SÍ','','{}',0.001,'Sonnet']);
 __h.appendRow(['SX1','sexo','x','haiku',1,'SÍ','','{}',0.001,'Haiku']);
 __mods=[]; examenEvolucionSonnet();`);
const nuevas=R("JSON.stringify(__h.rows.slice(4).map(function(r){return [r[0],r[3]];}))");
eq(JSON.parse(nuevas),[['RP1','sonnet'],['RP1','sonnet'],['RP1','sonnet'],['RP1','sonnet'],['RP1','sonnet']],'solo RP1 (el que falló), 5 vueltas con Sonnet');
eq(R('__mods.every(function(m){return /sonnet/.test(m);})'),true,'la segunda vuelta usa Sonnet');
const fila=JSON.parse(R("JSON.stringify(__hojas['Examen_evolucion_resumen'].rows.filter(function(r){return r[0]==='RP1';})[0])"));
eq([fila[3],/Falla también con Sonnet|Sonnet lo confirmó/.test(fila[5]),fila[7]],['1/2',true,fila[7]],'el resumen junta Haiku y Sonnet en la misma fila');
eq(/^\d\/5$/.test(fila[7]),true,'columna Sonnet con las 5 vueltas');
R("__mods=[]; __props={}; examenEvolucionSonnet3();");
eq(JSON.parse(R("JSON.stringify(__h.rows.slice(9).map(function(r){return r[0]+'/'+r[3];}).filter(function(x,i,a){return a.indexOf(x)===i;}))")),['RP1/sonnet','RP2/sonnet','CH2/sonnet'],'examenEvolucionSonnet3: RP1, RP2 y CH2 con Sonnet');
eq(R('__h.rows.length'),1+3+5+15,'5 vueltas de cada uno');
console.log(ok+' ok, '+fail+' fallas');
