// 1.9.540 (examen Examen.gs, C1 y C2: 10 de 10 con Haiku y 5 de 5 con el modelo del bot): "Sí" o "No" a "¿Ya se atendió con la Dra. Angel por PAMI,
// o sería su primera consulta?" en un pedido de turno: la IA entiende pero deja el trámite vacío. Ahora lo pone el código (turno_por_atendido).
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

const esc=(n,u,ia,trIni)=>`({n:'${n}',v:'1.9.540',g:'turno',d:'x',
  ini:function(cat){return {tramite:${JSON.stringify(trIni||'')},pendientes:[],datos:{identificacion:exChId_({atendido_dra:''})},previo:['Bien, Pablo le va a asignar el turno. ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'],padron:[]};},
  pasos:[{u:${JSON.stringify(u)}}],chk:function(){return [];}})`;
const run=(e,ia)=>R(`__resp.length=0; __resp.push(${ia}); exChInstalar_(); var __r; try { __r=exChCorrer_(${e},1,'bot'); } finally { exChRestaurar_(); } __r`);
let r=run(esc('TA1','Sí'),`{respuesta:'Perfecto, entonces su turno es de control. ¿Prefiere que la consulta sea virtual o presencial?',tramite:'',listo:false,derivar:false,datos:{}}`);
eq(r.error,'','sin error: '+r.error);
eq(r.chat.tramite,'control','"Sí": queda en control');
eq(r.pasos[0].errs.indexOf('turno_por_atendido')>=0,true,'queda turno_por_atendido');
r=run(esc('TA2','No'),`{respuesta:'Entendido, entonces sería su primera consulta. ¿Cuál es el motivo?',tramite:'',listo:false,derivar:false,datos:{tramite:'primera_vez'}}`);
eq(r.chat.tramite,'primera_vez','"No" con el trámite dentro de datos: queda en primera vez');
r=run(esc('TA3','Sí'),`{respuesta:'Perfecto. ¿Prefiere virtual o presencial?',tramite:'control',listo:false,derivar:false,datos:{}}`);
eq(r.chat.tramite,'control','si la IA lo pone, queda el suyo');
eq(r.pasos[0].errs.indexOf('turno_por_atendido')>=0,false,'sin registro');
// 1.9.540 (examen Q2): escribe la hija y la IA saluda con el nombre de la mamá
const G=(t,id)=>R(`(function(){ var d={}; d[ID_TRAMITE]=${JSON.stringify(id)}; return sinGeneroNombre_(${JSON.stringify(t)}, d); })()`);
eq(G('Gracias, Evelia. ¿Me indica el número de afiliado de su mamá?',{quien_escribe:'familiar: Laura, hija',nombre_apellido:'Evelia Rivero'}),'Gracias, Laura. ¿Me indica el número de afiliado de su mamá?','saluda a la hija, no a la mamá');
eq(G('Gracias, Evelia. ¿Me indica el número de afiliado?',{quien_escribe:'familiar',nombre_apellido:'Evelia Rivero'}),'Gracias. ¿Me indica el número de afiliado?','sin el nombre de quien escribe: sin nombre');
eq(G('Gracias, Evelia. ¿Me indica su número de afiliado?',{quien_escribe:'paciente',nombre_apellido:'Evelia Rivero'}),'Gracias, Evelia. ¿Me indica su número de afiliado?','si escribe la paciente, queda');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
