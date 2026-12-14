// v1.9.481: análisis de chats con IA (AnalisisChats.gs), con una IA simulada y chats inventados
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const props = {};
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  Logger: { log() {} },
  Utilities: { formatDate: (d, tz, f) => { const x = new Date(d.getTime() - 3 * 3600000).toISOString(); return f === 'yyyy-MM-dd' ? x.slice(0, 10) : f === 'HH:mm' ? x.slice(11, 16) : f === 'H' ? String(Number(x.slice(11, 13))) : x.slice(0, 10) + ' ' + x.slice(11, 16); },
    parseDate: (s) => new Date(s.replace(' ', 'T') + ':00-03:00') } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8') + '\n' + fs.readFileSync(require('path').join(__dirname, '..', 'Metricas.gs'), 'utf8') + '\n' + fs.readFileSync(require('path').join(__dirname, '..', 'AnalisisChats.gs'), 'utf8'), ctx);
const R = x => vm.runInContext(x, ctx);
R(`var __hojas = {};
function __sh(nombre, filas) { var o = { _v: filas, getName: function () { return nombre; }, getLastRow: function () { return o._v.length; }, getLastColumn: function () { return o._v.reduce(function (a, r) { return Math.max(a, r.length); }, 0); },
  getRange: function (r, c, nr, nc) { return { getValues: function () { return o._v.slice(r - 1, r - 1 + (nr || 1)).map(function (x) { var y = []; for (var j = 0; j < (nc || 1); j++) y.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); return y; }); },
    setValues: function (v) { for (var i = 0; i < v.length; i++) o._v[r - 1 + i] = v[i].slice(); return this; }, setFontWeight: function () { return this; } }; },
  getDataRange: function () { return o.getRange(1, 1, o._v.length, o.getLastColumn()); }, clear: function () { o._v = []; }, setFrozenRows: function () {}, autoResizeColumns: function () {} };
  __hojas[nombre] = o; return o; }
var __ss = { getSheetByName: function (n) { return __hojas[n] || null; }, getSheets: function () { return Object.keys(__hojas).map(function (k) { return __hojas[k]; }); }, insertSheet: function (n) { return __sh(n, []); } };
ss_ = function () { return __ss; };`);

const t = (d, h) => Date.parse('2026-12-' + d + 'T' + h + ':00-03:00');
const H = ['ts', 'wa_id', 'dir', 'autor', 'tipo', 'texto', 'msg_id', 'estado', 'media_id', 'fecha', 'tramite', 'etapa', 'test', 'origen', 'n_turno'];
const msg = (ts, wa, dir, autor, texto, extra) => Object.assign([ts, wa, dir, autor, 'text', texto, '', 'sent', '', '', '', '', '', '', ''], extra || {});
const M = [H,
  // chat A del 9: el bot repite lo que ya tenía
  msg(t('09', '10:00'), '5491100000001', 'in', 'paciente', 'Hola, necesito recetas'), msg(t('09', '10:01'), '5491100000001', 'out', 'bot', '¿Cuánto pesa?'), msg(t('09', '10:02'), '5491100000001', 'in', 'paciente', '70 kilos'),
  msg(t('09', '10:03'), '5491100000001', 'out', 'bot', '¿Cuánto pesa y cuánto mide?'),
  // chat B del 9: limpio
  msg(t('09', '11:00'), '5491100000002', 'in', 'paciente', 'Gracias'), msg(t('09', '11:01'), '5491100000002', 'out', 'bot', 'De nada'),
  // chat C del 9: de prueba (se ignora) y D: número del equipo excluido
  Object.assign(msg(t('09', '12:00'), '5491100000003', 'in', 'paciente', 'prueba'), { 12: 'si' }), msg(t('09', '12:01'), '5491100000003', 'out', 'bot', 'ok'),
  msg(t('09', '12:00'), '5491100000009', 'in', 'paciente', 'soy del equipo'), msg(t('09', '12:01'), '5491100000009', 'out', 'bot', 'ok'),
  // chat E del 9: solo salió el bot (no escribió el paciente ese día)
  msg(t('09', '13:00'), '5491100000004', 'out', 'bot', 'Recordatorio'), msg(t('09', '13:01'), '5491100000004', 'out', 'bot', 'Otro'),
  // chat A del 10 (otro día, mismo teléfono): con el equipo escribiendo y un audio sin texto
  msg(t('10', '09:00'), '5491100000001', 'in', 'paciente', ''), msg(t('10', '09:01'), '5491100000001', 'out', 'bot', 'Hola'), msg(t('10', '09:05'), '5491100000001', 'out', 'Pablo', 'Ya le asigné el turno'),
  // un mensaje del día 9 que esperaba en cola y no salió
  Object.assign(msg(t('09', '10:04'), '5491100000001', 'out', 'bot', 'texto en cola'), { 11: 'en_espera' })];
