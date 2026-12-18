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
// 1.9.530 (Nico 18/12): con FICHA_PRESENTACION = si la ficha arranca pidiéndole que se presente y Opus anota lo que dijo (datos inventados).
let __n=0; const correr=(llave,pasos,resps)=>(__n++,R(`__PROPS.FICHA_PRESENTACION='${llave}'; __resp.length=0; ${resps.map(x=>'__resp.push('+JSON.stringify(x)+');').join(' ')}
 exChInstalar_(); var __r; try { __r=exChCorrer_({n:'FP${__n}',v:'1.9.530',g:'ficha',d:'x',
  ini:function(cat){return {tramite:'primera_vez',datos:{identificacion:exChId_({atendido_dra:'no (18/12/2026)',ficha_clinica:''}),primera_vez:{modalidad:'Virtual',_demora_avisada:'si'}},previo:['¿Qué días y en qué horario puede?']};},
  pasos:${JSON.stringify(pasos.map(u=>({u})))},chk:function(){return [];}},1,'bot'); } finally { exChRestaurar_(); } __r`));
R(`var __il=iaLlamar_; iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ if(rol==='ficha_presentacion'){ __usoOpus=mod; return __OPUS; } return __il.apply(null,arguments); }; var __OPUS=null, __usoOpus=null;`);
const IA1={respuesta:'Gracias. ¿Cuál es su sexo?',pregunta_campo:'sexo',listo:false,derivar:false,datos:{disponibilidad:'Lunes a la mañana'}};
const OPUS={peso:'70',altura:'1,60',estado_civil:'Viuda',patologicos:'Hipertensión',quirurgicos:'No',internaciones:'No',alergias:'',medicacion:'Toma: losartán 50',fam_cardiovascular:'Si',fam_diabetes:'No',fam_cancer:'No',fam_demencia:'No',tabaquismo:'Nunca',alcohol:'',actividad_fisica:'',convivencia:'Solo/a',tipo_domicilio:'',actividades_sociales:'',puede_dinero:'Si',puede_telefono_uso:'',puede_compras:'',puede_medicacion_sola:'',puede_transporte:'',puede_cocina:'',caida_ultimo_anio:'',baston_andador:'',mareos:'',alteraciones_visuales:'',usa_panales:'',relato:'Le preocupa que duerme mal desde que enviudó.'};
R('__OPUS='+JSON.stringify(OPUS));
const IA2={respuesta:'¿Cuál es su sexo?',pregunta_campo:'sexo',listo:false,derivar:false,datos:{}};
const relato='Tengo 78 años, peso 70 kilos y mido 1,60. Soy viuda, vivo sola y me manejo bien. Tengo hipertensión, tomo losartán 50. Nunca me operaron. Mi papá tuvo problemas del corazón. Duermo mal desde que falleció mi marido.';
let r=correr('si',['Lunes a la mañana',relato],[IA1,IA2,IA2,IA2]);
eq(r.error,'','sin error del arnés: '+r.error);
const t1=r.pasos[0].sal.map(x=>x.x).join(' || ');
eq(/le pido que se presente/.test(t1),true,'en lugar de la primera pregunta de la ficha va la presentación: '+t1.slice(0,160));
eq(/sexo/i.test(t1),false,'no sale la pregunta del sexo en ese mensaje');
eq(r.pasos[0].errs.indexOf('ficha_presentacion')>=0,true,'registro ficha_presentacion');
const pv=r.chat.datos.primera_vez||{};
eq([pv.peso,pv.altura,pv.estado_civil,pv.fam_cardiovascular,pv.convivencia],['70 kg','1,60 m','Viuda','Si','Solo/a'],'Opus anota lo que dijo claro');
eq(pv._relato,'Le preocupa que duerme mal desde que enviudó.','lo que no va en la ficha queda resumido para la Dra.');
eq(r.pasos[1].errs.indexOf('ficha_presentacion_leida')>=0,true,'registro ficha_presentacion_leida');
eq(/opus/.test(R('__usoOpus&&__usoOpus.id')||''),true,'la lee Opus');
eq(/\?/.test(r.pasos[1].sal.map(x=>x.x).join(' ')),true,'después sigue preguntando lo que falta, como siempre: '+r.pasos[1].sal.map(x=>x.x).join(' ').slice(0,120));
// Cuenta poco: sigue la ficha de siempre, sin llamar a Opus
r=correr('si',['Lunes a la mañana','No sé qué decir'],[IA1,IA2,IA2,IA2]);
eq(Object.keys(r.chat.datos.primera_vez||{}).filter(k=>/^(peso|altura|patologicos)$/.test(k)).length,0,'contó poco: no se anota nada');
eq(r.pasos[1].errs.indexOf('ficha_presentacion_leida')>=0,true,'queda el registro con 0');
// Camino feliz: con la llave apagada, todo como antes
r=correr('no',['Lunes a la mañana'],[IA1]);
eq(/le pido que se presente/.test(r.pasos[0].sal.map(x=>x.x).join(' ')),false,'llave apagada: no hay presentación');
// 1.9.531: la pregunta que sigue lleva la puerta abierta; un audio largo después se vuelve a leer (escudo); se esperan 60 s en la presentación
r=correr('si',['Lunes a la mañana',relato],[IA1,IA2,IA2,IA2]);
eq(/Si quiere agregar algo m[aá]s, puede mandarlo cuando quiera/.test(r.pasos[1].sal.map(x=>x.x).join(' ')),true,'"si quiere agregar algo más…" en el mismo mensaje de la pregunta siguiente');
eq(r.pasos[1].sal.length,1,'un solo mensaje');
R(`__OPUS=${JSON.stringify(Object.assign({},OPUS,{peso:'',altura:'',estado_civil:'',alergias:'Penicilina',relato:'Camina todos los días con una vecina.'}))}`);
r=correr('si',['Lunes a la mañana',relato,'Ah y me olvidaba, soy alérgica a la penicilina y salgo a caminar todos los días con una vecina del barrio, eso me hace bien'],[IA1,IA2,IA2,IA2,IA2,IA2]);
const pv3=r.chat.datos.primera_vez||{};
eq(pv3.alergias,'Penicilina','segunda lectura: el audio largo que agrega datos también se anota');
eq(/vecina/.test(pv3._relato||'') ,true,'y se suma al relato');
eq(r.pasos[2].errs.indexOf('ficha_presentacion_leida')>=0,true,'registro de la segunda lectura');
r=correr('si',['Lunes a la mañana',relato,'Femenino'],[IA1,IA2,IA2,IA2,IA2]);
eq(r.pasos[2].errs.indexOf('ficha_presentacion_leida'),-1,'una respuesta corta a la pregunta no se relee');
eq(/pd\.pres \? esperaPresMs_\(\)/.test(R('iaDiferida_.toString()')),true,'en la presentación se usa su propia espera');
eq(R('esperaPresMs_()'),60000,'60 segundos por defecto');
R("__PROPS.ESPERA_PRESENTACION_SEG='45'"); eq(R('esperaPresMs_()'),45000,'ESPERA_PRESENTACION_SEG la cambia'); R("__PROPS.ESPERA_PRESENTACION_SEG='500'"); eq(R('esperaPresMs_()'),90000,'nunca más de 90');
eq(/\u2014/.test(R('presentacionPedir_.toString()+presentacionLeer_.toString()+txt_("ficha_presentacion")+txt_("ficha_presentacion_familiar")+txt_("ficha_presentacion_gracias")')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
