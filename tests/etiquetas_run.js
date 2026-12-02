// Etiquetas del Hub (1.9.302): lista desplegable, filtro y servidor
const { JSDOM } = require('jsdom'); const fs = require('fs'), vm = require('vm');
let ok = 0, f = 0; const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { f++; console.log('FALLA ' + m + '\n  got: ' + A + '\n  exp: ' + B); } };
const html = fs.readFileSync(require('path').join(__dirname, '..', 'Hub.html'), 'utf8');
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true }); const w = dom.window;
const chats = [{ wa_id: '1', nombre: 'Ana', estado: 'bot', ultimo_ts: Date.now(), ultimo_texto: '', no_leidos: 0, ventana_ms: 1, origen: '', zona: '', ficha: '', etiqueta: 'Revisar Dra.' },
  { wa_id: '2', nombre: 'Beto', estado: 'bot', ultimo_ts: Date.now() - 1, ultimo_texto: '', no_leidos: 0, ventana_ms: 1, origen: '', zona: '', ficha: '', etiqueta: '' }];
const llamadas = []; let fallar = false;
const api = { hubChats: () => chats, hubMessages: () => ({ msgs: [] }), hubVersion: () => '1', hubQuick: () => [], hubEtiquetas: () => ['Pendiente Pablo', 'Pendiente Natalia', 'Listo', 'Revisar Dra.'], hubMedia: () => ({ ok: false }),
  hubSetEtiqueta: (wa, e) => { llamadas.push([wa, e]); return fallar ? { ok: false, error: 'x' } : { ok: true, etiqueta: e }; } };
w.google = { script: { get run() { const h = {}; const p = new Proxy({}, { get(_, k) { if (k === 'withSuccessHandler') return fn => { h.s = fn; return p; }; if (k === 'withFailureHandler') return fn => { h.f = fn; return p; };
  return (...a) => { const r = api[k] ? api[k](...a) : null; if (h.s) h.s(r); }; } }); return p; } } };
w.eval(html.match(/<script>([\s\S]*?)<\/script>/g).map(x => x.replace(/<\/?script>/g, '')).join('\n'));
const $ = id => w.document.getElementById(id);
eq([...$('chats').querySelectorAll('.tag.et')].map(x => x.textContent + '|' + x.className), ['Revisar Dra.|tag et et-revisar-dra'], 'la lista muestra la etiqueta con su color');
eq([...$('filtroEt').options].map(o => o.textContent), ['🏷 Etiqueta', 'Pendiente Pablo', 'Pendiente Natalia', 'Listo', 'Revisar Dra.'], 'filtro con las 4');
$('filtroEt').value = 'Revisar Dra.'; $('filtroEt').dispatchEvent(new w.Event('change'));
eq($('chats').querySelectorAll('.chat').length, 1, 'filtra por etiqueta');
$('filtroEt').value = ''; $('filtroEt').dispatchEvent(new w.Event('change'));
eq($('chats').querySelectorAll('.chat').length, 2, 'sin filtro: todos');
w.eval("abrir('2')");
eq($('btnEt').textContent, '🏷 Etiqueta ▾', 'sin etiqueta');
eq([...$('dropEt').querySelectorAll('button')].map(b => b.textContent), ['Pendiente Pablo', 'Pendiente Natalia', 'Listo', 'Revisar Dra.'], 'opciones');
$('dropEt').querySelector('[data-et="Pendiente Natalia"]').click();
eq([llamadas[0], $('btnEt').textContent, $('btnEt').className], [['2', 'Pendiente Natalia'], '🏷 Pendiente Natalia ▾', 'btn et et-pendiente-natalia'], 'pone Pendiente Natalia (amarillo)');
eq([...$('dropEt').querySelectorAll('button')].map(b => b.textContent), ['Pendiente Pablo', 'Pendiente Natalia', 'Listo', 'Revisar Dra.', '✕ Quitar etiqueta'], 'marcada y opción de quitar');
fallar = true; $('dropEt').querySelector('[data-et="Listo"]').click();
eq([$('btnEt').textContent, $('err').hidden], ['🏷 Pendiente Natalia ▾', false], 'si falla vuelve a la anterior y avisa');
fallar = false; $('dropEt').querySelector('[data-et=""]').click();
eq([llamadas[llamadas.length - 1], $('btnEt').textContent], [['2', ''], '🏷 Etiqueta ▾'], 'quita la etiqueta');
// servidor
const props = {}; const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, Utilities: { formatDate: () => '1' } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
eq(['si', '', 'pendiente pablo', 'Listo', 'Revisar Dra.'].map(v => vm.runInContext('etiquetaChat_(' + JSON.stringify(v) + ')', ctx)), ['Revisar Dra.', '', 'Pendiente Pablo', 'Listo', 'Revisar Dra.'], 'lo guardado (el "si" de antes es Revisar Dra.)');
props.ETIQUETAS = 'Pendiente, Listo, Revisar Dra., Llamar'; eq(vm.runInContext('etiquetas_()', ctx), ['Pendiente', 'Listo', 'Revisar Dra.', 'Llamar'], 'propiedad ETIQUETAS');
vm.runInContext('assertOwner_=function(){}', ctx); eq(vm.runInContext("hubSetEtiqueta('1','Inventada').ok", ctx), false, 'no acepta una que no está');
console.log(ok + ' ok, ' + f + ' fallas'); process.exit(0);
