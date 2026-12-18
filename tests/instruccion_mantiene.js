// 1.9.538 (A74, caso real del 18/12, datos inventados): después de "Iniciar derivación a especialista: Hepatólogo" la IA pasó a otra_orden
// ("¿Qué necesita exactamente? kinesiología, un bastón…") y el motivo quedó en otra_orden.para_que. Con la instrucción activa, el trámite se mantiene.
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

const esc=(n,u)=>`({n:'${n}',v:'1.9.538',g:'orden',d:'x',
  ini:function(cat){return {tramite:'derivacion_especialista',pendientes:[],datos:{identificacion:exChId_(),derivacion_especialista:{especialidad:'Hepatología'},_instr:{t:'Iniciar derivación a especialista (derivacion_especialista). Tener en cuenta: Hepatologo',ts:Date.now(),tr:'derivacion_especialista',quien:'Pablo'}},previo:[],padron:[]};},
  pasos:[{u:${JSON.stringify(u)}}],chk:function(){return [];}})`;
const IAo=`{respuesta:'Bien. ¿Qué necesita exactamente? Por ejemplo kinesiología, un bastón o una silla de ruedas.',tramite:'otra_orden',listo:false,derivar:false,datos:{para_que:'por la hepatitis C que tengo'}}`;
const run=(e)=>R(`__resp.length=0; __resp.push(${IAo}); exChInstalar_(); var __r; try { __r=exChCorrer_(${e},1,'bot'); } finally { exChRestaurar_(); } __r`);
const r1=run(esc('I1','Es por la hepatitis C que tengo, me controla el hepatólogo'));
eq(r1.error,'','sin error: '+r1.error);
eq(r1.chat.nota,'cerrado:derivacion_especialista','con el motivo, se cierra la derivación (no otra orden)');
eq(r1.pasos[0].mails.filter(m=>m.a==='Natalia' && /Derivaci/.test(m.s||'')).length,1,'le llega a Natalia la derivación');
eq(r1.chat.datos.otra_orden===undefined || !r1.chat.datos.otra_orden.para_que,true,'nada en otra_orden');
const t1=r1.pasos[0].sal.map(x=>x.x).join(' ');
eq(/bast[oó]n|kinesio|silla/i.test(t1),false,'la respuesta no habla de la otra orden: '+t1.slice(0,150));
eq(r1.pasos[0].errs.indexOf('instruccion_mantiene')>=0,true,'queda instruccion_mantiene');
const r2=run(esc('I2','Además necesito la orden para una silla de ruedas'));
eq(r2.chat.tramite,'otra_orden','si pide algo nuevo con todas las letras, cambia');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
