// v1.9.339: marcas con errores de tipeo (el código busca parecidas, Haiku elige). Con la base real de PAMI.
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Utilities: { formatDate: () => '2026-12-01' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8') + '\n' + fs.readFileSync(require('path').join(__dirname, '..', 'Medicamentos.gs'), 'utf8'), ctx);
const base = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'datos', 'pami_base.json'), 'utf8'));
ctx.__base = base;
vm.runInContext("MED_MEMO = __base.map(function (x, i) { return { _fila: i + 2, sku: x.sku, marca: x.marca, droga: x.droga, concentracion: x.concentracion, unica: x.unica, forma: x.forma, x_caja: x.x_caja }; }); medTabla_ = function () { return MED_MEMO; };", ctx);
const R = x => vm.runInContext(x, ctx);
const par = n => { ctx.__n = n; return R("medParecidas_({ droga: __n }).map(function (m) { return m.nombre; })"); };
const t0 = Date.now();
const casos = [['Corobal', 'Coroval'], ['Sintron', 'Sintrom'], ['Calsimax Forte', 'Calcimax Forte'], ['Deblaks', 'Deblax'], ['Clonasepan', 'Clonazepam'], ['Lotrial', 'Lotrial'], ['Aterclar', 'Ateroclar'], ['Eutirox', 'Euthyrox'], ['Rivotrl', 'Rivotril'], ['Tafirrol', 'Tafirol']];
casos.forEach(c => { const p = par(c[0]); eq(p.some(x => R("norm_(" + JSON.stringify(x) + ")").indexOf(R("norm_(" + JSON.stringify(c[1]) + ")")) === 0), true, c[0] + ' → ' + c[1] + ' (vino: ' + p.join(', ') + ')'); });
console.log('tiempo por búsqueda (ms):', Math.round((Date.now() - t0) / casos.length));
eq(par('Xyzqwerty').length, 0, 'nada parecido: sin candidatos');
eq(R("medFon_('Corobal') === medFon_('Coroval')"), true, 'b y v suenan igual');
// Haiku elige (simulado)
R("iaLlamar_ = function (wa, mod, sis, tools, msgs, rol) { __pedido = msgs[0].content; __rol = rol + '/' + mod.id; return { items: [{ n: 1, opcion: 'a', concentracion: '5 mg' }, { n: 2, opcion: '' }] }; }; logError_ = function () {};");
R("var A = { droga: 'Corobal', mg: '' }, B = { droga: 'Xyzqwerty' }, Cc = { droga: 'Sintron' }; medResolver_({ wa_id: '1' }, [A, Cc]);");
eq([R('A.droga'), R('A._medBase'), R('A.mg')], ['Coroval', 'coroval', '5 mg'], 'Corobal: elige Coroval y la concentración que dijo');
eq(R('Cc._medBase || ""'), '', 'Haiku dudó: queda como estaba (se pregunta)');
eq(R('__rol'), 'receta_catalogo/claude-haiku-5-5', 'una llamada, con Haiku');
R("medCompletar_(A)");
eq([R('A.principio'), R('A.droga')], ['amlodipina', 'Coroval (amlodipina)'], 'después completa con la hoja');
R("__rol = ''; var E = { droga: 'Coroval 5' }; medResolver_({ wa_id: '1' }, [E]);");
eq(R('__rol'), '', 'coincidencia exacta: no llama a Haiku');
R("iaLlamar_ = function () { return { items: [{ n: 1, opcion: 'a' }] }; };");
R("var G = { droga: 'Clonasepan', mg: '2 mg' }; medResolver_({ wa_id: '1' }, [G]); medCompletar_(G);");
eq([R('G.droga'), R('G._medBase'), R('G.principio')], ['Clonazepam', 'd:clonazepam', 'clonazepam'], 'droga mal escrita: queda la droga bien escrita');
console.log(ok + ' ok, ' + fail + ' fallas');
