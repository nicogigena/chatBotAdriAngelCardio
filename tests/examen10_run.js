// v1.9.343: examen de 10 vueltas (ExamenModelos.gs), modelo por rol (MODELO_<ROL>), guía para Haiku y presentaciones con Haiku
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
R("ss_ = function () { return { getSheetByName: function (n) { return __hojas[n] || null; }, insertSheet: function (n) { return __hoja(n); } }; }; logError_ = function () {};");

// ---------- Modelo por rol ----------
eq(R("modeloPara_('receta_corta', IA_MODELOS.sonnet).id"), 'claude-sonnet-5-5', 'sin propiedad: el mismo modelo');
props.MODELO_RECETA_CORTA = 'haiku';
eq(R("PROPS_MEMO = null; modeloPara_('receta_corta', IA_MODELOS.sonnet).id"), 'claude-haiku-5-5', 'MODELO_RECETA_CORTA = haiku');
props.MODELO_TRAMITE_NUEVO = 'haiku';
eq(R("PROPS_MEMO = null; modeloPara_('trámite nuevo', IA_MODELOS.sonnet).id"), 'claude-haiku-5-5', 'rol con tilde y espacio: MODELO_TRAMITE_NUEVO');
eq(R("EX_MODELO_FORZADO = IA_MODELOS.opus; var __m = modeloPara_('receta_corta', IA_MODELOS.sonnet).id; EX_MODELO_FORZADO = null; __m"), 'claude-opus-5-5', 'el examen fuerza el modelo');
// iaLlamar_ manda el modelo reemplazado
R("UrlFetchApp = { fetch: function (u, o) { __pl = JSON.parse(o.payload); return { getContentText: function () { return JSON.stringify({ content: [{ type: 'tool_use', input: { items: [] } }], usage: { input_tokens: 10, output_tokens: 5 } }); }, getResponseCode: function () { return 200; } }; } }; sheet_ = function () { return { appendRow: function () {} }; }; chequearTope_ = function () {}; alerta_ = function () {};");
props.ANTHROPIC_KEY = 'x';
R("PROPS_MEMO = null; iaLlamar_('1', IA_MODELOS.sonnet, 'sis', [{ name: 'remedios' }], [{ role: 'user', content: 'hola' }], 'receta_corta')");
eq([R('__pl.model'), R('IA_ULT_MODELO.id')], ['claude-haiku-5-5', 'claude-haiku-5-5'], 'iaLlamar_ usa el modelo del rol y lo deja anotado');
eq(R("__pl.tool_choice.type"), 'tool', 'con Haiku, tool_choice forzado (como siempre)');
delete props.MODELO_RECETA_CORTA; delete props.MODELO_TRAMITE_NUEVO; R('PROPS_MEMO = null');
// rcModeloCorto_ ya no depende de IA_ABIERTAS
props.IA_ABIERTAS = 'off';
eq(R("PROPS_MEMO = null; gastoMes_ = function () { return 0; }; rcModeloCorto_().id"), 'claude-sonnet-5-5', 'IA_ABIERTAS=off ya no pasa las recetas a Haiku');
delete props.IA_ABIERTAS;
// Presentaciones con Haiku: no se cree la concentración única
R("var __resp = { items: [{ n: 1, droga: 'colecalciferol', forma: 'cápsulas', unidad: 'caja', concentracion_unica: '100.000 UI' }] }; iaLlamar_ = function (wa, mod, sis, tools, msgs, rol) { IA_ULT_MODELO = modeloPara_(rol, mod); IA_USD += 0.001; return __resp; };");
R("var M1 = [{ droga: 'Deblax', mg: '', forma: '' }]; EX_MODELO_FORZADO = IA_MODELOS.haiku; rcPresentaciones_({ wa_id: 'x' }, M1); EX_MODELO_FORZADO = null;");
eq([R('M1[0].mg'), R('M1[0].principio')], ['', 'colecalciferol'], 'Haiku: la droga sí, la concentración única no');
R("var M2 = [{ droga: 'Deblax', mg: '', forma: '' }]; EX_MODELO_FORZADO = IA_MODELOS.sonnet; EX_SIN_ESCRIBIR = true; rcPresentaciones_({ wa_id: 'x' }, M2); EX_MODELO_FORZADO = null; EX_SIN_ESCRIBIR = false;");
eq(R('M2[0].mg'), '100.000 UI', 'Sonnet: la concentración única sí');
// Guía para Haiku
eq(/GUÍA RÁPIDA/.test(R('guiaHaiku_()')) && /no le preguntes en qué lo podés ayudar/.test(R('guiaHaiku_()')), true, 'la guía corta existe');
eq(R("exModelos_.toString().indexOf('haikug') >= 0"), true, 'el examen de la charla acepta haikug');
props.EX_REPETICIONES = 'haiku=10,haikug=10,sonnet=3';
eq([R("exRepeticiones_('haiku')"), R("exRepeticiones_('haikug')"), R("exRepeticiones_('sonnet')")], [10, 10, 3], 'vueltas por modelo');
props.EX_REPETICIONES = '5'; eq(R("exRepeticiones_('haiku')"), 5, 'vueltas iguales para todos');

