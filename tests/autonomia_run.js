// v1.9.340: autonomía del bot (bot solo / con ayuda / derivada / la cargó el equipo) y Metricas_hoy
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const props = {};
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  Logger: { log() {} },
  Utilities: { formatDate: (d, tz, f) => { const x = new Date(d.getTime() - 3 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? x.slice(0, 10) : f === 'HH:mm' ? x.slice(11, 16) : f === 'H' ? String(Number(x.slice(11, 13))) : x.slice(0, 10) + ' ' + x.slice(11, 16); },
    parseDate: (s) => new Date(s.replace(' ', 'T') + ':00-03:00') } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8') + '\n' + fs.readFileSync(require('path').join(__dirname, '..', 'Metricas.gs'), 'utf8'), ctx);
const R = x => vm.runInContext(x, ctx);
R(`var __hojas = {};
function __sh(nombre, filas) { var o = { _v: filas, getName: function () { return nombre; }, getLastRow: function () { return o._v.length; }, getLastColumn: function () { return o._v.reduce(function (a, r) { return Math.max(a, r.length); }, 0); },
  getRange: function (r, c, nr, nc) { return { getValues: function () { return o._v.slice(r - 1, r - 1 + (nr || 1)).map(function (x) { var y = []; for (var j = 0; j < (nc || 1); j++) y.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); return y; }); },
    setValues: function (v) { for (var i = 0; i < v.length; i++) o._v[r - 1 + i] = v[i].slice(); return this; }, setFontWeight: function () { return this; } }; },
  getDataRange: function () { return o.getRange(1, 1, o._v.length, o.getLastColumn()); }, clear: function () { o._v = []; }, setFrozenRows: function () {}, autoResizeColumns: function () {} };
  __hojas[nombre] = o; return o; }
var __ss = { getSheetByName: function (n) { return __hojas[n] || null; }, getSheets: function () { return Object.keys(__hojas).map(function (k) { return __hojas[k]; }); }, insertSheet: function (n) { return __sh(n, []); } };
ss_ = function () { return __ss; };`);
const T0 = Date.parse('2026-12-01T15:00:00-03:00'), m = (min) => T0 + min * 60000;
const fecha = (ts) => new Date(ts - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
const H = ['ts', 'wa_id', 'dir', 'autor', 'tipo', 'texto', 'msg_id', 'estado', 'media_id', 'fecha', 'tramite', 'etapa', 'test', 'origen', 'n_turno'];
const msg = (ts, wa, dir, autor, texto, origen) => [ts, wa, dir, autor, 'text', texto, '', 'sent', '', '', '', '', '', origen || '', ''];
ctx.__M = [H,
  // A: bot solo
  msg(m(0), '111', 'in', 'paciente', 'Necesito receta'), msg(m(1), '111', 'out', 'bot', '¿Qué remedios?'), msg(m(5), '111', 'in', 'paciente', 'Losartán'), msg(m(6), '111', 'out', 'bot', 'Listo, Natalia la gestiona.'),
  msg(m(90), '111', 'out', 'equipo', '*Natalia:*\n\nSu receta ya está lista, puede retirarla.'), // después: no cuenta
  // B: con ayuda de Nico como Pablo
  msg(m(10), '222', 'in', 'paciente', 'Quiero turno'), msg(m(11), '222', 'out', 'bot', '¿Para qué?'), msg(m(14), '222', 'out', 'equipo', '*Pablo:*\n\nHola, ¿es para control?', 'quien:Nico'), msg(m(16), '222', 'in', 'paciente', 'Sí'), msg(m(17), '222', 'out', 'bot', 'Anotado.'),
  // C: derivada
  msg(m(20), '333', 'in', 'paciente', 'Estoy harta'), msg(m(21), '333', 'out', 'bot', 'Le paso con Pablo.'),
  // D: bot solo con un "Receta lista" (respuesta rápida) antes, de otra charla de hace 8 h
  msg(m(-500), '444', 'out', 'equipo', '*Natalia:*\n\nSu receta ya está lista, puede retirarla.'), msg(m(30), '444', 'in', 'paciente', 'Necesito orden'), msg(m(31), '444', 'out', 'bot', 'Listo.')];
R("__sh('Mensajes', __M);");
ctx.__S = [['fecha', 'id', 'estado', 'wa_id', 'nombre_apellido', 'motivo'], [fecha(m(6)), 'REC-1', 'nueva', '111', 'Ana', ''], [fecha(m(31)), 'REC-2', 'nueva', '444', 'Dora', '']];
ctx.__S2 = [['fecha', 'id', 'estado', 'wa_id', 'nombre_apellido', 'motivo'], [fecha(m(17)), 'TUR-1', 'nueva', '222', 'Beto', ''], [fecha(m(21)), 'TUR-2', 'derivada', '333', 'Carla', 'frustración'], [fecha(m(40)), 'TUR-3', 'cargada por el equipo', '555', 'Eva', '']];
R("__sh('S_receta', __S); __sh('S_primera_vez', __S2); __sh('Respuestas', [['titulo', 'texto'], ['Receta lista', 'Su receta ya está lista, puede retirarla.']]); __sh('IA', [['ts']]);");
// Sheets guarda las fechas como fecha (no como texto)
ctx.__E = [['fecha', 'wa_id', 'origen', 'codigo', 'detalle'], [new Date(m(30)), '111', 'frustracion', 'ficha_clinica', ''], [new Date(m(31)), '111', 'bloque_global', 'x=Si', '']];
ctx.__C = [['fecha', 'wa_id', 'nombre_apellido', 'nro_afiliado', 'tramite', 'respuesta', 'puntaje', 'minutos', 'solicitud', 'prueba', 'pregunta', 'comentario'], [new Date(m(60)), '111', 'Ana', '', 'Receta', 'Difícil', 2, 30, '', '', 'esfuerzo', 'muy largo']];
R("__sh('Errores', __E); __sh('Conformidad', __C);");
ctx.__d = Date.parse('2026-12-01T00:00:00-03:00');
const L = R("metAutonomia_(__ss, __d, __d + 86400000 - 1).map(function (x) { return [x.s.wa, x.cat, x.deEq, Object.keys(x.quienes).join(',')]; })");
eq(L, [['111', 'Bot solo', 0, ''], ['222', 'Con ayuda', 1, 'Nico'], ['333', 'Derivada', 0, ''], ['444', 'Bot solo', 0, ''], ['555', 'La cargó el equipo', 0, '']], 'clasifica cada solicitud');
props.METRICAS_FECHA = '2026-12-01';
R('metricasHoy()');
const hoy = R("__hojas['Metricas_hoy']._v");
eq(hoy[0][0], 'Resumen del día 2026-12-01', 'arma Metricas_hoy');
eq(hoy.filter(r => r[0] === 'Bot solo')[0].slice(0, 3), ['Bot solo', 2, '40%'], 'bot solo: 2 de 5 (la cargada por el equipo cuenta en el total)');
eq(hoy.some(r => r[0] === 'Nico' && r[1] === 1), true, 'quién escribió: Nico (como Pablo)');
eq(hoy.some(r => r[0] === 'frustracion / ficha_clinica' && r[1] === 1), true, 'lee Errores aunque la fecha sea una fecha de Sheets');
eq(hoy.some(r => /^bloque_/.test(r[0])), false, 'los registros de bloque van aparte');
eq(hoy.some(r => r[0] === 'Respondieron' && r[1] === 1), true, 'lee la encuesta aunque la fecha sea una fecha de Sheets');
eq(hoy.some(r => r[0] === '  Comentario' && r[3] === 'muy largo'), true, 'muestra el comentario');
// v1.9.343: lo que cobra WhatsApp (mensajes que salieron, del mes y del día)
const wa = hoy.filter(r => r[0] === 'Salieron hoy (entregados)')[0];
eq(wa && wa[1], 9, 'cuenta los mensajes que salieron hoy (bot y equipo)');
eq(hoy.filter(r => r[0] === 'En el mes, hasta hoy')[0][3], 'quedan 991 gratis', 'el mes contra los 1000 gratis');
// 1.9.434: la derivación a especialista que sale de la ficha (sin ningún mensaje) se cuenta aparte, fuera del porcentaje y del promedio.
// Antes entraba como "Bot solo" con 0 mensajes: subía el porcentaje y bajaba el promedio de mensajes. Datos inventados.
{
  const s = (t, cat, msgs, wa) => ({ s: { t: t, wa: wa || '1', ts: m(0), nombre: 'Paciente De Prueba', motivo: '' }, cat: cat, msgs: msgs, deP: 0, deBot: msgs, deEq: 0, instr: 0, quienes: {}, min: 0 });
  ctx.__L = [s('receta', 'Bot solo', 10), s('receta', 'Con ayuda', 20), s('derivacion_especialista', 'Bot solo', 6), s('derivacion_especialista', 'Automática (sale de la ficha)', 0), s('derivacion_especialista', 'Automática (sale de la ficha)', 0), s('ficha_clinica', 'Bot solo', 40)];
  const t = R("metTablaAutonomia_(__L, 'Solicitudes')");
  eq(t.filter(r => r[0] === 'Bot solo')[0], ['Bot solo', 2, '66.7%', 8], 'bot solo: 2 de 3, sin las automáticas (antes 4 de 5, promedio 4)');
  eq(t.filter(r => /^Total/.test(r[0]))[0], ['Total (sin la ficha clínica ni las automáticas)', 3, '', 12], 'el total y el promedio, sin las automáticas');
  eq(t.filter(r => r[0] === 'Automática (sale de la ficha)')[0].slice(0, 3), ['Automática (sale de la ficha)', 2, 'aparte'], 'las automáticas, en su fila');
  eq(R("metTablaAutonomia_(__L.slice(0, 3), 'Solicitudes')").map(r => r[0]), ['Solicitudes', 'Bot solo', 'Con ayuda', 'Derivada', 'La cargó el equipo', 'Total (sin la ficha clínica)'], 'sin automáticas, la tabla es la de siempre');
  // metAutonomia_ la clasifica sola: derivación sin mensajes, justo después de la ficha del mismo chat. Las fechas van como fecha de Sheets
  // (no como texto), para que la prueba no dependa de la zona horaria de la máquina. Otro paciente pide la derivación charlando: esa sí es "Bot solo".
  R("__hojas['Mensajes']._v.push([" + m(110) + ", '888', 'in', 'paciente', 'text', 'Necesito ver al oculista', '', 'sent', '', '', '', '', '', '', ''], [" + m(111) + ", '888', 'out', 'bot', 'text', 'Listo.', '', 'sent', '', '', '', '', '', '', '']);");
  R("__hojas['Mensajes']._v.push([" + m(100) + ", '666', 'in', 'paciente', 'text', 'Quiero hacer la ficha', '', 'sent', '', '', '', '', '', '', ''], [" + m(101) + ", '666', 'out', 'bot', 'text', 'Listo, ficha completa.', '', 'sent', '', '', '', '', '', '', '']);");
  ctx.__SF = [['fecha', 'id', 'estado', 'wa_id', 'nombre_apellido', 'motivo'], [new Date(m(101)), 'FIC-1', 'nueva', '666', 'Fabio', '']];
  ctx.__SD = [['fecha', 'id', 'estado', 'wa_id', 'nombre_apellido', 'motivo'], [new Date(m(104)), 'DER-1', 'nueva', '666', 'Fabio', ''], [new Date(m(111)), 'DER-3', 'nueva', '888', 'Hugo', ''], [new Date(m(120)), 'DER-2', 'cargada por el equipo', '777', 'Gina', '']];
  R("__sh('S_ficha_clinica', __SF); __sh('S_derivacion_especialista', __SD);");
  const L2 = R("metAutonomia_(__ss, __d, __d + 86400000 - 1).filter(function (x) { return ['666', '777', '888'].indexOf(x.s.wa) >= 0; }).map(function (x) { return [x.s.t, x.cat, x.msgs]; })");
  eq(L2, [['ficha_clinica', 'Bot solo', 2], ['derivacion_especialista', 'Automática (sale de la ficha)', 0], ['derivacion_especialista', 'Bot solo', 2], ['derivacion_especialista', 'La cargó el equipo', 0]], 'la derivación sin mensajes es automática; la que se pidió charlando es del bot, y la que cargó el equipo, del equipo');
  R('metricasHoy()');
  const h2 = R("__hojas['Metricas_hoy']._v");
  eq(h2.some(r => r[2] === 'Fabio' && r[4] === 'Automática (sale de la ficha)' && r[5] === 0), true, 'se ve en el detalle de solicitudes');
  eq(h2.filter(r => r[0] === 'Automática (sale de la ficha)')[0][1], 1, 'y en la tabla del día, aparte');
}
console.log(ok + ' ok, ' + fail + ' fallas');
