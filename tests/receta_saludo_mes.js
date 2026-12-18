// 1.9.535 (A64, casos reales del 18/12, datos inventados): (1) "Hola" con la receta ya mandada salía "No entendí qué cambiar"; (2) "necesito
// una por día para un mes" con la caja de 7 de una muestra salió 1 caja de 7 y se mandó así.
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
const L1=`[{droga:'Racorval A (valsartán + amlodipina)',mg:'160/5 mg',forma:'comprimidos',x_caja:'7',por_dia:'',cajas:'1',indico:'La Dra. Angel',foto:'si',origen:'foto'}]`;
const L2=`[{droga:'Rosuvastatina',mg:'20 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'2',indico:'La Dra. Angel',foto:'no sabe',origen:'texto'},{droga:'Telmisartan',mg:'80 mg',forma:'comprimidos',x_caja:'28',por_dia:'1',cajas:'2',indico:'La Dra. Angel',foto:'no sabe',origen:'texto'}]`;
const st=(L)=>`{lista:${L},cola:[],actual:null,paso:'final',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}`;
const esc=(n,L,pasos)=>`({n:'${n}',v:'1.9.535',g:'receta',d:'x',
  ini:function(cat){return {tramite:'receta',pendientes:[],datos:{identificacion:exChId_(),receta:{primera_consulta:'Sí'},_receta:${st(L)}},previo:[],padron:[]};},
  pasos:${pasos},chk:function(){return [];}})`;
const run=(e)=>R(`__resp.length=0; exChInstalar_(); var __r; try { __r=exChCorrer_(${e},1,'bot'); } finally { exChRestaurar_(); } __r`);
// (1) mandada, y la copia vieja vuelve; después "Hola"
const rev=`function(wa){ var f=chatRow_(wa), c=readChat_(f.sh,f.row), d=JSON.parse(c.datos||'{}'); d._receta=${st(L2)}; c.datos=JSON.stringify(d); delete c._datos; c.tramite='receta'; writeChat_(f.sh,f.row,c); }`;
R(`__resp.push({respuesta:'¡Hola! ¿En qué le puedo ayudar?',listo:false,derivar:false,datos:{}})`);
const r1=run(esc('S1',L2,`[{u:'Sí, enviar'},{u:'Hola',antes:${rev}}]`));
eq(r1.error,'','sin error: '+r1.error);
const t1=r1.pasos[1].sal.map(x=>x.x).join(' ');
eq(/No entend[ií] qu[eé] cambiar|Esta es su solicitud/i.test(t1),false,'"Hola" no va a la lista vieja: '+t1.slice(0,120));
eq(r1.pasos[1].errs.indexOf('receta_revivida')>=0,true,'queda receta_revivida');
// (2) lista abierta, "Hola": pregunta corta
const r2=run(esc('S2',L2,`[{u:'Hola'}]`));
const t2=r2.pasos[0].sal.map(x=>x.x).join(' ');
eq(/¿Se la mando a Natalia\?/.test(t2),true,'saludo con la lista abierta: pregunta corta: '+t2.slice(0,120));
eq(/No entend/.test(t2),false,'sin "No entendí"');
// (3) "necesito una por día para un mes" con la caja de 7
const r3=run(esc('S3',L1,`[{u:'necesito una por día para un mes'}]`));
const t3=r3.pasos[0].sal.map(x=>x.x).join(' ');
eq(/hacen falta 5 cajas/.test(t3),true,'avisa que 7 no alcanzan: '+t3.slice(0,200));
eq(/5 cajas por mes/.test(t3),true,'la lista dice 5 cajas por mes');
eq(r3.pasos[0].errs.indexOf('receta_para_mes')>=0,true,'queda receta_para_mes');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
