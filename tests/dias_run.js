// v1.9.410: metricasDias (varios días separados por coma) y su proyección del mes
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
// fechas
eq(R("metFechasLista_('2026-12-02, 2026-12-03;2026-12-02 2026-13-45 xx', '2026-12-04')"), ['2026-12-02', '2026-12-03'], 'separa por coma, punto y coma o espacio; sin repetidas ni inválidas');
eq(R("metFechasLista_('', '2026-12-04')"), ['2026-12-02', '2026-12-03', '2026-12-04'], 'vacío: los últimos 3 días contando hoy');
eq(R("metFechasLista_('', '2026-12-01')"), ['2026-11-29', '2026-11-30', '2026-12-01'], 'los últimos 3 días cruzan el mes');
eq(R("metFechasLista_(new Date(Date.parse('2026-12-03T12:00:00-03:00')), '2026-12-04')"), ['2026-12-03'], 'una fecha suelta que Sheets convirtió en fecha');
// datos: 2/12 (mié) 4 mensajes del bot, 3/12 (jue) 2 del bot y 1 del equipo, 4/12 (vie) sin nada
const t = (d, h) => Date.parse('2026-12-' + d + 'T' + h + ':00-03:00');
const H = ['ts', 'wa_id', 'dir', 'autor', 'tipo', 'texto', 'msg_id', 'estado', 'media_id', 'fecha', 'tramite', 'etapa', 'test', 'origen', 'n_turno'];
const msg = (ts, wa, dir, autor, texto) => [ts, wa, dir, autor, 'text', texto, '', 'sent', '', '', '', '', '', '', ''];
ctx.__M = [H, msg(t('01', '10:00'), '111', 'out', 'bot', 'a'),
  msg(t('02', '10:00'), '111', 'in', 'paciente', 'Receta'), msg(t('02', '10:01'), '111', 'out', 'bot', 'a'), msg(t('02', '10:02'), '111', 'out', 'bot', 'b'), msg(t('02', '10:03'), '111', 'out', 'bot', 'c'), msg(t('02', '10:04'), '111', 'out', 'bot', 'Listo'),
  msg(t('03', '10:00'), '222', 'in', 'paciente', 'Turno'), msg(t('03', '10:01'), '222', 'out', 'bot', 'a'), msg(t('03', '10:02'), '222', 'out', 'bot', 'b'), msg(t('03', '10:30'), '222', 'out', 'equipo', '*Pablo:*\n\nHola')];
R("__sh('Mensajes', __M)");
ctx.__S = [['fecha', 'id', 'estado', 'wa_id', 'nombre_apellido', 'motivo'], ['2026-12-02 10:04', 'REC-1', 'nueva', '111', 'Ana', '']];
R("__sh('S_receta', __S); __sh('IA', [['ts', 'wa', '', '', 'usd'], [" + t('02', '10:01') + ", '111', '', '', 0.5], [" + t('03', '10:01') + ", '222', '', '', 0.25], [" + t('03', '10:02') + ", 'examen1', '', '', 9]]);");
props.METRICAS_FECHAS = '2026-12-02, 2026-12-03';
R('metricasDias()');
const h = R("__hojas['Metricas_dias']._v");
const f2 = h.filter(r => r[0] === '2026-12-02')[0], f3 = h.filter(r => r[0] === '2026-12-03')[0];
eq([f2[1], f2[3], f2[4], f2[5], f2[6], f2[7]], ['mié', 1, 4, 4, 0, 4], 'día 2: semana, pacientes, salieron, bot, equipo, entregados');
eq([f3[1], f3[3], f3[4], f3[5], f3[6]], ['jue', 1, 3, 2, 1], 'día 3');
eq([f2[9], f2[10], f3[9], f3[10]], [1, 0.5, 1, 0.25], 'IA por día, sin las llamadas de examen');
eq([f2[11], f2[12], f2[13]], [1, 1, '100%'], 'día 2: una solicitud, bot solo');
eq(h.filter(r => r[0] === 'Total')[0][4], 7, 'total de mensajes que salieron');
eq(h.some(r => r[0] === '2026-12-04'), false, 'solo los días pedidos');
// proyección: hasta el 3/12 el mes lleva 8 (1 del 1/12 + 4 + 3); quedan 28 días: 20 hábiles y 8 de fin de semana
const P = R("metProyectar_([{ f: '2026-12-02', out: 400 }, { f: '2026-12-03', out: 300 }], 1000, 0.026, 1000)");
eq([P.habiles, P.findes, P.finMes], [20, 8, 31], 'días que quedan en diciembre desde el 3');
const e = P.esc[1];
eq([e.porHabil, e.porFinde, e.total], [350, 116, 1000 + 350 * 20 + Math.round(350 * 0.33 * 8)], 'esperable: hábiles al promedio, fines de semana a un tercio');
eq(P.esc[0].porHabil, 300, 'piso: el hábil más bajo'); eq(P.esc[2].porHabil, 400, 'techo: el hábil más alto');
eq(P.esc[3].total, Math.round(1000 + 350 * 28), 'todos los días como el promedio');
eq(e.cobrados, e.total - 1000, 'cobrados: después de los gratis');
// con un fin de semana medido, se usa ese
const P2 = R("metProyectar_([{ f: '2026-12-04', out: 300 }, { f: '2026-12-05', out: 60 }], 500, 0.026, 1000)");
eq(P2.esc[1].porFinde, 60, 'fin de semana medido');
eq(R("metProyectar_([{ f: '2026-12-05', out: 60 }], 100, 0.026, 1000).esc[1].porHabil"), 60, 'solo fin de semana medido: se usa de base');
// sin fechas en la propiedad: los últimos 3 días, sin romper
props.METRICAS_FECHAS = '';
R('metricasDias()');
eq(R("__hojas['Metricas_dias']._v").filter(r => /^20\d\d-/.test(r[0])).length >= 3, true, 'sin propiedad arma 3 días');
console.log(ok + ' ok, ' + fail + ' fallas');
