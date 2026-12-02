// Encuesta de conformidad (1.9.276) y popup "Generar solicitud" (texto y fecha límite)
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
let HORA='12'; const props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true;},releaseLock(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='H'?HORA:'2026-11-30 19:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const R=c=>vm.runInContext(c,ctx);
R(`__env=[]; __filas=[]; __w=0;
 botLista_=function(x,t,f,b){__env.push(t+' ['+f.map(function(y){return y.title}).join('|')+'] '+b); return true;}; botText_=function(x,t){__env.push(t); return true;};
 writeChat_=function(){__w++;}; logError_=function(){}; txt_=function(k){return TXT[k]||k;};
 hoja_=function(){ return {getLastRow:function(){return __filas.length;}, getRange:function(r,c){return {getValue:function(){return (__filas[r-1]||[])[c-1]||'';}, setValue:function(v){__filas[r-1][c-1]=v;}, setValues:function(v){__filas[r-1]=v[0].slice();return {setFontWeight:function(){}};}};}, appendRow:function(r){__filas.push(r);}}; };
 ss_=function(){return {};};
 function chat(x){ return Object.assign({wa_id:'549',estado:'bot',tramite:'',ultimo_texto:'Bot: Listo, Natalia la gestiona.',ultimo_in_ts:Date.now()-5*60000,consentimiento:'si',datos:JSON.stringify({identificacion:{nombre_apellido:'Ana P',nro_afiliado:'150000000000',par:'00'}})},x||{}); }`);
// programar
R("var C=chat(); encuestaProgramar_({c:C},'receta');");
eq(/^p:\d+:receta$/.test(R('C.encuesta')),true,'programa al mandar a Natalia');
R("var t0=C.encuesta; encuestaProgramar_({c:C},'estudios');"); eq(R('C.encuesta===t0'),true,'una sola programada');
// todavía no pasaron 30 minutos
eq(R("encuestaChat_(C,2,{},Date.now(),true)"),false,'antes de 30 minutos no sale');
R("C.encuesta='p:'+(Date.now()-31*60000)+':receta';");
eq(R("encuestaChat_(C,2,{},Date.now(),true)"),true,'a los 30 minutos sí');
R("C.tramite='estudios';"); eq(R("encuestaChat_(C,2,{},Date.now(),true)"),false,'con otro trámite en curso espera'); R("C.tramite='';");
R("C.ultimo_texto='Hola, otra cosa';"); eq(R("encuestaChat_(C,2,{},Date.now(),true)"),false,'mensaje del paciente sin contestar: espera'); R("C.ultimo_texto='Bot: ok';");
R("C.ultimo_texto='Ok muy bien!!';"); eq(R("encuestaChat_(C,2,{},Date.now(),true)"),true,'"ok" del paciente al final (sin contestar): va igual');
R("C.ultimo_texto='Equipo: Su receta está lista';"); eq(R("encuestaChat_(C,2,{},Date.now(),true)"),true,'último del equipo: va igual');
R("C.ultimo_texto='Bot: ok';");
HORA='22'; eq(R("encuestaChat_(C,2,{},Date.now(),true)"),false,'de noche no'); HORA='12';
R("encuestaChat_(C,2,{},Date.now(),false)");
eq(R("__env[0]"),'¿Qué tan fácil le resultó hacer su solicitud por este chat? Nos ayuda a mejorar. [Muy fácil|Fácil|Difícil|Muy difícil] Responder','manda la encuesta de esfuerzo con 4 opciones');
eq(/^s:\d+:receta$/.test(R('C.encuesta')),true,'queda esperando respuesta');
// respuesta con botón
eq(R("encuestaRespuesta_({c:C},{btn:'enc_3',tipo:'interactive',texto:'Fácil'})"),true,'toma el botón');
eq(R("__filas.length===2 && __filas[1][5]==='Fácil' && __filas[1][6]===3 && __filas[1][2]==='Ana P' && __filas[1][3]==='150000000000/00' && __filas[1][10]==='esfuerzo'"),true,'anota en Conformidad');
eq([/^u:\d+:receta$/.test(R('C.encuesta')),R('__env[__env.length-1]')],[true,'¡Muchas gracias por responder!'],'agradece y recuerda cuándo fue');
eq(R("encuestaRespuesta_({c:C},{btn:'enc_1',tipo:'interactive'})") && R('__filas.length'),2,'botón viejo: no anota de nuevo');
// respuesta escrita
R("C.encuesta='s:'+(Date.now()-60000)+':estudios'; __env=[];");
eq(R("encuestaRespuesta_({c:C},{tipo:'text',texto:'Necesito otra receta'})"),false,'otro texto: sigue el bot');
eq(R("encuestaRespuesta_({c:C},{tipo:'text',texto:'Muy fácil, gracias!'})"),true,'"Muy fácil, gracias" cuenta');
eq(R("__filas[2][5]"),'Muy fácil','anota la escrita');
// v1.9.340: le costó → pregunta qué y anota el comentario
R("C.encuesta='s:'+(Date.now()-60000)+':receta'; __env=[];");
eq(R("encuestaRespuesta_({c:C},{btn:'enc_2',tipo:'interactive'})"),true,'"Difícil"');
eq([/^c:\d+:receta:4$/.test(R('C.encuesta')),R('__env[0]')],[true,'Gracias por contarnos. ¿Qué fue lo que le costó? Puede escribirlo o mandar un audio, así lo mejoramos.'],'pregunta qué le costó');
eq(R("encuestaRespuesta_({c:C},{tipo:'audio',transcripto:true,texto:'🎤 Me preguntó dos veces lo mismo'})"),true,'toma el audio como comentario');
eq([R('__filas[3][11]'),/^u:/.test(R('C.encuesta')),R('__env[1]')],['Me preguntó dos veces lo mismo',true,'Muchas gracias, lo vamos a tener en cuenta.'],'anota el comentario y agradece');
R("C.encuesta='c:'+(Date.now()-60000)+':receta:4'; __env=[];");
eq(R("encuestaRespuesta_({c:C},{tipo:'text',texto:'Muy largo. Ahora necesito un turno'})"),false,'comentario que además pide algo: lo anota y sigue el bot');
eq(R('__filas[3][11]'),'Muy largo. Ahora necesito un turno','igual queda anotado');
// v1.9.340: una cada 30 días
R("var C3=chat({encuesta:'u:'+(Date.now()-10*86400000)+':receta'}); encuestaProgramar_({c:C3},'receta');");
eq(/^u:/.test(R('C3.encuesta')),true,'hace 10 días: no se programa');
R("C3.encuesta='u:'+(Date.now()-31*86400000)+':receta'; encuestaProgramar_({c:C3},'receta');");
eq(/^p:/.test(R('C3.encuesta')),true,'hace 31 días: sí');
// se vence
R("C.encuesta='p:'+(Date.now()-21*3600000)+':receta';"); R("encuestaChat_(C,2,{},Date.now(),false)"); eq(R('C.encuesta'),'','a las 20 h se descarta');
// apagada
props.ENCUESTA='no'; R("var C2=chat(); encuestaProgramar_({c:C2},'receta');"); eq(R("C2.encuesta||''"),'','ENCUESTA=no'); delete props.ENCUESTA;
// columna nueva al final (la vuelta liviana la ve)
eq(R("H_CHAT[H_CHAT.length-1]"),'encuesta','columna encuesta al final de Chats');
// popup: hubEnviarSolicitud valida y pasa texto y fecha
R(`assertOwner_=function(){}; catalogo_=function(){return {identificacion:{campos:[]},estudios:{destino:'Natalia',campos:[{campo:'tipo_estudio',obl:true}]},ficha_clinica:{ficha:true,campos:[]}};};
 __hg=null; hubGuardarDatos=function(){ __hg=Array.prototype.slice.call(arguments); return {ok:true}; };`);
eq(R("hubEnviarSolicitud('549','estudios','  ','',  'Natalia',{}).error"),'Escribí el texto de la solicitud.','sin texto no');
eq(R("hubEnviarSolicitud('549','ficha_clinica','x','','Natalia',{}).error"),'Elegí el tipo de solicitud.','la ficha no es un tipo');
R("hubEnviarSolicitud('549','estudios','Pide una eco','2026-12-05','Pablo',{tipo_estudio:'Ecografía'})");
eq(R("JSON.stringify(__hg)"),JSON.stringify(['549','estudios',{tipo_estudio:'Ecografía'},true,'Pablo',true,{texto:'Pide una eco',limite:'2026-12-05'}]),'cierra forzado con texto y fecha');
R("hubEnviarSolicitud('549','estudios','x','5/12','Otro',{})"); eq(R("[__hg[4],__hg[6].limite]"),['Natalia',''],'destino y fecha inválidos se corrigen');
console.log(ok+' ok, '+fail+' fallas');

// el mail lleva el texto del equipo y la fecha límite, y programa la encuesta
R(`__mails=[]; mail_=function(o){__mails.push(o);}; mailLog_=function(){}; telChat_=function(){return '+549';}; mailDestino_=function(x){return x+'@x';};
 catalogo_=function(){return {identificacion:{campos:[]},estudios:{destino:'Natalia',campos:[{campo:'tipo_estudio',obl:true}]}};};
 var C3=chat({datos:JSON.stringify({identificacion:{nombre_apellido:'Ana P'},estudios:{tipo_estudio:'Ecografía',solicitud:'Pide una eco',fecha_limite:'2026-12-05'}})}); C3._solTexto='Pide una eco abdominal.\\nRevisar la orden vieja.'; C3._solLimite='2026-12-05';
 mailSolicitud_({c:C3},'estudios');`);
eq(R("__mails[0].subject"),'Estudios complementarios - Ana P (antes del 05/12)','asunto: primero lo que es; la fecha límite al final');
eq(R("/Fecha límite: 05\\/12\\/2026/.test(__mails[0].body) && /Solicitud: Pide una eco abdominal\\.\\nRevisar/.test(__mails[0].body)"),true,'cuerpo con fecha y texto');
eq(R("/Fecha límite: 05\\/12\\/2026\\./.test(__mails[0].htmlBody) && /white-space:pre-wrap\">Pide una eco/.test(__mails[0].htmlBody)"),true,'html con fecha y texto');
eq(/^p:\d+:estudios$/.test(R('C3.encuesta')),true,'mail a Natalia: programa la encuesta');
R("var C4=chat(); C4._solTexto='x'; mailSolicitud_({c:C4},'estudios','Pablo');"); eq(R("C4.encuesta||''"),'','a Pablo: sin encuesta');
console.log(ok+' ok, '+fail+' fallas (mail)');
// borrador: tipo válido, sin guiones largos, fecha solo con formato bueno
R(`props_k=1; ultimosMsgs_=function(){return [{dir:'in',autor:'',texto:'Necesito una eco, me quedan 5 días'}];}; chatRow_=function(){return null;}; __sys='';
 iaLlamar_=function(wa,m,sys,t,msgs){ __sys=sys[0].text; return __ia; };`);
props.ANTHROPIC_KEY='k';
R("__ia={tramite:'inventado',texto:'Pide una eco — urgente',limite:'2026-1-5'}");
eq(R("JSON.stringify(hubBorradorSolicitud('549',''))"),JSON.stringify({ok:true,tramite:'',texto:'Pide una eco, urgente',limite:'',datos:{}}),'tipo inventado y fecha mala se descartan');
R("__ia={tramite:'estudios',texto:'Pide una eco',limite:'2026-12-05'}");
eq(R("JSON.stringify(hubBorradorSolicitud('549',''))"),JSON.stringify({ok:true,tramite:'estudios',texto:'Pide una eco',limite:'2026-12-05',datos:{}}),'tipo y fecha de la IA');
eq(R("/ficha_clinica/.test(__sys)"),false,'la ficha no se ofrece como tipo');
R("hubBorradorSolicitud('549','estudios')"); eq(R("/ya está elegido: estudios/.test(__sys)"),true,'con el tipo elegido, lo respeta');
console.log(ok+' ok, '+fail+' fallas (borrador)');
// copia a MAIL_TODO desde el hub: va con el destino real, y en modo test no sale
props.MAIL_TODO='todo@x';
R(`__copias=[]; var __mailOrig=mail_; mail_=function(o){ if(/^\\[Para /.test(o.subject||'')) __copias.push(o.subject+' | '+o.to); else __mails.push(o); };
 var C5=chat(); C5._solTexto='Pide una eco'; mailSolicitud_({c:C5},'estudios','Adriana');`);
eq(R("__copias.length===1 && /^\\[Para la Dra\\.\\] /.test(__copias[0]) && /todo@x$/.test(__copias[0])"),true,'copia a MAIL_TODO, marcada para la Dra.');
R("TEST_CHAT=true; __copias=[]; var C6=chat(); C6._solTexto='x'; mailSolicitud_({c:C6},'estudios'); TEST_CHAT=false;");
eq(R("__copias.length"),0,'en modo test no hay copia');
console.log(ok+' ok, '+fail+' fallas (copia)');
// 1.9.298: el borrador también completa los datos del pedido (solo los del tipo; con opciones, una válida)
R(`catalogo_=function(){return {identificacion:{campos:[]},primera_vez:{destino:'Pablo',campos:[{campo:'sexo',tramo:'1 Datos personales',obl:true},{campo:'modalidad',tramo:'12 Turno',obl:true,opciones:'Presencial|Virtual|Domicilio'},{campo:'disponibilidad',tramo:'12 Turno',obl:true}]}};};
 __ia={tramite:'primera_vez',texto:'Pide turno',datos:{modalidad:'presencial',disponibilidad:'lunes a la tarde',sexo:'Femenino',inventado:'x'}};`);
let rb=R("JSON.stringify(hubBorradorSolicitud('549','primera_vez'))");
eq(JSON.parse(rb).datos,{modalidad:'Presencial',disponibilidad:'lunes a la tarde'},'datos del turno, opción normalizada, sin la ficha ni campos inventados');
R("__ia={tramite:'primera_vez',texto:'Pide turno',datos:{modalidad:'por teléfono'}};");
eq(JSON.parse(R("JSON.stringify(hubBorradorSolicitud('549','primera_vez'))")).datos,{},'opción que no existe: queda vacía');
eq(/modalidad \[Presencial\|Virtual\|Domicilio\]/.test(R('__sys')),true,'el prompt lleva los campos y sus opciones');
console.log(ok+' ok, '+fail+' fallas (datos del borrador)');
