// 1.9.469, examen de charlas (E8, 5 de 8 corridas), datos inventados: el padrón tiene solo a la esposa (01). El marido escribe su número con 00 y el número
// llega ANTES que el nombre: el par quedaba en 01 (el del padrón) y, al llegar el nombre, el 00 escrito ya no estaba. Ahora se guarda lo escrito (_parDicho).
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8');
const pad = n => ('0' + n).slice(-2);
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty: () => {} }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
  Utilities: { formatDate: (d, tz, f) => f === 'yy' ? '26' : f === 'dd/MM/yyyy' ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() : '' } };
vm.createContext(ctx); vm.runInContext(code, ctx);
// datos inventados, mismo formato que el padrón de PAMI (Sheets come el 0 inicial y convierte la fecha)
ctx.__vals = [
  ['Nro. de Beneficio', 'Grado de Parentesco', 'Apellido y Nombre', 'Tipo Documento', 'Nro. Documento', 'Fecha de Nacimiento', 'Modulos'],
  [12345678900, '00', 'PRUEBA ANA MARIA                       ', 'DNI', '04111222', new Date(1940, 0, 20), 1],
  ['222333444500', '00', 'TEST JUAN CARLOS     ', 'LC ', '00999888', '09/06/1932', 1],
  ['222333444500', '01', 'TEST ROSA     ', 'DNI', '05111222', '01/02/1935', 1],
  ['333444555601', '01', 'MUJER DE PRUEBA CECI', 'DNI', '07111222', '01/02/1950', 1],
];
vm.runInContext(`sheet_ = function(){ return { getLastRow: function(){ return __vals.length; }, getLastColumn: function(){ return 7; },
  getRange: function(){ return { getValues: function(){ return __vals; } }; } }; };`, ctx);
let ok = 0, fail = 0;
const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { fail++; console.log("FALLA", m, "\n  got", A, "\n  exp", B); } };
const R = s => vm.runInContext(s, ctx);
let errs=[]; R('logError_=function(w,o,c,d){__e.push(o)}'); ctx.__e=errs;
// lo escrito con 00 queda 00 (antes se cambiaba al 01 del padrón)
// (1) Primero el número (14 dígitos, 00), sin nombre: por ahora vale el del padrón, pero queda anotado lo que escribió
R(`__id={nro_afiliado:'33344455560100'}; validarAfiliado_(__id);`);
eq(R('[__id.nro_afiliado,__id.par,__id._parDicho.p,__id.dni]'),['333444555601','01','00','7111222'],'sin nombre: provisorio con el padrón, el 00 guardado');
// llega el nombre (otro): se vuelve a cruzar con nro_afiliado de 12 dígitos y el 00 escrito manda
errs.length=0;
R(`__id.nombre_apellido='Hombre Inventado Ricardo'; validarAfiliado_(__id);`);
eq(R('[__id.par,__id.en_padron,__id.verif_afiliado,__id.dni||"",__id.fecha_nacimiento||""]'),['00','no','FUERA_PADRON','',''],'con el nombre: otra persona, par 00, sin el DNI ni la fecha de ella');
eq(errs.indexOf('par_otra_persona')>=0,true,'registro par_otra_persona');
// una tercera vuelta (otro turno, por ejemplo después de "Está bien así, ese es mi nombre") no lo vuelve al 01
R('validarAfiliado_(__id)'); eq(R('[__id.par,__id.verif_afiliado]'),['00','FUERA_PADRON'],'estable en otra vuelta');
// (2) Camino feliz: el número antes que el nombre, y el nombre es el de ella (se equivocó de parentesco): vale el del padrón, con sus datos
R(`__id={nro_afiliado:'33344455560100'}; validarAfiliado_(__id); __id.nombre_apellido='Ceci Mujer De Prueba'; validarAfiliado_(__id);`);
eq(R('[__id.par,__id.en_padron,__id.verif_afiliado,__id.dni,__id.fecha_nacimiento]'),['01','si','OK','7111222','01/02/1950'],'nombre parecido: es ella, con sus datos');
// (3) Sin parentesco escrito: el del padrón, sin marca (como antes)
R(`__id={nro_afiliado:'333444555601',nombre_apellido:'Ceci Mujer De Prueba'}; validarAfiliado_(__id);`);
eq(R('[__id.par,__id.verif_afiliado,!!__id._parDicho]'),['01','OK',false],'sin parentesco escrito: como antes');
// (4) Si el padrón tiene a los dos, el escrito elige (como antes)
R(`__id={nro_afiliado:'22233344450001'}; validarAfiliado_(__id); __id.nombre_apellido='Test Rosa'; validarAfiliado_(__id);`);
eq(R('[__id.par,__id.verif_afiliado]'),['01','OK'],'padrón con los dos: vale el escrito');
// (5) Otro número de afiliado (el bot borra el par al reemplazarlo): lo escrito para el número anterior no cuenta
R(`__id={nro_afiliado:'33344455560100'}; validarAfiliado_(__id); __id.nro_afiliado='222333444500'; delete __id.par; __id.nombre_apellido='Test Juan Carlos'; validarAfiliado_(__id);`);
eq(R('[__id.par,__id.verif_afiliado,!!__id._parDicho]'),['00','OK',false],'otro número: se olvida el parentesco escrito del anterior');
// (6) El equipo lo corrige en el hub: borra la marca y manda lo que cargó
eq(/delete id\._parDicho; \/\/ lo que cargó el equipo/.test(code),true,'el hub borra la marca al editar el afiliado o el parentesco');
console.log('par_dicho_orden: ' + ok + ' ok, ' + fail + ' falla(s)');
