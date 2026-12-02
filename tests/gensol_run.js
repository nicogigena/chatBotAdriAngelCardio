// Generar solicitud desde el hub (cierra y manda el mail) y "ya tenemos lo necesario" sin listo
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true;},releaseLock(){}})},
 Utilities:{formatDate:()=>'2026-11-30 13:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const R=c=>vm.runInContext(c,ctx);
R(`__sol=[]; __mail=[]; __chat={wa_id:'549',tramite:'derivacion_especialista',datos:JSON.stringify({identificacion:{nombre_apellido:'Amalia'},derivacion_especialista:{especialidad:'Endocrinología',motivo:'Resistencia a la insulina'}})};
 assertOwner_=function(){}; chatRow_=function(){return {sh:{},row:2};}; readChat_=function(){return __chat;}; writeChat_=function(sh,r,c){__chat=c;}; bump_=function(){}; guardarPaciente_=function(){};
 catalogo_=function(){return {identificacion:{campos:[]},derivacion_especialista:{destino:'Natalia',campos:[{campo:'especialidad',obl:true},{campo:'motivo',obl:true},{campo:'indicado_por',obl:true}]}};};
 guardarSolicitud_=function(c,t,e,m){__sol.push([t,e,m,TEST_CHAT]);}; mailSolicitud_=function(ctx,t,d){__mail.push([t,d]);}; logError_=function(){};`);
let r=R(`hubGuardarDatos('549','derivacion_especialista',{},true,'Natalia',false)`);
eq([r.ok, r.guardado, r.faltan],[false,true,['indicado por']],'falta un dato: avisa cuál');
eq(R('__sol.length'),0,'no guardó la solicitud');
r=R(`hubGuardarDatos('549','derivacion_especialista',{},true,'Adriana',true)`);
eq([r.ok, r.cerrado, r.mailA],[true,true,'la Dra.'],'forzada: cierra y manda a la Dra.');
eq(R('__sol[0]'),['derivacion_especialista','cargada por el equipo','faltan: indicado_por',false],'queda anotado qué faltaba');
eq(R('__mail[0]'),['derivacion_especialista','Adriana'],'mail al destino elegido');
eq(R('__chat.tramite'),'','el chat queda libre');
r=R(`hubGuardarDatos('549','derivacion_especialista',{especialidad:'Cardiología'},false)`);
eq([r.ok, r.cerrado, R('__mail.length')],[true,false,1],'Guardar solo no manda mail');
// la IA da el pedido por terminado sin listo
const cierre=s=>R('CIERRE_DICHO_RE').test(s);
eq(cierre('Entendido, no se preocupe. Con esto ya tenemos lo necesario para la derivación. Natalia la gestiona y le escribe por este chat.'),true,'"ya tenemos lo necesario"');
eq(cierre('Bien, Natalia le va a gestionar la derivación. Antes necesito unos datos.'),true,'también coincide (por eso se exige que no haya pregunta)');
eq(cierre('¿Para qué necesita ver al especialista?'),false,'una pregunta no');
eq(cierre('Muchas gracias, ya tengo todos los datos. Que tenga un buen día.'),true,'"ya tengo todos los datos" (el caso de la ficha)');
eq(cierre('Listo, ya completamos su ficha.'),true,'"ya completamos su ficha"');
eq(cierre('Gracias. ¿Tuvo alguna operación?'),false,'una pregunta común no');
eq(cierre('Gracias, ya tengo anotado el peso. ¿Cuánto mide?'),false,'"ya tengo anotado" no es cierre');
console.log(ok+' ok, '+fail+' fallas');
