const fs = require('fs');
let src = fs.readFileSync('test.js', 'utf8');
src = src.slice(0, src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src += `
let okk = 0, ff = 0;
const eq2 = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) okk++; else { ff++; console.log('FALLA', m, JSON.stringify(a)); } };
const caso = (asis, yo) => {
  vm.runInContext(\`__sent=[]; __respuestas=[];
  iaHistorial_=function(){ return [{role:'user',content:'hola'},{role:'assistant',content:\${JSON.stringify(asis)}},{role:'user',content:\${JSON.stringify(yo)}}]; };
  var C4 = {c:{wa_id:'549', estado:'bot', tramite:'control', datos: JSON.stringify({identificacion:{quien_escribe:'paciente', nombre_apellido:'Ana'}}), pendientes:'', ia_turnos:3, sesion_ts:1}};\`, ctxObj);
  ctxObj.__respuestas.push({ respuesta: '¿Para quién son?', listo: false, derivar: false, tramite: 'insumos', nuevo_paciente: true, datos: {} });
  vm.runInContext('pasoIA_(C4)', ctxObj);
  return vm.runInContext('JSON.parse(C4.c.datos).identificacion ? (JSON.parse(C4.c.datos).identificacion.nombre_apellido || "") : ""', ctxObj);
};
eq2(caso('Listo, ya está pedido. ¿Seguimos ahora con los pañales de su mamá?', 'Sí'), '', 'acepta seguir con la otra persona: arranca de cero');
eq2(caso('¿Cuál es su fecha de nacimiento?', 'Hola'), 'Ana', 'un hola no borra');
console.log(okk + ' ok, ' + ff + ' fallas');
`;
fs.writeFileSync('/tmp/nuevopac_run.js', src);
