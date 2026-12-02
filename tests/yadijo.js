const fs = require('fs');
let src = fs.readFileSync('test.js', 'utf8');
src = src.slice(0, src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src += `
let okk = 0, ff = 0;
const eq2 = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) okk++; else { ff++; console.log('FALLA', m, '\\n  got', JSON.stringify(a), '\\n  exp', JSON.stringify(b)); } };
const caso = (encontrado, sexoIA) => {
  vm.runInContext(\`
  __sent=[]; __respuestas=[]; var __llam=[], __ctxs=[];
  var HOY=[{role:'user',content:'Hola'},{role:'assistant',content:'¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'},{role:'user',content:'Primera consulta'},{role:'assistant',content:'Perfecto. Pablo le va a asignar el turno, pero primero tenemos que completar la ficha.\\\\n¿Cuál es su sexo?'},{role:'user',content:'Ya te dije'}];
  var ANTES=[{role:'user',content:'Quiero un turno'},{role:'assistant',content:'¿Cuál es su sexo?'},{role:'user',content:'Femenino'}].concat(HOY);
  iaHistorial_=function(wa,desde,max){ return max ? ANTES : HOY; };
  iaLlamar_=function(wa,mod,system,tools,msgs,rol){ __llam.push(rol); if (rol==='sexo') return {sexo: \${sexoIA ? "'Femenino'" : "'desconocido'"}}; if (rol==='ya dijo') return \${encontrado} ? {encontrado:true, valor:'Femenino'} : {encontrado:false}; __ctxs.push(system[1].text); return __respuestas.shift(); };
  var __cache={}; CacheService={getScriptCache:function(){return {get:function(k){return __cache[k]||null;},put:function(k,v){__cache[k]=v;},remove:function(k){delete __cache[k];}};}};
  CacheService.getScriptCache().put('opc_549', JSON.stringify({campo:'sexo', n:3}));
  var C3 = {c:{wa_id:'549', estado:'bot', tramite:'primera_vez', datos: JSON.stringify({identificacion:{quien_escribe:'paciente', nombre_apellido:'María Pérez', fecha_nacimiento:'01/01/1950', nro_afiliado:'157042690471', dni:'5340462', telefono:'1', mail:'a@b.c'}}), pendientes:'', ia_turnos:3, sesion_ts:1}};
  \`, ctxObj);
  ctxObj.__respuestas.push({ respuesta: 'Disculpe, tiene razón. ¿Cuánto pesa, aunque sea aproximado?', listo: false, derivar: false, tramite: 'primera_vez', datos: {} });
  vm.runInContext('pasoIA_(C3)', ctxObj);
};
caso(true);
eq2(vm.runInContext('JSON.parse(C3.c.datos).primera_vez.sexo', ctxObj), 'Femenino', 'recupera el sexo de la charla anterior');
eq2(vm.runInContext('/tiene razón: ya está cargado \\\\(Femenino\\\\).*Sigamos con lo que veníamos viendo/.test(__ctxs[0])', ctxObj), true, 'contexto avisa que se recuperó');
eq2(vm.runInContext('/recordaste quién sigue/.test(__ctxs[0])', ctxObj), true, 'no repetir aviso de Pablo');
eq2(vm.runInContext('__llam.indexOf("ya dijo")>=0', ctxObj), true, 'hizo la búsqueda');
caso(false);
eq2(vm.runInContext('(JSON.parse(C3.c.datos).primera_vez||{}).sexo', ctxObj), undefined, 'no inventa el sexo');
eq2(vm.runInContext('/no me quedó registrado/.test(__ctxs[0]) && /MISMA pregunta de sexo/.test(__ctxs[0]) && /No digas que el sistema se trabó/.test(__ctxs[0])', ctxObj), true, 'pide repetir sin excusas');
caso(false, true);
eq2(vm.runInContext('JSON.parse(C3.c.datos).primera_vez.sexo', ctxObj), 'Femenino', 'sexo cargado por el chequeo de sexo');
eq2(vm.runInContext('/ya contestó sexo y tiene razón/.test(__ctxs[0]) && !/no me quedó registrado/.test(__ctxs[0])', ctxObj), true, 'el ya te dije apunta al sexo, no al dato siguiente');
eq2(vm.runInContext('[yaDijo_("Ya te dije"), yaDijo_("ya le contesté eso"), yaDijo_("ya lo puse arriba"), yaDijo_("te lo dije"), yaDijo_("Femenino"), yaDijo_("ya tengo recetas"), yaDijo_("ya está")]', ctxObj), [true,true,true,true,false,false,false], 'detección de "ya te dije"');
console.log(okk + ' ok, ' + ff + ' fallas');
`;
fs.writeFileSync('/tmp/yadijo_run.js', src);
