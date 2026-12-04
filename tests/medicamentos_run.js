// v1.9.337: catálogo de Medicamentos (hoja que aprende de las fotos; el equipo la corrige y el bot no la pisa)
const vm = require('vm'), fs = require('fs');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const cache = {};
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, isNaN,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  Utilities: { formatDate: () => '2026-12-01 18:40' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8') + '\n' + fs.readFileSync(require('path').join(__dirname, '..', 'Medicamentos.gs'), 'utf8'), ctx);
// hoja simulada
vm.runInContext(`var __rows = [];
  var __sh = { getLastRow: function () { return __rows.length; }, getLastColumn: function () { return H_MED.length; },
    getRange: function (r, c, nr, nc) { return { getValue: function () { return (__rows[r - 1] || [])[c - 1]; },
      getValues: function () { return __rows.slice(r - 1, r - 1 + (nr || 1)).map(function (x) { return x.slice(c - 1, c - 1 + (nc || 1)); }); },
      setValues: function (v) { for (var i = 0; i < v.length; i++) { __rows[r - 1 + i] = __rows[r - 1 + i] || []; for (var j = 0; j < v[i].length; j++) __rows[r - 1 + i][c - 1 + j] = v[i][j]; } return this; },
      setValue: function (x) { __rows[r - 1][c - 1] = x; return this; }, setFontWeight: function () { return this; } }; },
    appendRow: function (f) { __rows.push(f.slice()); } };
  ss_ = function () { return { getSheetByName: function (n) { return n === 'Medicamentos' && __rows.length ? __sh : null; } }; };
  hoja_ = function () { __rows.push(H_MED.slice()); return __sh; };`, ctx);
const R = x => vm.runInContext(x, ctx);
const rows = () => R('__rows');
// sku
eq(R("medSku_({ marca: 'Coroval 5', droga: 'Amlodipina', concentracion: '5 mg', forma: 'comprimidos', x_caja: '30' })"), 'COROVAL-AMLODIPINA-5MG-COMP-30', 'sku Coroval');
eq(R("medSku_({ marca: 'Deblax', droga: 'Vitamina D3', concentracion: '100.000 UI', forma: 'cápsulas', x_caja: '2' })"), 'DEBLAX-VITAMINAD3-100000UI-CAPS-2', 'sku Deblax');
eq(R("medSku_({ marca: '', droga: 'Losartán', concentracion: '50 mg', forma: 'comprimidos', x_caja: '30' })"), 'X-LOSARTAN-50MG-COMP-30', 'sku genérico');
eq(R("medSku_({ marca: 'Corbis', droga: 'bisoprolol', concentracion: '2,5 mg', forma: 'comprimidos', x_caja: '30' })"), 'CORBIS-BISOPROLOL-2.5MG-COMP-30', 'sku con coma');
// aprende de la foto
const leido = R("rcLeerTexto_('TIPO: caja\\nMEDICO: \\nDeblax | Vitamina D3 | 100.000 UI | cápsulas blandas | 2 |  | tomar | Deblax Vitamina D3 100.000 UI 2 cápsulas blandas')");
ctx.__l = leido; R('medAnotarFoto_(__l)');
eq(rows().length, 2, 'se creó la hoja con una fila');
eq([rows()[1][0], rows()[1][1], rows()[1][2], rows()[1][3], rows()[1][10]], ['DEBLAX-VITAMINAD3-100000UI-CAPS-2', 'Deblax', 'vitamina d3', '100.000 UI', 1], 'fila de Deblax');
// la misma caja otra vez: suma, no duplica
R('medAnotarFoto_(__l)');
eq([rows().length, rows()[1][10]], [2, 2], 'la misma caja: veces_visto 2, sin duplicar');
// el equipo corrige la droga y marca única: el bot no lo pisa
R("__rows[1][2] = 'colecalciferol'; __rows[1][4] = 'Sí'; __rows[1][0] = 'DEBLAX-COLECALCIFEROL'; medOlvidar_();");
R('medAnotarFoto_(__l)');
eq([rows().length, rows()[1][2], rows()[1][0], rows()[1][10]], [2, 'colecalciferol', 'DEBLAX-COLECALCIFEROL', 3], 'no pisa lo del equipo (lo encuentra por los datos)');
// un paciente escribe "Deblax x2": completa droga y concentración (única)
R("var IT = { droga: 'Deblax', cajas: '2' }; medCompletar_(IT);");
eq([R('IT.mg'), R('IT.principio'), R('IT.mgCat'), R('IT.forma')], ['100.000 UI', 'colecalciferol', true, 'cápsulas'], 'Deblax escrito: concentración única de la hoja');
eq(R("rcFaltasCorto_(IT).indexOf('mg')"), -1, 'no pregunta los mg');
// con varias concentraciones y sin "Sí": no completa los mg
R("medAnotar_({ marca: 'Coroval', droga: 'amlodipina', concentracion: '5 mg', forma: 'comprimidos', x_caja: '30', fuente: 'foto' }); medAnotar_({ marca: 'Coroval', droga: 'amlodipina', concentracion: '10 mg', forma: 'comprimidos', x_caja: '30', fuente: 'foto' });");
R("var C2 = { droga: 'Coroval' }; medCompletar_(C2);");
eq([R('C2.mg || ""'), R('C2.principio'), R('C2.droga')], ['', 'amlodipina', 'Coroval (amlodipina)'], 'Coroval: la droga sí, los mg no (hay 5 y 10)');
// "IA: sí": completa con aviso
R("medAnotar_({ marca: 'Calcimax Forte', droga: 'citrato de calcio', concentracion: '1905 mg', forma: 'comprimidos', unica: 'IA: sí', fuente: 'IA' });");
R("var C3 = { droga: 'Calcimax Forte' }; medCompletar_(C3);");
eq([R('C3.mg'), R('C3.mgIA'), R('C3.mgCat || false')], ['1905 mg', true, false], '"IA: sí": completa pero con aviso');
// la caja corrige lo que propuso la IA
R("var Y = { droga: 'Calcimax Forte', mg: '1905 mg', mgIA: true }; rcDrogaDeFoto_(Y, { droga: 'Calcimax Forte', mg: '1500 mg' });");
eq([R('Y.mg'), R('Y.mgIA || false')], ['1500 mg', false], 'la foto le gana a la IA');
// "No" en la hoja: nunca completa
R("__rows.push(['', 'Unico', 'x', '5 mg', 'Sí', '', '', '', '', '', 1, '', 'equipo', '']); __rows.push(['', 'Unico', 'x', '10 mg', 'No', '', '', '', '', '', 1, '', 'equipo', '']); medOlvidar_();");
R("var C4 = { droga: 'Unico' }; medCompletar_(C4);");
eq(R('C4.mg || ""'), '', 'con un "No" en la hoja no completa');
// otros nombres
R("__rows[1][8] = 'Vitamina D Raffo'; medOlvidar_();");
// v1.9.338: base del listado de PAMI ("PAMI: sí", "única" sin número, la marca que mejor coincide)
R("__rows.length = 1; medOlvidar_();");
const fila = (o) => R('H_MED').map(k => o[k] == null ? '' : o[k]);
ctx.__add = [
  fila({ sku: 'DEBLAX-VITAMINAD3-X-CAPS-2', marca: 'Deblax', droga: 'vitamina d3', concentracion: '', unica: 'PAMI: sí', forma: 'cápsulas', x_caja: '2', fuente: 'PAMI' }),
  fila({ sku: 'CALCIMAX-CITRATODECALCIO-X-COMP-60', marca: 'Calcimax', droga: 'citrato de calcio', unica: 'PAMI: sí', forma: 'comprimidos', x_caja: '60' }),
  fila({ sku: 'CALCIMAXFORTE-CITRATODECALCIO-X-COMP-30', marca: 'Calcimax Forte', droga: 'citrato de calcio', unica: 'PAMI: sí', forma: 'comprimidos', x_caja: '30' }),
  fila({ sku: 'CALCIMAXD3-CITRATODECALCIO+VITAMINAD3-X-COMP-60', marca: 'Calcimax D3', droga: 'citrato de calcio + vitamina d3', unica: 'PAMI: sí', forma: 'comprimidos', x_caja: '60' }),
  fila({ sku: 'TAFIROL-PARACETAMOL-1G-COMP-50', marca: 'Tafirol 1 g', droga: 'paracetamol', concentracion: '1 g', unica: 'PAMI: sí', forma: 'comprimidos', x_caja: '50' }),
  fila({ sku: 'TAFIROLARTRO-X-50/500MG-COMP-20', marca: 'Tafirol Artro', droga: 'diclofenac potásico + paracetamol', concentracion: '50/500 mg', unica: 'PAMI: sí', forma: 'comprimidos', x_caja: '20' }),
  fila({ sku: 'COROVAL-AMLODIPINA-5MG-COMP-30', marca: 'Coroval 5', droga: 'amlodipina', concentracion: '5 mg', unica: 'No', forma: 'comprimidos', x_caja: '30' }),
  fila({ sku: 'COROVAL-AMLODIPINA-10MG-COMP-30', marca: 'Coroval 10', droga: 'amlodipina', concentracion: '10 mg', unica: 'No', forma: 'comprimidos', x_caja: '30' })];
R("__add.forEach(function (f) { __rows.push(f); }); medOlvidar_();");
R("var D1 = { droga: 'Deblax', cajas: '2' }; medCompletar_(D1);");
eq([R('D1.mg'), R('D1.mgPami'), R('D1.principio'), R('rcTexto_(D1)')], ['única', true, 'vitamina d3', 'Deblax (vitamina d3) cápsulas x2, 2 cajas por mes'], 'Deblax: única, sin número');
eq(R("rcFaltasCorto_(D1).indexOf('mg')"), -1, 'Deblax: no pregunta los mg');
R("var F1 = { droga: 'Calcimax Forte' }; medCompletar_(F1);");
eq([R('F1.principio'), R('F1.mg')], ['citrato de calcio', 'única'], 'Calcimax Forte: la marca exacta, no Calcimax D3');
R("var T1 = { droga: 'Tafirol' }; medCompletar_(T1);");
eq([R('T1.mg'), R('T1.mgPami')], ['1 g', true], 'Tafirol: 1 g del listado de PAMI, con aviso');
R("var K1 = { droga: 'Coroval 5', mg: '5 mg' }; medCompletar_(K1);");
eq([R('K1.mg'), R('K1.principio'), R('K1.mgPami || false')], ['5 mg', 'amlodipina', false], 'Coroval 5: la droga, sin tocar los mg');
R("var K2 = { droga: 'Coroval' }; medCompletar_(K2);");
eq(R('K2.mg || ""'), '', 'Coroval sin mg: hay 5 y 10, se pregunta');
R("var Z = { droga: 'Tafirol', mg: '1 g', mgPami: true }; rcDrogaDeFoto_(Z, { droga: 'Tafirol', mg: '500 mg' });");
eq([R('Z.mg'), R('Z.mgPami || false')], ['500 mg', false], 'la caja corrige lo del listado');
console.log(ok + ' ok, ' + fail + ' fallas');
