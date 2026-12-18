// 1.9.538 (A66, caso real del 18/12, datos inventados): a "¿Es Alendronato?" contestó "Y Tafirol 1 g c 50" y quedó mezclado con el anterior;
// y "El Tafirol está mal / Tafirol 1 g x 50" preguntaba "¿qué dato está mal?". Ahora es un remedio aparte, y la corrección escrita se aplica.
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

const esc=(n,st,u)=>`({n:'${n}',v:'1.9.538',g:'receta',d:'x',
  ini:function(cat){return {tramite:'receta',pendientes:[],datos:{identificacion:exChId_(),receta:{primera_consulta:'Sí'},_receta:${st}},previo:[],padron:[]};},
  pasos:[{u:${JSON.stringify(u)}}],chk:function(){return [];}})`;
const run=(e)=>R(`__resp.length=0; exChInstalar_(); var __r; try { __r=exChCorrer_(${e},1,'bot'); } finally { exChRestaurar_(); } __r`);
const st1=`{lista:[],cola:[],actual:{droga:'Alendronatto',sugerido:'Alendronato',mg:'70 mg',forma:'comprimidos',x_caja:'4',origen:'escrito'},paso:'campo:nombre',modo:'uno',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}`;
const r1=run(esc('O1',st1,'Y Tafirol 1 g c 50'));
eq(r1.error,'','sin error: '+r1.error);
const t1=r1.pasos[0].sal.map(x=>x.x).join(' ');
eq(/Anoté también Tafirol/.test(t1),true,'anota el otro remedio aparte: '+t1.slice(0,160));
eq(/Alendronato/.test(t1),true,'y vuelve a preguntar por el anterior');
const st=r1.chat.datos._receta;
eq(st.actual.droga,'Alendronatto','el anterior no se mezcla');
eq(st.cola.map(x=>[x.droga,x.mg,x.x_caja]),[['Tafirol','1 g','50']],'el nuevo queda en la cola con su dosis');
const L=`[{droga:'Tafirol',mg:'500 mg',forma:'comprimidos',x_caja:'20',por_dia:'1',cajas:'2',cajas_auto:true,indico:'La Dra. Angel',foto:'no sabe',origen:'texto'},{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',indico:'La Dra. Angel',foto:'no sabe',origen:'texto'}]`;
const st2=`{lista:${L},cola:[],actual:null,paso:'corregir_lista',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}`;
const r2=run(esc('O2',st2,'El Tafirol está mal\nTafirol 1 g x 50'));
const t2=r2.pasos[0].sal.map(x=>x.x).join(' ');
eq(/Listo, corregí Tafirol/.test(t2),true,'corrige sin preguntar: '+t2.slice(0,160));
const it=r2.chat.datos._receta.lista.filter(x=>x.droga==='Tafirol')[0]||{};
eq([it.mg,it.x_caja],['1 g','50'],'dosis y caja corregidas');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
