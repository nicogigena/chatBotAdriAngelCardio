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
// 1.9.509, caso real del 16/12 (datos inventados): "el antihistamínico que le dio la Dra. y no recordamos el nombre" y "algo para el dolor lumbar, lo
// que ella considere". La IA abrió la receta y salieron la demora, el aviso de la ficha y la pregunta de la primera consulta; lo tenía que ver la Dra.
// La regla nueva (CONSULTAS PARA LA DRA.) le dice a la IA que derive a la Dra.; acá se prueba que, si deriva, no sale nada de la receta ni de la ficha.
const msg='Recetas: en su última consulta la doctora le dio un antihistamínico porque le picaba la piel, pero no recuerda el nombre y no lo encontramos en la app de PAMI. Además le duele mucho la zona lumbar y quisiera que la doctora le recete algo que considere apropiado.';
const correr=(ia)=>R(`__resp.length=0; __resp.push(${ia});
 exChInstalar_(); var __r; try { __r=exChCorrer_({n:'CD',v:'1.9.509',g:'receta',d:'x',ini:function(cat){return {tramite:'',datos:{identificacion:exChId_()},previo:['¿En qué le puedo ayudar con su mamá?'],padron:[]};},pasos:[{u:${JSON.stringify(msg)}}],chk:function(){return [];}},1,'bot'); } finally { exChRestaurar_(); } __r`);
const r1=correr(`{tramite:'receta',derivar:true,derivar_a:'Adriana',motivo:'antihistamínico que le dio la Dra. sin nombre; algo para el dolor lumbar',respuesta:'Listo, se lo paso a la Dra. Angel para que lo vea. Le escribimos por este chat.',listo:false,datos:{}}`);
eq(r1.error,'','sin error del arnés: '+r1.error);
const t1=r1.pasos[0].sal.map(x=>x.x).join(' ');
eq(/ficha|48 horas|primera consulta|se atendió/i.test(t1),false,'sin aviso de ficha, demora ni pregunta de la receta: '+t1.slice(0,200));
eq(/se lo paso a la Dra\. Angel/.test(t1),true,'le dice que se lo pasa a la Dra.');
eq(r1.pasos[0].sal.length,1,'un solo mensaje');
eq([r1.chat.tramite,r1.chat.estado],['','humano'],'sin receta abierta y el chat pasa al equipo');
eq(r1.pasos[0].errs.indexOf('consulta_dra')>=0,true,'registro consulta_dra');
// camino feliz: si la IA toma la receta sin derivar, todo sigue como antes (aviso de la ficha y pregunta)
const r2=correr(`{tramite:'receta',derivar:false,respuesta:'Bien, Natalia le va a preparar las recetas. ¿Ya se atendió alguna vez con la Dra. Angel por PAMI?',listo:false,datos:{}}`);
eq(r2.chat.tramite==='receta'||/receta/.test(JSON.stringify(r2.chat.datos._espera||'')),true,'sin derivar: la receta sigue');
// la regla está en la copia de la hoja Reglas
const reg=fs.readFileSync(path.join(__dirname,'..','config','reglas.csv'),'utf8');
eq(/CONSULTAS PARA LA DRA\.: hay consultas/.test(reg),true,'regla nueva en Reglas');
eq(/traslados, CONSULTAS PARA LA DRA\.\)/.test(reg),true,'DERIVAR la nombra');
eq(/Cambios de medicación, síntomas nuevos o problemas de salud se ven en una consulta:/.test(reg),false,'MÉDICA DE CABECERA ya no manda todo a un turno');
eq(/\(4\) pide una receta, una orden o una derivación que la Dra\. le dijo en la consulta/.test(reg),true,'lo prometido en la consulta va a la Dra.');
eq(/ORDEN IMPRESA: .*derivar_a=Natalia/.test(reg),true,'la orden impresa va a Natalia');
eq(/Órdenes y recetas de la consulta,.*Mi PAMI/.test(fs.readFileSync(path.join(__dirname,'..','config','conocimiento.csv'),'utf8')),true,'Conocimiento: lo de la consulta está en Mi PAMI');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
