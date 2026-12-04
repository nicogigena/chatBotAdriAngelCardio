const fs = require('fs'), vm = require('vm');
let src = fs.readFileSync('test.js', 'utf8');
// reutiliza el entorno de test.js hasta la simulación y corta ahí
const corte = src.indexOf("R(`var C = {c:{wa_id:'54911'");
src = src.slice(0, corte);
src += `
let okk = 0, ff = 0;
const eq2 = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) okk++; else { ff++; console.log('FALLA', m, '\\n  got', JSON.stringify(a), '\\n  exp', JSON.stringify(b)); } };
vm.runInContext(\`
var __llam=[];
iaHistorial_=function(){return [{role:'assistant',content:'Gracias por confirmarlo. ¿En qué le puedo ayudar con su tía?'},{role:'user',content:'Primera consulta'}];};
iaLlamar_=function(wa,mod,system,tools,msgs,rol){ __llam.push(rol); if (rol==='sexo') return {sexo:'desconocido'}; __ctx = system[1].text; return __respuestas.shift(); };
iaModelo_=function(){return {id:'claude-haiku'};}; iaModeloTurno_=function(){return {id:'claude-haiku'};}
var C2 = {c:{wa_id:'549', estado:'bot', tramite:'', datos: JSON.stringify({identificacion:{quien_escribe:'familiar: Nico, sobrino', nro_afiliado:'152047960421/00'}}), pendientes:'', ia_turnos:1, sesion_ts:1}};
\`, ctxObj);
ctxObj.__respuestas.push({ respuesta: 'Entendido. ¿Cuál es el sexo de su tía?', listo: false, derivar: false, tramite: 'primera_vez', pregunta_campo: 'sexo', datos: {} });
ctxObj.__respuestas.push({ respuesta: '¿Cuánto pesa su tía, aunque sea aproximado?', listo: false, derivar: false, tramite: 'primera_vez', datos: {} });
vm.runInContext('pasoIA_(C2)', ctxObj);
eq2(vm.runInContext('JSON.parse(C2.c.datos).primera_vez.sexo', ctxObj), 'Femenino', 'carga el sexo por el vínculo');
eq2(vm.runInContext('__sent[__sent.length-1]', ctxObj), '¿Cuánto pesa su tía, aunque sea aproximado?', 'la respuesta ya no pregunta el sexo');
eq2(vm.runInContext('__llam.filter(x=>x==="sexo cargado").length', ctxObj), 1, 'repite la consulta una vez');
console.log(okk + ' ok, ' + ff + ' fallas');
`;
fs.writeFileSync('/tmp/sexo_post_run.js', src.replace(/\/home\/claude\/consultorio\/bot\//g, require('path').join(__dirname, '..') + '/'));
