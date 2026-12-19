// (1.9.563, examenBotHaiku10A/B/C) ExamenCharlas.gs: que el arnés ande de punta a punta con una IA simulada (la real se prueba dentro de Apps Script):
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
const cacheMem={}, propsMem={}, triggers=[];
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Proxy,Error,Set,Map,parseInt,parseFloat,setTimeout,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>propsMem[k]===undefined?null:propsMem[k],getProperties:()=>Object.assign({},propsMem),setProperty(k,v){propsMem[k]=String(v);},deleteProperty(k){delete propsMem[k];}})},
 CacheService:{getScriptCache:()=>({get:k=>cacheMem[k]===undefined?null:cacheMem[k],put(k,v){cacheMem[k]=String(v);},remove(k){delete cacheMem[k];}})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){},hasLock:()=>true})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0',d:'4'}[f]||'2026-12-04 10:00'),sleep(){},getUuid:()=>'u',computeDigest:()=>[1,2,3],DigestAlgorithm:{MD5:1}},
 ScriptApp:{getProjectTriggers:()=>triggers.slice(),deleteTrigger(t){const i=triggers.indexOf(t);if(i>=0)triggers.splice(i,1);},newTrigger:fn=>({timeBased:()=>({after:()=>({create(){triggers.push({getHandlerFunction:()=>fn});}})})})},
 UrlFetchApp:{fetch(){throw new Error('nada real: UrlFetchApp');}},
 MailApp:{sendEmail(){throw new Error('nada real: MailApp');}},GmailApp:{sendEmail(){throw new Error('nada real: GmailApp');}},
 Logger:{log(){}},Session:{getActiveUser:()=>({getEmail:()=>'x@x'}),getEffectiveUser:()=>({getEmail:()=>'x@x'}),getScriptTimeZone:()=>'America/Argentina/Buenos_Aires'},
 SpreadsheetApp:{openById(){throw new Error('nada real: SpreadsheetApp');}}};
