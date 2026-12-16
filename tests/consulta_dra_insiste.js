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
// 1.9.510 (Nico, 16/12): lo que va a la Dra. queda con la etiqueta "Revisar Dra.", y si la IA quiere pasarle algo a la Dra. por segunda vez en la charla
// (el paciente insiste con lo mismo), se deriva entero aunque la IA haya escrito una pregunta. Datos inventados.
const conPreg=`{derivar:true,derivar_a:'Adriana',motivo:'quiere que la Dra. le indique algo para el dolor',respuesta:'Le aviso a la Dra. Angel. Mientras tanto, ¿toma alguna otra medicación?',listo:false,datos:{}}`;
const correr=(pasos,ias)=>R(`__resp.length=0; ${ias.map(x=>'__resp.push('+x+');').join(' ')}
 exChInstalar_(); var __r; try { __r=exChCorrer_({n:'DI',v:'1.9.510',g:'x',d:'x',ini:function(cat){return {tramite:'',datos:{identificacion:exChId_()},previo:['¿En qué le puedo ayudar?'],padron:[]};},pasos:${JSON.stringify(pasos)},chk:function(){return [];}},1,'bot'); } finally { exChRestaurar_(); } __r`);
// 1) la primera vez con pregunta: sigue el bot (1.9.477), mail a la Dra.
let r=correr([{u:'Quiero que la doctora me indique algo para el dolor de espalda'}],[conPreg]);
eq(r.error,'','sin error del arnés: '+r.error);
eq(r.chat.estado,'bot','la primera vez sigue el bot');
eq(r.mails.some(m=>/Dra|Adriana/.test(m.a+' '+m.s)),true,'le llega el aviso a la Dra.: '+JSON.stringify(r.mails.map(m=>m.a+': '+m.s)));
// 2) insiste con lo mismo: se deriva entero, sin pregunta y con la etiqueta
r=correr([{u:'Quiero que la doctora me indique algo para el dolor de espalda'},{u:'No, necesito que la doctora me diga qué tomar para el dolor'}],[conPreg,conPreg]);
const t2=r.pasos[1].sal.map(x=>x.x).join(' ');
eq(r.chat.estado,'humano','la segunda vez el chat pasa al equipo');
eq(/\?/.test(t2),false,'el mensaje no pregunta nada: '+t2);
eq(/se lo paso a la Dra\. Angel/.test(t2),true,'le dice que se lo pasa a la Dra.');
eq(r.chat.etiquetas.indexOf('Revisar Dra.')>=0,true,'etiqueta Revisar Dra.: '+JSON.stringify(r.chat.etiquetas));
// 3) derivación directa a la Dra. (regla CONSULTAS PARA LA DRA.): también con la etiqueta
r=correr([{u:'La doctora le dio un remedio y no recordamos el nombre'}],[`{derivar:true,derivar_a:'Adriana',motivo:'remedio sin nombre',respuesta:'Listo, se lo paso a la Dra. Angel para que lo vea. Le escribimos por este chat.',listo:false,datos:{}}`]);
eq([r.chat.estado,r.chat.etiquetas.indexOf('Revisar Dra.')>=0],['humano',true],'la derivación a la Dra. lleva la etiqueta');
// 4) camino feliz: derivar a Pablo no pone la etiqueta de la Dra.
r=correr([{u:'Quiero hablar con Pablo'}],[`{derivar:true,derivar_a:'Pablo',motivo:'pide hablar con Pablo',respuesta:'Listo, ya le aviso a Pablo para que le escriba.',listo:false,datos:{}}`]);
eq(r.chat.etiquetas.indexOf('Revisar Dra.'),-1,'a Pablo, sin la etiqueta de la Dra.');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