ctx.__M = M;
R("__sh('Mensajes', __M)");
ctx.__C = [['wa_id', 'datos'], ['5491100000001', JSON.stringify({ identificacion: { nombre_apellido: 'Ana Prueba' } })]];
R("__sh('Chats', __C)");
props.METRICAS_EXCLUIR_WA = '5491100000009';
// 1) chats del día
const d9 = t('09', '00:00'), h9 = d9 + 86400000 - 1;
const cs = R('anChatsDelDia_(__M.slice(1), ' + d9 + ', ' + h9 + ", ['5491100000009'])");
eq(cs.map(c => c.wa), ['5491100000001', '5491100000002'], 'chats del día: sin pruebas, sin excluidos, sin los que el paciente no escribió');
eq(cs[0].filas.length, 4, 'chat A: 4 mensajes (el de la cola no cuenta)');
// 2) texto para la IA: sin nombre ni teléfono, con hora y autor
const tx = R('anTexto_(' + JSON.stringify({ filas: M.slice(1, 5) }) + ')');
eq(tx.split('\n'), ['[10:00] Paciente: Hola, necesito recetas', '[10:01] Bot: ¿Cuánto pesa?', '[10:02] Paciente: 70 kilos', '[10:03] Bot: ¿Cuánto pesa y cuánto mide?'], 'texto: hora, autor y mensaje');
eq(/5491100000001|Ana/.test(tx), false, 'la IA no recibe teléfono ni nombre');
const tx2 = R('anTexto_(' + JSON.stringify({ filas: [M[13], M[14], M[15]] }) + ')');
eq(tx2.split('\n'), ['[09:00] Paciente: [text]', '[09:01] Bot: Hola', '[09:05] Equipo (Pablo): Ya le asigné el turno'], 'sin texto: se marca el tipo; el equipo lleva quién escribió');
const largo = { filas: Array.from({ length: 230 }, (_, i) => msg(t('09', '10:00') + i * 1000, '5491100000001', i % 2 ? 'out' : 'in', i % 2 ? 'bot' : 'paciente', 'x')) };
const tl = R('anTexto_(' + JSON.stringify(largo) + ')').split('\n');
eq([tl.length, /faltan 10 mensajes/.test(tl[tl.length - 1])], [221, true], 'un chat muy largo se corta y se avisa');
// 3) filas de la hoja
const chatA = { wa: '5491100000001', filas: cs[0].filas };
const inf = { resumen: 'Pide recetas', veredicto: 'con_observaciones', hallazgos: [
  { tipo: 'repregunta', gravedad: 'media', hora: '10:03', cita: '¿Cuánto pesa y cuánto mide? (antes dijo 70 kilos)', que_paso: 'Pregunta el peso otra vez', arreglo: 'No volver a pedirlo' },
  { tipo: 'inventado_raro', gravedad: 'enorme', hora: '10:03', cita: '=SUMA(1;1) cita con fórmula', que_paso: 'Tipo y gravedad fuera de lista', arreglo: '' },
  { tipo: 'tono', gravedad: 'leve', hora: '10:01', cita: '', que_paso: 'sin cita', arreglo: '' }] };