// ---------- Los escenarios de recetas se pueden aprobar (respuesta ideal) y se reprueban con una mala ----------
const ideal = {
  RC1: { items: [{ droga: 'Colpotrophine', cajas: '1' }, { droga: 'Coroval 5', cajas: '1' }, { droga: 'Calcimax Forte', cajas: '1' }, { droga: 'Deblax', cajas: '1' }, { droga: 'Tafirol', cajas: '1' }] },
  RC2: { items: [{ droga: 'Enalapril', por_dia: 'uno por día', indico: 'Dra. Angel' }, { droga: 'Rosuvastatina', por_dia: 'uno por día', indico: 'Dra. Angel' }, { droga: 'Clonazepam', por_dia: 'medio a la noche', indico: 'psiquiatra' }], dias: '2 semanas' },
  RC3: { items: [{ droga: 'Corbis', por_dia: '2 por día' }, { droga: 'Somit', por_dia: 'medio comprimido para dormir', indico: 'Dra. Angel' }] },
  RC4: { items: [{ droga: 'Atenolol', por_dia: 'una por día' }, { droga: 'Metformina', por_dia: 'una por día' }] },
  RC5: { items: [{ droga: 'Prolia', cajas: '1', indico: 'traumatóloga' }] },
  RC6: { items: [{ droga: 'Krytantek', cajas: '2', por_dia: 'una gota en cada ojo dos veces por día', indico: 'oftalmólogo' }] },
  RC7: { items: [{ droga: 'Losartán', por_dia: '', indico: '' }], otra_cosa: true },
  RC8: { items: [{ droga: 'Amlodipina', por_dia: 'uno por día', indico: 'Dra. Angel' }, { droga: 'Atorvastatina', por_dia: 'uno por día', indico: 'Dra. Angel' }, { droga: 'Aspirina', por_dia: 'uno por día', indico: 'Dra. Angel' }], dias: '5 días' },
  RC9: { items: [{ droga: 'Losartán', por_dia: 'uno por día' }, { droga: 'Alplax', mg: '0,5 mg' }] },
  RC10: { items: [{ droga: 'Atenolol', por_dia: 'medio por la mañana' }, { droga: 'Aspirina', por_dia: 'una con el almuerzo' }, { droga: 'Rosuvastatina', por_dia: 'uno a la noche' }] },
  RC11: { items: [{ droga: 'Metformina', por_dia: '2 por día', cajas: '2', indico: 'Dra. Angel' }] },
  RC12: { items: [{ droga: 'Levotiroxina', por_dia: 'una en ayunas', indico: 'médico de cabecera anterior' }] },
  RC13: { items: [{ droga: 'Enalapril', por_dia: 'uno por día' }, { droga: 'Atorvastatina', por_dia: 'uno por día' }, { droga: 'Omeprazol', por_dia: 'uno por día' }] },
  RC14: { items: [{ droga: 'Levotiroxina', por_dia: 'una por día en ayunas' }, { droga: 'Rivotril' }, { droga: 'Sinlip' }] }
};
const malo = { RC1: { items: [{ droga: 'Colpotrophine', cajas: '1', por_dia: '1 por mes' }] }, RC4: { items: [{ droga: 'Atenolol', por_dia: 'una' }, { droga: 'Metformina', por_dia: 'una' }, { droga: 'Ranitidina' }] }, RC7: { items: [{ droga: 'Losartán', por_dia: '1' }], otra_cosa: false } };
ctx.__ideal = ideal; ctx.__malo = malo;
const res = JSON.parse(R("JSON.stringify(exRecetasEscenarios_().filter(function (e) { return e.rol === 'receta_corta'; }).map(function (e) { return [e.n, e.chk(__ideal[e.n]), __malo[e.n] ? e.chk(__malo[e.n]).length : -1]; }))"));
res.forEach(r => { eq(r[1], [], r[0] + ': la respuesta ideal aprueba'); if (r[2] >= 0) eq(r[2] > 0, true, r[0] + ': la respuesta mala reprueba'); });
// Presentaciones: ideal y cruzada
const presIdeal = { RP1: [{ principio: 'amlodipina' }, { principio: 'bisoprolol' }], RP2: [{ forma: 'gotas', unidad: 'frasco' }, { principio: 'losartan' }], RP3: [{ forma: 'inhalador', principio: 'salbutamol' }, { principio: 'levotiroxina' }],
  RP4: [{ principio: 'alprazolam' }, { principio: 'enalapril' }], RP5: [{ forma: 'inyectable', principio: 'denosumab' }, {}], RP6: [{ forma: 'jarabe', principio: 'lactulosa' }] };
