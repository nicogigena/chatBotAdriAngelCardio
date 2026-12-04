const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8')+'\n'+fs.readFileSync(require('path').join(__dirname, '..', 'Examen.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f);rows.push(r);r=[];f='';}else if(ch!='\r')f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const props={ANTHROPIC_KEY:'k',EX_MODELOS:'haiku,sonnet',EX_FILTRO:'haiku=X2,T2,D1;sonnet=X2,T2',EX_REPETICIONES:'5'};const sheets={};
function mkSheet(name){const rows=[];return{name,rows,getLastRow:()=>rows.length,getRange:(r,c,nr,nc)=>({setValues:v=>{v.forEach((x,i)=>rows[r-1+i]=x);return {setFontWeight(){}}},getValues:()=>rows.slice(r-1,r-1+nr).map(x=>x.slice(0,nc)),setFontWeight(){}}),setFrozenRows(){},clear(){rows.length=0},setName(n){}};}
let calls=0;
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'3':'20/11/2026 10:00'},
 Logger:{log:m=>console.log('LOG',m)},
 ScriptApp:{getProjectTriggers:()=>[],newTrigger:()=>({timeBased:()=>({after:()=>({create(){}})})}),deleteTrigger(){}},
 UrlFetchApp:{fetchAll:reqs=>reqs.map(q=>{calls++;const pl=JSON.parse(q.payload);const last=pl.messages[pl.messages.length-1].content;
   const inp={respuesta:'¿Me deja un correo electrónico de contacto?',datos:{}};
   if(/Marta Suárez$/.test(last))inp.datos.nombre_apellido='Marta Suárez';
   if(/Quiero hablar con Pablo/.test(last)){inp.derivar=true;inp.derivar_a='Pablo';}
   return {getResponseCode:()=>calls%17===0?429:200,getContentText:()=>JSON.stringify({usage:{input_tokens:1000,output_tokens:100,cache_read_input_tokens:12000},content:[{type:'tool_use',input:inp}]})};})}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const cat={};parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const[t,dest,tramo,campo,guia,opc,obl]=r;if(!t)return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
ctx.__cat=cat;ctx.__sheets=sheets;ctx.__mk=mkSheet;
vm.runInContext(`catalogo_=function(){return __cat}; reglas_=function(){return 'REGLAS'}; conocimiento_=function(){return 'CONOC'};
ss_=function(){return {getSheetByName:function(n){return __sheets[n]||null},insertSheet:function(n){__sheets[n]=__mk(n);return __sheets[n]},deleteSheet:function(){}}};
gastoKey_=function(){return 'G'}; gastoMes_=function(){return 0}; pabloEnHorario_=function(){return true};`,ctx);
for(let i=0;i<8 && !props.EX_FIN;i++){ vm.runInContext('examenBot()',ctx); }
const rows=sheets['Examen_bot'].rows;
console.log('filas',rows.length-1,'llamadas',calls);
console.log(rows.slice(1,4).map(r=>r.slice(0,8).join(' ; ')).join('\n'));
const d1=rows.find(r=>r[0]==='D1'&&r[3]==='haiku');console.log('D1',d1[5],d1[6]);
const res=sheets['Examen_resumen'].rows;console.log(res.map(r=>r.join(' | ')).join('\n'));
