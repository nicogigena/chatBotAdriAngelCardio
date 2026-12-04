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
var __sinLlenar=['patologicos','quirurgicos','internaciones','alergias','alcohol'];
function fichaC(){ var f={sexo:'Femenino'}; __cat.ficha_clinica.campos.forEach(function(x){ if(x.obl && __sinLlenar.indexOf(x.campo)<0) f[x.campo]='x'; });
  return {c:{wa_id:'5493581245149',estado:'bot',tramite:'ficha_clinica',datos:JSON.stringify({_espera:'receta',identificacion:{quien_escribe:'paciente',nombre_apellido:'Maria R',nro_afiliado:'152312305127',par:'00',atendido_dra:'si'},receta:{},ficha_clinica:f}),pendientes:'',ia_turnos:3,sesion_ts:1},row:2,sh:null}; }
\`, ctxObj);
const run=c=>vm.runInContext(c,ctxObj);
eq2(run("JSON.stringify(__cat.ficha_clinica.campos.filter(function(x){return /^(patologicos|quirurgicos|internaciones)$/.test(x.campo);}).map(function(x){return x.campo;}))"),'["patologicos","quirurgicos","internaciones"]','el catálogo de prueba tiene el grupo');
// 1) contesta enfermedades y operaciones: pregunta "¿Algo más?" con botones, no la pregunta de la IA
run("var C=fichaC(); __s=[]; __ult='Tiroides, presión, colesterol, corazón. Me operaron de la vesícula'; __cola=[{respuesta:'¿Tiene alguna alergia?',listo:false,derivar:false,tramite:'ficha_clinica',pregunta_campo:'alergias',datos:{patologicos:'Tiroides, presión, colesterol, corazón',quirurgicos:'Vesícula'}}]; pasoIA_(C);");
eq2(run("[__s.length, /algo más sobre enfermedades/.test(__s[0]), /Tiene alguna alergia/.test(__s.join(' ')), datos_(C.c).ficha_clinica.quirurgicos, datos_(C.c)._mas.n]"),[1,true,false,'Vesícula',1],'pregunta ¿Algo más? y guarda');
// 2) "Sí, algo más": espera
run("__s=[]; onInboundBtn_=null;");
eq2(run("masRespuesta_(C,{btn:'mas_si',texto:'Sí, algo más'})"),true,'Sí: contesta el bot');
eq2(run("/cuénteme/.test(__s[0])"),true,'"Bien, cuénteme"');
// 3) agrega asma: se suma, no pisa, y vuelve a preguntar
run("__s=[]; __ult='Ah y asma'; __cola=[{respuesta:'¿Alergias?',listo:false,derivar:false,tramite:'ficha_clinica',datos:{patologicos:'Asma'}}]; pasoIA_(C);");
eq2(run("[datos_(C.c).ficha_clinica.patologicos, /algo más/.test(__s[0]), datos_(C.c)._mas.n]"),['Tiroides, presión, colesterol, corazón; Asma',true,2],'suma y repregunta');
// 4) "No, sigamos": la IA sigue; no anota "No" en internaciones por su cuenta; las alergias, aparte
eq2(run("masRespuesta_(C,{btn:'mas_no',texto:'No, sigamos'})"),false,'No: lo lee la IA');
run("__s=[]; __ult='No, sigamos'; __cola=[{respuesta:'¿Alguna vez estuvo internado? Si no, dígame que no.',listo:false,derivar:false,tramite:'ficha_clinica',pregunta_campo:'internaciones',datos:{internaciones:'No'}}]; pasoIA_(C);");
eq2(run("[datos_(C.c)._mas===undefined, String(datos_(C.c).ficha_clinica.internaciones||''), /internado/.test(__s.join(' '))]"),[true,'',true],'No, sigamos: pregunta internaciones, no las da por No');
// las alergias no entran en el grupo
eq2(run("GRUPO_ANT.indexOf('alergias')"),-1,'alergias aparte');
eq2(run("/Acaba de decir que no tiene nada más/.test(String(contexto_(C.c,__cat)))"),true,'el prompt lo avisa');
// 5) contesta la alergia suelta: no vuelve a abrir el "¿Algo más?"
run("C.c._masNo=false; __s=[]; __ult='No, nunca'; __cola=[{respuesta:'¿Es alérgico a algún remedio o alimento?',listo:false,derivar:false,tramite:'ficha_clinica',pregunta_campo:'alergias',datos:{internaciones:'No'}}]; pasoIA_(C);");
eq2(run("[/alérgico/.test(__s.join(' ')), /algo más/.test(__s.join(' '))]"),[true,false],'una suelta: sigue normal (y las alergias en su propia pregunta)');
console.log(okk+' ok, '+ff+' fallas');
`;fs.writeFileSync('/tmp/ant_gen.js',src); require('/tmp/ant_gen.js');
