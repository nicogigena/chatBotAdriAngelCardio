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
// 1.9.521, caso real del 18/12 (datos inventados): el bot pedía la indicación del Neuryl (psicofármaco) y la paciente contestó con un audio
// "El Neuryl me lo recetó el psiquiatra. Los otros, los médicos de la presión…". Iba a la charla, que dijo "con eso ya tengo lo que necesitamos…
// Que tenga buen día" sin mandar nada, y la misma pregunta salía otra vez con el botón.
eq(R(`rcIndDicha_('El neuril me lo recetó el psiquiatra. Los otros remedios los médicos de la presión')`),true,'"me lo recetó el psiquiatra" contesta el pedido de la indicación');
eq(R(`rcIndDicha_('Me lo indicó el neurólogo hace años')`),true,'"me lo indicó el neurólogo" también');
eq(R(`rcIndDicha_('¿Cuánto tarda la receta?')`),false,'una pregunta sin médico no');
eq(R(`rcIndDicha_('Ahora le mando la foto')`),false,'"ahora le mando la foto" no');
const lista=`[{droga:'Neuryl (clonazepam)',mg:'0,25 %',forma:'gotas',x_caja:'20 ml',por_dia:'10 gotas',cajas:'1',indico:'Otro médico (psiquiatra)',nuevo:true,foto:'no sabe',origen:'texto'},{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',indico:'Otro médico',nuevo:true,foto:'no sabe',origen:'texto'}]`;
const r=R(`__resp.length=0; __resp.push({respuesta:'Entendido, con eso ya tengo lo que necesitamos para la solicitud. Que tenga buen día.',listo:false,derivar:false,datos:{}});
 exChInstalar_(); var __r; try { __r=exChCorrer_({n:'IND',v:'1.9.521',g:'receta',d:'x',
  ini:function(cat){return {tramite:'receta',datos:{identificacion:exChId_({atendido_dra:'no (18/12/2026)'}),receta:{primera_consulta:'No'},_receta:{id:'l1',lista:${lista},cola:[],actual:null,paso:'ind',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}},previo:['Neuryl (clonazepam) es un psicofármaco: para recetarlo, la Dra. necesita la indicación del médico que se lo dio. Si la tiene, mándeme una foto.']};},
  pasos:[{u:'El neuril me lo recetó el psiquiatra. Los otros remedios los médicos de la presión, la doctora clínica donde trabajaba. ¿Algo más, por favor?'}],chk:function(){return [];}},1,'bot'); } finally { exChRestaurar_(); } __r`);
eq(r.error,'','sin error del arnés: '+r.error);
const t=r.pasos[0].sal.map(x=>x.x).join(' || ');
eq(/es un psicof[aá]rmaco/.test(t),false,'no vuelve a pedir la indicación: '+t.slice(0,200));
eq(/ya tengo lo que necesitamos|buen d[ií]a/i.test(t),false,'no sale el cierre falso de la charla');
eq(/se lo aviso a la Dra/.test(t),true,'"No hay problema, se lo aviso a la Dra." y sigue la receta: '+t.slice(0,200));
eq(r.pasos[0].errs.indexOf('receta_ind_dicha')>=0,true,'registro receta_ind_dicha: '+JSON.stringify(r.pasos[0].errs));
eq(((r.chat.datos._receta||{}).notas||[]).some(x=>/psiquiatra/.test(x)),true,'lo que contó va como nota para la Dra.');
eq(/\u2014/.test(R('rcIndDicha_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
