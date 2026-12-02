// v1.9.333: si pide la receta junto con otras cosas, la receta va al final
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
const R = x => vm.runInContext(x, ctx);
R("var CAT = { identificacion: {}, receta: {}, estudios: {}, insumos: {}, primera_vez: {}, ficha_clinica: { ficha: true } };");
eq(R("recetaAlFinal_(['receta','estudios','insumos'])"), ['estudios', 'insumos', 'receta'], 'receta al final de la cola');
eq(R("recetaAlFinal_(['estudios'])"), ['estudios'], 'sin receta: igual');
eq(R("otroAntesDeReceta_({ tramite: '' }, {}, CAT, { tramite: 'receta', pedidos: ['receta', 'estudios'] })"), 'estudios', 'pidió receta y estudios juntos: empieza por estudios');
eq(R("otroAntesDeReceta_({ tramite: '' }, {}, CAT, { tramite: 'receta', pedidos: ['receta'] })"), '', 'solo receta: receta');
eq(R("otroAntesDeReceta_({ tramite: 'receta' }, {}, CAT, { tramite: 'receta', pedidos: ['receta', 'estudios'] })"), '', 'receta ya en curso: sigue');
eq(R("otroAntesDeReceta_({ tramite: '' }, { _pedidos: [{ t: 'estudios', ts: Date.now() }] }, CAT, { tramite: 'receta', pedidos: ['receta', 'estudios'] })"), '', 'estudios ya gestionado hoy: receta');
eq(R("otroAntesDeReceta_({ tramite: '', datos: JSON.stringify({ _receta: { paso: 'juntar', lista: [] } }) }, {}, CAT, { tramite: 'receta', pedidos: ['receta', 'insumos'] })"), '', 'ya empezó la lista de remedios: sigue con la receta');
R("var C1 = { tramite: 'estudios', pendientes: '' };"); R("colaPedidos_(C1, {}, CAT, { tramite: 'estudios', pedidos: ['receta', 'estudios', 'insumos'] })");
eq(R("C1.pendientes"), JSON.stringify(['insumos', 'receta']), 'cola: lo otro primero, receta última');
console.log(ok + ' ok, ' + fail + ' fallas');
