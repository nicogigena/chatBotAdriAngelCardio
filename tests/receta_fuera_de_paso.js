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
// 1.9.514 (A42, caso real del 16/12, datos inventados): la receta ya mandada volvía al chat SIN id (lista de antes de la 1.9.501 o id perdido),
// el bot preguntaba el motivo del control y "de rutina, el anual" se leía como corrección de la lista. Además: si la misma lista sale dos veces,
// queda receta_doble_envio y el mail avisa "Posible solicitud repetida".
const lista=`[{droga:'Rosuvastatina',mg:'20 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'2',indico:'La Dra. Angel',foto:'no sabe',origen:'texto'},{droga:'Telmisartan',mg:'80 mg',forma:'comprimidos',x_caja:'28',por_dia:'1',cajas:'2',indico:'La Dra. Angel',foto:'no sabe',origen:'texto'}]`;
const stV=`{lista:${lista},cola:[],actual:null,paso:'final',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}`;
const revivir=(pend)=>`function(wa){ var f=chatRow_(wa), c=readChat_(f.sh,f.row), d=JSON.parse(c.datos||'{}'); d._receta=${stV}; c.datos=JSON.stringify(d); delete c._datos; c.tramite='receta'; c.pendientes=${pend==='[]'?"''":"JSON.stringify("+pend+")"}; writeChat_(f.sh,f.row,c); }`;
const escen=(pend,u2)=>`({n:'RF',v:'1.9.514',g:'receta',d:'x',
  ini:function(cat){return {tramite:'receta',pendientes:${pend},datos:{identificacion:exChId_(),receta:{primera_consulta:'Sí'},_receta:{id:'lista1',lista:${lista},cola:[],actual:null,paso:'final',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}},previo:[],padron:[]};},
  pasos:[{u:'Sí, enviar'},{u:'${u2}',antes:${revivir(pend)}}],
  chk:function(){return [];}})`;
const correr=(pend,u2)=>R(`__resp.length=0; __resp.push({respuesta:'¿Para qué es el control, en pocas palabras?',listo:false,derivar:false,datos:{}}); __resp.push({respuesta:'Gracias. ¿Prefiere turno virtual o presencial?',listo:false,derivar:false,datos:{control:{motivo_control:'de rutina, el anual'}}});
 exChInstalar_(); var __r; try { __r=exChCorrer_(${escen(pend,u2)},1,'bot'); } finally { exChRestaurar_(); } __r`);
// 1) copia vieja sin id, con la pregunta del control pendiente
const r1=correr(`['control']`,'de rutina, el anual');
eq(r1.error,'','sin error del arnés: '+r1.error);
const t2=r1.pasos[1].sal.map(x=>x.x).join(' ');
eq(/No entend[ií] qu[eé] cambiar|Esta es su solicitud de recetas|No pude hacer ese cambio/i.test(t2),false,'la respuesta va al control, no a la lista: '+t2.slice(0,160));
eq(r1.pasos[1].errs.indexOf('receta_revivida')>=0,true,'queda receta_revivida: '+JSON.stringify(r1.pasos[1].errs));
eq(r1.pasos[1].mails.filter(m=>m.a==='Natalia').length,0,'no sale otra receta a Natalia');
eq(r1.chat.tramite,'control','sigue con el control ('+r1.chat.tramite+')');
// 2) la misma lista mandada dos veces: se avisa
const r2=correr(`[]`,'Sí, enviar');
eq(r2.error,'','sin error del arnés: '+r2.error);
const m2=r2.pasos[1].mails.filter(m=>m.a==='Natalia');
eq(r2.pasos[1].errs.indexOf('receta_doble_envio')>=0,true,'queda receta_doble_envio: '+JSON.stringify(r2.pasos[1].errs));
eq(m2.length,1,'el segundo envío igual sale (no se frena: puede ser un pedido real)');
eq(/dobleMin >= 0\) alertas\.unshift\('Posible solicitud repetida/.test(R('rcEnviar_.toString()')),true,'el mail lleva arriba "Posible solicitud repetida" (el arnés recorta el cuerpo)');
eq(r2.pasos[0].errs.indexOf('receta_doble_envio'),-1,'el primer envío no lleva la marca');
// 3) funciones sueltas
eq(R(`rcMismaLista_([{droga:'Telmisartan',mg:'80 mg'},{droga:'Rosuvastatina',mg:'20 mg'}],[{droga:'Rosuvastatina',mg:'20 mg'},{droga:'Telmisartan',mg:'80 mg'}])`),true,'misma lista en otro orden');
eq(R(`rcMismaLista_([{droga:'Rosuvastatina',mg:'20 mg'}],[{droga:'Rosuvastatina',mg:'20 mg'},{droga:'Telmisartan',mg:'80 mg'}])`),false,'otra lista');
eq(/\u2014/.test(R('rcFueraDePaso_.toString()+rcMismaLista_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
