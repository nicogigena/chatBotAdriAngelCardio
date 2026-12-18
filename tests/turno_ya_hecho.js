// ExamenCharlas.gs (1.9.463): que el arnés ande de punta a punta con una IA simulada (la real se prueba dentro de Apps Script):
// que el chat y los mensajes vivan en memoria, que se intercepten los envíos, los mails, las etiquetas y logError_, que se cuenten los
// mensajes salientes, que se junten las redes que saltaron, y que no quede nada escrito en las hojas "reales" ni cambiadas las funciones del bot.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f);rows.push(r);r=[];f='';}else if(ch!='\r')f+=ch;}if(f!==''||r.length){r.push(f);rows.push(r);}return rows;}
const tram=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const escrituras=[]; // todo lo que se escriba en una hoja "real" (las de configuración) tiene que quedar vacío
const real=(nombre,filas)=>({getName:()=>nombre,getLastRow:()=>filas.length,getLastColumn:()=>filas.reduce((m,r)=>Math.max(m,r.length),0),getMaxRows:()=>filas.length,getMaxColumns:()=>30,
  getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+(n||1)).map(x=>x.slice(c-1,c-1+(m||1))),getValue:()=>(filas[r-1]||[])[c-1]||'',setValues(){escrituras.push(nombre);},setValue(){escrituras.push(nombre);},setNumberFormat(){return this;},setFontWeight(){return this;},setWrap(){return this;}}),
  appendRow(){escrituras.push(nombre);},deleteRow(){escrituras.push(nombre);},getDataRange:()=>({getValues:()=>filas})});
const hojasReales={Tramites:real('Tramites',tram),Reglas:real('Reglas',[['id','regla'],['1','Sea amable.']]),Conocimiento:real('Conocimiento',[['tema','texto']]),Textos:real('Textos',[['clave','texto']]),Respuestas:real('Respuestas',[['t']]),Config:real('Config',[['clave','valor']])};
const cacheMem={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Proxy,Error,Set,Map,parseInt,parseFloat,setTimeout,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){},deleteProperty(){}})},
 CacheService:{getScriptCache:()=>({get:k=>cacheMem[k]===undefined?null:cacheMem[k],put(k,v){cacheMem[k]=String(v);},remove(k){delete cacheMem[k];}})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){},hasLock:()=>true})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0',d:'4'}[f]||'2026-12-04 10:00'),sleep(){},getUuid:()=>'u',computeDigest:()=>[1,2,3],DigestAlgorithm:{MD5:1}},
 ScriptApp:{getProjectTriggers:()=>[],deleteTrigger(){},newTrigger:()=>({timeBased:()=>({after:()=>({create(){}})})})},
 UrlFetchApp:{fetch(){throw new Error('nada real: UrlFetchApp');}},
 MailApp:{sendEmail(){throw new Error('nada real: MailApp');}},GmailApp:{sendEmail(){throw new Error('nada real: GmailApp');}},
 Logger:{log(){}},Session:{getActiveUser:()=>({getEmail:()=>'x@x'}),getEffectiveUser:()=>({getEmail:()=>'x@x'}),getScriptTimeZone:()=>'America/Argentina/Buenos_Aires'},
 SpreadsheetApp:{openById(){throw new Error('nada real: SpreadsheetApp');}}};
vm.createContext(ctx); ['Code.gs','ExamenCharlas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
ctx.__reales=hojasReales; ctx.__esc=escrituras;
vm.runInContext(`
var __PROPS={PHONE_ID:'111',ANTHROPIC_KEY:'k',GEMINI_KEY:'g',IA_ABIERTAS:'siempre'};
prop_=function(k,d){return __PROPS[k]!==undefined?__PROPS[k]:(d||'');};
var __cfg=function(n){return __reales[n]||null;};
ss_=function(){return {getSheetByName:function(n){return __cfg(n);},insertSheet:function(n){throw new Error('hoja real nueva: '+n);},deleteSheet:function(){}};};
sheet_=function(n){var h=__cfg(n); if(!h) throw new Error('hoja real pedida: '+n); return h;};
var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;}; excedeMensajes_=function(){return false;};
var __resp=[]; var __llamadas=0;
iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __llamadas++; IA_CALLS++; IA_USD+=0.002; IA_ULT_MODELO=mod; return __resp.length?__resp.shift():{respuesta:'Listo.',listo:false,derivar:false,datos:{}}; };
met_=function(){}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; marcarVersion_=function(){};
`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
// 1.9.523 (A51), casos reales del 17/12 y 18/12 (datos inventados): mandó el informe del electro de un turno que ya tuvo, contestó "el turno ya lo
// tuvo" y el bot pidió días y horarios; al otro día, "solo era para adjuntar el informe, no es necesario arreglar un turno" y no le llegó a nadie.
const correr=(u,ia)=>R(`__resp.length=0; __resp.push(${JSON.stringify(ia||{respuesta:'Para darle el turno lo antes posible, ¿qué días y en qué horario puede?',listo:false,derivar:false,datos:{}})});
 exChInstalar_(); var __r; try { __r=exChCorrer_({n:'TY',v:'1.9.523',g:'turno',d:'x',
  ini:function(cat){return {tramite:'control',datos:{identificacion:exChId_({atendido_dra:'si'}),control:{modalidad:'Virtual'}},previo:['¿Me cuenta para qué es el control?']};},
  pasos:[{u:${JSON.stringify(u)}}],chk:function(){return [];}},1,'bot'); } finally { exChRestaurar_(); } __r`);
const txt=r=>r.pasos[0].sal.map(x=>x.x).join(' || ');
let r=correr('Estaba pendiente de enviarlo, el turno ya lo tuvo');
eq(r.error,'','sin error del arnés: '+r.error);
eq(/qu[eé] d[ií]as|horario/i.test(txt(r)),false,'no pide días ni horarios: '+txt(r));
eq(/No hace falta pedir otro turno/.test(txt(r)),true,'un solo mensaje: no hace falta otro turno');
eq(r.pasos[0].sal.length,1,'un solo mensaje saliente');
eq(r.pasos[0].mails.filter(m=>m.a==='Pablo').length,1,'lo que mandó le llega a Pablo');
eq(r.chat.tramite,'','el turno se saca ('+r.chat.tramite+')');
eq(r.pasos[0].errs.indexOf('turno_ya_hecho')>=0,true,'registro turno_ya_hecho');
r=correr('Solo era para adjuntar el informe medico\nNo es necesario arreglar un turno');
eq(r.chat.tramite,'','"solo era para adjuntar el informe": tampoco hay turno');
eq(/No hace falta pedir otro turno/.test(txt(r)),true,'el mismo mensaje');
r=correr('Hola, quiero confirmar el turno virtual que tengo hoy');
eq(r.chat.estado,'humano','confirmar el turno de hoy: pasa a Pablo ('+r.chat.estado+')');
eq(/qu[eé] d[ií]as|horario/i.test(txt(r)),false,'sin pedir disponibilidad: '+txt(r));
eq(r.pasos[0].errs.indexOf('turno_confirmar')>=0,true,'registro turno_confirmar');
// Camino feliz: la disponibilidad o "ya me atendí" siguen el turno como antes
r=correr('Puedo los lunes a la mañana');
eq(r.chat.tramite,'control','la disponibilidad sigue con el control');
eq(r.pasos[0].errs.indexOf('turno_ya_hecho'),-1,'sin registro');
r=correr('Sí, ya me atendí con la Dra.');
eq(r.chat.tramite,'control','"ya me atendí" no cancela el turno');
eq(/\u2014/.test(R('turnoYaHecho_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
