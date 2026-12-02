// La IA se despide en medio de la ficha ("De nada, cualquier cosa me escribe por acá") o dice "ya tengo todos los datos" con datos sin contestar (caso María Elsa)
const fs=require('fs');let src=fs.readFileSync(__dirname+'/test.js','utf8');
src=src.slice(0,src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src+=`
let okk=0,ff=0;const eq2=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))okk++;else{ff++;console.log('FALLA',m,JSON.stringify(a));}};
vm.runInContext(\`
var __m=[]; MailApp={sendEmail:function(to,s,b){__m.push(b);}};
var __s=[]; botText_=function(x,t){__s.push(t);}; botButtons_=function(x,t){__s.push(t);}; botLista_=function(x,t){__s.push(t);}; guardarSolicitud_=function(){}; guardarPaciente_=function(){}; saveChat_=function(){}; logError_=function(){};
var __ult='x'; iaHistorial_=function(){return [{role:'assistant',content:'¿Quiere agregar algo más?'},{role:'user',content:__ult}];};
fichasIndice_=function(){return [];}; fichaFila_=function(){return null;}; fichaSync_=function(){};
var __cola=[], __roles=[]; iaLlamar_=function(wa,m,sys,t,msgs,rol){ __roles.push(rol); if(rol==='resumen') return {resumen:'R'}; return __cola.shift()||null; };
var __sinLlenar=['alcohol','actividad_fisica','alim_verdura'];
function fichaC(){ var f={sexo:'Femenino'}; __cat.ficha_clinica.campos.forEach(function(x){ if(x.obl && __sinLlenar.indexOf(x.campo)<0) f[x.campo]='x'; });
  return {c:{wa_id:'5493531745146',estado:'bot',tramite:'ficha_clinica',datos:JSON.stringify({_espera:'receta',identificacion:{quien_escribe:'paciente',nombre_apellido:'Maria R',nro_afiliado:'157817805172',par:'00',atendido_dra:'si'},receta:{},ficha_clinica:f}),pendientes:'',ia_turnos:3,sesion_ts:1},row:2,sh:null}; }
\`, ctxObj);
const run=c=>vm.runInContext(c,ctxObj);
const falt=()=>run("faltantes_(__cat, datos_(C.c), 'ficha_clinica').map(function(x){return x.f.campo;})");
eq2(run("var C=fichaC(); 1") && falt().slice(0,1),['alcohol'],'arranca con alcohol pendiente');
// 1) "Nada más. Muchas gracias" y la IA se despide: se rehace con la próxima pregunta
run("__s=[];__roles=[]; __ult='Nada más. Muchas gracias'; __cola=[{respuesta:'De nada, cualquier cosa me escribe por acá.',listo:false,derivar:false,tramite:'receta',datos:{}},{respuesta:'Bien, seguimos con unas preguntas más. ¿Toma alcohol?',listo:false,derivar:false,tramite:'ficha_clinica',pregunta_campo:'alcohol',datos:{}}]; pasoIA_(C);");
eq2(run("[C.c.tramite, __s.join(' / ').indexOf('De nada')<0, /Toma alcohol/.test(__s.join(' / ')), __roles.indexOf('sin pregunta')>=0]"),['ficha_clinica',true,true,true],'no se despide aunque la IA ponga tramite=receta: pregunta el próximo dato');
// 2) pidió seguir después: la despedida queda
run("C=fichaC(); __s=[];__roles=[]; __ult='Gracias, después sigo que estoy trabajando'; __cola=[{respuesta:'De nada, cuando pueda seguimos. Cualquier cosa me escribe por acá.',listo:false,derivar:false,tramite:'ficha_clinica',datos:{}}]; pasoIA_(C);");
eq2(run("[C.c.tramite, /De nada/.test(__s.join(' / ')), __roles.indexOf('sin pregunta')]"),['ficha_clinica',true,-1],'"después sigo": respeta la pausa');
// 3) caso María Elsa: "Ya tengo todos los datos de su ficha" con datos sin contestar
run("C=fichaC(); var dM=datos_(C.c); dM.ficha_clinica.alcohol='No'; C.c.datos=JSON.stringify(dM); delete C.c._datos; __s=[];__m=[];__roles=[]; __ult='No'; __cola=[{respuesta:'Muchas gracias. Ya tengo todos los datos de su ficha. Natalia recibe su pedido de la receta y lo gestiona en 48 a 72 hs.',listo:false,derivar:false,tramite:'receta',datos:{}},{respuesta:'Antes de terminar me falta un dato. ¿Hace actividad física?',listo:false,derivar:false,tramite:'ficha_clinica',pregunta_campo:'actividad_fisica',datos:{}}]; pasoIA_(C);");
eq2(run("[C.c.tramite, __m.length, /Ya tengo todos/.test(__s.join(' / ')), /actividad f/.test(__s.join(' / '))]"),['ficha_clinica',0,false,true],'"ya tengo todos los datos" con faltantes: sigue preguntando');
// 4) despedida con pregunta: no se toca
run("C=fichaC(); __s=[];__roles=[]; __ult='Gracias'; __cola=[{respuesta:'De nada. ¿Toma alcohol?',listo:false,derivar:false,tramite:'ficha_clinica',pregunta_campo:'alcohol',datos:{}}]; pasoIA_(C);");
eq2(run("[__roles.indexOf('sin pregunta'), /Toma alcohol/.test(__s.join(' / '))]"),[-1,true],'con pregunta no se rehace');
// 5) el aviso de cuántos faltan va en el prompt
eq2(run("/En total faltan \\\\d+ datos obligatorios/.test(String(contexto_(C.c, __cat)))"),true,'el prompt dice cuántos faltan');
// regex
const D=s=>run('DESPEDIDA_RE').test(s), P=s=>run('PAUSA_RE').test(s);
eq2([D('De nada, cualquier cosa me escribe por acá.'),D('Que tenga buen día.'),D('Hasta luego'),D('¿Toma alcohol?'),D('Nadamás')],[true,true,true,false,false],'DESPEDIDA_RE');
eq2([P('después sigo'),P('ahora no puedo'),P('mañana le escribo'),P('Nada más. Muchas gracias'),P('Muy bien')],[true,true,true,false,false],'PAUSA_RE');
console.log(okk+' ok, '+ff+' fallas');
`;fs.writeFileSync('/tmp/desp_gen.js',src); require('/tmp/desp_gen.js');
