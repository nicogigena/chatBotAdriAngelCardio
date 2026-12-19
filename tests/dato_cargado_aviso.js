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
// 1.9.562, caso real (19/12 9:57, datos inventados): con el peso ya anotado la IA lo volvió a preguntar; la red de "dato ya cargado" rehízo la
// respuesta con un aviso que nombraba las preguntas médicas de ejemplo ("desde cuándo") y salió "¿Cuánto tiempo hace que tiene estas molestias?".
R(`var __sis=[]; var __ia0=iaLlamar_; iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ if(rol==='dato ya cargado') __sis.push(JSON.stringify(sis)); return __ia0(wa,mod,sis,herr,msgs,rol); };`);
const escen=`({n:'DC',v:'1.9.562',g:'ficha',d:'x',
  ini:function(cat){return {tramite:'ficha_clinica',datos:{identificacion:exChId_({ficha_clinica:''}),ficha_clinica:{peso:'60',altura:'1,58'}},previo:['¿Cuál es su estado civil?'],padron:[]};},
  pasos:[{u:'Casada hace cuarenta años con mi esposo'}],chk:function(){return [];}})`;
const correr=(resps)=>R(`__sis.length=0; __resp.length=0; __resp.push({sexo:'Femenino'}); ${resps.map(x=>'__resp.push('+x+');').join(' ')} exChInstalar_(); var __r; try { __r=exChCorrer_(${escen},1,'bot'); } finally { exChRestaurar_(); } __r.sis=__sis.slice(); __r`);
const peso=`{respuesta:'Gracias. ¿Cuánto pesa y cuánto mide?',listo:false,derivar:false,datos:{}}`;
const medica=`{respuesta:'Gracias. ¿Cuánto tiempo hace que tiene estas molestias?',listo:false,derivar:false,datos:{}}`;
const buena=`{respuesta:'Gracias. ¿Hasta qué nivel estudió?',listo:false,derivar:false,datos:{}}`;
const r1=correr([peso,medica,buena]);
eq(r1.error,'','sin error del arnés: '+r1.error);
const s1=r1.pasos[0].sal.map(x=>x.x).join(' | ');
eq(r1.pasos[0].errs.indexOf('pide_dato_cargado')>=0,true,'salta la red del dato ya cargado');
eq(r1.sis.length>0,true,'se rehízo con el aviso');
eq(r1.sis.some(x=>/IMPORTANTE: tu mensaje anterior[^.]*(desde cu[aá]ndo|preguntas m[eé]dicas)/.test(x)),false,'el aviso del dato cargado no nombra preguntas médicas');
eq(r1.sis.some(x=>/ya est[aá] anotado/.test(x)),true,'el aviso dice que el dato ya está anotado');
eq(/molestias/.test(s1),false,'la pregunta médica de la respuesta rehecha no sale: '+s1);
eq(/nivel estudi/.test(s1),true,'sale la respuesta buena: '+s1);
// La pregunta médica sigue con su aviso propio
const r2=correr([medica,buena]);
eq(r2.sis.some(x=>/preguntas m[eé]dicas/.test(x)),true,'con una pregunta médica, el aviso lo dice');
eq(/nivel estudi/.test(r2.pasos[0].sal.map(x=>x.x).join(' ')),true,'y sale la buena');
// preguntaMedica_ reconoce las variantes
eq(R(`preguntaMedica_('¿Cuánto tiempo hace que tiene estas molestias?')`),true,'cuánto tiempo hace que tiene');
eq(R(`preguntaMedica_('¿Hace cuánto que le duele?')`),true,'hace cuánto que');
eq(R(`preguntaMedica_('¿Cuánto tiempo hace que se atiende con la Dra.?')`),false,'no es médica: se atiende');
eq(R(`preguntaMedica_('¿Hasta qué nivel estudió?')`),false,'pregunta de la ficha');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
