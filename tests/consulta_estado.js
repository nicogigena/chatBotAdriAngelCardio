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
// 1.9.566, caso real (18/12, datos inventados): "Las recetas para cuando estarán listas ?" con la receta pedida hace 2 días: la IA abrió una receta nueva
const escen=(pasos,horas,tipo,a)=>`({n:'CE',v:'1.9.566',g:'estado',d:'x',
  ini:function(cat){return {tramite:'',datos:{identificacion:exChId_({}),_pedidos:[{t:'${tipo||'receta'}',ts:Date.now()-${horas}*3600000,a:'${a||'Natalia'}'}]},previo:['¿En qué le puedo ayudar?'],padron:[]};},
  pasos:${JSON.stringify(pasos.map(u=>({u:u})))},chk:function(){return [];}})`;
const abre=`{respuesta:'Bien, Natalia le va a preparar las recetas.',listo:false,derivar:false,tramite:'receta',datos:{}}`;
const correr=(pasos,horas,tipo,a)=>R(`__resp.length=0; __llamadas=0; __resp.push({sexo:'Femenino'}); __resp.push(${abre}); __resp.push(${abre}); exChInstalar_(); var __r; try { __r=exChCorrer_(${escen(pasos,horas,tipo,a)},1,'bot'); } finally { exChRestaurar_(); } __r.ia=__llamadas; __r`);
const sal=(r,i)=>r.pasos[i].sal.map(x=>x.x).join(' | ');
const r1=correr(['Las recetas para cuando estarán listas ?'],20);
eq(r1.error,'','sin error del arnés: '+r1.error);
eq(/ya la tiene el equipo/.test(sal(r1,0)) && /48 horas/.test(sal(r1,0)),true,'menos de 48 h: el mensaje fijo: '+sal(r1,0));
eq(r1.pasos[0].sal.length,1,'un solo mensaje');
eq(String(r1.chat.tramite||''),'','no se abre una receta');
eq(r1.chat.estado,'bot','no se deriva');
eq(r1.pasos[0].errs.indexOf('consulta_estado')>=0,true,'registro consulta_estado');
// Más de 48 h: a quien lo recibió
const r2=correr(['¿Ya están listas las recetas?'],60);
eq(r2.chat.estado,'humano','más de 48 h: se deriva');
eq(r2.mails.some(m=>m.a==='Natalia'),true,'el aviso va a Natalia');
eq(/registrada el/.test(sal(r2,0)),true,'le dice que quedó registrada: '+sal(r2,0));
// Lo que no es una consulta de estado sigue con la IA
const r3=correr(['Necesito otra receta, ¿para cuándo estaría?'],20);
eq(r3.pasos[0].errs.indexOf('consulta_estado'),-1,'pide otra receta: sigue la IA');
const r4=correr(['para cuando estan las recetas? me quedé sin pastillas'],20);
eq(r4.pasos[0].errs.indexOf('consulta_estado'),-1,'se queda sin medicación: sigue el camino de siempre');
const r5=correr(['para cuando estan las recetas? estoy sufriendo mucho'],20);
eq(r5.pasos[0].errs.indexOf('consulta_estado'),-1,'cuenta que sufre: la IA (deriva a la Dra.)');
const r6=correr(['Las recetas para cuando estarán listas ?','y para cuándo entonces?'],20);
eq(r6.pasos[1].errs.indexOf('consulta_estado'),-1,'la segunda vez en la charla: la IA');
const r7=correr(['Para cuándo estarán las recetas?'],20,'derivacion_especialista');
eq(r7.pasos[0].errs.indexOf('consulta_estado'),-1,'pregunta por recetas y lo hecho es una derivación: la IA');
const r8=correr(['Para cuándo va a estar la derivación?'],20,'derivacion_especialista');
eq(/ya la tiene el equipo/.test(sal(r8,0)),true,'la derivación también: '+sal(r8,0));
const r9=correr(['para cuando estan las recetas?'],24*12);
eq(r9.pasos[0].errs.indexOf('consulta_estado'),-1,'un pedido de hace más de 10 días: la IA');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