const fa = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "Ana Prueba", ' + JSON.stringify(inf) + ', "claude-sonnet-5-5", 0.0234)');
eq(fa.length, 2, 'un hallazgo sin cita textual no entra');
eq([fa[0][5], fa[0][6], fa[1][5], fa[1][6]], ['repregunta', 'media', 'otro', 'media'], 'tipo y gravedad fuera de lista se normalizan');
eq(fa[0].length, 15, 'las filas tienen las 15 columnas del encabezado');
eq([fa[0][2], fa[0][3], fa[0][4], fa[0][12], fa[0][14]], ['Ana Prueba', '+5491100000001', 'con observaciones', 4, 0.0234], 'paciente, teléfono, veredicto, mensajes, costo');
const fl = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", { resumen: "Todo bien", veredicto: "sin_problemas", hallazgos: [] }, "m", 0.01)');
eq([fl.length, fl[0][4], fl[0][5], fl[0].length], [1, 'sin problemas', '(sin problemas)', 15], 'chat limpio: una sola fila');
const fn = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", null, "m", 0)');
eq([fn.length, fn[0][4], fn[0].length], [1, 'sin respuesta de la IA', 15], 'si la IA no contestó queda anotado');
const fg = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", { resumen: "r", veredicto: "grave", hallazgos: [{ tipo: "derivacion_omitida", gravedad: "grave", hora: "10:00", cita: "texto del bot largo", que_paso: "x", arreglo: "y" }] }, "m", 0)');
eq(fg[0][4], 'grave', 'un hallazgo grave hace grave al chat');
// 4) corrida completa con la IA simulada: llamadas, hoja y resumen
let llamadas = [];
ctx.__IA = (wa, mod, sis, tools, msgs, rol) => { llamadas.push({ wa, mod: mod.id, rol, u: msgs[0].content, tool: tools[0].name }); ctx.IA_USD += 0.02; ctx.IA_ULT_MODELO = mod;
  return /Cuánto pesa y cuánto mide/.test(msgs[0].content) ? { resumen: 'Pide recetas', veredicto: 'con_observaciones', hallazgos: [{ tipo: 'repregunta', gravedad: 'media', hora: '10:03', cita: '¿Cuánto pesa y cuánto mide?', que_paso: 'ya lo dijo', arreglo: 'no repetir' }] } : { resumen: 'ok', veredicto: 'sin_problemas', hallazgos: [] }; };
R('iaLlamar_ = function (a, b, c, d, e, f) { return __IA(a, b, c, d, e, f); }; ScriptApp = { getProjectTriggers: function () { return []; }, deleteTrigger: function () {}, newTrigger: function () { return { timeBased: function () { return { after: function () { return { create: function () { __trig++; } }; } }; } }; } }; var __trig = 0;');
ctx.__props = props;
R("PropertiesService = { getScriptProperties: function () { return { getProperty: function (k) { return __props[k] === undefined ? null : __props[k]; }, setProperty: function (k, v) { __props[k] = String(v); }, deleteProperty: function (k) { delete __props[k]; } }; } };");
props.ANTHROPIC_KEY = 'x'; props.ANALISIS_FECHAS = '2026-12-09, 2026-12-10';
R('analisisChats()');
eq(llamadas.length, 3, 'una llamada por chat: 2 del 9 y 1 del 10');
eq([llamadas[0].mod, llamadas[0].rol, llamadas[0].tool, llamadas[0].wa], ['claude-sonnet-5-5', 'analisis_chat', 'informe_chat', 'metricas_analisis'], 'Sonnet por defecto, rol y herramienta');
const hoja = R("__hojas['Analisis_chats']._v");
eq(hoja.length, 4, 'encabezado, un hallazgo y dos chats limpios');
eq(hoja[1][3], "'+5491100000001", 'los teléfonos con + se protegen como texto');
const res = R("__hojas['Analisis_resumen']._v");
const f9 = res.filter(r => r[0] === '2026-12-09')[0], tot = res.filter(r => r[0] === 'Total')[0];
eq([f9[1], f9[2], f9[3], f9[4], f9[5], f9[6]], [2, 1, 1, 0, 1, 1], 'resumen del día 9: 2 chats, 1 sin problemas, 1 con observaciones, 1 hallazgo (repregunta)');
eq([tot[1], tot[5]], [3, 1], 'total');
eq(props.EX_ANALISIS_FIN, '1', 'termina y lo marca');
R('analisisChatsLote()'); eq(llamadas.length, 3, 'si ya terminó, no vuelve a llamar');
// 5) por lotes: con el tiempo agotado, se pausa, se relanza y retoma donde quedó
llamadas = []; props.EX_ANALISIS_POS = '2'; delete props.EX_ANALISIS_FIN;
R('analisisChatsLote()'); eq(llamadas.length, 1, 'retoma desde la posición guardada (queda uno)');
// 6) sin ANALISIS_FECHAS: ayer
props.ANALISIS_FECHAS = '';
eq(R('anFechas_()').length, 1, 'sin fechas: un solo día (ayer)');
console.log(ok + ' ok, ' + fail + ' fallas'); process.exit(fail ? 1 : 0);
