const fs = require('fs');
let src = fs.readFileSync('test.js', 'utf8');
src = src.slice(0, src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src += `
let okk = 0, ff = 0;
const eq2 = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) okk++; else { ff++; console.log('FALLA', m, JSON.stringify(a)); } };
vm.runInContext(\`__sent=[];
var C5 = {c:{wa_id:'549', estado:'bot', tramite:'control', datos: JSON.stringify({identificacion:{quien_escribe:'paciente', nombre_apellido:'María Pérez'}, control:{modalidad:'virtual', disponibilidad:'Cualquier día a la mañana'}}), pendientes:'', ia_turnos:3, sesion_ts:1}};
cerrarTramite_(C5, 'control', 'Anotado.');
C5.c.nota = 'charla_nueva';
var __cx = contexto_(C5.c, catalogo_());\`, ctxObj);
eq2(vm.runInContext('JSON.parse(C5.c.datos).control', ctxObj), undefined, 'el trámite se libera');
eq2(vm.runInContext('/Pedidos que este número ya hizo.*control el [^(]+\\\\(lo recibió Pablo; modalidad: virtual, disponibilidad: Cualquier día a la mañana\\\\)/.test(__cx)', ctxObj), true, 'el bot sabe que ya pidió el control');
eq2(vm.runInContext('/Datos ya cargados[^\\\\n]*_pedidos/.test(__cx)', ctxObj), false, 'no lo mezcla con los datos');
console.log(vm.runInContext('__cx', ctxObj).split(String.fromCharCode(10)).filter(l=>/Pedidos/.test(l))[0]);
console.log(okk + ' ok, ' + ff + ' fallas');
`;
fs.writeFileSync('/tmp/pedidos_run.js', src);