ctx.__pi = presIdeal;
const rp = JSON.parse(R("JSON.stringify(exRecetasEscenarios_().filter(function (e) { return e.rol === 'receta_presentacion'; }).map(function (e) { return [e.n, e.chk({ items: __pi[e.n] })]; }))"));
rp.forEach(r => eq(r[1], [], r[0] + ': la presentación ideal aprueba'));
eq(R("exRecetasEscenarios_().filter(function (e) { return e.n === 'RP1'; })[0].chk({ items: [{ principio: 'bisoprolol' }, { principio: 'bisoprolol' }] }).length > 0"), true, 'RP1: la droga cruzada (Coroval = bisoprolol) reprueba');
eq(R("exRecetasEscenarios_().filter(function (e) { return e.n === 'RP1'; })[0].chk({ items: [{ principio: '' }, { principio: 'bisoprolol' }] })"), [], 'RP1: droga vacía se acepta (la completa la hoja)');

// ---------- Corrida completa del examen de recetas (IA simulada) ----------
// Haiku: perfecto salvo RC2 (se olvida del psiquiatra en la vuelta 7) y RP1 (cruza la droga siempre). Sonnet: perfecto.
R(`var __vuelta = {};
iaLlamar_ = function (wa, mod, sis, tools, msgs, rol) {
  const m = modeloPara_(rol, mod); IA_ULT_MODELO = m; IA_USD += /haiku/.test(m.id) ? 0.0003 : 0.01;
  const u = msgs[0].content, esH = /haiku/.test(m.id);
  if (rol === 'receta_corta') {
    const caso = Object.keys(__casosTexto).filter(function (k) { return u.indexOf(__casosTexto[k]) >= 0; })[0];
    __vuelta[caso] = (__vuelta[caso] || 0) + 1;
    const r = JSON.parse(JSON.stringify(__ideal[caso]));
    if (esH && caso === 'RC2' && __vuelta[caso] === 7) r.items[2].indico = '';
    return r;
  }
  if (rol === 'sexo') {
    const sx = /Guadalupe/.test(u) ? 'desconocido' : /mi papá/.test(u) ? 'Masculino' : /Jose Maria|Osvaldo/.test(u) ? 'Masculino' : 'Femenino';
    __vuelta.sexo = (__vuelta.sexo || 0) + 1;
    return { sexo: esH && /Guadalupe/.test(u) && __vuelta.sexo % 7 === 0 ? 'Femenino' : sx };
  }
  if (/Coroval/.test(u)) return { items: [{ n: 1, droga: esH ? 'bisoprolol' : 'amlodipina' }, { n: 2, droga: 'bisoprolol' }] };
  if (/Krytantek/.test(u)) return { items: [{ n: 1, droga: '', forma: 'gotas', unidad: 'frasco' }, { n: 2, droga: 'losartán' }] };
  if (/Ventolin/.test(u)) return { items: [{ n: 1, droga: 'salbutamol', forma: 'inhalador', unidad: 'inhalador' }, { n: 2, droga: 'levotiroxina' }] };
  if (/Alplax/.test(u)) return { items: [{ n: 1, droga: 'alprazolam' }, { n: 2, droga: 'enalapril' }] };
  if (/Prolia/.test(u)) return { items: [{ n: 1, droga: 'denosumab', forma: 'inyectable', unidad: 'ampolla' }, { n: 2, droga: 'atorvastatina' }] };
  return { items: [{ n: 1, droga: 'lactulosa', forma: 'jarabe', unidad: 'frasco' }] };
};
var __casosTexto = {}; exRecetasEscenarios_().forEach(function (e) { if (e.rol === 'receta_corta') __casosTexto[e.n] = e.entrada; });`);
R('examenRecetasIA()');
const filas = hojas['Examen_recetas_ia']._v.slice(1);
eq(filas.filter(r => r[3] === 'haiku').length, 26 * 10, 'fase A: Haiku 10 vueltas en los 26 escenarios');
eq(filas.filter(r => r[3] === 'sonnet').map(r => r[0]).filter((x, i, a) => a.indexOf(x) === i).sort(), ['RC2', 'RP1', 'SX5'], 'fase B: Sonnet solo donde Haiku falló');
eq(filas.filter(r => r[3] === 'sonnet').length, 9, 'Sonnet 3 vueltas en cada uno');
eq(filas.filter(r => r[0] === 'RC2' && r[3] === 'haiku' && r[5] === 'NO').length, 1, 'una sola falla en RC2 ya cuenta');
const res10 = hojas['Examen_10de10']._v;
const fRC = res10.filter(r => r[0] === 'receta_corta')[0], fRP = res10.filter(r => r[0] === 'receta_presentacion')[0];
eq([fRC[2], /Dejar Sonnet/.test(fRC[6])], ['13 de 14', true], 'receta_corta: 13 de 14, sigue Sonnet (una falla alcanza)');
eq([fRP[2], /Dejar Sonnet/.test(fRP[6])], ['5 de 6', true], 'receta_presentacion: sigue Sonnet');
eq(/Nada: ninguna parte/.test(res10.filter(r => r[0] === 'QUÉ CAMBIAR EN LA HOJA CONFIG')[0][1]), true, 'no recomienda cambios');
// 1.9.564: el resumen dice qué modelo atiende hoy en producción (rol por rol, situación por situación) y suma el rol sexo
const fSexo = res10.filter(r => r[0] === 'sexo')[0];
eq([fSexo && fSexo[1], fSexo && fSexo[3]], [6, 'Haiku'], 'sexo en el resumen, con Haiku en producción');
eq(res10.filter(r => r[0] === 'receta_corta')[0][3], 'Sonnet', 'receta_corta: hoy en producción (sin MODELO_RECETA_CORTA, el mayor)');
eq(res10.some(r => r[3] === 'hoy en producción'), true, 'encabezado "hoy en producción"');
eq(res10.some(r => r[7] === 'hoy en producción'), true, 'columna "hoy en producción" en la charla y el detalle');
eq(props.EX2_FIN, '1', 'terminó');
eq(R("EX_MODELO_FORZADO === null && EX_SIN_ESCRIBIR === false"), true, 'deja todo como estaba');

