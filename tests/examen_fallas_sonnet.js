// 1.9.391: el examen de la charla anota qué modelo atiende cada turno en producción, guarda en la hoja Config (EXAMEN_FALLAS) los escenarios
// donde falló Haiku y examenFallasSonnet los vuelve a correr solo con Sonnet
const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8')+'\n'+fs.readFileSync(require('path').join(__dirname, '..', 'Examen.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f);rows.push(r);r=[];f='';}else if(ch!='\r')f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };

const props={ANTHROPIC_KEY:'k',EX_MODELOS:'haiku',EX_REPETICIONES:'1',IA_ABIERTAS:'off',IA_BLOQUES:'off',IA_CAMINO:'off',IA_CAMBIO:'off'};const sheets={};
function mkSheet(name){const rows=[];return{name,rows,getLastRow:()=>rows.length,getRange:(r,c,nr,nc)=>({setValues:v=>{v.forEach((x,i)=>rows[r-1+i]=x);return {setFontWeight(){}}},getValues:()=>rows.slice(r-1,r-1+nr).map(x=>x.slice(0,nc)),setFontWeight(){}}),setFrozenRows(){},clear(){rows.length=0},setName(n){}};}
const modelos=[];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v,setProperties:o=>Object.assign(props,o),deleteProperty:k=>delete props[k],getProperties:()=>props})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'3':'04/12/2026 10:00'},
 Logger:{log:()=>{}},
 ScriptApp:{getProjectTriggers:()=>[],newTrigger:()=>({timeBased:()=>({after:()=>({create(){}})})}),deleteTrigger(){}},
 UrlFetchApp:{fetchAll:reqs=>reqs.map(q=>{const pl=JSON.parse(q.payload);modelos.push(pl.model);
   return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({usage:{input_tokens:1000,output_tokens:100},content:[{type:'tool_use',input:{respuesta:'¿Me deja un correo electrónico de contacto?',datos:{}}}]})};})}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const cat={};parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const[t,dest,tramo,campo,guia,opc,obl]=r;if(!t)return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
ctx.__cat=cat;ctx.__sheets=sheets;ctx.__mk=mkSheet;
vm.runInContext(`catalogo_=function(){return __cat}; reglas_=function(){return 'REGLAS'}; conocimiento_=function(){return 'CONOC'}; logError_=function(){};
ss_=function(){return {getSheetByName:function(n){return __sheets[n]||null},insertSheet:function(n){__sheets[n]=__mk(n);return __sheets[n]},deleteSheet:function(){}}};
gastoKey_=function(){return 'G'}; gastoMes_=function(){return 0}; pabloEnHorario_=function(){return true};`,ctx);
// mkSheet no tiene appendRow ni setName: se agregan
const mk0=ctx.__mk; ctx.__mk=n=>{const s=mk0(n);s.appendRow=r=>s.rows.push(r);s.setName=nn=>{sheets[nn]=s;delete sheets[n];};s.clear=()=>s.rows.length=0;s.setFrozenRows=()=>{};return s;};
for(let i=0;i<10 && !props.EX_FIN;i++) vm.runInContext('examenBot()',ctx);
const bot=sheets['Examen_bot'].rows;
eq(bot[0][13],'en producción','columna en producción');
eq(bot.slice(1).every(r=>r[13]==='Haiku'),true,'con IA_CAMBIO, IA_BLOQUES, IA_CAMINO e IA_ABIERTAS en off, todo lo atiende Haiku');
const cfg=sheets['Config']; const fx=cfg&&cfg.rows.find(r=>r[0]==='EXAMEN_FALLAS');
const malos=[...new Set(bot.slice(1).filter(r=>r[5]==='NO').map(r=>r[0]))];
eq(!!fx && fx[1].split(',').sort().join(','),malos.sort().join(','),'EXAMEN_FALLAS en la hoja Config = los escenarios con algún NO');
const res=sheets['Examen_resumen'].rows;
eq(res.some(r=>/^LE LLEGAN AL PACIENTE/.test(r[0])),true,'fila de lo que le llega al paciente');
// Segunda vuelta: solo Sonnet, solo esos escenarios (leídos de la hoja Config)
vm.runInContext("CONFIG_MEMO=null; configHoja_=function(){var o={};(__sheets['Config'].rows||[]).forEach(function(r){o[r[0]]=r[1];});return o;};",ctx);
const n0=modelos.length; delete props.EX_FIN; vm.runInContext('examenFallasSonnet()',ctx);
for(let i=0;i<10 && !props.EX_FIN;i++) vm.runInContext('examenBot()',ctx);
const nuevos=modelos.slice(n0);
eq(nuevos.length,malos.length*5,'5 vueltas de cada escenario que falló');
eq(nuevos.every(m=>/sonnet/.test(m)),true,'todo con Sonnet');
const bot2=sheets['Examen_bot'].rows.slice(1);
eq([...new Set(bot2.map(r=>r[0]))].sort().join(','),malos.sort().join(','),'solo los de EXAMEN_FALLAS');
const res2=sheets['Examen_resumen'].rows;
eq(res2.slice(1).filter(r=>r[0]&&!/TOTAL|Costo/.test(r[0])).every(r=>/sonnet (aprueba todo|también falla)/.test(r[r.length-1])),true,'el resumen dice si Sonnet lo resuelve');
eq(cfg.rows.find(r=>r[0]==='EXAMEN_FALLAS')[1],fx[1],'la corrida filtrada no pisa EXAMEN_FALLAS');
console.log(ok+' ok, '+fail+' fallas');
