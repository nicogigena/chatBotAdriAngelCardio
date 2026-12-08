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
eq([e.porHabil, e.porFinde, e.total], [350, 18, 1000 + 350 * 20 + 350 * 0.05 * 8], 'esperable: hábiles al promedio, no hábiles al 5% (1.9.435; antes, a un tercio)');
eq(P.esc[0].porHabil, 300, 'piso: el hábil más bajo'); eq(P.esc[2].porHabil, 400, 'techo: el hábil más alto');
eq(P.esc[3].total, Math.round(1000 + 350 * 28), 'todos los días como el promedio');
eq(e.cobrados, e.total - 1000, 'cobrados: después de los gratis');
// con un fin de semana medido, se usa ese
const P2 = R("metProyectar_([{ f: '2026-12-04', out: 300 }, { f: '2026-12-05', out: 60 }], 500, 0.026, 1000)");
eq(P2.esc[1].porFinde, 60, 'fin de semana medido');
eq(R("metProyectar_([{ f: '2026-12-05', out: 60 }], 100, 0.026, 1000).esc[1].porHabil"), 60, 'solo fin de semana medido: se usa de base');
// 1.9.435: proyección por días hábiles, con feriados. El caso de diciembre de 2026: hasta el lunes 7 el mes lleva 1884 mensajes, 284 por día hábil y 12 por
// no hábil. Quedan 24 días: 6 de fin de semana y, con los feriados del 8 y del 25, 16 hábiles y 8 no hábiles. 1884 + 284 x 16 + 12 x 8 = 6524.
// Antes (1884 / 7 x 31) daba 8343, y con los fines de semana a un tercio y sin feriados, 7558.
const D7 = "[{ f: '2026-12-03', out: 280 }, { f: '2026-12-04', out: 288 }, { f: '2026-12-05', out: 14 }, { f: '2026-12-06', out: 10 }, { f: '2026-12-07', out: 284 }]";
props.METRICAS_FERIADOS = '2026-12-08, 2026-12-25';
const P7 = R("metProyectar_(" + D7 + ", 1884, 0.026, 1000)"), e7 = P7.esc[1];
eq([P7.habiles, P7.findes, P7.medios], [16, 8, 0], 'quedan 16 hábiles y 8 no hábiles, con los feriados descontados');
eq([e7.porHabil, e7.porFinde, e7.total, e7.cobrados, e7.usd], [284, 12, 6524, 5524, 143.62], '6524 mensajes: 5524 cobrados a US$ 0,026 = US$ 143,62');
props.METRICAS_FERIADOS = '';
eq(R("(function () { var p = metProyectar_(" + D7 + ", 1884, 0.026, 1000); return [p.habiles, p.findes, p.esc[1].total]; })()"), [18, 6, 1884 + 284 * 18 + 12 * 6], 'sin feriados cargados: 18 hábiles y 6 de fin de semana');
// medio día (24 y 31 de diciembre): vale la mitad de un día hábil
props.METRICAS_FERIADOS = '2026-12-08, 2026-12-25'; props.METRICAS_MEDIO_DIA = '2026-12-24;2026-12-31';
eq(R("(function () { var p = metProyectar_(" + D7 + ", 1884, 0.026, 1000); return [p.habiles, p.findes, p.medios, p.esc[1].total]; })()"), [15, 8, 2, 1884 + 284 * 15 + 12 * 8], 'dos medios días: 14 hábiles enteros y 2 mitades');
props.METRICAS_MEDIO_DIA = '';
// un feriado medido cuenta como no hábil: no baja el promedio de los hábiles
eq(R("(function () { var e = metProyectar_([{ f: '2026-12-07', out: 300 }, { f: '2026-12-08', out: 20 }, { f: '2026-12-09', out: 280 }], 2000, 0.026, 1000).esc[1]; return [e.porHabil, e.porFinde]; })()"), [290, 20], 'el feriado medido va con los no hábiles');
eq(R("JSON.stringify([metFechasProp_('2026-12-08, 2026-13-45 xx;2026-12-25'), metFechasProp_(new Date(Date.parse('2026-12-08T12:00:00-03:00'))), metFechasProp_('')])"), JSON.stringify([{ '2026-12-08': 1, '2026-12-25': 1 }, { '2026-12-08': 1 }, {}]), 'feriados: varias fechas, una sola que Sheets convirtió en fecha, o vacío');
eq([R("metTipoDia_('2026-12-08', metCal_())"), R("metTipoDia_('2026-12-09', metCal_())"), R("metTipoDia_('2026-12-12', metCal_())")], ['no', 'habil', 'no'], 'feriado, hábil y sábado');
// el informe del día (metWhatsApp_) usa el mismo criterio: del 1 al 7 de diciembre, 5 hábiles con 372 y el sábado y el domingo con 12 (1884 en total)
{
  const filasM = [H]; const dia = (d, n) => { for (let i = 0; i < n; i++) filasM.push(msg(t(d, '10:00') + i * 1000, '111', 'out', 'bot', 'a')); };
  ['01', '02', '03', '04', '07'].forEach(d => dia(d, 372)); dia('05', 12); dia('06', 12);
  filasM.sort((a, b) => (typeof a[0] === 'number' ? a[0] : 0) - (typeof b[0] === 'number' ? b[0] : 0));
  ctx.__M7 = filasM; R("__sh('Mensajes', __M7)");
  ctx.__d7 = t('07', '00:00');
  const w = R("metWhatsApp_(__ss, __d7, __d7 + 86400000 - 1)");
  eq([w.dia, w.mes], [372, 1884], 'el día y el mes hasta el 7');
  eq(w.proy, 1884 + 372 * 16 + 12 * 8, 'proyección del informe diario: por días hábiles y con feriados (antes 1884 / 7 x 31 = 8343)');
  eq(w.proyNota, '372 por día hábil (promedio de los últimos 3 días hábiles) y 12 por no hábil; quedan 16 hábiles y 8 no hábiles', 'la nota dice con qué se proyectó');
  // metricasDias: la IA también por días hábiles. Gastado en el mes hasta el 7: US$ 11; lunes 7 (hábil) US$ 2 y domingo 6 US$ 0,1
  R("__sh('IA', [['ts', 'wa', '', '', 'usd'], [" + t('01', '10:00') + ", '111', '', '', 8.9], [" + t('06', '10:00') + ", '111', '', '', 0.1], [" + t('07', '10:00') + ", '111', '', '', 2], [" + t('07', '11:00') + ", 'examen1', '', '', 50]]);");
  props.METRICAS_FECHAS = '2026-12-06, 2026-12-07';
  R('metricasDias()');
  const h7 = R("__hojas['Metricas_dias']._v"), iP = h7.findIndex(r => r[0] === 'Proyección del mes'), esp = h7.find(r => r[0] === 'Esperable');
  eq([h7[iP][2], h7[iP][6]], ['por día no hábil', 'IA US$ (del mes)'], 'los títulos de la proyección');
  eq([esp[1], esp[2], esp[3], esp[5]], [372, 12, 1884 + 372 * 16 + 12 * 8, Math.round((1884 + 372 * 16 + 12 * 8 - 1000) * 0.026 * 100) / 100], 'mensajes: lo medido el domingo y el lunes');
  eq(esp[6], Math.round((11 + 2 * 16 + 0.1 * 8) * 100) / 100, 'IA del mes: lo gastado (US$ 11) + US$ 2 por 16 hábiles + US$ 0,1 por 8 no hábiles (antes, 1,05 por 31 días)');
  eq(/Feriados: 2026-12-08, 2026-12-25\./.test(h7.find(r => r[0] === 'Base')[1]), true, 'la base dice qué feriados se descontaron');
  eq(h7.find(r => r[0] === '2026-12-07')[10], 2, 'la IA del día sigue siendo la del día (lo del 1 no se mezcla)');
  props.METRICAS_FERIADOS = '';
}
// 1.9.441: el ritmo por día hábil sale de los últimos 3 días hábiles medidos (METRICAS_VENTANA_HABILES), no de todo el mes. El caso: del 1 al 7 de
// diciembre, 614, 393, 267, 310 y 275 por día hábil (con el arranque adentro, el promedio del mes es 372) y 13 y 12 el fin de semana: la ventana da 284.
{
  const DV = "[{ f: '2026-12-01', out: 614 }, { f: '2026-12-02', out: 393 }, { f: '2026-12-03', out: 267 }, { f: '2026-12-04', out: 310 }, { f: '2026-12-05', out: 13 }, { f: '2026-12-06', out: 12 }, { f: '2026-12-07', out: 275 }]";
  props.METRICAS_FERIADOS = '2026-12-08, 2026-12-25';
  const PV = R("metProyectar_(" + DV + ", 1884, 0.026, 1000)"), eV = PV.esc[1];
  eq([eV.porHabil, eV.porFinde, eV.total], [284, 13, Math.round(1884 + 284 * 16 + 12.5 * 8)], 'ventana de 3 días hábiles: 284 por día (el promedio del mes daba 372)');
  eq([PV.esc[0].porHabil, PV.esc[2].porHabil], [267, 310], 'piso y techo: de esos 3 días');
  eq(PV.ventana, 'promedio de los últimos 3 días hábiles', 'dice con qué ventana se proyectó');
  props.METRICAS_VENTANA_HABILES = '5';
  eq(R("metProyectar_(" + DV + ", 1884, 0.026, 1000).esc[1].porHabil"), 372, 'con la ventana en 5 vuelve a entrar todo el mes: 372');
  props.METRICAS_VENTANA_HABILES = '1';
  eq(R("metProyectar_(" + DV + ", 1884, 0.026, 1000).esc[1].porHabil"), 275, 'con la ventana en 1: el último día hábil');
  props.METRICAS_VENTANA_HABILES = '';
  // el día en curso está incompleto: no entra en la ventana si hay otros días hábiles
  eq(R("metProyectar_([{ f: '2026-12-02', out: 393 }, { f: '2026-12-03', out: 267 }, { f: '2026-12-04', out: 310 }, { f: '2026-12-07', out: 275 }, { f: '2026-12-09', out: 40, parcial: true }], 1924, 0.026, 1000).esc[1].porHabil"), 284, 'el día en curso (incompleto) no baja el ritmo');
  eq(R("metProyectar_([{ f: '2026-12-09', out: 40, parcial: true }], 1924, 0.026, 1000).esc[1].porHabil"), 40, 'si es lo único medido, se usa igual');
  // el informe del día (metWhatsApp_) con esos mismos días: antes proyectaba con 372
  const filasV = [H]; const diaV = (d, n) => { for (let i = 0; i < n; i++) filasV.push(msg(t(d, '10:00') + i * 1000, '111', 'out', 'bot', 'a')); };
  [['01', 614], ['02', 393], ['03', 267], ['04', 310], ['05', 13], ['06', 12], ['07', 275]].forEach(x => diaV(x[0], x[1]));
  ctx.__MV = filasV; R("__sh('Mensajes', __MV)");
  const wV = R("metWhatsApp_(__ss, __d7, __d7 + 86400000 - 1)");
  eq([wV.mes, wV.proy], [1884, Math.round(1884 + 284 * 16 + 12.5 * 8)], 'informe del día: 1884 en el mes y la proyección con 284 por día hábil');
  eq(wV.proyNota, '284 por día hábil (promedio de los últimos 3 días hábiles) y 13 por no hábil; quedan 16 hábiles y 8 no hábiles', 'la nota lo explica');
  props.METRICAS_FERIADOS = '';
}
// sin fechas en la propiedad: los últimos 3 días, sin romper
props.METRICAS_FECHAS = '';
R('metricasDias()');
eq(R("__hojas['Metricas_dias']._v").filter(r => /^20\d\d-/.test(r[0])).length >= 3, true, 'sin propiedad arma 3 días');
console.log(ok + ' ok, ' + fail + ' fallas');
