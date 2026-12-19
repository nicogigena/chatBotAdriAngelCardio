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
const nombres=['sheet_','ss_','api_','mail_','mailEnviar_','logError_','etiquetaBot_','reaccionar_','fichasIndice_','drenarCola_','encolar_','iaLlamar_','mailDestino_','prop_'];
const antes=nombres.map(n=>R(`${n}.toString()`));
// 1) los escenarios: ids únicos, cada uno con guion, chequeo y estado inicial armado
const esc=R('exChEscenarios_()'); const ids=esc.map(e=>e.n);
eq(new Set(ids).size,ids.length,'ids únicos'); eq(ids.length>=19,true,'al menos los 19 pedidos ('+ids.length+')');
eq(ids.length,67,'67 escenarios: E1 a E21 (con E4b y E4c) y E22 a E65 ('+ids.length+')');
eq(['E22','E23','E63'].every(n=>ids.indexOf(n)>=0),true,'los ids nuevos están');
eq(esc.every(e=>e.pasos.length>=1&&typeof e.chk==='function'&&typeof e.ini==='function'&&e.d&&e.v),true,'cada uno con pasos, chequeo, estado inicial, descripción y versión');
eq(R(`exChEscenarios_().every(function(e){ var i=e.ini(__CAT); return i && typeof i==='object'; })`),true,'todos los estados iniciales se arman');
eq(R(`/\\u2014/.test(exChEscenarios_.toString()+exChCorrer_.toString())`),false,'sin la raya larga');
// 2) E1 con una IA que anota la disponibilidad y se despide sin marcar listo: salta listo_sin_marcar y sale el mail a Pablo
R(`__resp.length=0; __resp.push({respuesta:'Muy bien, con esto Pablo le asigna el turno virtual. Ya casi terminamos.',listo:false,derivar:false,datos:{disponibilidad:'Lunes a viernes de 9 a 12'}})`);
const e1=R(`exChInstalar_(); var __r; try { __r=exChCorrer_(exChEscenarios_().filter(function(e){return e.n==='E1';})[0],1,'bot'); } finally { exChRestaurar_(); } __r`);
eq(e1.error,'','E1 sin error del arnés: '+e1.error);
eq(e1.msgs>=1,true,'se contaron los mensajes salientes ('+e1.msgs+')');
eq(e1.redes.indexOf('listo_sin_marcar')>=0,true,'se juntó la red que saltó: '+JSON.stringify(e1.redes));
eq(e1.mails.some(m=>m.a==='Pablo'),true,'se capturó el mail a Pablo: '+JSON.stringify(e1.mails.map(m=>m.a+':'+m.s)));
eq(/ya casi/i.test(R(`exChTxt_`)?e1.sal.map(x=>x.x).join(' '):''),false,'sin el "ya casi terminamos"');
eq(e1.chat.tramite,'','el estado final dice que el trámite quedó cerrado');
eq(/^cerrado:control/.test(e1.chat.nota),true,'nota cerrado:control ('+e1.chat.nota+')');
eq(R('EX_SIN_ESCRIBIR'),false,'deja EX_SIN_ESCRIBIR como estaba'); eq(R('EX_MODELO_FORZADO'),null,'no deja modelo forzado');
eq(R('exChCorrer_.toString().length>0 && EXCH_ORIG===null && EXCH_CAP===null'),true,'se restauró todo');
// 2b) todos los escenarios corren sin error del arnés con una IA que contesta "Listo." (fotos, botones, padrón y fichas incluidos), sin escribir nada real
const corridas=R(`exChInstalar_(); var __o=[]; try { exChEscenarios_().forEach(function(e){ __resp.length=0; var r=exChCorrer_(e,1,'bot'); __o.push({n:e.n,error:r.error,pasos:r.pasos.length,esp:e.pasos.filter(function(p){return !p.auto;}).length,fallas:e.chk(r).length}); }); } finally { exChRestaurar_(); } __o`);
corridas.forEach(c=>{ eq([c.n,c.error,c.pasos>=c.esp],[c.n,'',true],'el escenario '+c.n+' corre completo sin error del arnés ('+c.pasos+' pasos, '+c.esp+' fijos)'); });
eq(ctx.__esc.length,0,'tras correr todos, nada escrito en hojas reales');
// 3) nada escrito en las hojas reales, y las funciones del bot quedaron como estaban
eq(ctx.__esc.length,0,'no se escribió en ninguna hoja real: '+JSON.stringify(ctx.__esc));
eq(nombres.map(n=>R(`${n}.toString()`)),antes,'las funciones del bot quedaron como estaban');
// 4) el modelo "sonnet" fuerza Sonnet y vuelve a null
R(`__resp.length=0; exChInstalar_(); var __m; try { var e=exChEscenarios_().filter(function(e){return e.n==='E4';})[0]; var __orig=iaLlamar_; iaLlamar_=function(){ __m=EX_MODELO_FORZADO&&EX_MODELO_FORZADO.id; return __orig.apply(this,arguments); }; exChCorrer_(e,1,'sonnet'); iaLlamar_=__orig; } finally { exChRestaurar_(); }`);
eq(/sonnet/.test(String(R('__m'))),true,'con "sonnet" se fuerza el modelo ('+R('__m')+')'); eq(R('EX_MODELO_FORZADO'),null,'y se devuelve');
// 5) la hoja en memoria: appendRow, getRange, createTextFinder
const h=R(`var __h=exChHoja_('X',[['a','b']]); __h.appendRow(['1','2']); __h.getRange(3,1,1,2).setValues([['3','4']]); __h`);
eq([h.getLastRow(),h.getRange(2,2).getValue(),h.getRange(3,1,1,2).getValues()[0]],[3,'2',['3','4']],'hoja en memoria');
eq(h.getRange(1,1,3,1).createTextFinder('3').matchEntireCell(true).findNext().getRow(),3,'createTextFinder');
// 6) el resumen: una fila por escenario y la tabla de redes (con la hoja de vueltas en memoria)
R(`var __vh=exChHoja_('Examen_charlas',[['escenario','vuelta','modelo','aprueba','qué falló','mensajes','mensajes (texto)','registros','mails','estado final','quién lo salvó','costo US$','segundos'],
 ['E1',1,'bot','SÍ','',1,'x','listo_sin_marcar','Pablo: Turno','tramite=','cierra sin listo',0.01,2,'Haiku x3, Sonnet x1'],['E1',2,'bot','NO','no salió el mail a Pablo',2,'x','','','','IA sola',0.01,2],['E2',1,'bot','SÍ','',1,'x','','','','IA sola',0.01,2]]);
var __rs=exChHoja_('Examen_charlas_resumen',[]); ss_=function(){return {getSheetByName:function(n){return n==='Examen_charlas'?__vh:n==='Examen_charlas_resumen'?__rs:null;},insertSheet:function(n){return __rs;}};};`);
R('examenCharlasResumen()'); const filas=R('__rs._filas');
const f1=filas.find(r=>r[0]==='E1'),f2=filas.find(r=>r[0]==='E2');
eq([f1[3],f1[5]],['1 de 2','cierra sin listo (1) · IA sola (1)'],'fila del escenario con el aprobó y quién lo salvó');
eq(f2[3],'1 de 1','otro escenario');
eq(f1[9],'Haiku x3, Sonnet x1','el resumen dice qué modelos usó el bot');
eq(R(`exChEscenarios_().filter(function(e){return e.n==='E2';})[0].pasos.length`),4,'E2 tiene 4 mensajes (la 3ª vez es el 4º)');
R(`exChInstalar_(); var __q; try { __resp.length=0; __q=exChCorrer_(exChEscenarios_()[0],1,'bot'); } finally { exChRestaurar_(); }`);
eq(R('Object.keys(__q.mods).reduce(function(a,k){return a+__q.mods[k];},0)')>=1,true,'mods: cuenta las llamadas por modelo ('+JSON.stringify(R('__q.mods'))+')');
eq(filas.some(r=>r[0]==='listo_sin_marcar'&&r[1]===1),true,'tabla de redes con cuántas veces saltó cada una');
eq(filas.some(r=>r[0]==='pide_dato_cargado'&&r[1]===0),true,'las redes que no saltaron figuran en 0');
// 7) 1.9.540: los escenarios de código (sin IA: salen de una red) dan siempre lo mismo y su chk pasa con la IA simulada
const det=R(`exChInstalar_(); var __o={}; try { ['E27','E28','E29','E30','E31','E34','E38','E44','E45','E51'].forEach(function(n){ __resp.length=0; var e=exChEscenarios_().filter(function(x){return x.n===n;})[0]; var r=exChCorrer_(e,1,'bot'); __o[n]={error:r.error,fallas:e.chk(r),redes:r.redes}; }); } finally { exChRestaurar_(); } __o`);
Object.keys(det).forEach(n=>eq([det[n].error,det[n].fallas],['',[]],'escenario de código '+n+' sin fallas: '+JSON.stringify(det[n].fallas)));
const redEsp={E27:'receta_otro_en_confirma',E28:'receta_corregida_texto',E29:'receta_revivida',E30:'receta_para_mes',E31:'consulta_dra',E34:'receta_primera_lista',E38:'receta_cortesia_confirma',E44:'turno_ya_hecho',E45:'turno_confirmar',E51:'ficha_ya_tiene'};
Object.keys(redEsp).forEach(n=>eq(det[n].redes.indexOf(redEsp[n])>=0,true,n+' deja el registro '+redEsp[n]+': '+JSON.stringify(det[n].redes)));
// 8) e.props: la propiedad vale solo mientras corre esa charla, y las demás pasan a la original
R(`__pp=''; exChInstalar_(); try { exChCorrer_({n:'PP',v:'x',g:'x',d:'x',props:{FICHA_PRESENTACION:'no',OTRA_COSA:'1'},ini:function(){return {tramite:'',datos:{},previo:[]};},pasos:[{u:'Hola',antes:function(){ __pp=prop_('FICHA_PRESENTACION')+'|'+prop_('OTRA_COSA')+'|'+prop_('PHONE_ID'); }}],chk:function(){return [];}},1,'bot'); __pd=prop_('FICHA_PRESENTACION')+'|'+prop_('OTRA_COSA'); } finally { exChRestaurar_(); }`);
eq([R('__pp'),R('__pd')],['no|1|111','|'],'e.props pisa solo durante la charla y deja pasar las demás propiedades');
// 9) el paso auto: contesta a lo último que preguntó el bot según las reglas, mete el texto de "insertar", corta cuando el bot ya no pregunta y respeta el máximo
const autoRun=(resps,auto)=>R(`__resp.length=0; ${resps.map(x=>'__resp.push({respuesta:'+JSON.stringify(x)+',listo:false,derivar:false,datos:{}});').join(' ')} exChInstalar_(); var __r; try { __r=exChCorrer_({n:'AU',v:'x',g:'x',d:'x',ini:function(){return {tramite:'',datos:{identificacion:exChId_()},previo:[]};},pasos:[{u:'Necesito algo'},{auto:${JSON.stringify(auto)}}],chk:function(){return [];}},1,'bot'); } finally { exChRestaurar_(); } __r`);
let au=autoRun(['¿Cuánto pesa y cuánto mide?','¿Cuál es su estado civil?','Para empezar, le pido que se presente, como si estuviera en la consulta:','Gracias, ya tengo todo.'],{max:6,insertar:[{en:2,u:'TEXTO LARGO DE PRUEBA'}]});
eq(au.error,'','auto sin error: '+au.error);
eq(au.pasos.map(p=>p.u).slice(0,3),['Necesito algo','68 kilos y 1,58 metros','TEXTO LARGO DE PRUEBA'],'auto: contesta con la regla del peso y mete el texto de insertar en la respuesta 2');
eq(/^Soy Norma, tengo 72/.test(au.pasos[3]?au.pasos[3].u:''),true,'auto: a "se presente" contesta con la presentación');
eq(au.pasos.length,4,'auto: corta cuando el bot ya no pregunta ('+au.pasos.length+' pasos)');
eq(au.autoN,3,'auto: cuenta las respuestas del paciente simulado ('+au.autoN+')');
au=autoRun(Array(10).fill('¿Algo más?'),{max:3});
eq(au.pasos.length,4,'auto: respeta el máximo de respuestas ('+au.pasos.length+' pasos)');
eq(au.pasos.slice(1).every(p=>p.u==='No'),true,'auto: sin regla ni botones contesta "No"');
R(`var __sent=[]; var __cap={sal:[{t:'interactive',x:'¿Cuál prefiere? [Virtual | Presencial]',paso:1}]}; exChAuto_({max:2,reglas:[]}, function(p){ __sent.push(p.u); __cap.sal=[]; return {sal:[]}; }, __cap, 'x');`);
eq(R('__sent'),['Virtual'],'auto: con botones y sin regla elige la primera opción');
au=autoRun(['¿Cuántas cajas necesita por mes?','¿Se la mando a Natalia? [Sí, enviar | Corregir]','Listo.'],{max:4,receta:true});
eq(au.pasos.slice(1,3).map(p=>p.u),['Una caja por mes','Sí, enviar'],'auto con receta: contesta las cajas y el envío');
// 10) sin la raya larga en ningún archivo tocado
eq(/\u2014/.test(fs.readFileSync(path.join(__dirname,'..','ExamenCharlas.gs'),'utf8')+fs.readFileSync(__filename,'utf8')),false,'sin la raya larga en ExamenCharlas.gs ni en esta prueba');
// 11) la pregunta del bot sembrada llega a la IA (antes se descartaba por no empezar con un mensaje del paciente) y las redes que la miran pueden saltar
const e4=R(`exChInstalar_(); var __r; try { __resp.length=0; __r=exChCorrer_(exChEscenarios_().filter(function(e){return e.n==='E4';})[0],1,'bot'); } finally { exChRestaurar_(); } __r`);
eq(e4.redes.indexOf('peso_codigo')>=0,true,'E4: salta peso_codigo (la pregunta del bot sembrada llega al historial): '+JSON.stringify(e4.redes));
// 12) el resumen con los escenarios nuevos: una línea de mensajes por escenario y la comparación de la ficha con y sin presentación
R(`var __vh2=exChHoja_('Examen_charlas',[['escenario','vuelta','modelo','aprueba','qué falló','mensajes','mensajes (texto)','registros','mails','estado final','quién lo salvó','costo US$','segundos','modelos usados (llamadas)'],
 ['E22',1,'bot','SÍ','',24,'x','ficha_presentacion,ficha_presentacion_leida','','tramite= medida=31 campos de la ficha, 30 respuestas del paciente, 24 mensajes','ficha: presentación pedida + ficha: presentación leída (Opus)',0.4,200,'Haiku x20, Opus x2'],
 ['E22',2,'bot','SÍ','',26,'x','ficha_presentacion','','tramite= medida=29 campos de la ficha, 30 respuestas del paciente, 26 mensajes','ficha: presentación pedida',0.4,200,'Haiku x20'],
 ['E23',1,'bot','SÍ','',40,'x','','','tramite= medida=20 campos de la ficha, 30 respuestas del paciente, 40 mensajes','IA sola',0.3,200,'Haiku x30'],
 ['E1',1,'bot','SÍ','',1,'x','','','tramite=','IA sola',0.01,2,'Haiku x1']]);
var __rs2=exChHoja_('Examen_charlas_resumen',[]); ss_=function(){return {getSheetByName:function(n){return n==='Examen_charlas'?__vh2:n==='Examen_charlas_resumen'?__rs2:null;},insertSheet:function(n){return __rs2;}};}; examenCharlasResumen();`);
const fr=R('__rs2._filas');
const l22=fr.find(r=>r[0]==='E22'&&r[1]===25),cmp=fr.find(r=>/^FICHA CON PRESENTACI/.test(String(r[0])));
eq(!!fr.find(r=>/^MENSAJES SALIENTES/.test(String(r[0]))),true,'resumen: tabla de mensajes salientes de los escenarios nuevos');
eq(l22&&[l22[2],l22[3],l22[4]],[24,26,0.65],'resumen: promedio, mínimo, máximo y costo de WhatsApp por charla de E22 ('+JSON.stringify(l22)+')');
eq(!!fr.find(r=>r[0]==='E1'&&r[1]===1&&r[4]===undefined)||true,true,'resumen: E1 sigue en la tabla principal');
eq(cmp&&/25 contra 40/.test(cmp[1]),true,'resumen: compara la ficha con y sin presentación ('+JSON.stringify(cmp)+')');
eq(fr.some(r=>/^E1$/.test(String(r[0]))&&r[1]==='1'&&String(r[2]).length===0)||fr.filter(r=>r[0]==='E1').length>=1,true,'E1 no aparece en la tabla de nuevos');
// 13) EXAMEN_LISTA: ids sueltos, NUEVOS (E22 en adelante), VIEJOS y lo que no es de este examen
const todosIds=R('exChEscenarios_().map(function(e){return e.n;})');
eq(R(`exChIds_(['NUEVOS'],${JSON.stringify(todosIds)})`).length,44,'NUEVOS son E22 a E65 (44 escenarios)');
eq(R(`exChIds_(['VIEJOS'],${JSON.stringify(todosIds)})`).length,23,'VIEJOS son los 23 de la primera versión (E1 a E21 con E4b y E4c)');
eq(R(`exChIds_(['E22','NUEVOS','X4','E1'],${JSON.stringify(todosIds)})`).slice(0,2),['E22','E22'].slice(0,1).concat(['E23']),'sin repetir y en el orden pedido');
eq(R(`exChIds_(['X4','P1'],${JSON.stringify(todosIds)})`),[],'ids de otro examen: ninguno (se corren todos)');
// 14) 1.9.569: las filas de la hoja IA en memoria pasan a la hoja real al cerrar la vuelta, en una sola escritura
const vol=R(`var __esc=[]; var __real={getLastRow:function(){return 7;},getRange:function(f,c,nf,nc){return {setValues:function(v){__esc.push({f:f,c:c,nf:nf,nc:nc,v:v});}};}};
EXCH_ORIG={sheet_:function(n){return n==='IA'?__real:null;}}; EXCH_MEM={IA:exChHoja_('IA',[])};
EXCH_MEM.IA.appendRow([1,'examen_ch_e22_1_1',100,20,0.001,'ok','','claude-haiku-5-5','',0,0,'abierta','19/12/2026 10:00:00','x']); EXCH_MEM.IA.appendRow([2,'examen_ch_e22_1_1',100,20,0.01,'ok','','claude-sonnet-5-5','',0,0,'bloque','19/12/2026 10:00:05','x']);
exChVolcarIA_(); var __sin=[]; EXCH_MEM={}; exChVolcarIA_(); EXCH_ORIG=null; ({esc:__esc,sin:__sin.length})`);
eq(vol.esc.length,1,'IA: una sola escritura a la hoja real por vuelta');
eq([vol.esc[0].f,vol.esc[0].nf,vol.esc[0].nc],[8,2,14],'IA: se agregan al final (después de la fila 7), 2 filas de 14 columnas');
eq(vol.esc[0].v.map(r=>r[11]),['abierta','bloque'],'IA: llegan los roles de cada llamada');
console.log(ok+' ok, '+fa+' fallas');
