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
// 1.9.548, examen de charlas E63 (vueltas 1 y 3): cerrado un pedido, manda la foto de sus controles de presión con un comentario. La IA contestaba
// "¿Algo más que quiera mandar?" y, por el signo de pregunta, el aviso "Mandó algo más" no salía: a Pablo no le llegaba nada.
const esc=(u,extra)=>`({n:'AM',v:'1.9.549',g:'trato',d:'x',libre:true,props:{ALGO_MAS_ESPERA_MIN:'0'},
 ini:function(cat){return ${extra||"{tramite:'',nota:'cerrado:control',datos:{identificacion:exChId_({sexo:'Femenino'}),_pedidos:[{t:'control',ts:Date.now()-3600000}]},previo:['Listo, ya le pasé su pedido a Pablo. Él le asigna el turno.'],padron:[]}"};},
 pasos:[{u:${JSON.stringify(u)},foto:{tipo:'estudio'}}],chk:function(){return [];}})`;
const correr=(u,resp,extra)=>R(`__resp.length=0; for(var i=0;i<3;i++) __resp.push(${resp}); exChInstalar_(); var __r; try { __r=exChCorrer_(${esc(u,extra)},1,'bot'); } finally { exChRestaurar_(); } __r`);
const U='Le mando las fotos de mis controles de presión de esta semana para que la doctora los vea cuando me den el turno';
const n=r=>r.mails.filter(m=>m.a==='Pablo'&&/algo m[aá]s/i.test(m.s)).length;
const ia=t=>`{respuesta:${JSON.stringify(t)},listo:false,derivar:false,tramite:'',datos:{}}`;
let r=correr(U,ia('Gracias, se lo paso a Pablo para que la doctora lo vea. ¿Algo más que quiera mandar?'));
eq(r.error,'','sin error del arnés: '+r.error);
eq(n(r),1,'con "¿Algo más que quiera mandar?" sale el aviso');
eq(r.chat.tramite,'','no abre otro trámite');
r=correr(U,ia('Gracias, se lo paso a Pablo.'));
eq(n(r),1,'camino feliz: sin pregunta, sale como antes');
// una pregunta de un dato sí frena (puede ser que esté pidiendo otra cosa)
r=correr(U,ia('¿Estas fotos son para el control que pidió o para otra consulta?'));
eq(n(r),0,'una pregunta de verdad frena el aviso');
// con un trámite en curso, cualquier pregunta frena
r=correr(U,ia('¿Algo más que quiera mandar?'),"{tramite:'control',datos:{identificacion:exChId_({sexo:'Femenino'}),control:{motivo_control:'control'},_pedidos:[{t:'control',ts:Date.now()-3600000}]},previo:['¿Qué días puede?'],padron:[]}");
eq(n(r),0,'con un trámite en curso, frena');
const RE=t=>R(`ALGO_MAS_PREG_RE.test(${JSON.stringify(t)})`);
eq([RE('¿Algo más que quiera mandar?'),RE('¿Quiere agregar algo?'),RE('¿Necesita algo más?')],[true,true,true],'reconoce el relleno');
// 1.9.551 (examen E63): con más de 60 letras después de "algo más" no se reconocía y la foto no le llegaba a Pablo
eq([RE('¿Quiere contarme algo más sobre cómo se siente, o le queda alguna otra consulta para hoy?'),RE('¿Le queda alguna otra consulta para hoy?')],[true,true],'reconoce el relleno largo');
eq([RE('¿Qué días puede?'),RE('¿Cuánto pesa?')],[false,false],'no confunde preguntas de datos');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
