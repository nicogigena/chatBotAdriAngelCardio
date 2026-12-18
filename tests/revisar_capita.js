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
// 1.9.525 (Nico 18/12): pegó un padrón nuevo encima del viejo y quiere que la columna cobertura de Fichas se corrija sola (datos inventados).
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Revisar.gs'),'utf8'),ctx);
const PAD=`{'150000000011':[{par:'00',nombre:'PEREZ ANA'}],'150000000022':[{par:'00',nombre:'GOMEZ LUIS'},{par:'01',nombre:'SOSA MARTA'}],'150000000033':[{par:'01',nombre:'DIAZ ROSA'}]}`;
const run=f=>R(`(function(){ var r=capRevisar_(${JSON.stringify(f)},${PAD}); return {n:r.n,nuevas:r.filas.map(function(x){return x.nueva;}),que:r.informe.map(function(x){return x.que;})}; })()`);
const r=run([
 {afil:'150000000011',par:'00',nombre:'Ana Perez',cob:'extra cápita'},       // entró
 {afil:'150000000044',par:'00',nombre:'Jose Ruiz',cob:'cápita'},             // salió
 {afil:'150000000022',par:'01',nombre:'Marta Sosa',cob:'Cápita (Revisar)'},  // dijo que se cambió y ahora figura: confirmado
 {afil:'150000000055',par:'00',nombre:'Elisa Mora',cob:'Cápita (Revisar)'},  // dijo que se cambió y todavía no figura: sigue a revisar
 {afil:'150000000011',par:'00',nombre:'Ana Perez',cob:'cápita'},             // sin cambios
 {afil:'150000000033',par:'00',nombre:'Rosa Diaz',cob:'cápita'},             // parentesco distinto pero el nombre coincide: a revisar, no se toca
 {afil:'150000000022',par:'',nombre:'Luis Gomez',cob:''},                   // sin parentesco, el nombre coincide: completa cápita
 {afil:'150000000044',par:'00',nombre:'Jose Ruiz',cob:'PAMI con OS'}         // texto del equipo: no se pisa
]);
eq(r.nuevas,['cápita','extra cápita','cápita','Cápita (Revisar)','cápita','cápita','cápita','PAMI con OS'],'la columna cobertura después de revisar');
eq(r.n,{entro:2,salio:1,conf:1,revisar:2},'cuántos entraron, salieron, se confirmaron y quedan para revisar');
eq(r.que.some(q=>/entr[oó] a la c[aá]pita/.test(q)) && r.que.some(q=>/sali[oó] de la c[aá]pita/.test(q)) && r.que.some(q=>/confirmado/.test(q)),true,'el informe dice qué pasó con cada una');
eq(r.que.some(q=>/parentesco/.test(q)) && r.que.some(q=>/texto del equipo/.test(q)),true,'lo dudoso y lo del equipo van a revisar');
eq(/\u2014/.test(R('capRevisar_.toString()+revisarCapita.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
