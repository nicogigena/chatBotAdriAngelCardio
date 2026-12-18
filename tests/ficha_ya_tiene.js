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
// 1.9.518, caso real del 18/12 (datos inventados): a mitad de la ficha la paciente dijo que la Dra. ya tiene su historia clínica. Lo contestó el
// equipo: es requisito del consultorio tener la ficha completa para hacerle las gestiones. Ahora lo dice el bot, en el mismo mensaje que la
// pregunta siguiente, una vez por charla.
const escen=(pasos)=>`({n:'FY',v:'1.9.518',g:'ficha',d:'x',
  ini:function(cat){return {tramite:'ficha_clinica',datos:{identificacion:exChId_({ficha_clinica:''}),_espera:'receta'},previo:['¿Cuánto pesa y cuánto mide, aunque sea aproximado?'],padron:[]};},
  pasos:${JSON.stringify(pasos.map(u=>({u:u})))},chk:function(){return [];}})`;
const correr=(pasos,resps)=>R(`__resp.length=0; ${resps.map(x=>'__resp.push('+x+');').join(' ')} exChInstalar_(); var __r; try { __r=exChCorrer_(${escen(pasos)},1,'bot'); } finally { exChRestaurar_(); } __r`);
const preg=`{respuesta:'¿Cuánto pesa y cuánto mide, aunque sea aproximado?',listo:false,derivar:false,datos:{}}`;
const r1=correr(['La doctora ya tiene mi historia clínica','La doctora ya tiene mi historia clínica, le dije'],[preg,preg]);
eq(r1.error,'','sin error del arnés: '+r1.error);
const s1=r1.pasos[0].sal.map(x=>x.x);
eq(s1.length,1,'un solo mensaje');
eq(/^Entiendo\. Igual, es un requisito del consultorio tener la ficha completa/.test(s1[0]||''),true,'arranca con el requisito: '+String(s1[0]).slice(0,120));
eq(/pesa/.test(s1[0]||''),true,'y sigue con la pregunta, en el mismo mensaje');
eq(r1.pasos[0].errs.indexOf('ficha_ya_tiene')>=0,true,'registro ficha_ya_tiene');
eq(/requisito del consultorio/.test(r1.pasos[1].sal.map(x=>x.x).join(' ')),false,'la segunda vez no se repite');
// camino feliz: una respuesta común no lleva el aviso
const r2=correr(['60 kilos y 1,60'],[`{respuesta:'¿Tiene alguna alergia?',listo:false,derivar:false,datos:{ficha_clinica:{peso:'60',altura:'1,60'}}}`]);
eq(/requisito del consultorio/.test(r2.pasos[0].sal.map(x=>x.x).join(' ')),false,'una respuesta común no lleva el aviso');
// frases
const RE=t=>R(`FICHA_YA_TIENE_RE.test(${JSON.stringify(t)})`);
eq([RE('la dra ya tiene mi historia clinica'),RE('Ya le di todos mis datos'),RE('ya hice la ficha el año pasado'),RE('Ustedes ya tienen mis datos')],[true,true,true,true],'reconoce las formas comunes');
eq([RE('tengo historia de diabetes'),RE('ya me atendí con la Dra.')],[false,false],'no confunde otras frases');
eq(/\u2014/.test(R('FICHA_YA_TIENE_RE.toString()+txt_("ficha_ya_tiene")')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
