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
];
vm.runInContext(`sheet_ = function(){ return { getLastRow: function(){ return __vals.length; }, getLastColumn: function(){ return 7; },
  getRange: function(){ return { getValues: function(){ return __vals; } }; } }; };`, ctx);
let ok = 0, fail = 0;
const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { fail++; console.log('FALLA', m, '\n  got', A, '\n  exp', B); } };
const R = s => vm.runInContext(s, ctx);
eq(R(`Object.keys(padron_()).sort()`), ['012345678900', '222333444500'], 'recupera el 0 inicial');
eq(R(`padron_()['012345678900'][0]`), { par: '00', tipo: 'DNI', dni: '4111222', cuit: '', nombre: 'PRUEBA ANA MARIA', nac: '20/01/1940' }, 'fila completa');
eq(R(`(function(){var id={nro_afiliado:'01234567890000'}; validarAfiliado_(id); return [id.en_padron,id.dni,id.fecha_nacimiento,id.control||''];})()`), ['si','4111222','20/01/1940',''], 'completa DNI y fecha');
eq(R(`(function(){var id={nro_afiliado:'012345678900', fecha_nacimiento:'20/1/40'}; validarAfiliado_(id); return id.control||'';})()`), '', 'fecha con otro formato coincide');
eq(R(`(function(){var id={nro_afiliado:'012345678900', fecha_nacimiento:'18/05/1969'}; validarAfiliado_(id); return /fecha/.test(id.control||'');})()`), true, 'fecha distinta a control');
eq(R(`(function(){var id={nro_afiliado:'222333444500'}; validarAfiliado_(id); return [!!id.control, id.dni||''];})()`), [true, ''], 'titular y familiar sin datos');
eq(R(`(function(){var id={nro_afiliado:'222333444500', nombre_apellido:'Rosa Test'}; validarAfiliado_(id); return [id.par, id.dni, id.control||''];})()`), ['01', '5111222', ''], 'desempata por nombre');
eq(R(`(function(){var id={nro_afiliado:'222333444500', fecha_nacimiento:'9/6/1932'}; validarAfiliado_(id); return [id.par, id.dni];})()`), ['00', 'LC 999888'], 'desempata por fecha y marca LC');
eq(R(`(function(){var id={nro_afiliado:'999999999999'}; validarAfiliado_(id); return id.en_padron;})()`), 'no', 'fuera de cápita');
console.log(ok + ' ok, ' + fail + ' fallas');