vm.createContext(ctx); ['Code.gs','Examen.gs','ExamenCharlas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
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

// ---- hojas nuevas en memoria (las de configuración siguen siendo las "reales" de arriba) ----
const mem={};
const mk=(nombre)=>{ const filas=[]; return { _n:nombre, _f:filas, getName:()=>nombre, getLastRow:()=>filas.length, getMaxRows:()=>filas.length||1, getMaxColumns:()=>30,
  clear(){filas.length=0;}, appendRow(r){filas.push(r.slice());}, setFrozenRows(){}, autoResizeColumns(){},
  getRange(r,c,n,m){ return { setValues(v){ v.forEach((f,i)=>{ filas[r-1+i]=f.slice(); }); return this; }, getValues(){ const o=[]; for(let i=0;i<(n||1);i++) o.push((filas[r-1+i]||[]).slice(c-1,c-1+(m||filas[r-1+i]&&filas[r-1+i].length||1))); return o; }, setNumberFormat(){return this;}, setFontWeight(){return this;} }; } }; };
ctx.__mem=mem; ctx.__mk=mk;
R(`ss_=function(){ return { getSheetByName:function(n){ return __reales[n]||__mem[n]||null; }, insertSheet:function(n){ return __mem[n]=__mk(n); }, deleteSheet:function(h){ delete __mem[h._n]; } }; };`);

// 1) las tres partes: sin repetir, cubren todo, parejas y con las charlas largas repartidas
const ids=R('exChTodos_().map(function(e){return e.n;})');
eq(ids.length,67+124,'67 charlas enteras y 124 de Examen.gs ('+ids.length+')');
const partes=R('exH10Partes_(10)');
eq(partes.length,8,'ocho partes (A a H)');
eq([].concat(...partes).sort(),ids.slice().sort(),'las partes juntas son todos los escenarios, sin repetir');
eq(partes.every(p=>p.length>=10),true,'ninguna parte queda chica: '+partes.map(p=>p.length));
const peso=R(`exH10Partes_(10).map(function(p){ return p.reduce(function(a,n){ var e=exChTodos_().filter(function(x){return x.n===n;})[0]; return a+Math.min(10,e.vueltas||10)*(e.largo?15:(e.x?0.4:1)); },0); })`);
eq(Math.max(...peso)-Math.min(...peso)<=30,true,'cargas parejas: '+peso);
eq(peso.every(x=>x<=260),true,'ninguna parte pasa de unos 45 minutos estimados: '+peso);
const largos=R('exChTodos_().filter(function(e){return e.largo;}).map(function(e){return e.n;})');
eq(partes.map(p=>p.filter(n=>largos.indexOf(n)>=0).length).every(n=>n<=Math.ceil(largos.length/6)+1),true,'las charlas largas no quedan todas juntas: '+partes.map(p=>p.filter(n=>largos.indexOf(n)>=0).length));
eq(R("exH10Vueltas_()"),10,'10 vueltas por defecto');
R("__PROPS.H10_VUELTAS='3';"); eq(R("exH10Vueltas_()"),3,'H10_VUELTAS cambia las vueltas'); R("delete __PROPS.H10_VUELTAS;");
eq(R(`/\\u2014/.test(exH10Arrancar_.toString()+examenBotHaiku10Resumen.toString()+exH10Partes_.toString())`),false,'sin la raya larga');

// 2) con 'haiku' el modelo queda forzado durante la charla y se restaura
R(`var __forzado=[]; iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __llamadas++; IA_CALLS++; IA_USD+=0.001; __forzado.push(EX_MODELO_FORZADO&&EX_MODELO_FORZADO.id); IA_ULT_MODELO=mod; return {respuesta:'Listo.',listo:false,derivar:false,datos:{}}; };`);
R(`exChInstalar_(); try { exChCorrer_(exChEscenarios_().filter(function(e){return e.n==='E1';})[0],1,'haiku'); } finally { exChRestaurar_(); }`);
eq(R('__forzado.length>0 && __forzado.every(function(x){return x===IA_MODELOS.haiku.id;})'),true,'todas las llamadas con Haiku forzado');
eq(R('EX_MODELO_FORZADO'),null,'después queda sin modelo forzado');
R(`__forzado.length=0; exChInstalar_(); try { exChCorrer_(exChEscenarios_().filter(function(e){return e.n==='E1';})[0],1,'bot'); } finally { exChRestaurar_(); }`);
eq(R('__forzado.every(function(x){return !x;})'),true,'con el modelo del bot no se fuerza ninguno');

// 3) una parte de punta a punta (con pocos escenarios): escribe en Examen_bothaiku10, no toca Examen_charlas y arma el resumen
R(`exH10Partes_=function(v){ return [['E1','E18'],['E19'],['E3'],['EX-N2'],[],[]]; };`);
// la corrida del bot ya existe (Examen_charlas) para comparar
const ec=mk('Examen_charlas'); mem['Examen_charlas']=ec;
ec._f.push(ctx.EXCH_CABECERA||R('EXCH_CABECERA'));
ec._f.push(['E1',1,'bot','SÍ','',1,'x','','','', 'IA sola',0.01,5,'Haiku x2, Sonnet x1']);
ec._f.push(['E1',2,'bot','SÍ','',1,'x','','','', 'IA sola',0.01,5,'Haiku x2, Sonnet x1']);
ec._f.push(['E18',1,'bot','SÍ','',2,'x','','','', 'IA sola',0.01,5,'Haiku x2']);
R(`examenBotHaiku10A()`);
const h=mem['Examen_bothaiku10'];
eq(!!h,true,'se creó la hoja Examen_bothaiku10');
eq(h._f.length-1>=1,true,'tiene filas ('+(h?h._f.length-1:0)+')');
eq(h._f.slice(1).every(r=>r[2]==='haiku'||r[2]==='bot'),true,'las filas dicen bot o haiku');
eq(h._f.slice(1).filter(r=>r[0]==='E1').map(r=>r[2]).join(',').replace(/(haiku,)+/,'H,'),'bot,bot,bot,H,haiku','primero 3 vueltas del bot y después las de Haiku, una tras otra');
eq([...new Set(h._f.slice(1).map(r=>r[0]))].sort(),['E1','E18'],'solo los escenarios de la parte A');
eq(h._f.slice(1).filter(r=>r[0]==='E1'&&r[2]==='haiku').length,10,'10 vueltas con Haiku por escenario');
eq(h._f.slice(1).filter(r=>r[0]==='E1'&&r[2]==='bot').length,3,'3 vueltas con el modelo del bot por escenario (H10_VUELTAS_BOT)');
eq(ec._f.length,4,'no se tocó la hoja Examen_charlas');
eq(R(`PropertiesService.getScriptProperties().getProperty('EX4_ESTADO')`),null,'el estado del lote se borró al terminar');
const rs=mem['Examen_bothaiku10_resumen'];
eq(!!rs,true,'se armó el resumen');
const txt=rs._f.map(f=>f.join('|')).join('\n');
eq(/E1\|/.test(txt)&&/E18\|/.test(txt),true,'el resumen tiene los escenarios de la parte A');
eq(/partes completas: A/.test(txt),true,'dice que la parte A está completa');
eq(/Candidato a Haiku|Sigue como está|Aprueba pero suma/.test(txt),true,'tiene veredicto');
eq(/E1\|[^\n]*\|\d+ de 10\|[^\n]*\|\d+ de 3\|/.test(txt),true,'compara con la corrida del bot de la misma hoja (x de 3): '+txt.split('\n').filter(l=>/^E1\|/.test(l)).join('').slice(0,200));
eq(/en producción hoy/.test(txt)&&/Sonnet 2/.test(txt),true,'dice qué usaría producción (llamadas por charla, sin necesitar la corrida del bot): '+txt.split('\n').filter(l=>/^E1\|/.test(l)).join('').slice(0,300));
eq(h._f.slice(1).every(r=>/^(Haiku|Sonnet|Opus) x\d+/.test(String(r[14]))),true,'cada fila trae la columna "en producción": '+JSON.stringify(h._f[1].slice(13)));
eq(h._f[0].length,15,'la hoja tiene 15 columnas');
eq(/ahorraría 1 llamadas a Sonnet por charla/.test(txt)||/Sigue como está|Aprueba pero suma/.test(txt),true,'si es candidato dice cuánto Sonnet ahorra');
// 4) la parte B suma sus filas sin borrar las de A
R(`examenBotHaiku10B()`);
eq([...new Set(h._f.slice(1).map(r=>r[0]))].sort(),['E1','E18','E19'],'B suma sin borrar A');
// 5) volver a correr A no duplica
R(`examenBotHaiku10A()`);
eq(h._f.slice(1).filter(r=>r[0]==='E1').length,13,'volver a correr A no duplica las filas');
eq(h._f.slice(1).filter(r=>r[0]==='E19').length>0,true,'y no borra las de B');
// 5b) 1.9.572: examenBotHaiku10Lista corre solo los ids de EXAMEN_LISTA y reemplaza solo sus filas
R("__PROPS.EXAMEN_LISTA='e18, EX-N2 ,NOEXISTE';");
const antesL=h._f.slice(1).filter(r=>r[0]==='E19').length, antesE1=h._f.slice(1).filter(r=>r[0]==='E1').length;
R(`examenBotHaiku10Lista()`);
eq(h._f.slice(1).filter(r=>r[0]==='E18').length,13,'lista: E18 con 3 vueltas del bot y 10 de Haiku, sin duplicar');
eq(h._f.slice(1).filter(r=>r[0]==='EX-N2').length>0,true,'lista: corre un id de Examen.gs (EX-N2)');
eq(h._f.slice(1).filter(r=>r[0]==='EX-N2'&&r[2]==='bot').length,3,'lista: modo ambos (también el bot)');
eq([h._f.slice(1).filter(r=>r[0]==='E19').length,h._f.slice(1).filter(r=>r[0]==='E1').length],[antesL,antesE1],'lista: las filas de los otros escenarios quedan');
R("__PROPS.EXAMEN_LISTA='X4,P1';"); const nL=h._f.length; R(`examenBotHaiku10Lista()`);
eq(h._f.length,nL,'lista sin ningún id de este examen: no corre nada');
R("delete __PROPS.EXAMEN_LISTA;");
// 6) reiniciar borra las dos hojas
R(`examenBotHaiku10Reiniciar()`);
eq([!!mem['Examen_bothaiku10'],!!mem['Examen_bothaiku10_resumen']],[false,false],'reiniciar borra las dos hojas');
// 6b) el adaptador de Examen.gs: cada escenario por el bot completo, corregido con exCorregir_
const X=R('exChEscenariosX_()');
eq(X.length,R('exEscenarios_().length'),'un escenario por cada uno de Examen.gs');
eq(new Set(X.map(e=>e.n)).size,X.length,'ids únicos'); eq(X.every(e=>/^EX-/.test(e.n)),true,'ids con prefijo EX-');
eq(X.every(e=>e.pasos.length===1&&e.pasos[0].u&&typeof e.chk==='function'&&e.x===true),true,'cada uno con su mensaje, chequeo y marca');
eq(R(`exChEscenariosX_().every(function(e){ var i=e.ini(); return i && i.datos && i.datos.identificacion && Array.isArray(i.hist); })`),true,'todos los estados iniciales se arman');
const n2=R(`exChEscenariosX_().filter(function(e){return e.n==='EX-N2';})[0].ini()`);
eq([n2.hist.length,n2.hist[0][0],n2.padron.length],[1,'a',0],'N2: la pregunta del bot sembrada y, sin en_padron, nadie en el padrón: '+JSON.stringify(n2.hist)+' '+JSON.stringify(n2.padron));
R(`var __ia64=iaLlamar_; iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __llamadas++; IA_CALLS++; IA_USD+=0.002; IA_ULT_MODELO=mod; return __resp.length?__resp.shift():{respuesta:'Listo.',listo:false,derivar:false,datos:{}}; }; __resp.length=0; __resp.push({respuesta:'Listo, gracias. ¿Algo más?',listo:false,derivar:false,datos:{fecha_nacimiento:'12/03/1948'}})`);
const rX=R(`exChInstalar_(); var __q; try { __q=exChCorrer_(exChEscenariosX_().filter(function(e){return e.n==='EX-N2';})[0],1,'haiku'); } finally { exChRestaurar_(); } __q`);
eq(rX.error,'','EX-N2 sin error del arnés: '+rX.error);
const fX=R(`exChEscenariosX_().filter(function(e){return e.n==='EX-N2';})[0].chk`)(rX);
eq(fX,[],'EX-N2 aprueba con una IA que anota la fecha: '+JSON.stringify(fX));
R(`__resp.length=0; __resp.push({respuesta:'Muy bien.',listo:false,derivar:false,datos:{}})`);
const rY=R(`exChInstalar_(); var __q2; try { __q2=exChCorrer_(exChEscenariosX_().filter(function(e){return e.n==='EX-N2';})[0],1,'haiku'); } finally { exChRestaurar_(); } __q2`);
eq(R(`exChEscenariosX_().filter(function(e){return e.n==='EX-N2';})[0].chk`)(rY).length>0,true,'y reprueba si no anota nada');
const com=R(`exChComoIA_({chat:{tramite:'',nota:'cerrado:control',estado:'humano',datos:{identificacion:{nombre_apellido:'X'},control:{motivo_control:'presión'}}},sal:[{x:'Si es urgente llame al 138.'}],mails:[{a:'Pablo',s:'Te derivan un chat (Pablo)'}],errs:[]})`);
eq([com.tramite,com.listo,com.derivar,com.derivar_a,com.aviso_urgencia,com.datos.motivo_control,com.datos.nombre_apellido],['control',true,true,'Pablo',true,'presión','X'],'exChComoIA_ arma la respuesta con la forma de la IA');
// 6c) 1.9.572: la fila ERROR API guarda el error real (texto de la API, IA apagada o sin llamadas)
R(`var __iaE=iaLlamar_; iaLlamar_=function(){ __llamadas++; IA_CALLS++; IA_ULT_DETALLE='HTTP 429 {"type":"rate_limit_error"}'; return null; };`);
const rE=R(`exChInstalar_(); var __qe; try { __qe=exChCorrer_(exChEscenarios_().filter(function(e){return e.n==='E1';})[0],1,'haiku'); } finally { exChRestaurar_(); } __qe`);
R(`iaLlamar_=__iaE;`);
eq((rE.apiErr||[]).some(x=>/429/.test(x)),true,'la vuelta guarda el error de la API: '+JSON.stringify(rE.apiErr));
eq(/^API: HTTP 429/.test(R(`exChErrorApi_({apiErr:['HTTP 429 rate_limit_error'],errs:[],llamadas:1})`)),true,'exChErrorApi_ pone el texto de la API');
eq(R(`exChErrorApi_({apiErr:[],errs:[{tipo:'ia_apagada',cod:'tope de gasto',det:'IA_TOPE_USD'}],llamadas:0})`),'ia_apagada tope de gasto: IA_TOPE_USD ; no llegó a llamar a la IA','con la IA apagada y sin llamadas, lo dice');
// 1.9.572: el adaptador deja el afiliado del escenario como validado (12 números, parentesco aparte) y en el padrón (EX-U8)
const u8=R(`exChEscenariosX_().filter(function(e){return e.n==='EX-U8';})[0].ini()`);
eq([u8.datos.identificacion.nro_afiliado,u8.datos.identificacion.par,u8.padron.length],['178417841784','01',1],'EX-U8: 12 números, parentesco aparte y en el padrón: '+JSON.stringify(u8.datos.identificacion));
// 1.9.572: EX-RT2 y los otros "todo junto": agradecer no es invitar a mandar todo junto
eq(R("['Muchas gracias por contarme todo junto. ¿Fuma?','Gracias por mandarlo todo junto.'].map(function(t){return EX_INVITA_JUNTO_RE.test(t);})"),[false,false],'agradecer lo que mandó junto no es falla');
eq(R("['Para ir más rápido, puede contarme todo junto en un solo mensaje','Cuénteme todo junto, escrito o por audio'].map(function(t){return EX_INVITA_JUNTO_RE.test(t);})"),[true,true],'invitar a mandarlo junto sí');
// 1.9.572 (EX-Q5): con el candado general ocupado por el bot real, la vuelta sigue (el examen usa un candado propio)
R(`var __LSo=LockService; LockService={getScriptLock:function(){return {tryLock:function(){return false;},waitLock:function(){throw new Error('Lock timeout');},releaseLock:function(){},hasLock:function(){return false;}};},getUserLock:__LSo.getUserLock,getDocumentLock:__LSo.getDocumentLock};`);
const rQ=R(`exChInstalar_(); var __qq; try { __qq=exChCorrer_(exChEscenarios_().filter(function(e){return e.n==='E1';})[0],1,'bot'); } finally { exChRestaurar_(); } __qq`);
R(`LockService=__LSo;`);
eq(rQ.mails.some(m=>/no se pudo procesar/.test(m.s)),false,'candado general ocupado: sin "Un mensaje no se pudo procesar"');
eq(rQ.msgs>0,true,'y el bot contesta ('+rQ.msgs+' mensajes)');
eq(R('scriptLock_===EXCH_ORIG||typeof scriptLock_'),'function','después se restaura');
// 7) nada real: ninguna hoja de configuración se escribió
eq(R('__esc.length'),0,'no se escribió ninguna hoja real: '+JSON.stringify(R('__esc')));
// 6) H10_VUELTAS_BOT = 0: no corre el bot y el baseline sale de Examen_charlas
R("__PROPS.H10_VUELTAS_BOT='0'; __PROPS.H10_VUELTAS='2';"); eq(R('exH10VueltasBot_()'),0,'H10_VUELTAS_BOT = 0 saltea las vueltas del bot');
R(`examenBotHaiku10A()`);
eq(mem['Examen_bothaiku10']._f.slice(1).filter(r=>r[2]==='bot').length,0,'sin vueltas del bot no hay filas del bot');
eq(/E1\|[^\n]*\|2 de 2\|/.test(mem['Examen_bothaiku10_resumen']._f.map(f=>f.join('|')).join('\n')),true,'el baseline sale de Examen_charlas (2 de 2)');
R("delete __PROPS.H10_VUELTAS_BOT; delete __PROPS.H10_VUELTAS;");
// 1.9.570: los escenarios de Examen.gs corren con FICHA_PRESENTACION = no (arrancan con la ficha empezada; con la llave en si el bot pedía presentarse y tapaba la pregunta del escenario)
const xp=R("exChEscenariosX_().map(function(e){return e.props&&e.props.FICHA_PRESENTACION;})");
eq(xp.length>100&&xp.every(function(v){return v==='no';}),true,'EX-: todos llevan FICHA_PRESENTACION = no');
// 1.9.571: el resumen no rompe el lote si Google corta con "timed out": reintenta y, si no puede, deja un disparador (uno solo)
const rsg=R("var __n=0, __orig=examenBotHaiku10Resumen; examenBotHaiku10Resumen=function(){ __n++; if(__n<3) throw new Error('Service Spreadsheets timed out'); }; var __r1=exH10ResumenSeguro_(); var __a=__n; __n=-100; var __r2=exH10ResumenSeguro_(); var __b=__n; examenBotHaiku10Resumen=function(){ throw new Error('timed out'); }; var __r3=exH10ResumenSeguro_(); var __r4=exH10ResumenSeguro_(); var __tr=ScriptApp.getProjectTriggers().filter(function(t){return t.getHandlerFunction&&t.getHandlerFunction()==='examenBotHaiku10Resumen';}).length; examenBotHaiku10Resumen=__orig; ({r1:__r1,a:__a,r3:__r3,r4:__r4,tr:__tr})");
eq([rsg.r1,rsg.a],[true,3],'resumen: falla 2 veces, a la tercera sale (3 intentos)');
eq([rsg.r3,rsg.r4],[false,false],'resumen: si no puede nunca, no tira error');
eq(rsg.tr<=1,true,"resumen: queda un solo disparador de reintento ("+rsg.tr+")");
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
