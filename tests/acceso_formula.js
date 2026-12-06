// v1.9.417: (1) al hub entra solo quien está en HUB_USERS o es MAIL_CUENTA. Antes entraba cualquiera: el hub corre como "usuario que accede" y ahí
// el usuario activo y el efectivo son siempre el mismo. (2) Un texto del paciente que empieza con = + - @ no entra como fórmula en la planilla.
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const props = { SHEET_ID: 'x', HUB_USERS: 'pablo@x.com, Natalia@x.com' };
let quien = '', config = [['propiedad', 'valor'], ['MAIL_CUENTA', 'consultorio@x.com']];
const filas = {}, errores = [], mensajes = [];
const hoja = n => ({ getLastRow: () => n === 'Config' ? config.length : 1, getLastColumn: () => 30,
  getRange: (r, c, nr, nc) => ({ getValues: () => n === 'Config' ? config.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)) : [[]], setValues: v => { const k = n + r; filas[k] = filas[k] || []; v[0].forEach((x, i) => { filas[k][c - 1 + i] = x; }); }, setFontWeight() { return this; } }),
  appendRow: f => { if (n === 'Errores') errores.push(f); if (n === 'Mensajes') mensajes.push(f); } });
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] == null ? null : props[k], getProperties: () => Object.assign({}, props) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  SpreadsheetApp: { openById: () => ({ getSheetByName: n => hoja(n) }) },
  Session: { getActiveUser: () => ({ getEmail: () => quien }), getEffectiveUser: () => ({ getEmail: () => quien }) }, // como en el hub: los dos son el que entra
  Utilities: { formatDate: () => '2026-12-06' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
const R = x => vm.runInContext(x, ctx);
const entra = q => { quien = q; return R('autorizado_()'); };
eq(entra('extrano@gmail.com'), false, 'una cuenta cualquiera no entra aunque activo y efectivo sean el mismo');
eq(entra(''), false, 'sesión anónima no entra');
eq(entra('pablo@x.com'), true, 'entra el que está en HUB_USERS');
eq(entra('NATALIA@x.com'), true, 'sin importar mayúsculas ni espacios');
eq(entra('consultorio@x.com'), true, 'entra la cuenta del consultorio (MAIL_CUENTA)');
eq(entra('ablo@x.com'), false, 'un mail parecido no entra');
quien = 'extrano@gmail.com'; let tiro = ''; try { R("hubVersion()"); } catch (e) { tiro = e.message; }
eq(tiro, 'No autorizado', 'las funciones del hub lo rechazan');
// fórmulas
eq(R("sinFormula_('=IMAGE(\"https://x/?\"&A2)')"), "'=IMAGE(\"https://x/?\"&A2)", 'fórmula: queda como texto');
eq(R("[sinFormula_('+54 11 5555'), sinFormula_('-'), sinFormula_('@juan'), sinFormula_('=)')]"), ["'+54 11 5555", "'-", "'@juan", "'=)"], 'más, menos y arroba también');
eq(R("[sinFormula_('Hola = que tal'), sinFormula_(''), sinFormula_(12), sinFormula_(-3), sinFormula_('{\"a\":1}')]"), ['Hola = que tal', '', 12, -3, '{"a":1}'], 'lo demás no se toca (números incluidos)');
R("writeChat_(SpreadsheetApp.openById('x').getSheetByName('Chats'), 5, { wa_id: '5491100000001', nombre: '=HYPERLINK(\"x\")', ultimo_texto: '=1+1', ultimo_ts: 7, estado: 'bot' })");
const f = filas['Chats5'], H = R('H_CHAT');
eq([f[H.indexOf('nombre')], f[H.indexOf('ultimo_texto')], f[H.indexOf('ultimo_ts')], f[H.indexOf('estado')], f[0]], ["'=HYPERLINK(\"x\")", "'=1+1", 7, 'bot', '5491100000001'], 'Chats: nombre de perfil y último texto sin fórmula, el resto igual');
R("logError_('5491100000001', 'bloque', '=x', '=IMPORTDATA(\"https://x\")')");
eq(errores[0].slice(3), ["'=x", "'=IMPORTDATA(\"https://x\")"], 'Errores: el recorte del mensaje sin fórmula');
// v1.9.418: caso real, un "=1+1" quedó como fórmula en la hoja Mensajes (se veía 2) aunque la columna tiene formato de texto
props.FMT_TEXTO = '1'; R("PROPS_MEMO = null; logMsg_({ ts: 1796595999000, wa_id: '5491100000001', dir: 'in', autor: 'paciente', tipo: 'text', texto: '=1+1', msg_id: 'wamid.X' })");
eq([mensajes[0][0], mensajes[0][1], mensajes[0][5], mensajes[0][6]], [1796595999000, '5491100000001', "'=1+1", 'wamid.X'], 'Mensajes: el texto sin fórmula, lo demás igual');
R("logMsg_({ ts: 1796595999000, wa_id: '5491100000001', dir: 'in', texto: 'Gracias' })"); eq(mensajes[1][5], 'Gracias', 'un mensaje común no cambia');
console.log(ok + ' ok, ' + fail + ' fallas');
