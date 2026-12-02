// 1.9.366: en el mail de pañales, "Incontinencia" (el nombre interno) se ve como "Cantidad". El resto de los títulos queda igual.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,encodeURIComponent,__h:hoja,Session:{getEffectiveUser:()=>({getEmail:()=>'x@x'})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'02/12/2026'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;}; prop_=function(){return '';};
var __m=null; mail_=function(o){__m=o;}; mailLog_=function(){}; copiaTodo_=function(){}; encuestaProgramar_=function(){}; logError_=function(){}; resumenSolicitud_=function(){return 'R';};
var C={c:{wa_id:'5491100000001',datos:JSON.stringify({identificacion:{nombre_apellido:'Ana Prueba'},insumos:{tipo_insumo:'Pañales',descripcion:'Elastizado G',incontinencia:'4 por día'}})}};
mailSolicitud_(C,'insumos');`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const m=ctx.__m;
eq([/>Cantidad</.test(m.htmlBody),/Incontinencia/i.test(m.htmlBody)],[true,false],'en el mail se ve "Cantidad"');
eq([/- cantidad: 4 por día/.test(m.body),/incontinencia/.test(m.body)],[true,false],'también en el texto plano');
eq(/>Descripcion</.test(m.htmlBody),true,'descripción queda como está');
console.log(ok+' ok, '+f+' fallas');