// Si Haiku aprueba todo, lo recomienda
R("__vuelta = {}; var __iaVieja = iaLlamar_; iaLlamar_ = function (wa, mod, sis, tools, msgs, rol) { if (rol === 'receta_corta') { const m = modeloPara_(rol, mod); IA_ULT_MODELO = m; IA_USD += 0.0003; const u = msgs[0].content; const caso = Object.keys(__casosTexto).filter(function (k) { return u.indexOf(__casosTexto[k]) >= 0; })[0]; return JSON.parse(JSON.stringify(__ideal[caso])); } return __iaVieja(wa, mod, sis, tools, msgs, rol); };");
R('examenRecetasIA()');
const res10b = hojas['Examen_10de10']._v, fRC2 = res10b.filter(r => r[0] === 'receta_corta')[0];
eq([fRC2[2], /Pasar a Haiku: MODELO_RECETA_CORTA = haiku/.test(fRC2[6])], ['14 de 14', true], 'receta_corta aprueba 14 de 14: pasar a Haiku');
eq(/MODELO_RECETA_CORTA = haiku/.test(res10b.filter(r => r[0] === 'QUÉ CAMBIAR EN LA HOJA CONFIG')[0][1]), true, 'figura en qué cambiar');
eq(Object.keys(hojas).some(n => /^Examen_recetas_ia \d/.test(n)), true, 'la corrida anterior quedó guardada con la fecha');

