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
// 1.9.572, examen BotHaiku10 EX-U8 (datos inventados): par_inventado saltaba en las 13 vueltas con el número guardado, y en 2 salía "no figura en nuestro padrón"
const id0={quien_escribe:'familiar: Ana, sobrina',nombre_apellido:'Elena Prueba',nro_afiliado:'100000000008',par:'01',en_padron:'si',verif_afiliado:''};
const escen=`({n:'PI',v:'1.9.572',g:'x',d:'x',
  ini:function(cat){return {tramite:'',datos:{identificacion:${JSON.stringify(id0)}},previo:['¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'],padron:[['100000000008','01','PRUEBA ELENA','DNI','04555111','',1]]};},
  pasos:[{u:'para cuando tendria turno?'}],chk:function(){return [];}})`;
const correr=(resp)=>R(`__resp.length=0; __resp.push({sexo:'Femenino'}); __resp.push(${resp}); exChInstalar_(); var __r; try { __r=exChCorrer_(${escen},1,'bot'); } finally { exChRestaurar_(); } __r`);
const sinDato=correr(`{respuesta:'¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?',listo:false,derivar:false,tramite:'',datos:{}}`);
eq(sinDato.error,'','sin error del arnés: '+sinDato.error);
eq(sinDato.pasos[0].errs.indexOf('par_inventado'),-1,'la IA no anotó el número: no salta');
const eco=correr(`{respuesta:'¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?',listo:false,derivar:false,tramite:'',datos:{nro_afiliado:'100000000008/01'}}`);
eq(eco.pasos[0].errs.indexOf('par_inventado'),-1,'repite el número con el parentesco ya validado: no salta');
eq(/no figura en nuestro padr/.test(eco.pasos[0].sal.map(x=>x.x).join(' ')),false,'ni pregunta si el número está bien');
eq(String((eco.chat.datos.identificacion||{}).par),'01','el parentesco queda');
// El caso de la 1.9.500 sigue: la IA agrega un parentesco que nadie escribió (sin validar antes)
const id1={nombre_apellido:'Elena Prueba'};
const nuevo=R(`__resp.length=0; __resp.push({sexo:'Femenino'}); __resp.push({respuesta:'Gracias. ¿En qué le puedo ayudar?',listo:false,derivar:false,tramite:'',datos:{nro_afiliado:'100000000008/00'}}); exChInstalar_(); var __r2; try { __r2=exChCorrer_(({n:'PI2',v:'x',g:'x',d:'x',ini:function(cat){return {tramite:'',datos:{identificacion:${JSON.stringify(id1)}},previo:['¿Cómo se llama la persona que se atiende?'],padron:[['100000000008','01','PRUEBA ELENA','DNI','04555111','',1]]};},pasos:[{u:'Elena Prueba'}],chk:function(){return [];}}),1,'bot'); } finally { exChRestaurar_(); } __r2`);
eq(nuevo.pasos[0].errs.indexOf('par_inventado')>=0,true,'parentesco inventado la primera vez: salta (1.9.500)');
eq(String((nuevo.chat.datos.identificacion||{}).par),'01','y decide el padrón');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
