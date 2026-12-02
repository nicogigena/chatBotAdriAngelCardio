// v1.9.341: configuración en la hoja Config (Propiedades tiene un tope de 50 en el editor)
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const props = { SHEET_ID: 'x', ANTHROPIC_KEY: 'sk', MAIL_PABLO: 'p@x.com', IA_GASTO_202611: '3.2', IA_GASTO_202612: '5.7', IA_ALERTA_80_202610: '1', RECETA_FORM_VIEJO: 'si', LIMITE_IA_DIA: '150' };
const cache = {};
let rows = [['propiedad', 'valor', 'nota'], ['IA_ABIERTAS', 'dificiles', ''], ['MAIL_PABLO', 'viejo@x.com', '']];
const sheet = { getLastRow: () => rows.length, getRange: (r, c, nr, nc) => ({ getValues: () => rows.slice(r - 1, r - 1 + (nr || 1)).map(x => x.slice(c - 1, c - 1 + (nc || 1))), setValues: v => { v.forEach((x, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; x.forEach((y, j) => rows[r - 1 + i][c - 1 + j] = y); }); return { setFontWeight() {} }; }, setNumberFormat() {} }),
  appendRow: f => rows.push(f), autoResizeColumns() {}, setFrozenRows() {} };
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN, Logger: { log: x => { ctx.__log = x; } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => { ctx.__lecturas = (ctx.__lecturas || 0) + 1; return props[k] == null ? null : props[k]; }, getProperties: () => { ctx.__lecturas = (ctx.__lecturas || 0) + 1; return Object.assign({}, props); }, deleteProperty: k => { delete props[k]; }, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  SpreadsheetApp: { openById: () => ({ getSheetByName: n => n === 'Config' ? sheet : null, insertSheet: () => sheet }) },
  Utilities: { formatDate: () => '202612' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
const R = x => vm.runInContext(x, ctx);
eq(R("prop_('IA_ABIERTAS')"), 'dificiles', 'lee de la hoja Config');
eq(R("prop_('MAIL_PABLO')"), 'p@x.com', 'Propiedades le gana a la hoja');
eq(R("prop_('NO_EXISTE', 'def')"), 'def', 'valor por defecto');
R("ss_ = function () { return SpreadsheetApp.openById('x'); }; propiedadesOrdenar();");
eq(Object.keys(props).sort(), ['ANTHROPIC_KEY', 'IA_GASTO_202612', 'SHEET_ID'], 'en Propiedades quedan las claves, el ID y el gasto de este mes');
eq(rows.find(r => r[0] === 'MAIL_PABLO').slice(0, 2), ['MAIL_PABLO', 'p@x.com'], 'MAIL_PABLO pasa a la hoja con el valor que se usaba');
eq(rows.find(r => r[0] === 'RECETA_FORM_VIEJO')[2], 'el código ya no la usa: se puede borrar', 'marca las que ya no se usan');
eq(R("CONFIG_MEMO = null; prop_('LIMITE_IA_DIA')"), '150', 'después de mudarla se sigue leyendo igual');
// v1.9.342: todas las propiedades se leen una vez por ejecución
R("PROPS_MEMO = null;"); ctx.__lecturas = 0;
for (let i = 0; i < 200; i++) R("prop_('LIMITE_IA_DIA'); prop_('ANTHROPIC_KEY'); prop_('SHEET_ID')");
eq(ctx.__lecturas, 1, '600 lecturas de configuración = 1 lectura de Propiedades');
ctx.__lecturas = 0; R("prop_('IA_GASTO_202612'); prop_('IA_GASTO_202612')");
eq(ctx.__lecturas, 2, 'el gasto del mes se lee siempre al día');
props.IA_GASTO_202612 = '9.9'; eq(R("prop_('IA_GASTO_202612')"), '9.9', 've el gasto que escribió otra ejecución');
R("propSet_('ADJ_FOLDER_ID', 'abc')"); eq(R("prop_('ADJ_FOLDER_ID')"), 'abc', 'lo que escribe el código queda al día en memoria');
console.log(ok + ' ok, ' + fail + ' fallas');
