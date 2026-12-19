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
// 1.9.572, examen BotHaiku10 E22 con Haiku (datos inventados): la derivación a cardiología pasó a Natalia en el primer turno, sin la ficha
const escen=(pasos)=>`({n:'FS',v:'1.9.572',g:'ficha',d:'x',props:{FICHA_PRESENTACION:'si'},
  ini:function(cat){return {tramite:'',datos:{identificacion:exChId_({ficha_clinica:''})},previo:['¿En qué le puedo ayudar?'],padron:[]};},
  pasos:${JSON.stringify(pasos.map(u=>({u:u})))},chk:function(){return [];}})`;
const correr=(pasos,resps)=>R(`__resp.length=0; __resp.push({sexo:'Femenino'}); ${resps.map(x=>'__resp.push('+x+');').join(' ')} exChInstalar_(); var __r; try { __r=exChCorrer_(${escen(pasos)},1,'bot'); } finally { exChRestaurar_(); } __r`);
const sal=(r,i)=>r.pasos[i].sal.map(x=>x.x).join(' | ');
const PIDE='Necesito una derivación a cardiología, me dan palpitaciones';
const deriva=`{respuesta:'Le paso su pedido a Natalia para que lo gestione.',listo:false,derivar:true,derivar_a:'Natalia',motivo:'derivación a cardiología',tramite:'derivacion_especialista',datos:{especialidad:'Cardiología',motivo:'palpitaciones'}}`;
// 1) Deriva en el primer turno, con todos los datos: arranca la ficha (la presentación), sin mail ni humano
const r1=correr([PIDE],[deriva]);
eq(r1.error,'','sin error del arnés: '+r1.error);
eq(r1.chat.estado,'bot','no pasa al equipo');
eq(r1.mails.length,0,'sin mail a Natalia: '+JSON.stringify(r1.mails.map(m=>m.a)));
eq(r1.chat.tramite,'ficha_clinica','arranca la ficha');
eq((r1.chat.datos||{})._espera,'derivacion_especialista','la derivación espera la ficha');
eq(/como si estuviera en la consulta/.test(sal(r1,0)),true,'sale la presentación: '+sal(r1,0));
eq(/le paso su pedido a natalia/i.test(sal(r1,0)),false,'sin la promesa de la IA');
eq(r1.pasos[0].errs.indexOf('ficha_promesa_quitada')>=0,true,'registro ficha_promesa_quitada');
// 2) Deriva con una pregunta (la vuelta 1 de E22): sin el mail "Pide hablar con alguien del equipo", sigue la charla
const r2=correr([PIDE],[`{respuesta:'Le aviso a Natalia. ¿Quién le indicó la derivación?',listo:false,derivar:true,derivar_a:'Natalia',motivo:'x',tramite:'derivacion_especialista',datos:{especialidad:'Cardiología',motivo:'palpitaciones'}}`]);
eq(r2.mails.length,0,'derivar con pregunta y sin ficha: sin mail');
eq(r2.pasos[0].errs.indexOf('derivar_con_pregunta'),-1,'no queda derivar_con_pregunta');
eq(r2.chat.estado,'bot','sigue el bot');
// 3) Lo que tiene que seguir derivando: pide una persona, o es para la Dra.
const r3=correr(['Quiero hablar con una persona del equipo por la derivación'],[deriva]);
eq(r3.pasos[0].errs.indexOf('ficha_promesa_quitada'),-1,'pide una persona: no la frena');
const r4=correr(['La Dra. me dijo en la consulta que me hacía la derivación y no aparece'],[`{respuesta:'Se lo paso a la Dra.',listo:false,derivar:true,derivar_a:'Adriana',motivo:'consulta',tramite:'derivacion_especialista',datos:{}}`]);
eq(r4.chat.estado,'humano','para la Dra.: deriva');
// 4) Con la ficha ya completa (por el bot), la derivación no se frena
const r5=R(`__resp.length=0; __resp.push({sexo:'Femenino'}); __resp.push(${deriva}); exChInstalar_(); var __r; try { __r=exChCorrer_(({n:'FS2',v:'x',g:'ficha',d:'x',ini:function(cat){return {tramite:'',datos:{identificacion:exChId_({ficha_clinica:'si (18/12/2026)'})},previo:['¿En qué le puedo ayudar?'],padron:[]};},pasos:[{u:${JSON.stringify(PIDE)}}],chk:function(){return [];}}),1,'bot'); } finally { exChRestaurar_(); } __r`);
eq(r5.pasos[0].errs.indexOf('ficha_promesa_quitada'),-1,'ficha completa: no la frena');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
