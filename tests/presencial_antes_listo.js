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
// 1.9.548, examen de charlas E47 (vueltas 1 y 3): con presenciales en pausa, a "¿le sirve virtual o escribirnos la última semana?" contesta
// "Presencial. ¿Antes no hay?". La red ponía turnos_pausa_antes, pero la IA había marcado listo: la red de "falta dato" la volvía a llamar
// y al paciente le llegaba "el turno presencial hoy tarda más de un mes… ¿qué días y en qué horario puede?".
const esc=`({n:'P47',v:'1.9.548',g:'turno',d:'x',props:{TURNOS_PRESENCIALES:'no'},
 ini:function(cat){return {tramite:'control',datos:{identificacion:exChId_({sexo:'Femenino'}),control:exChDatos_(cat,'control','modalidad')},previo:['¿Le sirve uno virtual, o prefiere escribirnos la última semana de diciembre?'],padron:[]};},
 pasos:[{u:'Presencial. ¿Antes no hay?'}],chk:function(){return [];}})`;
const T='Entiendo. Lamentablemente, el turno presencial hoy tarda más de un mes. Pablo le asigna el turno, así que ¿qué días y en qué horario puede?';
const correr=(listo)=>R(`__resp.length=0; for(var i=0;i<4;i++) __resp.push({respuesta:${JSON.stringify(T)},listo:${listo},derivar:false,tramite:'control',datos:{modalidad:'Presencial'}}); exChInstalar_(); var __r; try { __r=exChCorrer_(${esc},1,'bot'); } finally { exChRestaurar_(); } __r`);
for (const listo of [true,false]) {
  const r=correr(listo), s=r.pasos[0].sal.map(x=>x.x).join(' | ');
  eq(r.error,'','sin error del arnés ('+listo+'): '+r.error);
  eq(/^Para presencial no hay antes/.test(s),true,'llega turnos_pausa_antes (listo='+listo+'): '+s.slice(0,100));
  eq(/m[aá]s de un mes/.test(s),false,'no llega el texto de la IA (listo='+listo+')');
  eq(r.pasos[0].errs.indexOf('presencial_pregunta')>=0,true,'registro presencial_pregunta (listo='+listo+')');
  eq(r.chat.tramite,'control','el turno queda abierto (listo='+listo+')');
  eq(/^cerrado:/.test(r.chat.nota||''),false,'no se cierra (listo='+listo+')');
  eq(r.mails.length,0,'no sale ningún mail (listo='+listo+')');
}
// 1.9.552 (E47, 1 de 3 con la 1.9.548, la vuelta con una llamada a Sonnet de más): la IA marcó pregunta_campo = modalidad (ya cargada) y la red
// "ya anotado" la rehacía con el modelo mayor, que pisaba turnos_pausa_antes. La segunda respuesta simulada trae otro texto: tiene que ganar la fija.
R(`var __roles=[]; var __viejo=iaLlamar_; iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol); return __viejo.apply(null,arguments); };`);
const T2='Lamentablemente, hoy el turno presencial tarda más de un mes. Con eso Pablo le asigne el turno presencial. ¿Prefiere presencial o virtual?';
for (const pc of ['modalidad','motivo_control']) {
  R('__roles.length=0');
  const r=R(`__resp.length=0; __resp.push({respuesta:${JSON.stringify(T)},listo:false,derivar:false,tramite:'control',pregunta_campo:'${pc}',datos:{modalidad:'Presencial'}}); for(var i=0;i<3;i++) __resp.push({respuesta:${JSON.stringify(T2)},listo:false,derivar:false,tramite:'control',datos:{}}); exChInstalar_(); var __r; try { __r=exChCorrer_(${esc},1,'bot'); } finally { exChRestaurar_(); } __r`);
  const s=r.pasos[0].sal.map(x=>x.x).join(' | ');
  eq(/^Para presencial no hay antes/.test(s),true,'gana turnos_pausa_antes con pregunta_campo='+pc+': '+s.slice(0,90));
  eq(R('__roles.join(",")').indexOf('ya anotado'),-1,'no se llama a "ya anotado" ('+pc+')');
  eq(r.pasos[0].errs.indexOf('pregunta_anotado'),-1,'sin registro pregunta_anotado ('+pc+')');
}
// camino feliz: sin respuesta fija, "ya anotado" sigue frenando la repregunta de un dato cargado
R('__roles.length=0');
const esc2=esc.replace("'Presencial. ¿Antes no hay?'","'Virtual'");
const r3=R(`__resp.length=0; __resp.push({respuesta:'¿Cuál es el motivo del control?',listo:false,derivar:false,tramite:'control',pregunta_campo:'motivo_control',datos:{modalidad:'Virtual'}}); for(var i=0;i<3;i++) __resp.push({respuesta:'¿Qué días y en qué horario puede?',listo:false,derivar:false,tramite:'control',datos:{}}); exChInstalar_(); var __r; try { __r=exChCorrer_(${esc2},1,'bot'); } finally { exChRestaurar_(); } __r`);
eq(r3.pasos[0].errs.indexOf('pregunta_anotado')>=0,true,'sin respuesta fija, la red de "ya anotado" sigue andando');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
