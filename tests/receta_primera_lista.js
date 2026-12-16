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
// 1.9.502, caso real del 16/12 (datos inventados): primera receta por el chat. "Es repetir las recetas que ya me emitió la Dra. ¿También necesita
// las fotos?": la IA contestó que no hacía falta y que Natalia le escribía, "Ok gracias" se contestó con texto, y no salió ninguna solicitud.
const correr=(pasos,ini,resp)=>R(`__resp.length=0; ${(resp||[]).map(x=>'__resp.push('+x+');').join(' ')}
 exChInstalar_(); var __r; try { __r=exChCorrer_({n:'RP',v:'1.9.502',g:'receta',d:'x',ini:function(cat){return ${ini};},pasos:${JSON.stringify(pasos)},chk:function(){return [];}},1,'bot'); } finally { exChRestaurar_(); } __r`);
const iniPrim=`{tramite:'receta',datos:{identificacion:exChId_(),receta:{primera_consulta:'Sí'},_receta:{id:'l1',lista:[],cola:[],actual:null,paso:'juntar',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}},previo:['Para armar su solicitud, mándeme todo junto: fotos de las cajas...'],padron:[]}`;
const otraCosa=`{otra_cosa:true,items:[],respuesta:'Si son las mismas recetas que ya le emitió la doctora, no hace falta que mande fotos. Natalia le escribe por este chat cuando estén las recetas.',listo:false,derivar:false,datos:{}}`;
// 1) el caso: pide repetir las mismas y pregunta si hacen falta las fotos
const r1=correr([{u:'Es repetir las recetas que ya me emitió la dra. También necesita las fotos?'},{u:'Ok gracias'}],iniPrim,[otraCosa,otraCosa]);
eq(r1.error,'','sin error del arnés: '+r1.error);
const t1=r1.pasos[0].sal.map(x=>x.x).join(' ');
eq(/primera vez que pide recetas por este chat/.test(t1),true,'le dice que la primera vez hace falta la lista: '+t1.slice(0,120));
eq(/no hace falta|Natalia le escribe/i.test(t1),false,'no dice que no hace falta ni que Natalia le escribe');
eq(r1.pasos[0].sal.length,1,'un solo mensaje');
eq(r1.pasos[0].errs.indexOf('receta_primera_lista')>=0,true,'registro receta_primera_lista');
eq(r1.pasos[1].sal.filter(x=>x.t==='text').length,0,'"Ok gracias" no se contesta con texto: '+JSON.stringify(r1.pasos[1].sal).slice(0,160));
eq(r1.mails.length,0,'no sale ninguna solicitud vacía');
eq(r1.chat.tramite,'receta','la receta sigue abierta esperando la lista');
// 2) otra redacción que el código no reconoce: la red frena la promesa de la IA
const r2=correr([{u:'Las recetas de la presión de siempre por favor'}],iniPrim,[`{otra_cosa:true,items:[],respuesta:'Perfecto, Natalia le prepara las recetas de la presión y le escribe por acá.',listo:false,derivar:false,datos:{}}`,`{respuesta:'Perfecto, Natalia le prepara las recetas de la presión y le escribe por acá.',listo:false,derivar:false,datos:{}}`]);
const t2=r2.pasos[0].sal.map(x=>x.x).join(' ');
eq(/Natalia le prepara/i.test(t2),false,'sin la promesa de la IA: '+t2.slice(0,140));
eq(/nombre de cada remedio|nombres de sus remedios/i.test(t2),true,'le pide los nombres o las fotos');
// 3) camino feliz: con una receta anterior, "las mismas" no se toca
const iniAnt=`{tramite:'receta',datos:{identificacion:exChId_(),receta:{primera_consulta:'Sí'},_receta_ant:{ts:1,id:'l0',lista:[{droga:'Enalapril',mg:'10 mg',forma:'comprimidos'}]},_receta:{id:'l1',lista:[],cola:[],actual:null,paso:'juntar',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[]}},previo:[],padron:[]}`;
const r3=correr([{u:'Es repetir las mismas de siempre, hacen falta las fotos?'}],iniAnt,[`{otra_cosa:true,items:[],respuesta:'Puede mandarlas si las tiene.',listo:false,derivar:false,datos:{}}`]);
eq(r3.pasos[0].errs.indexOf('receta_primera_lista'),-1,'con receta anterior no sale el aviso de primera vez');
// 4) primera vez y escribe los remedios: sigue como siempre
const r4=correr([{u:'Enalapril 10 mg y atorvastatina 20 mg'}],iniPrim,[`{items:[{droga:'Enalapril',mg:'10 mg'},{droga:'Atorvastatina',mg:'20 mg'}],excluidos:[]}`]);
eq(r4.pasos[0].errs.indexOf('receta_primera_lista'),-1,'nombrando remedios no sale el aviso');
eq(/Anotado|Enalapril/i.test(r4.pasos[0].sal.map(x=>x.x).join(' ')),true,'anota los remedios');
eq(/\u2014/.test(R('rcPrimeraVez_.toString()+RC_REPETIR_RE.source+TXT.receta_primera_lista')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
