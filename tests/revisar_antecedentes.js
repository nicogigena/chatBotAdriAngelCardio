// v1.9.426: revisarAntecedentes (Revisar.gs) arma la lista de antecedentes y vacunas que el bot pudo anotar mal. Datos inventados.
const vm = require('vm'), fs = require('fs'), path = require('path');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, getProperties: () => ({}) }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  Logger: { log() {} }, Utilities: { formatDate: (d) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ') } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '..', 'Revisar.gs'), 'utf8'), ctx);
const R = x => vm.runInContext(x, ctx);
R(`var __hojas = {};
function __sh(nombre, filas) { var o = { _v: filas, getLastRow: function () { return o._v.length; }, getLastColumn: function () { return o._v.reduce(function (a, r) { return Math.max(a, r.length); }, 0); },
  getRange: function (r, c, nr, nc) { return { getValues: function () { return o._v.slice(r - 1, r - 1 + (nr || 1)).map(function (x) { var y = []; for (var j = 0; j < (nc || 1); j++) y.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); return y; }); },
    setValues: function (v) { for (var i = 0; i < v.length; i++) o._v[r - 1 + i] = v[i].slice(); return this; }, setFontWeight: function () { return this; }, setNumberFormat: function () { return this; } }; },
  getDataRange: function () { return o.getRange(1, 1, o._v.length, o.getLastColumn()); }, clear: function () { o._v = []; }, setFrozenRows: function () {} };
  __hojas[nombre] = o; return o; }
var __ss = { getSheetByName: function (n) { return __hojas[n] || null; }, insertSheet: function (n) { return __sh(n, []); } };
ss_ = function () { return __ss; };`);
const t = (d, h) => Date.parse('2026-12-' + d + 'T' + h + '-03:00');
ctx.__E = [['fecha', 'wa', 'origen', 'codigo', 'detalle'],
  [new Date(t('07', '10:15:00')), '5490000000001', 'bloque_lista', 'fam_cardiovascular=Si, fam_diabetes=Si, fam_cancer=Si, fam_demencia=Si', 'No, en mi familia nada de eso. Corazon diabetes cancer demencia no'],
  [new Date(t('03', '19:56:00')), '5490000000002', 'bloque_lista', 'fam_cardiovascular=Si, fam_diabetes=No, fam_cancer=No, fam_demencia=No', 'Yo tuve 2 infartos y me pusieron 3 stents, ademas tengo mucha presion y estoy medicado con varias cosas para el cor'],
  [new Date(t('02', '09:00:00')), '5490000000003', 'bloque_lista', 'fam_cardiovascular=No, fam_diabetes=Si, fam_cancer=No, fam_demencia=No', 'mi papa tuvo diabetes'],
  [new Date(t('01', '13:47:00')), '5490000000004', 'bloque_lista', 'vac_antigripal=Si, vac_neumococo=Si, vac_covid=Si, vac_herpes=Si, vac_doble_adulto=Si', 'no me di ni la antigripal ni la del neumococo'],
  [new Date(t('01', '14:00:00')), '5490000000005', 'otro_origen', 'x', 'y']];
const M = (ts, wa, dir, autor, texto) => [ts, wa, dir, autor, 'text', texto];
ctx.__M = [['ts', 'wa_id', 'dir', 'autor', 'tipo', 'texto'],
  M(t('03', '19:50:00'), '5490000000002', 'out', 'bot', '¿En su familia hubo enfermedades del corazón, diabetes, cáncer o demencia?'),
  M(t('03', '19:55:30'), '5490000000002', 'in', 'paciente', 'Yo tuve 2 infartos y me pusieron 3 stents, ademas tengo mucha presion y estoy medicado con varias cosas para el corazon'),
  M(t('03', '19:55:50'), '5490000000002', 'in', 'paciente', 'en la familia no se'),
  M(t('03', '19:56:03'), '5490000000002', 'out', 'bot', 'Gracias. ¿Hace actividad física?'),
  M(t('02', '08:59:00'), '5490000000003', 'out', 'bot', '¿En su familia hubo enfermedades del corazón, diabetes, cáncer o demencia?'),
  M(t('02', '08:59:50'), '5490000000003', 'in', 'paciente', 'mi papa tuvo diabetes')];
ctx.__F = [['nro_afiliado', 'nombre_apellido', 'fam_cardiovascular', 'fam_diabetes', 'fam_cancer', 'fam_demencia', 'vac_antigripal', 'vac_neumococo', 'vac_covid', 'vac_herpes', 'vac_doble_adulto', 'telefonos'],
  ['100', 'Paciente Uno', 'Si', 'Si', 'Si', 'Si', '', '', '', '', '', '5490000000001'],
  ['200', 'Paciente Dos', 'No', 'No', 'No', 'No', '', '', '', '', '', '5490000000002, 5490000000099'],
  ['300', 'Paciente Tres', 'No', 'Si', 'No', 'No', '', '', '', '', '', '5490000000003'],
  ['400', 'Paciente Cuatro', '', '', '', '', 'No', 'No', 'Si', 'Si', 'Si', '5490000000004']];
R("__sh('Errores', __E); __sh('Mensajes', __M); __sh('Fichas', __F); revisarAntecedentes();");
const h = R("__hojas['Revisar_antecedentes']._v");
const enc = h[0], col = n => enc.indexOf(n);
eq(h.length, 5, '4 casos, sin la fila de otro origen');
const de = wa => h.filter(r => r[col('telefono')] === wa)[0];
const u = de('5490000000001'), d = de('5490000000002'), tr = de('5490000000003'), c = de('5490000000004');
eq([u[col('sospechosa')], u[col('estado en Fichas')]], ['SI', 'igual a lo que anotó el bot'], 'negación general y todo en Sí: sospechosa, sin corregir');
eq(/empieza con "no"/.test(u[col('motivos')]), true, 'motivo: empieza con no');
eq([d[col('sospechosa')], d[col('estado en Fichas')]], ['SI', 'ya corregido'], 'lo de él mismo: sospechosa, pero el equipo ya lo cambió');
eq(/él mismo/.test(d[col('motivos')]) || /negación/.test(d[col('motivos')]), true, 'motivo de la primera persona o la negación');
eq(d[col('respuesta del paciente')].indexOf('corazon\nen la familia no se') > 0, true, 'respuesta entera desde Mensajes, con los dos mensajes de la tanda');
eq(d[col('pregunta del bot')], '¿En su familia hubo enfermedades del corazón, diabetes, cáncer o demencia?', 'la pregunta anterior, no la respuesta posterior del bot');
eq([tr[col('sospechosa')], tr[col('motivos')]], ['', ''], 'mi papá tuvo diabetes: no es sospechosa');
eq([c[col('sospechosa')], c[col('estado en Fichas')]], ['SI', 'ya corregido'], 'vacunas con ni..ni: sospechosa; ya corregido en Fichas');
eq(c[col('bloque')], 'vacunas', 'bloque vacunas');
eq(h.slice(1).map(r => r[col('telefono')]), ['5490000000001', '5490000000002', '5490000000004', '5490000000003'], 'orden: sospechosas sin corregir, sospechosas corregidas, el resto');
eq(u[col('fila de Fichas')], '2', 'fila de Fichas');
R("__E.length = 1; revisarAntecedentes();");
eq(R("__hojas['Revisar_antecedentes']._v")[0][0], 'No hay filas bloque_lista en Errores.', 'sin casos');
console.log(ok + ' ok, ' + fail + ' fallas');
