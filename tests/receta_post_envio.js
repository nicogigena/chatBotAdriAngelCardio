// Caso real (anonimizado): mandó su primera receta por el chat y después siguió mandando fotos y audios ("acá le mando la receta de Prontal").
// El bot le abrió otra receta y le volvió a pedir las cajas. Ahora se le pasa a Natalia, una sola respuesta, y las demás fotos con una reacción.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const STORE={};
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 CacheService:{getScriptCache:()=>({get:k=>STORE[k]||null,put:(k,v)=>{STORE[k]=v;},remove:k=>{delete STORE[k];}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'2026-12-02 12:00:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=x=>vm.runInContext(x,ctx);
R(`sheet_=function(){return __h;}; prop_=function(){return '';}; var CAT=catalogo_(); catalogo_=function(){return CAT;};`);
let ok=0,f=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa();}; let fa=()=>f++;
R(`var __mails=[], __bot=[], __ia=0, __reac=0; notify_=function(ctx,a,d,x){__mails.push(a+' -> '+d+' | '+x);}; botText_=function(ctx,t){__bot.push(t);return true;}; botButtons_=function(ctx,t){__bot.push(t);return true;};
 logMsg_=function(){}; actualizarTextoMsg_=function(){}; guardarAdjunto_=function(){}; reaccionCortesia_=function(){__reac++;};
 txt_=function(k){return k;}; excedeMensajes_=function(){return false;}; iaActiva_=function(){return true;}; pasoIA_=function(){__ia++;}; quienHoy_=function(){return false;}; logError_=function(){}; esperaMs_=function(){return 0;};
 var ANT={ts:Date.now()-10*60000,primera:true,lista:[{droga:'Prontal',forma:'cápsulas',x_caja:'30'}]};
 var C={c:{wa_id:'5491100000005',estado:'bot',consentimiento:'2026-12-03',tramite:'receta',nota:'',datos:JSON.stringify({receta:{primera_consulta:'Si'},_receta_ant:ANT}),ultimo_ts:Date.now()-60000,sesion_ts:1}};
 function foto(id){ onInbound_(C,{id:'w'+id,type:'image',image:{id:id},timestamp:String(Math.floor(Date.now()/1000))},{tipo:'image',media_id:id,texto:'',btn:''}); }`);
R(`foto('M1')`);
t('1) foto con la receta recién mandada: no abre otra receta', !R('rcEstado_(C.c)') && R('C.c.tramite')==='' && R('C.c.nota')==='cerrado:receta' && R('__ia')===0);
t('2) le avisa a Natalia y le contesta una vez', R('__mails.length')===1 && /Natalia/.test(R('__mails[0]')) && R('JSON.stringify(__bot)')==='["receta_post_envio"]');
R(`foto('M2'); foto('M3')`);
t('3) las fotos que siguen: solo una reacción, ni mail ni mensaje', R('__mails.length')===1 && R('__bot.length')===1 && R('__reac')===2);
console.log(ok+' ok, '+f+' fallas');
