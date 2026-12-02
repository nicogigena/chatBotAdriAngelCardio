// Hub 1.9.33: abrir un chat ya visto es al instante (memoria), precarga en segundo plano, y marcar leído va aparte
const { JSDOM } = require('jsdom'); const fs = require('fs');
let ok = 0, f = 0; const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { f++; console.log('FALLA ' + m + '\n  got: ' + A + '\n  exp: ' + B); } };
const html = fs.readFileSync(require('path').join(__dirname, '..', 'Hub.html'), 'utf8');
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true }); const w = dom.window;
const now = Date.now();
const chats = [{ wa_id: '1', nombre: 'Ana', estado: 'bot', ultimo_ts: now, ultimo_texto: '', no_leidos: 2, ventana_ms: 1, origen: '', zona: '', ficha: '' }, { wa_id: '2', nombre: 'Beto', estado: 'bot', ultimo_ts: now - 1, ultimo_texto: '', no_leidos: 0, ventana_ms: 1, origen: '', zona: '', ficha: '' }];
const llam = []; let diferir = false, pendientes = [];
const api = { hubChats: () => chats, hubVersion: () => '1', hubQuick: () => [], hubEtiquetas: () => [], hubMedia: () => ({ ok: false }),
  hubMessages: (wa, sinLeer) => { llam.push('msgs:' + wa + ':' + !!sinLeer); return { msgs: [{ ts: now, dir: 'in', autor: 'paciente', tipo: 'text', texto: 'hola ' + wa, id: 'm' + wa, estado: '', media_id: '' }], desde: 6001 }; },
  hubMessagesAntes: (wa, antes) => { llam.push('antes:' + wa + ':' + antes); return { msgs: [{ ts: now - 9e9, dir: 'in', autor: 'paciente', tipo: 'text', texto: 'viejo ' + wa, id: 'v' + wa, estado: '', media_id: '' }], desde: 2 }; },
  hubMarcarLeido: (wa) => { llam.push('leido:' + wa); return { ok: true }; } };
w.google = { script: { get run() { const h = {}; const p = new Proxy({}, { get(_, k) { if (k === 'withSuccessHandler') return fn => { h.s = fn; return p; }; if (k === 'withFailureHandler') return fn => { h.f = fn; return p; };
  return (...a) => { const go = () => { const r = api[k] ? api[k](...a) : null; if (h.s) h.s(r); }; if (diferir && k === 'hubMessages') pendientes.push(go); else go(); }; } }); return p; } } };
w.eval(html.match(/<script>([\s\S]*?)<\/script>/g).map(x => x.replace(/<\/?script>/g, '')).join('\n'));
const $ = id => w.document.getElementById(id);
setTimeout(() => {
  eq(llam.filter(x => /^msgs/.test(x)).sort(), ['msgs:1:true', 'msgs:2:true'], 'precarga los primeros, sin marcarlos leídos');
  diferir = true; llam.length = 0;
  w.eval("abrir('1')");
  eq([/hola 1/.test($('msgs').textContent), /Cargando/.test($('msgs').textContent)], [true, false], 'abre al instante con lo precargado');
  eq(llam, ['leido:1'], 'marca leído en paralelo, sin esperar los mensajes');
  pendientes.forEach(g => g()); pendientes = [];
  eq(/hola 1/.test($('msgs').textContent), true, 'después se actualiza');
  diferir = false;
  eq(!!$('btnAntes'), true, 'hay botón de anteriores');
  $('btnAntes').click();
  eq([llam[llam.length - 1], /viejo 1[\s\S]*hola 1/.test($('msgs').textContent), !!$('btnAntes'), /Principio de la charla/.test($('msgs').textContent)], ['antes:1:6001', true, false, true], 'trae los anteriores arriba y llega al principio');
  w.eval("cargarMsgs(false)");
  eq(/viejo 1/.test($('msgs').textContent), true, 'al actualizar no se pierden los anteriores');
  console.log(ok + ' ok, ' + f + ' fallas'); process.exit(0);
}, 1500);