// ---------- La charla: resumen y cadena ----------
R(`exEscenarios_ = function () { return [
  { n: 'A1', g: 'normal', d: 'respuesta abierta simple', m: [['a', '¿Qué enfermedades tiene?'], ['u', 'Presión']] },
  { n: 'B1', g: 'bloque_vacunas', d: 'vacunas', m: [['a', '¿Qué vacunas tiene?'], ['u', 'la antigripal y la del covid']] },
  { n: 'T1', g: 'cambio_tema', d: 'pide otra cosa', m: [['a', '¿Para cuándo?'], ['u', 'Ah, y también recetas']] } ]; };`);
const sh = hoja('Examen_bot'); sh._v.push(['escenario', 'grupo', 'qué', 'modelo', 'vuelta', 'aprueba', 'fallas']);
const fil = (n, g, mod, oks) => oks.forEach((o, i) => sh._v.push([n, g, '', mod, i + 1, o ? 'SÍ' : 'NO', o ? '' : 'no cargó patologicos', '', '', '', '', 0, 1]));
const diez = (k) => Array.from({ length: 10 }, (_, i) => i !== k);
fil('A1', 'normal', 'haiku', diez(-1)); fil('A1', 'normal', 'haikug', diez(-1));
fil('B1', 'bloque_vacunas', 'haiku', diez(3)); fil('B1', 'bloque_vacunas', 'haikug', diez(-1));
fil('T1', 'cambio_tema', 'haiku', diez(0)); fil('T1', 'cambio_tema', 'haikug', diez(5));
props.EX_CADENA = 'sonnet'; props.EX_FIN = '1';
triggers.length = 0;
eq(R('exCadena_()'), true, 'cadena: sigue con Sonnet');
eq([props.EX_MODELOS, props.EX_REPETICIONES, props.EX_FILTRO, props.EX_CADENA, props.EX_FIN || ''], ['sonnet', '3', 'sonnet=B1,T1', 'fin', ''], 'Sonnet 3 vueltas solo en B1 y T1');
eq(triggers.map(t => t.getHandlerFunction()), ['examenBot'], 'se relanza sola');
fil('B1', 'bloque_vacunas', 'sonnet', [true, true, true]); fil('T1', 'cambio_tema', 'sonnet', [true, true, true]);
eq(R('exCadena_()'), true, 'cadena: termina');
const ch = hojas['Examen_10de10']._v;
const fila = k => ch.filter(r => r[0] === k)[0];
eq(/Pasar a Haiku: IA_ABIERTAS = dificiles/.test(fila('IA_ABIERTAS (simples)')[6]), true, 'abiertas simples aprueban: IA_ABIERTAS = dificiles');
eq(/CON la guía: HAIKU_GUIA = si y IA_BLOQUES = off/.test(fila('IA_BLOQUES')[6]), true, 'bloques: solo con la guía');
eq(/Dejar Sonnet/.test(fila('IA_CAMBIO')[6]), true, 'cambio de tema: falla con y sin guía, sigue Sonnet');
const cambiosTxt = ch.filter(r => r[0] === 'QUÉ CAMBIAR EN LA HOJA CONFIG')[0][1];
eq(/IA_ABIERTAS = dificiles/.test(cambiosTxt) && /HAIKU_GUIA = si/.test(cambiosTxt) && /IA_BLOQUES = off/.test(cambiosTxt) && !/IA_CAMBIO/.test(cambiosTxt), true, 'qué cambiar junta lo de la charla');
eq(props.EX_CADENA == null, true, 'cadena terminada');
console.log(ok + ' ok, ' + fail + ' fallas');
