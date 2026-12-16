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
// 1.9.514 (A48, caso real del 16/12, datos inventados): en una receta o una orden, la familiar contó "le está doliendo mucho la zona lumbar" y "me
// preocupa el tramadol que tomó". Antes solo el turno guardaba los síntomas. Ahora cualquier pedido: va al mail como "contó: …" y el bot dice
// "Lo anoto para la Dra." en el mismo mensaje, sin consejo médico y sin derivar.
const correr=(esc,resps)=>R(`__resp.length=0; ${resps.map(x=>'__resp.push('+x+');').join(' ')} exChInstalar_(); var __r; try { __r=exChCorrer_(${esc},1,'bot'); } finally { exChRestaurar_(); } __r`);
// 1) derivación: lo cuenta al pedirla y se cierra
const escD=`({n:'SP',v:'1.9.514',g:'deriv',d:'x',ini:function(cat){return {tramite:'derivacion_especialista',datos:{identificacion:exChId_(),derivacion_especialista:{especialidad:'Traumatología'}},previo:['¿Para qué necesita la derivación a traumatología?'],padron:[]};},
  pasos:[{u:'Le está doliendo mucho la zona lumbar desde hace semanas. Me preocupa el tramadol que tomó por su cuenta.'}],chk:function(){return [];}})`;
const r1=correr(escD,[`{respuesta:'Gracias. ¿Algún médico le indicó la derivación?',listo:false,derivar:false,datos:{derivacion_especialista:{motivo:'dolor lumbar'}}}`]);
eq(r1.error,'','sin error del arnés: '+r1.error);
const t1=r1.pasos[0].sal.map(x=>x.x).join(' ');
eq(/^Lo anoto para la Dra\./.test(t1),true,'"Lo anoto para la Dra." adelante, en el mismo mensaje: '+t1.slice(0,120));
eq(r1.pasos[0].sal.length,1,'un solo mensaje');
eq(/dolor|preocupa/i.test(String((r1.chat.datos.derivacion_especialista||{})._sintomas||'')),true,'queda en el pedido para el mail: '+JSON.stringify((r1.chat.datos.derivacion_especialista||{})._sintomas));
eq(r1.chat.estado,'bot','no se deriva el chat');
eq(r1.pasos[0].errs.indexOf('sintomas_pedido')>=0,true,'registro sintomas_pedido');
// 2) la IA ya lo dijo: no se repite
const r2=correr(escD,[`{respuesta:'Lo anoto para la Dra. ¿Algún médico le indicó la derivación?',listo:false,derivar:false,datos:{}}`]);
eq((r2.pasos[0].sal.map(x=>x.x).join(' ').match(/Lo anoto/g)||[]).length,1,'no se repite si la IA ya lo dijo');
// 3) camino feliz: "la de la presión" nombra un remedio, no es un síntoma
const escR=`({n:'SR',v:'1.9.514',g:'deriv',d:'x',ini:function(cat){return {tramite:'derivacion_especialista',datos:{identificacion:exChId_(),derivacion_especialista:{especialidad:'Cardiología'}},previo:['¿Para qué necesita la derivación a cardiología?'],padron:[]};},
  pasos:[{u:'Para control de la presión, me lo pidió el médico de cabecera.'}],chk:function(){return [];}})`;
const r3=correr(escR,[`{respuesta:'Gracias. ¿Tiene la orden?',listo:false,derivar:false,datos:{derivacion_especialista:{motivo:'control de la presión'}}}`]);
eq(/Lo anoto para la Dra/.test(r3.pasos[0].sal.map(x=>x.x).join(' ')),false,'"control de la presión" no es un síntoma');
// 4) el mail lleva la línea "contó"
eq(/if \(String\(val\._sintomas \|\| ''\)\.trim\(\)\) lineas\.push\('- contó: '/.test(R('Object.keys(this).filter(function(k){return typeof this[k]==="function";},this).map(function(k){return this[k].toString();},this).join("\\n")')),true,'el mail de cualquier pedido lleva "contó:"');
// 5) receta: lo cuenta mientras junta los remedios
eq(R(`(function(){ var c={wa_id:'1',tramite:'receta',datos:'{}'}; var d={}; var x=sintomasPedido_(c,d,[{role:'user',content:'Losartán 50 mg. Mi mamá está muy dolorida de la cintura.'}]); return [x, d.receta&&d.receta._sintomas]; })()`),[true,'Mi mamá está muy dolorida de la cintura.'],'en la receta también');
eq(R(`sintomasPedido_({wa_id:'1',tramite:'receta'},{},[{role:'user',content:'Paracetamol para el dolor, 1 por día'}])`),false,'"para el dolor" en un remedio no cuenta');
eq(/\u2014/.test(R('sintomasPedido_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
