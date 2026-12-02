// v1.9.344: reacciones, plantilla "ya está hecho", PARTIR_MAX 400, presentaciones sin n (Haiku), quien en el aviso, examen RC3
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const props = {}, triggers = [], cache = {};
const hojas = {};
function hoja(nombre) {
  const o = { _v: [], _n: nombre, getName: () => o._n, setName: n => { delete hojas[o._n]; o._n = n; hojas[n] = o; }, getLastRow: () => o._v.length, getLastColumn: () => o._v.reduce((a, r) => Math.max(a, r.length), 0),
    getRange: (r, c, nr, nc) => ({ getValues: () => o._v.slice(r - 1, r - 1 + (nr || 1)).map(x => { const y = []; for (let j = 0; j < (nc || 1); j++) y.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); return y; }),
      setValues: v => { v.forEach((x, i) => { o._v[r - 1 + i] = o._v[r - 1 + i] || []; x.forEach((y, j) => o._v[r - 1 + i][c - 1 + j] = y); }); return { setFontWeight() {} }; }, setFontWeight() { return this; } }),
    appendRow: f => o._v.push(f.slice()), clear: () => { o._v = []; }, setFrozenRows() {}, autoResizeColumns() {} };
  hojas[nombre] = o; return o;
}
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN, Logger: { log: x => { ctx.__log = String(x); } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] == null ? null : props[k], getProperties: () => Object.assign({}, props), setProperty: (k, v) => { props[k] = String(v); }, setProperties: o => { Object.keys(o).forEach(k => props[k] = String(o[k])); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  ScriptApp: { getProjectTriggers: () => triggers.slice(), deleteTrigger: t => { const i = triggers.indexOf(t); if (i >= 0) triggers.splice(i, 1); },
    newTrigger: f => ({ timeBased: () => ({ after: () => ({ create: () => { triggers.push({ getHandlerFunction: () => f }); } }) }) }) },
  Utilities: { formatDate: () => '02-12 02.00', sleep() {} } };
