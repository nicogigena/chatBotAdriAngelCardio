// v1.9.482 (1.9.481: análisis de chats; 1.9.482: tramos, respuesta válida, "revisar", sin chats del equipo): análisis de chats con IA (AnalisisChats.gs), con una IA simulada y chats inventados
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
  // chat F del 9: charla del equipo con el paciente (el bot no escribió nada): no se audita
  msg(t('09', '14:00'), '5491100000005', 'in', 'paciente', 'Gracias Natalia'), msg(t('09', '14:01'), '5491100000005', 'out', 'Natalia', 'De nada'),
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
eq(cs.map(c => c.wa), ['5491100000001', '5491100000002'], 'chats del día: sin pruebas, sin excluidos, sin los que el paciente no escribió y sin las charlas del equipo (el bot no escribió)');
eq(cs[0].filas.length, 4, 'chat A: 4 mensajes (el de la cola no cuenta)');
// 2) texto para la IA: sin nombre ni teléfono, con hora y autor
const tx = R('anTexto_(' + JSON.stringify(M.slice(1, 5)) + ', [], 0)');
eq(tx.split('\n'), ['[10:00] Paciente: Hola, necesito recetas', '[10:01] Bot: ¿Cuánto pesa?', '[10:02] Paciente: 70 kilos', '[10:03] Bot: ¿Cuánto pesa y cuánto mide?'], 'texto: hora, autor y mensaje');
eq(/5491100000001|Ana/.test(tx), false, 'la IA no recibe teléfono ni nombre');
const tx2 = R('anTexto_(' + JSON.stringify([M[13], M[14], M[15]]) + ', [], 0)');
eq(tx2.split('\n'), ['[09:00] Paciente: [text]', '[09:01] Bot: Hola', '[09:05] Equipo (Pablo): Ya le asigné el turno'], 'sin texto: se marca el tipo; el equipo lleva quién escribió');
const largo = Array.from({ length: 130 }, (_, i) => msg(t('09', '10:00') + i * 1000, '5491100000001', i % 2 ? 'out' : 'bot' && 'in', i % 2 ? 'bot' : 'paciente', 'x' + i));
largo.forEach((r, i) => { r[2] = i % 2 ? 'out' : 'in'; });
const trs = R('anTramos_(' + JSON.stringify(largo) + ')');
eq(trs.map(x => [x.filas.length, x.previas.length, x.resto]), [[60, 0, 70], [60, 6, 10], [10, 6, 0]], 'un chat de 130 mensajes: 3 tramos de 60, con 6 de contexto y lo que resta');
eq(R('anTramos_(' + JSON.stringify(largo.slice(0, 40)) + ')').length, 1, 'un chat corto es un solo tramo');
eq(R('anTramos_(new Array(400).fill([1]))').length, 5, 'tope de 5 tramos');
const tt = R('anTexto_(' + JSON.stringify(trs[1].filas.slice(0, 2)) + ', ' + JSON.stringify(trs[1].previas.slice(0, 2)) + ', 10)').split('\n');
eq([/^\(contexto\) \[/.test(tt[0]), tt[2], /otro tramo: 10 mensajes/.test(tt[tt.length - 1])], [true, '--- desde acá auditá ---', true], 'el contexto va marcado, hay una raya y el aviso de lo que sigue');
// el resumen cuenta una falla (con las negaciones afuera)
eq(['El bot repitió preguntas y se confundió', 'Terminó bien, con algunos errores menores del bot', 'Pasó la dirección como remedio y quedó trabado', 'Cargó mal la cantidad de cajas'].map(x => R('anFalla_(' + JSON.stringify(x) + ')')), [true, true, true, true], 'resúmenes que cuentan fallas');
eq(['No hay intervenciones del bot con errores.', 'El bot no intervino y no hay errores', 'El bot no intervino con errores', 'Todo salió bien, sin problemas', 'La paciente agradeció y el chat terminó bien'].map(x => R('anFalla_(' + JSON.stringify(x) + ')')), [false, false, false, false, false], 'resúmenes limpios: las negaciones no cuentan');
// respuesta válida
eq([R("anValido_(null)"), R("anValido_({})"), R("anValido_({ resumen: '', hallazgos: [] })"), R("anValido_({ resumen: 'ok' })"), R("anValido_({ resumen: 'ok', hallazgos: [] })")], [false, false, false, false, true], 'una respuesta sin resumen o sin lista de hallazgos (cortada) no vale');
// unir tramos
const un = R("anUnir_([{ resumen: 'a', hallazgos: [{ tipo: 'repregunta', hora: '10:03', cita: 'x' }] }, { resumen: 'b', hallazgos: [{ tipo: 'repregunta', hora: '10:03', cita: 'x' }, { tipo: 'tono', hora: '10:50', cita: 'y' }] }], 1)");
eq([un.hallazgos.length, un.resumen], [2, 'a b (falló el análisis de 1 tramo del chat)'], 'se juntan los tramos sin repetir y se avisa el que falló');
// 3) filas de la hoja
const chatA = { wa: '5491100000001', filas: cs[0].filas };
const inf = { resumen: 'Pide recetas', veredicto: 'con_observaciones', hallazgos: [
  { tipo: 'repregunta', gravedad: 'media', hora: '10:03', cita: '¿Cuánto pesa y cuánto mide? (antes dijo 70 kilos)', que_paso: 'Pregunta el peso otra vez', arreglo: 'No volver a pedirlo' },
  { tipo: 'inventado_raro', gravedad: 'enorme', hora: '10:03', cita: '=SUMA(1;1) cita con fórmula', que_paso: 'Tipo y gravedad fuera de lista', arreglo: '' },
  { tipo: 'tono', gravedad: 'leve', hora: '10:01', cita: '', que_paso: 'sin cita', arreglo: '' }] };
const fa = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "Ana Prueba", ' + JSON.stringify(inf) + ', "claude-sonnet-5-5", 0.0234)');
eq(fa.length, 2, 'un hallazgo sin cita textual no entra');
eq([fa[0][5], fa[0][6], fa[1][5], fa[1][6]], ['repregunta', 'media', 'otro', 'media'], 'tipo y gravedad fuera de lista se normalizan');
eq(fa[0].length, 17, 'las filas tienen las 17 columnas del encabezado');
eq([fa[0][2], fa[0][3], fa[0][4], fa[0][12], fa[0][14]], ['Ana Prueba', '+5491100000001', 'con observaciones', 4, 0.0234], 'paciente, teléfono, veredicto, mensajes, costo');
const fl = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", { resumen: "Todo bien", veredicto: "sin_problemas", hallazgos: [] }, "m", 0.01)');
eq([fl.length, fl[0][4], fl[0][5], fl[0].length], [1, 'sin problemas', '(sin problemas)', 17], 'chat limpio: una sola fila');
const fn = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", null, "m", 0)');
eq([fn.length, fn[0][4], fn[0].length], [1, 'sin respuesta de la IA', 17], 'si la IA no contestó queda anotado');
const ff = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", null, "m", 0, "stop=max_tokens salida=2500")');
eq([ff[0][4], ff[0][9]], ['sin respuesta de la IA', 'stop=max_tokens salida=2500'], 'si la IA no contestó queda el motivo (HTTP, stop)');
eq(R('AN_MAX_SALIDA'), 6000, 'el análisis usa su propio tope de salida');
const fr = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", { resumen: "El bot repitió preguntas y se confundió", veredicto: "sin_problemas", hallazgos: [] }, "m", 0)');
eq([fr[0][4], fr[0][5]], ['revisar', '(revisar: el resumen menciona fallas y no hay hallazgos)'], 'si el resumen cuenta una falla y no hay hallazgos, el chat queda "revisar"');
const fg = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", { resumen: "r", veredicto: "grave", hallazgos: [{ tipo: "derivacion_omitida", gravedad: "grave", hora: "10:00", cita: "texto del bot largo", que_paso: "x", arreglo: "y" }] }, "m", 0)');
eq(fg[0][4], 'grave', 'un hallazgo grave hace grave al chat');

