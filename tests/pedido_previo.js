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
// 1.9.514 (A43, casos reales del 15/12 y 16/12, datos inventados): "Necesito turno con la dra" antes de confirmar el número de afiliado; al
// confirmarlo, el bot preguntó "¿En qué le puedo ayudar?" y la paciente tuvo que repetir "Un turno". Faltaba el nombre: cualquier dato de
// identificación frenaba el aviso del pedido ya dicho. Ahora solo frena el afiliado, y si la IA igual pregunta, se rehace una vez.
const escen=`({n:'PP',v:'1.9.514',g:'turno',d:'x',
  ini:function(cat){return {tramite:'',datos:{identificacion:{quien_escribe:'paciente',nro_afiliado:'150000000001',par:'00',verif_afiliado:'OK',en_padron:'si'}},previo:['Le dejo abajo el número de afiliado que leí en la foto. Si es correcto, respóndame "sí" y seguimos.','150000000001/00'],padron:[]};},
  pasos:[{u:'Necesito turno con la dra'},{u:'Si'}],
  chk:function(){return [];}})`;
const correr=(resps)=>R(`__resp.length=0; ${resps.map(x=>'__resp.push('+x+');').join(' ')}
 exChInstalar_(); var __r; try { __r=exChCorrer_(${escen},1,'bot'); } finally { exChRestaurar_(); } __r`);
const preg=`{respuesta:'Gracias. ¿Me confirma que el número es correcto?',listo:false,derivar:false,datos:{}}`;
const enque=`{respuesta:'Gracias. ¿En qué le puedo ayudar?',listo:false,derivar:false,datos:{}}`;
const camino=`{respuesta:'Bien, Pablo le va a asignar el turno. || ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?',listo:false,derivar:false,datos:{}}`;
// 1) la IA pregunta "¿En qué le puedo ayudar?" y al rehacer toma el turno
const r1=correr([preg,enque,camino]);
eq(r1.error,'','sin error del arnés: '+r1.error);
const t1=r1.pasos[1].sal.map(x=>x.x).join(' ');
eq(/en qu[eé] le puedo ayudar/i.test(t1),false,'no pregunta en qué le puede ayudar: '+t1.slice(0,160));
eq(/Pablo le va a asignar el turno/.test(t1),true,'sigue con el turno');
eq(r1.pasos[1].errs.indexOf('pedido_previo')>=0,true,'queda el registro pedido_previo: '+JSON.stringify(r1.pasos[1].errs));
eq(/turno/i.test(String((r1.chat.datos._pedidoPrevio||{}).t||'')),true,'queda guardado el pedido dicho antes');
// 2) la IA insiste las dos veces: va el camino fijo del turno
const r2=correr([preg,enque,enque]);
const t2=r2.pasos[1].sal.map(x=>x.x).join(' ');
eq(/en qu[eé] le puedo ayudar/i.test(t2),false,'tampoco con la IA insistiendo: '+t2.slice(0,160));
eq(/Ya se atendi[oó] con la Dra\. Angel por PAMI/.test(t2),true,'el camino fijo del turno');
// 3) camino feliz: sin pedido dicho antes, la pregunta abierta queda
const escen3=escen.replace("{u:'Necesito turno con la dra'},","");
const r3=R(`__resp.length=0; __resp.push(${enque}); exChInstalar_(); var __r; try { __r=exChCorrer_(${escen3},1,'bot'); } finally { exChRestaurar_(); } __r`);
eq(/en qu[eé] le puedo ayudar/i.test(r3.pasos[0].sal.map(x=>x.x).join(' ')),true,'sin pedido previo: "¿En qué le puedo ayudar?" queda');
eq(r3.pasos[0].errs.indexOf('pedido_previo'),-1,'sin registro');
// 4) número corregido después de la foto: se toma el nuevo y se repite, sin explicar dónde está
R(`var __L=[]; var __le=logError_; logError_=function(w,a,b,c){__L.push(a);};`);
const r4=R(`(function(){ var c={wa_id:'5490000000099',tramite:'',datos:JSON.stringify({identificacion:{nro_afiliado:'150000000001',par:'00'}})}; c._ctxExtra=[]; var ctx={c:c};
  var msgs=[{role:'assistant',content:'Le dejo abajo el número de afiliado que leí en la foto.'},{role:'assistant',content:'150000000001/00'},{role:'user',content:'150000000007/00 Perdón este es correcto'}];
  var x=afiliadoEscrito_(ctx,c,msgs); return [x, JSON.parse(c.datos).identificacion.nro_afiliado, ctx._previo||'', c._ctxExtra.join(' ')]; })()`);
eq(r4[0],false,'sigue con la IA (la pregunta siguiente)');
eq(/^150000000007/.test(r4[1]),true,'queda el número nuevo: '+r4[1]);
eq(r4[2],'Anoté el número 150000000007/00.','se repite el número nuevo en el mismo mensaje');
eq(/No le expliques d[oó]nde est[aá] el n[uú]mero/.test(r4[3]),true,'la IA no vuelve a explicar dónde está');
eq(R('__L').indexOf('afiliado_corregido')>=0,true,'registro afiliado_corregido');
R(`logError_=__le;`);
eq(/\u2014/.test(R('pedidoSinCamino_.toString()+afiliadoEscrito_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