vm.createContext(ctx);
vm.runInContext(['Code.gs', 'Medicamentos.gs', 'Examen.gs', 'ExamenModelos.gs'].map(f => fs.readFileSync(require('path').join(__dirname, '..') + '/' + f, 'utf8')).join('\n'), ctx);
const R = x => vm.runInContext(x, ctx);
ctx.__hojas = hojas; ctx.__hoja = hoja;
R("logError_ = function () { __err = Array.prototype.slice.call(arguments); };");
// ---------- PARTIR_MAX ----------
R("PROPS_MEMO = null");
eq(R("juntarPartes_(['" + 'a'.repeat(200) + "', '" + 'b'.repeat(150) + "']).length"), 1, '350 letras: un mensaje');
eq(R("juntarPartes_(['" + 'a'.repeat(250) + "', '" + 'b'.repeat(200) + "']).length"), 2, '450 letras: dos (tope 400)');
// ---------- Reacciones ----------
const msgs = hoja('Mensajes');
msgs._v = [['ts', 'wa_id', 'dir', 'autor', 'tipo', 'texto', 'msg_id', 'estado'], [1, '549', 'out', 'equipo', 'text', 'Se emitió la orden', 'wamid.OUT', 'read'], [2, '549', 'in', '', 'text', 'Muchas gracias!!!!', 'wamid.IN', '']];
R("sheet_ = function (n) { return __hojas[n]; };");
// createTextFinder en el mock
msgs.getRange = (function (orig) { return function (r, c, nr, nc) { const g = orig(r, c, nr, nc); g.createTextFinder = t => ({ matchEntireCell: () => ({ findNext: () => { for (let i = r - 1; i < r - 1 + nr; i++) if (String(msgs._v[i][c - 1]) === t) return { getRow: () => i + 1 }; return null; } }) }); g.getValue = () => (msgs._v[r - 1] || [])[c - 1]; g.setValue = v => { msgs._v[r - 1][c - 1] = v; }; return g; }; })(msgs.getRange);
R("__env = []; api_ = function (p) { __env.push(p); return { ok: true, id: 'wamid.R' }; }; bump_ = function () {}; assertOwner_ = function () {};");
eq(R("hubReaccionar('549', 'wamid.IN', '❤️').ok"), true, 'hub: reacciona');
eq(R("JSON.stringify(__env[0])"), JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: '549', type: 'reaction', reaction: { message_id: 'wamid.IN', emoji: '❤️' } }), 'payload de reacción de Meta');
eq(msgs._v[2][7], 'reac:❤️', 'queda anotada en la fila del mensaje del paciente');
eq(msgs._v.length, 3, 'no suma filas (no cuenta como mensaje en las métricas)');
R("hubReaccionar('549', 'wamid.OUT', '👍')");
eq(msgs._v[1][7], 'read', 'en un mensaje nuestro no pisa el estado');
R("hubReaccionar('549', 'wamid.IN', 'x')"); eq(R("__env[__env.length - 1].reaction.emoji"), '👍', 'emoji raro: 👍');
R("hubReaccionar('549', 'wamid.IN', '')"); eq(msgs._v[2][7], '', 'emoji vacío: la saca');
// cortesía: reacciona sola
R("__env = []; reaccionCortesia_({ wa_id: '549', ultimo_in_id: 'wamid.IN' })");
eq(R("__env.length ? __env[0].reaction.emoji : ''"), '👍', 'cortesía: 👍 por defecto');
props.REACCION_CORTESIA = 'no'; R("PROPS_MEMO = null; __env = []; reaccionCortesia_({ wa_id: '549', ultimo_in_id: 'wamid.IN' })");
eq(R("__env.length"), 0, 'REACCION_CORTESIA=no: no reacciona');
props.REACCION_CORTESIA = '🙏'; R("PROPS_MEMO = null; __env = []; reaccionCortesia_({ wa_id: '549', ultimo_in_id: 'wamid.IN' })");
eq(R("__env[0].reaction.emoji"), '🙏', 'REACCION_CORTESIA=🙏');
R("EX_SIN_ESCRIBIR = true; __env = []; reaccionCortesia_({ wa_id: '549', ultimo_in_id: 'wamid.IN' }); EX_SIN_ESCRIBIR = false");
eq(R("__env.length"), 0, 'en el examen no reacciona');
delete props.REACCION_CORTESIA; R('PROPS_MEMO = null');
// ---------- Plantilla "ya está hecho" ----------
R("__out = []; chatRow_ = function () { return { sh: {}, row: 2 }; }; readChat_ = function () { return { wa_id: '549', estado: 'bot' }; }; saveChat_ = function (x) { __saved = x.c; }; out_ = function (ctx, t, tx, r, a) { __out.push([t, tx, a, ctx._quien]); }; LockService = { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; } };");
R("__env = []; __r = hubSendListo('549', '*Natalia*\\n\\nSe emitió la orden.\\nPida turno   con el laboratorio.', 'su solicitud de estudios', 'Nico')");
eq(R("__r.ok"), true, 'listo: ok');
eq(R("__env[0].template.name"), 'gestion_lista', 'plantilla gestion_lista');
eq(R("JSON.stringify(__env[0].template.components[0].parameters.map(function (p) { return p.text; }))"), JSON.stringify(['su solicitud de estudios', 'Natalia Se emitió la orden. Pida turno con el laboratorio.']), 'variables en una línea, sin asteriscos');
eq(R("__out[0][1]"), 'Hola, le escribimos del consultorio de la Dra. Angel por su solicitud de estudios. Natalia Se emitió la orden. Pida turno con el laboratorio.\n\nSi tiene alguna duda, puede responder este mensaje.', 'en el registro, el texto que ve el paciente');
eq(R("__out[0][3]"), 'Nico', 'queda quién escribió');
eq(R("__saved.estado"), 'bot', 'no pasa el chat al equipo');
eq(R("hubSendListo('549', '', 'x').ok"), false, 'sin texto: no sale');
R("__env = []; hubSendListo('549', 'Listo', '')"); eq(R("__env[0].template.components[0].parameters[0].text"), 'su solicitud', 'sin pedido: su solicitud');
// ---------- quien en el aviso de 24 h (antes: ReferenceError) ----------
R("datos_ = function () { return {}; }; avisoPedido_ = function () { return ''; };");
let err = '';
try { R("__out = []; hubSendPlantilla('549', 'hola', '', 'Nico')"); } catch (e) { err = String(e); }
eq(err, '', 'hubSendPlantilla con quien no rompe');
eq(R("__out[0] && __out[0][3]"), 'Nico', 'aviso: queda quién escribió');
// ---------- Presentaciones sin n (Haiku) ----------
R("iaLlamar_ = function () { return { items: [{ droga: '', forma: 'gotas', unidad: 'frasco' }, { droga: 'losartan', forma: 'comprimidos' }] }; }; rcModeloCorto_ = function () { return IA_MODELOS.haiku; }; IA_ULT_MODELO = IA_MODELOS.haiku;");
R("__ms = [{ droga: 'Krytantek', mg: '', forma: '' }, { droga: 'Losartán', mg: '50 mg', forma: 'comprimidos' }]; rcPresentaciones_({ wa_id: '549' }, __ms)");
eq([R("__ms[0].forma"), R("__ms[0].unidad"), R("__ms[1].principio")], ['gotas', 'frasco', 'losartan'], 'sin n: se aplican en orden');
R("iaLlamar_ = function () { return { items: [{ forma: 'gotas', unidad: 'frasco' }] }; }; __ms = [{ droga: 'Krytantek', mg: '', forma: '' }, { droga: 'Losartán', mg: '50 mg', forma: 'comprimidos' }]; rcPresentaciones_({ wa_id: '549' }, __ms)");
eq(R("__ms[0].forma || ''"), '', 'sin n y faltan items: no adivina a cuál va');
R("iaLlamar_ = function () { return { items: [{ n: 2, droga: 'losartan' }, { n: 1, forma: 'gotas', unidad: 'frasco' }] }; }; __ms = [{ droga: 'Krytantek', mg: '', forma: '' }, { droga: 'Losartán', mg: '50 mg', forma: 'comprimidos' }]; rcPresentaciones_({ wa_id: '549' }, __ms)");
eq([R("__ms[0].forma"), R("__ms[1].principio")], ['gotas', 'losartan'], 'con n desordenado: respeta n');
// ---------- Examen RC3: "1/2 comprimido" aprueba ----------
R("__rc3 = exRecetasEscenarios_().filter(function (e) { return e.n === 'RC3'; })[0]");
eq(R("__rc3.chk({ items: [{ droga: 'Corbis', por_dia: '2 por día' }, { droga: 'Somit', por_dia: '1/2 comprimido para dormir', indico: 'Dra. Angel' }] }).length"), 0, 'RC3: 1/2 aprueba');
eq(R("__rc3.chk({ items: [{ droga: 'Corbis', por_dia: '2 por día' }, { droga: 'Somit', por_dia: '1 comprimido', indico: 'Dra. Angel' }] }).length"), 1, 'RC3: 1 comprimido sigue fallando');
console.log(ok + ' ok, ' + fail + ' fallas');