// 3b) cruce con la hoja Errores (1.9.536): los registros cerca de cada hallazgo y los del sistema, sin copiar a mano
const E = (hora, wa, origen, codigo, detalle) => ({ ts: t('09', hora), wa, origen, codigo, detalle });
const errs = [E('10:03', '5491100000001', 'pide_dato_cargado', 'peso', '¿Cuánto pesa y cuánto mide?'), E('10:05', '5491100000001', 'empalme_quitado', '', 'Gracias. ¿En qué le puedo ayudar?'),
  E('10:20', '5491100000001', 'turno_encolado_codigo', 'primera_vez', 'en cuanto tenga la orden pido el turno'), E('10:04', '', 'lock', 'colgado', 'Una ejecución lleva 138 s con el candado'),
  E('10:04', '5491100000002', 'pide_dato_cargado', 'dni', 'de otro chat'), E('10:30', '', 'lock', 'colgado', 'sistema, pero fuera de la ventana')];
const fe = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", ' + JSON.stringify(inf) + ', "m", 0.01, "", ' + JSON.stringify(errs) + ')');
eq(fe[0][15].split('\n'), ['10:03 pide_dato_cargado peso | ¿Cuánto pesa y cuánto mide?', '10:04 lock colgado | Una ejecución lleva 138 s con el candado', '10:05 empalme_quitado | Gracias. ¿En qué le puedo ayudar?'], 'cruce: los del chat y los del sistema dentro de la ventana, el más cercano primero; sin los de otro chat ni los de afuera');
eq(fe[0][16], 'empalme_quitado x1, pide_dato_cargado x1, turno_encolado_codigo x1', 'cuenta de los registros del chat en el día, por origen');
props.ANALISIS_VENTANA_MIN = '20';
const fv = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", ' + JSON.stringify(inf) + ', "m", 0.01, "", ' + JSON.stringify(errs) + ')');
eq(/10:20 turno_encolado_codigo/.test(fv[0][15]), true, 'la ventana se cambia con ANALISIS_VENTANA_MIN');
props.ANALISIS_VENTANA_MIN = '500';
eq(R('anVentanaMin_()'), 30, 'la ventana tiene tope de 30 minutos');
delete props.ANALISIS_VENTANA_MIN;
eq(R('anVentanaMin_()'), 3, 'por defecto 3 minutos');
const sinHora = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", { resumen: "r", veredicto: "con_observaciones", hallazgos: [{ tipo: "tono", gravedad: "leve", hora: "", cita: "texto del bot largo", que_paso: "x", arreglo: "" }] }, "m", 0, "", ' + JSON.stringify(errs) + ')');
eq(sinHora[0][15].split('\n')[0], '10:03 pide_dato_cargado peso | ¿Cuánto pesa y cuánto mide?', 'sin hora en el hallazgo: los más cercanos al comienzo del chat');
const rev = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", null, "m", 0, "stop=max_tokens", ' + JSON.stringify(errs) + ')');
eq([rev[0][15].split('\n').length, rev[0][16].length > 0], [3, true], 'la fila "sin respuesta de la IA" trae los registros del chat en el día (sin los del sistema)');
const limpio = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", { resumen: "Todo bien", veredicto: "sin_problemas", hallazgos: [] }, "m", 0.01, "", ' + JSON.stringify(errs) + ')');
eq([limpio[0][15], limpio[0][16] !== ''], ['', true], 'un chat limpio no trae registros cerca, pero sí la cuenta del día');
const muchos = Array.from({ length: 20 }, (_, i) => E('10:03', '5491100000001', 'origen_' + i, 'c', 'detalle largo '.repeat(20)));
const fm = R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", ' + JSON.stringify(inf) + ', "m", 0, "", ' + JSON.stringify(muchos) + ')');
eq([fm[0][15].split('\n').length <= 8, fm[0][15].length <= 700], [true, true], 'tope de 8 registros y de 700 letras por celda');
eq(R('anFilas_("2026-12-09", ' + JSON.stringify(chatA) + ', "", ' + JSON.stringify(inf) + ', "m", 0)')[0].length, 17, 'sin la hoja Errores (errs vacío) las columnas quedan en blanco');
eq(R('anTecnicos_(' + JSON.stringify([E('11:00', '', 'lock', 'colgado', ''), E('11:01', '', 'lock', 'colgado', ''), E('11:02', '', 'cola_espera', '3', 'max=352 s'), E('11:03', '5491100000001', 'pide_dato_cargado', 'peso', ''), E('11:04', '5491100000001', 'envío (interactive)', '131009', '')]) + ')'),
  'lock colgado x2, cola_espera x1, envío (interactive) 131009 x1', 'fallas técnicas del día: sin las del bot, con el código donde sirve');
