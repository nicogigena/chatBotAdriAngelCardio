const fs=require('fs');let src=fs.readFileSync('test.js','utf8');
src=src.slice(0,src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src+=`
let okk=0,ff=0;const eq2=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))okk++;else{ff++;console.log('FALLA',m,JSON.stringify(a));}};
vm.runInContext(\`
var __m=[]; MailApp={sendEmail:function(to,s,b){__m.push(b);}};
var __p0=prop_; prop_=function(k){ return {MAIL_NATALIA:'n@x'}[k] || __p0(k); };
var __s=[]; botText_=function(x,t){__s.push(t);}; guardarSolicitud_=function(){}; guardarPaciente_=function(){}; saveChat_=function(){};
iaHistorial_=function(){return [{role:'user',content:'x'}];};
var __fichas=[]; fichasIndice_=function(){return __fichas;};
var __cola=[]; iaLlamar_=function(wa,m,sys,t,msgs,rol){ if(rol==='resumen') return {resumen:'R'}; return __cola.shift()||null; };
function nuevoC(){ return {c:{wa_id:'5491177981497',estado:'bot',tramite:'derivacion_especialista',datos:JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Mateo G',nro_afiliado:'152047960421',par:'00'},derivacion_especialista:{especialidad:'Cardiología',motivo:'Control anual'}}),pendientes:'',ia_turnos:3,sesion_ts:1},row:2,sh:null}; }
\`, ctxObj);
// 1) sin ficha: no cierra, pasa a la ficha
vm.runInContext("__s=[];__m=[]; var C=nuevoC(); __cola=[{respuesta:'Listo',listo:true,derivar:false,tramite:'derivacion_especialista',datos:{}},{respuesta:'¿Cuánto pesa?',listo:false,derivar:false,tramite:'ficha_clinica',datos:{}}]; pasoIA_(C);", ctxObj);
eq2(vm.runInContext("[C.c.tramite, JSON.parse(C.c.datos)._espera, __m.length]",ctxObj), ['ficha_clinica','derivacion_especialista',0], 'sin ficha: espera y no manda mail');
eq2(vm.runInContext("__s[0]==='[ficha_intro]' && __s[__s.length-1]==='¿Cuánto pesa?'",ctxObj), true, 'avisa la ficha y hace la primera pregunta');
// 2) la IA vuelve a poner el trámite viejo: sigue la ficha
vm.runInContext("var dz=JSON.parse(C.c.datos); dz.ficha_clinica.sexo='Masculino'; C.c.datos=JSON.stringify(dz); delete C.c._datos; __s=[]; __cola=[{respuesta:'¿Cuánto mide?',listo:false,derivar:false,tramite:'derivacion_especialista',datos:{peso:'70'}}]; pasoIA_(C);", ctxObj);
eq2(vm.runInContext("[C.c.tramite, JSON.parse(C.c.datos).ficha_clinica.peso, C.c.pendientes]",ctxObj), ['ficha_clinica','70 kg',''], 'no se va de la ficha');
// 3) termina la ficha: cierra la derivación, mail con línea de ficha, marca el paciente
vm.runInContext("var dd=JSON.parse(C.c.datos); __cat.ficha_clinica.campos.forEach(function(f){ if(f.obl && !dd.ficha_clinica[f.campo]) dd.ficha_clinica[f.campo]='x'; }); C.c.datos=JSON.stringify(dd); delete C.c._datos; __s=[]; __m=[]; __cola=[{respuesta:'Gracias',listo:true,derivar:false,tramite:'ficha_clinica',datos:{}}]; pasoIA_(C);", ctxObj);
eq2(vm.runInContext("[C.c.tramite, __m.length, /Ficha clínica: la completó por el bot/.test(__m[0]||''), /^si \\\\(bot/.test(JSON.parse(C.c.datos).identificacion.ficha_clinica), JSON.parse(C.c.datos).ficha_clinica===undefined]",ctxObj), ['',1,true,true,true], 'cierra todo al terminar la ficha');
eq2(vm.runInContext("__s[__s.length-1]",ctxObj), '[cierre_derivacion]', 'cierre de derivación ofrece estudios');
// 4) otro pedido después: ya tiene ficha, cierra directo
vm.runInContext("delete C.c._fichaNueva; __s=[];__m=[]; var dd2=JSON.parse(C.c.datos); dd2.estudios={tipo_estudio:'Control periódico'}; C.c.datos=JSON.stringify(dd2); delete C.c._datos; C.c.tramite='estudios'; __cola=[{respuesta:'Listo, Natalia le arma la orden.',listo:true,derivar:false,tramite:'estudios',datos:{}}]; pasoIA_(C);", ctxObj);
eq2(vm.runInContext("[C.c.tramite, __m.length, /Ficha clínica: completada por el bot/.test(__m[0]||'')]",ctxObj), ['',1,true], 'con ficha: cierra directo');
// 5) figura en la hoja Fichas
vm.runInContext("__s=[];__m=[]; __fichas=[['152047960421',norm_('Castro Mateo')]]; var C2=nuevoC(); __cola=[{respuesta:'Listo',listo:true,derivar:false,tramite:'derivacion_especialista',datos:{}}]; pasoIA_(C2);", ctxObj);
eq2(vm.runInContext("[C2.c.tramite, __m.length, /ya la tenemos \\\\(hoja Fichas\\\\)/.test(__m[0]||'')]",ctxObj), ['',1,true], 'en la hoja Fichas: cierra directo');
// 6) primera_vez con ficha: solo pide el turno
eq2(vm.runInContext("faltantes_(__cat,{identificacion:{quien_escribe:'p',nombre_apellido:'A',nro_afiliado:'1',ficha_clinica:'si (bot)'}},'primera_vez').map(function(x){return x.f.campo;})",ctxObj), ['modalidad','disponibilidad'], 'primera vez con ficha pide solo el turno');
// 7) zanahoria de la ficha
eq2(vm.runInContext("/hacerle la orden de derivación a especialista/.test(zanahoria_({tramite:'ficha_clinica',datos:JSON.stringify({_espera:'derivacion_especialista',ficha_clinica:{}})}, __cat, [{role:'assistant',content:'¿Peso?'}]))",ctxObj), true, 'zanahoria de la ficha');
console.log(okk+' ok, '+ff+' fallas');
`;fs.writeFileSync('/tmp/ficha_run.js',src);
