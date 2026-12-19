// 1.9.544 (caso real del 18/12): la respuesta a si ya se atendió con la Dra. quedó varios mensajes atrás; sin anotarla, turnoSinSaber_ vaciaba
// el trámite en cada turno y la ficha no se guardaba en Fichas. turnoDicho_ ahora la busca en la charla.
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
R(`logError_=function(w,o,c,d){ (globalThis.__log=globalThis.__log||[]).push(o+':'+c); };`);
const PREG='Bien, Pablo le va a asignar el turno. ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?';
function correr(msgs, atend){
  ctx.__m=msgs; R(`__log=[]; var __c={wa_id:'5491100000000',datos:JSON.stringify({identificacion:{atendido_dra:${JSON.stringify(atend||'')}}})}; turnoDicho_(__c,__m);`);
  return R(`JSON.parse(__c.datos).identificacion.atendido_dra||''`);
}
// Caso real anonimizado (18/12): la respuesta quedó varios mensajes atrás y la ficha siguió después.
const charla=[{role:'user',content:'Hice el cambio de médico de cabecera'},{role:'assistant',content:PREG},
  {role:'user',content:'Ahora la tiene como médica de cabecera'},{role:'user',content:'Seria la primera'},
  {role:'assistant',content:'Gracias. ¿Cuánto pesa su mamá y cuánto mide?'},{role:'user',content:'60 kilos y 1,58'},
  {role:'assistant',content:'Gracias. ¿Cuál es el estado civil de su mamá?'},{role:'user',content:'Viuda'}];
eq(/^no/.test(correr(charla)),true,'anota primera vez aunque la respuesta quedó atrás');
eq(R('__log.join(",")').includes('atendido_codigo:no'),true,'deja el registro');
// "Sí" varios mensajes atrás: control
const si=charla.slice(); si[3]={role:'user',content:'Si'}; si.splice(2,1);
eq(/^si/.test(correr(si)),true,'anota control');
// Camino de siempre: la respuesta es lo último
eq(/^no/.test(correr([{role:'assistant',content:PREG},{role:'user',content:'No'}])),true,'último intercambio sigue andando');
// Lo que contestó no es corto ni claro: no se adivina
const largo=[{role:'assistant',content:PREG},{role:'user',content:'mire le explico que mi mamá cambió de médico hace poco y no sé bien cómo es'},{role:'assistant',content:'¿Cuánto pesa?'},{role:'user',content:'60'}];
eq(correr(largo),'','dudoso no se anota');
// Ya anotado: no se pisa
eq(correr(charla,'si (01/12/2026)'),'si (01/12/2026)','no pisa lo anotado');
// Una respuesta a otra pregunta ("No" a alergias) no cuenta: solo lo que vino justo después de la pregunta
const otra=[{role:'assistant',content:PREG},{role:'assistant',content:'¿Tiene alergias?'},{role:'user',content:'No'}];
eq(correr(otra),'','el No a otra pregunta no cuenta');
console.log(fa?'FALLAS '+fa:'ok '+ok);
