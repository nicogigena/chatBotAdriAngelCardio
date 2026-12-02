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
// ficha vacía de salud en adelante: arranca en datos básicos sin aviso
run("var C={c:{wa_id:'1',estado:'bot',tramite:'ficha_clinica',datos:JSON.stringify({identificacion:{quien_escribe:'paciente'},ficha_clinica:{}})}}; var OB=__cat.ficha_clinica.campos.filter(function(x){return x.obl;}); function llenar(hasta){ var d=datos_(C.c); OB.forEach(function(x){ if(parseInt(x.tramo,10)<=hasta) d.ficha_clinica[x.campo]='x'; }); C.c.datos=JSON.stringify(d); delete C.c._datos; }");
eq2(run("avanceFicha_(C.c,__cat)"),'','al empezar, nada');
run("llenar(2)");
eq2(run("avanceFicha_(C.c,__cat)"),'Listo con los datos básicos. Quedan 3 temas: salud y antecedentes, alimentación y hábitos y el día a día.','cambio de tema');
eq2(run("avanceFicha_(C.c,__cat)"),'','mismo tema: nada');
run("llenar(6)");
var a=run("avanceFicha_(C.c,__cat)");
eq2([/^Listo con salud y antecedentes\. Quedan 2 temas: alimentación y hábitos y el día a día\./.test(a), /Vamos por la mitad/.test(a)],[true,false],'tema (la mitad de los datos cae en alimentación)');
run("var dA=datos_(C.c); dA.ficha_clinica.tabaquismo='No'; dA.ficha_clinica.alcohol='No'; dA.ficha_clinica.actividad_fisica='No'; dA.ficha_clinica.alim_verdura='Diario'; C.c.datos=JSON.stringify(dA); delete C.c._datos;");
eq2(run("avanceFicha_(C.c,__cat)"),'Vamos por la mitad, ya falta menos. Si necesita cortar, seguimos cuando me escriba.','la mitad, en el medio de alimentación');
run("llenar(8)");
eq2(run("avanceFicha_(C.c,__cat)"),'Listo con alimentación y hábitos. Último tema: el día a día.','último tema');
run("llenar(11)");
eq2(run("avanceFicha_(C.c,__cat)"),'','terminada: nada');
eq2([run("temaFicha_('1 Datos personales')"),run("temaFicha_('5 Antecedentes familiares')"),run("temaFicha_('8 Alimentación')"),run("temaFicha_('11 Cómo vive')"),run("temaFicha_('12 Turno')")],[0,1,2,3,4],'temas por tramo');
// va antes de la pregunta de la IA
run("C={c:{wa_id:'2',estado:'bot',tramite:'ficha_clinica',datos:JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'A',nro_afiliado:'157817805172',par:'00'},ficha_clinica:{},_av:{t:'ficha_clinica',tema:0,mitad:false}})}}; llenar(2); __s=[]; __ult='Mi hijo, 1155555555'; __cola=[{respuesta:'¿Qué enfermedades tiene o tuvo?',listo:false,derivar:false,tramite:'ficha_clinica',datos:{}}]; pasoIA_(C);");
eq2(run("/^Listo con los datos básicos\\. Quedan 3 temas[^|]*¿Qué enfermedades/.test(__s.join('|'))"),true,'el aviso sale antes de la pregunta');
// ficha con más de la mitad cargada de antes: al empezar no dice "vamos por la mitad" (caso Mirian)
run("C={c:{wa_id:'3',estado:'bot',tramite:'ficha_clinica',datos:JSON.stringify({identificacion:{quien_escribe:'paciente'},ficha_clinica:{}})}}; llenar(8); var d3=datos_(C.c); delete d3.ficha_clinica.convivencia; C.c.datos=JSON.stringify(d3); delete C.c._datos;");
eq2(run("avanceFicha_(C.c,__cat)"),'','arranca pasada la mitad: nada');
// primera vez con atención: pasa a control
run("var Cx={c:{wa_id:'4',estado:'bot',tramite:'primera_vez',datos:JSON.stringify({identificacion:{atendido_dra:'si'},primera_vez:{modalidad:'Virtual'}})}};");
eq2([run("turnoCorrecto_(Cx.c,'primera_vez')"), run("turnoCorrecto_(Cx.c,'receta')")],['control','receta'],'turnoCorrecto_');
run("pasarAControl_(Cx.c,__cat)");
eq2([run("Cx.c.tramite"), run("String((datos_(Cx.c).control||{}).modalidad||'')"), run("datos_(Cx.c).primera_vez===undefined")],['control','Virtual',true],'pasa a control con la modalidad');
console.log(okk+' ok, '+ff+' fallas');
`;fs.writeFileSync('/tmp/av_gen.js',src); require('/tmp/av_gen.js');
