// 1.9.328: recordatorio a las 2 h de una receta esperando datos
const fs = require('fs'), vm = require('vm');
let ok = 0, f = 0; const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { f++; console.log('FALLA ' + m + '\n  got: ' + A + '\n  exp: ' + B); } };
let H = 11;
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, Utilities: { formatDate: (d, tz, f) => f === 'H' ? String(H) : '1' } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
vm.runInContext("var __s=[]; botText_=function(c,t){__s.push(t); return true;}; botButtons_=botText_; writeChat_=function(){}; txt_=function(k){return k;};", ctx);
const R = c => vm.runInContext(c, ctx), now = Date.now();
const chat = (paso, gapH, rec) => JSON.stringify({ wa_id: '1', estado: 'bot', consentimiento: 'si', tramite: 'receta', ultimo_texto: 'Bot: Me faltan unos datos', ultimo_in_ts: now - gapH * 3600000, recordatorio_ts: rec || 0, datos: JSON.stringify({ _receta: { paso: paso } }) });
R(`__s=[]; var C=${chat('corto', 2.5)}; recordatorioChat_(C,2,{},${now},false)`);
eq([R('__s[0]'), R('C.recordatorio_ts') === now], ['recordatorio_receta', true], 'receta esperando datos, 2,5 h: recuerda');
R(`__s=[]; C=${chat('corto', 1)}; recordatorioChat_(C,2,{},${now},false)`); eq(R('__s.length'), 0, 'a la hora todavía no');
R(`__s=[]; C=${chat('final', 3)}; recordatorioChat_(C,2,{},${now},false)`); eq(R('__s.length'), 0, 'con el resumen a confirmar no');
H = 22; R(`__s=[]; C=${chat('corto', 3)}; recordatorioChat_(C,2,{},${now},false)`); eq(R('__s.length'), 0, 'de noche no');
H = 11; R(`__s=[]; C=${chat('corto', 3, now - 1000)}; recordatorioChat_(C,2,{},${now},false)`); eq(R('__s.length'), 0, 'una sola vez');
console.log(ok + ' ok, ' + f + ' fallas');