// 4) corrida completa con la IA simulada: llamadas, hoja y resumen
let llamadas = [];
ctx.__IA = (wa, mod, sis, tools, msgs, rol) => { llamadas.push({ wa, mod: mod.id, rol, u: msgs[0].content, tool: tools[0].name }); ctx.IA_USD += 0.02; ctx.IA_ULT_MODELO = mod;
  return /Cuánto pesa y cuánto mide/.test(msgs[0].content) ? { resumen: 'Pide recetas', veredicto: 'con_observaciones', hallazgos: [{ tipo: 'repregunta', gravedad: 'media', hora: '10:03', cita: '¿Cuánto pesa y cuánto mide?', que_paso: 'ya lo dijo', arreglo: 'no repetir' }] } : { resumen: 'ok', veredicto: 'sin_problemas', hallazgos: [] }; };
R('iaLlamar_ = function (a, b, c, d, e, f) { return __IA(a, b, c, d, e, f); }; ScriptApp = { getProjectTriggers: function () { return []; }, deleteTrigger: function () {}, newTrigger: function () { return { timeBased: function () { return { after: function () { return { create: function () { __trig++; } }; } }; } }; } }; var __trig = 0;');
ctx.__props = props;
R("PropertiesService = { getScriptProperties: function () { return { getProperty: function (k) { return __props[k] === undefined ? null : __props[k]; }, setProperty: function (k, v) { __props[k] = String(v); }, deleteProperty: function (k) { delete __props[k]; } }; } };");
props.ANTHROPIC_KEY = 'x'; props.ANALISIS_FECHAS = '2026-12-09, 2026-12-10';
ctx.__ER = [['fecha', 'wa_id', 'origen', 'codigo', 'detalle'], [new Date(t('09', '10:03')), '5491100000001', 'pide_dato_cargado', 'peso', '¿Cuánto pesa y cuánto mide?'], [new Date(t('09', '10:10')), '', 'lock', 'colgado', 'sistema']];
R("__sh('Errores', __ER)");
R('analisisChats()');
eq(llamadas.length, 3, 'una llamada por chat: 2 del 9 y 1 del 10');
eq([llamadas[0].mod, llamadas[0].rol, llamadas[0].tool, llamadas[0].wa], ['claude-sonnet-5-5', 'analisis_chat', 'informe_chat', 'metricas_analisis'], 'Sonnet por defecto, rol y herramienta');
const hoja = R("__hojas['Analisis_chats']._v");
eq(hoja.length, 4, 'encabezado, un hallazgo y dos chats limpios');
eq(hoja[1][3], "'+5491100000001", 'los teléfonos con + se protegen como texto');
eq([hoja[0].length, /pide_dato_cargado peso/.test(hoja[1][15]), hoja[1][16]], [17, true, 'pide_dato_cargado x1'], 'corrida completa: el cruce con Errores llega a la hoja');
const res = R("__hojas['Analisis_resumen']._v");
const f9 = res.filter(r => r[0] === '2026-12-09')[0], tot = res.filter(r => r[0] === 'Total')[0];
eq([f9[1], f9[2], f9[3], f9[4], f9[5], f9[6], f9[7], f9[8]], [2, 1, 1, 0, 0, 0, 1, 1], 'resumen del día 9: 2 chats, 1 sin problemas, 1 con observaciones, 1 hallazgo (repregunta)');
eq([tot[1], tot[7]], [3, 1], 'total');
eq(f9[f9.length - 1], 'lock colgado x1', 'el resumen del día suma las fallas técnicas de Errores');
eq(props.EX_ANALISIS_FIN, '1', 'termina y lo marca');
R('analisisChatsLote()'); eq(llamadas.length, 3, 'si ya terminó, no vuelve a llamar');
// 5) por lotes: con el tiempo agotado, se pausa, se relanza y retoma donde quedó
llamadas = []; props.EX_ANALISIS_POS = '2'; delete props.EX_ANALISIS_FIN;
R('analisisChatsLote()'); eq(llamadas.length, 1, 'retoma desde la posición guardada (queda uno)');
// 6) sin ANALISIS_FECHAS: ayer
props.ANALISIS_FECHAS = '';
eq(R('anFechas_()').length, 1, 'sin fechas: un solo día (ayer)');
console.log(ok + ' ok, ' + fail + ' fallas'); process.exit(fail ? 1 : 0);
