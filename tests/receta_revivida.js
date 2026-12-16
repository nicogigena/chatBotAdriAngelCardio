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
// 1.9.501, caso real del 16/12 (datos inventados): mandó la receta con "Sí, enviar", el bot siguió con el control en la cola ("¿Para qué es el
// control?") y "de rutina, el anual" se leyó como corrección de la receta ("No entendí qué cambiar", la lista otra vez). La lista mandada había
// vuelto al chat: otra ejecución que lo había leído antes del envío lo guardó después. Ahora cada lista lleva un id y la copia vieja se descarta.
const lista=`[{droga:'Rosuvastatina',mg:'20 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'2',indico:'La Dra. Angel',foto:'no sabe',origen:'texto'},{droga:'Sactan (telmisartan)',mg:'80 mg',forma:'comprimidos',x_caja:'28',por_dia:'1',cajas:'2',indico:'La Dra. Angel',foto:'no sabe',origen:'texto'}]`;
const escen=(revivir)=>`({n:'RV',v:'1.9.501',g:'receta',d:'x',
  ini:function(cat){return {tramite:'receta',pendientes:['control'],datos:{identificacion:exChId_(),receta:{primera_consulta:'Sí'},_receta:{id:'lista1',lista:${lista},cola:[],actual:null,paso:'final',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}},previo:['Esta es su solicitud de recetas: ... ¿Está bien así?'],padron:[]};},
  pasos:[{u:'Sí, enviar'},{u:'de rutina, el anual',antes:${revivir?`function(wa){ var f=chatRow_(wa), c=readChat_(f.sh,f.row), d=JSON.parse(c.datos||'{}'); __ant=JSON.parse(JSON.stringify(d._receta_ant||null)); d._receta={id:'lista1',lista:${lista},cola:[],actual:null,paso:'final',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}; c.tramite='receta'; c.pendientes=JSON.stringify(['control']); c.datos=JSON.stringify(d); writeChat_(f.sh,f.row,c); }`:'null'}}],
  chk:function(){return [];}})`;
const correr=(rev)=>R(`var __ant=null; __resp.length=0; __resp.push({respuesta:'¿Para qué es el control, en pocas palabras?',listo:false,derivar:false,datos:{}}); __resp.push({respuesta:'Gracias. ¿Prefiere turno virtual o presencial?',listo:false,derivar:false,datos:{motivo_control:'de rutina, el anual'}});
 exChInstalar_(); var __r; try { __r=exChCorrer_(${escen(rev)},1,'bot'); } finally { exChRestaurar_(); } __r`);
// 1) con la copia vieja reescrita entre los dos mensajes
const r1=correr(true);
eq(r1.error,'','sin error del arnés: '+r1.error);
const p1=r1.pasos[0], p2=r1.pasos[1];
eq(p1.mails.filter(m=>m.a==='Natalia').length,1,'la receta sale una vez a Natalia');
eq(/le pas[eé] su solicitud a Natalia/i.test(p1.sal.map(x=>x.x).join(' ')),true,'"Listo, le pasé su solicitud a Natalia"');
eq(R('__ant && __ant.id'),'lista1','el envío deja el id de la lista en _receta_ant');
const t2=p2.sal.map(x=>x.x).join(' ');
eq(/No entend[ií] qu[eé] cambiar|Esta es su solicitud de recetas|No pude hacer ese cambio/i.test(t2),false,'"de rutina, el anual" no se lee como corrección de la receta: '+t2.slice(0,160));
eq(p2.errs.indexOf('receta_revivida')>=0,true,'queda el registro receta_revivida: '+JSON.stringify(p2.errs));
eq(p2.mails.filter(m=>m.a==='Natalia').length,0,'no sale otra receta a Natalia');
eq(r1.chat.tramite,'control','sigue con el control ('+r1.chat.tramite+')');
eq(r1.chat.datos._receta===undefined,true,'la lista vieja se descartó');
eq((r1.chat.datos.control||{}).motivo_control,'de rutina, el anual','el motivo del control queda anotado');
// 2) camino feliz: sin la copia vieja, todo como antes
const r2=correr(false);
eq(r2.pasos[1].errs.indexOf('receta_revivida'),-1,'sin la copia vieja no hay registro');
eq(r2.chat.tramite,'control','sigue con el control');
eq((r2.chat.datos.control||{}).motivo_control,'de rutina, el anual','el motivo queda anotado');
// 3) funciones sueltas
R(`var __L=[]; var __le=logError_; logError_=function(w,a,b,c){__L.push(a);};`);
eq(R(`(function(){ var c={wa_id:'1',datos:'{}'}; rcGuardar_(c,{lista:[],paso:'juntar'}); var st=JSON.parse(c.datos)._receta; return !!st.id && rcGuardar_.length===2; })()`),true,'rcGuardar_ le pone un id a la lista nueva');
eq(R(`(function(){ var c={wa_id:'1',tramite:'receta',datos:JSON.stringify({_receta:{id:'b',paso:'final',lista:[]},_receta_ant:{id:'a'}})}; var st=rcEstado_(c); return [!!st, c.tramite]; })()`),[true,'receta'],'otra lista (otro id): sigue');
eq(R(`(function(){ var c={wa_id:'1',tramite:'receta',datos:JSON.stringify({_receta:{paso:'final',lista:[]},_receta_ant:{ts:1}})}; return !!rcEstado_(c); })()`),true,'lista vieja sin id (de antes de la 1.9.501): sigue');
eq(R(`(function(){ var c={wa_id:'1',tramite:'receta',pendientes:'',datos:JSON.stringify({_receta:{id:'a',paso:'final',lista:[]},_receta_ant:{id:'a'}})}; var st=rcEstado_(c); return [st, c.tramite, c.nota]; })()`),[null,'','cerrado:receta'],'la misma lista ya mandada y sin pedidos en cola: queda cerrada');
eq(R(`(function(){ var c={wa_id:'1',tramite:'ficha_clinica',datos:JSON.stringify({_receta:{id:'a',paso:'final',lista:[]},_receta_ant:{id:'a'}})}; var st=rcEstado_(c); return [st, c.tramite]; })()`),[null,'ficha_clinica'],'con otro trámite: solo se descarta la lista');
R(`logError_=__le;`);
eq(/\u2014/.test(R('rcRevivida_.toString()+rcEstado_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
