const fs = require('fs');
let src = fs.readFileSync('test.js', 'utf8');
src = src.slice(0, src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src += `
let okk = 0, ff = 0;
const eq2 = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) okk++; else { ff++; console.log('FALLA', m, JSON.stringify(a)); } };
const paso = (tram, resp) => { vm.runInContext(\`__respuestas=[]; iaHistorial_=function(){return [{role:'user',content:'x'}];};\`, ctxObj); ctxObj.__respuestas.push(Object.assign({ respuesta: '¿Algo?', listo: false, derivar: false, datos: {} }, resp)); vm.runInContext('C6.c.tramite=' + JSON.stringify(tram) + '; pasoIA_(C6)', ctxObj); return vm.runInContext('JSON.parse(C6.c.datos).identificacion.atendido_dra', ctxObj); };
vm.runInContext(\`var C6 = {c:{wa_id:'549', estado:'bot', tramite:'', datos: JSON.stringify({identificacion:{quien_escribe:'paciente', nombre_apellido:'Ana'}}), pendientes:'', ia_turnos:3, sesion_ts:1}};\`, ctxObj);
eq2(/^no \\(/.test(paso('', { tramite: 'primera_vez' })), true, 'primera vez guarda no con fecha');
eq2(/^no \\(/.test(paso('primera_vez', {})), true, 'no cambia la fecha');
vm.runInContext("cerrarTramite_(C6, 'primera_vez', 'ok'); C6.c.nota='charla_nueva'; var __cx6 = contexto_(C6.c, catalogo_());", ctxObj);
eq2(vm.runInContext('JSON.parse(C6.c.datos).identificacion.atendido_dra.slice(0,2)', ctxObj), 'no', 'queda guardado después de cerrar');
eq2(vm.runInContext('/todavía no se había atendido/.test(__cx6)', ctxObj), true, 'el bot lo sabe en la charla nueva');
eq2(paso('', { tramite: 'control' }), 'si', 'control guarda si');
eq2(paso('', { tramite: 'primera_vez' }), 'si', 'el si no se pisa');
console.log(okk + ' ok, ' + ff + ' fallas');
`;
fs.writeFileSync('/tmp/atendido_run.js', src);
