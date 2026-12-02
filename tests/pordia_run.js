// v1.9.332: dosis por día con fracciones, decimales, por mes o semana, día por medio y mg (Rosa Michel: "1/2 por noche" daba 3 cajas por mes)
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
const f = t => vm.runInContext('rcPorDiaNum_(' + JSON.stringify(t) + ')', ctx);
const C = o => vm.runInContext('rcCajasMes_(' + JSON.stringify(o) + ')', ctx);
[['1/2 comprimido por noche', 0.5], ['Es 1/2 comp/ noche 15 al mes', 0.5], ['2 por día', 2], ['2', 2], ['1 y 1/2', 1.5], ['una y media', 1.5], ['1,5', 1.5], ['medio comprimido', 0.5],
 ['una a la mañana y otra a la noche', 2], ['1 cada 8 horas', 3], ['1/2 cada 12 horas', 1], ['día por medio', 0.5], ['1 cada 2 días', 0.5], ['½', 0.5], ['1 comprimido de 2,5 mg', 1],
 ['1 de 500 mg cada 8 horas', 3], ['no sabe', ''], ['1 por día', 1], ['3/4', 0.75]].forEach(x => eq(f(x[0]), x[1], 'por día: ' + x[0]));
eq(f('3 por semana'), 0.43, 'por semana');
eq(C({ forma: 'comprimidos', por_dia: '1/2 comprimido por noche', x_caja: '30' }), '1', 'Somit: media por noche, caja de 30 → 1 por mes');
eq(C({ forma: 'comprimidos', por_dia: '2 por día', x_caja: '30' }), '2', 'Corbis: 2 por día, caja de 30 → 2');
// v1.9.334: si ya dijo las cajas por mes, no se pregunta cuántas toma por día ni cuántas trae la caja (Graciela: "de todos 1 caja por mes")
const F = o => vm.runInContext('rcFaltasCorto_(' + JSON.stringify(o) + ')', ctx);
eq(F({ droga: 'Coroval', forma: 'comprimidos', mg: '5 mg', x_caja: '30', cajas: '1', nuevo: true }), ['indico'], 'con las cajas: solo quién lo indicó');
eq(F({ droga: 'Coroval', forma: 'comprimidos', mg: '5 mg', x_caja: '30', nuevo: true }), ['por_dia', 'indico'], 'sin las cajas: la dosis');
eq(F({ droga: 'Deblax', cajas: '2', nuevo: true }), ['forma', 'mg', 'indico'], 'con las cajas: mg y forma igual');
eq(F({ droga: 'Tafirol', forma: 'comprimidos', mg: '1 g', cajas: 'no sabe' }), ['x_caja', 'por_dia'], '"no sabe" las cajas: sigue la dosis');
console.log(ok + ' ok, ' + fail + ' fallas');
