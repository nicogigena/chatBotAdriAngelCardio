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
// 1.9.520, caso real del 18/12 (datos inventados): escribe la hija, "hice el cambio de médico de cabecera" y, a "¿Ya se atendió con la
// Dra. Angel por PAMI, o sería su primera consulta?", "Sería la primera". La IA dejó primera_vez en la cola sin arrancarlo: el chat siguió en
// identificación, preguntó la fecha y el peso igual, y la ficha nunca se creó en la hoja Fichas (el equipo la cargaba a mano).
const preg='Bien, Victoria. ¿Su mamá ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?';
const escen=(resp)=>`({n:'PC',v:'1.9.520',g:'turno',d:'x',
  ini:function(cat){return {tramite:'identificacion',pendientes:['primera_vez'],datos:{identificacion:exChId_({atendido_dra:''})},previo:['${preg}']};},
  pasos:[{u:'${resp}'}],chk:function(){return [];}})`;
const correr=(resp,ia)=>R(`__resp.length=0; __resp.push(${JSON.stringify(ia)});
 exChInstalar_(); var __r; try { __r=exChCorrer_(${escen(resp)},1,'bot'); } finally { exChRestaurar_(); } __r`);
const IA={respuesta:'Entendido. Para pedirle el turno, ¿me indica la fecha de nacimiento de su mamá?',tramite:'',listo:false,derivar:false,datos:{},pedidos:['primera_vez']};
const r1=correr('Sería la primera',IA);
eq(r1.error,'','sin error del arnés: '+r1.error);
eq(/^no/.test(String(r1.chat.datos.identificacion.atendido_dra||'')),true,'"Sería la primera" queda anotado como sin primera consulta: '+r1.chat.datos.identificacion.atendido_dra);
eq(r1.chat.tramite,'primera_vez','arranca el turno de primera vez que estaba en la cola ('+r1.chat.tramite+')');
eq(String(r1.chat.pend||''),'','la cola queda vacía');
eq(r1.pasos[0].errs.indexOf('pedido_de_cola')>=0 && r1.pasos[0].errs.indexOf('atendido_codigo')>=0,true,'registros pedido_de_cola y atendido_codigo: '+JSON.stringify(r1.pasos[0].errs));
eq(!!r1.chat.datos._frow,true,'la ficha queda creada en la hoja Fichas (fila '+r1.chat.datos._frow+')');
// "Sí" a la misma pregunta: control
const r2=correr('Sí',IA);
eq(/^si/.test(String(r2.chat.datos.identificacion.atendido_dra||'')),true,'"Sí" queda anotado como ya atendida');
eq(r2.chat.tramite,'control','el turno de la cola pasa a control ('+r2.chat.tramite+')');
// Camino feliz: sin saber si se atendió (contesta otra cosa) no se arranca el turno: la pregunta la hace la IA
const r3=correr('Ahora la tiene a usted como médica de cabecera',Object.assign({},IA,{respuesta:'¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'}));
eq(r3.chat.tramite,'identificacion','sin la respuesta no arranca el turno ('+r3.chat.tramite+')');
eq(String(r3.chat.pend||'').indexOf('primera_vez')>=0,true,'el turno sigue en la cola');
eq(/\u2014/.test(R('pedidoDeCola_.toString()+turnoDicho_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
