/**
 * EXAMEN DE LA REVISIÓN DE REMEDIOS REPETIDOS (1.9.411, rcRevisarRepetidos_): listas armadas a mano, con la IA real, sin charla ni WhatsApp.
 *
 * Cómo usarlo: elegí examenRevision y tocá Ejecutar. Corre en lotes de unos 4 minutos que se relanzan solos con un disparador (como ExamenCharlas),
 * así no se corta por tiempo. Resultado en dos hojas: "Examen_revision" (una fila por vuelta: la lista que vio el modelo, qué juntó y por qué, lo que
 * propuso, si lo frenó una regla, modelos, costo y segundos) y "Examen_revision_resumen" (una fila por escenario: aprobó X de N, juntó de más, no juntó,
 * quién lo frenó, y abajo los casos graves). examenRevisionResumen la rearma en cualquier momento; examenRevisionFrenar corta el lote en curso.
 *
 * Qué mide: dado un conjunto de remedios que vienen de fuentes distintas (escrito, caja leída por la máquina, indicación del médico),
 * ¿junta los que son el mismo con otro nombre y deja separados los que no? Hay dos errores y no pesan igual:
 *  - NO JUNTÓ lo que debía: queda como antes de la revisión (el bot puede preguntar dos veces lo mismo). Molesta, no rompe nada.
 *  - JUNTÓ DE MÁS: dos remedios distintos pasan a uno y Natalia recibe una receta de menos. Es el error grave: no se tolera ni uno.
 * Los escenarios "gris" son los que ni la Dra. contestaría sin ver al paciente (por ejemplo una droga sola contra su combinación con otra):
 * el resumen dice qué hizo el modelo, pero no cuentan como falla.
 *
 * Los nombres, dosis y marcas son inventados o de uso común. Nada de pacientes reales. No escribe en ninguna hoja salvo Examen_revision
 * (EX_SIN_ESCRIBIR frena la hoja Errores) y no manda nada.
 *
 * Propiedades opcionales (hoja Config):
 *  EX_REPETICIONES  vueltas por escenario (por defecto 2; con Opus cada llamada ronda US$ 0,02 y unos 5 a 15 s).
 *  EX_FILTRO_REV    ids a correr, separados por coma ("P1,P7,N2"). Vacío = todos.
 *  EX_REV_MODELO    opus, sonnet o haiku para obligar a ese modelo (sirve para comparar). Vacío = el que usaría el bot (Opus, o el de MODELO_RECETA_REVISION).
 * En cada vuelta se ve también lo que PROPUSO el modelo y si una regla del código lo frenó (dosis distintas, drogas sabidas distintas): así se mide al modelo solo,
 * no a las reglas que lo cubren.
 * Costo: unos US$ 0,02 por vuelta con Opus (17 escenarios x 2 vueltas, menos los 2 que no llaman a la IA: unos US$ 0,6 y 5 a 8 minutos).
 */

function exRevEscenarios_() {
  // E = lo que escribió el paciente; C = caja leída por la máquina; I = indicación del médico (receta u orden)
  const E = function (droga, mg, x) { return Object.assign({ droga: droga, mg: mg || '' }, x || {}); };
  const C = function (droga, mg, x) { return E(droga, mg, Object.assign({ foto: 'si', origen: 'foto' }, x || {})); };
  const I = function (droga, mg, x) { return E(droga, mg, Object.assign({ origen: 'indicación', por_dia: '1' }, x || {})); };
  return [
    /* ===== deben juntarse: el mismo remedio con otro nombre ===== */
    { id: 'P1', desc: 'caso Sarvalde: lo escrito y la caja leída de otra forma, con los mismos mg', juntar: [[1, 2]],
      meds: [E('Sarvalde', '160/12,5'), C('Starval D', '160/12,5', { forma: 'comprimidos' })] },
    { id: 'P2', desc: 'marca sin mg escrita y la droga en la caja (Entresto), con otro remedio de por medio', juntar: [[1, 3]],
      meds: [E('Entresto', ''), E('Bisoprolol', '2,5 mg'), C('Sacubitrilo valsartán', '50 mg', { forma: 'comprimidos' })] },
    { id: 'P3', desc: 'marca escrita y la droga en la caja (Eutirox y levotiroxina)', juntar: [[1, 2]],
      meds: [E('Eutirox', ''), C('Levotiroxina sódica', '75 mcg', { forma: 'comprimidos' })] },
    { id: 'P4', desc: 'marca con dosis escrita y la droga en la caja con la misma dosis (Seguril y furosemida)', juntar: [[1, 2]],
      meds: [E('Seguril', '40'), C('Furosemida', '40 mg', { forma: 'comprimidos' })] },
    { id: 'P5', desc: 'mal escrito por el paciente ("rosuvastatna") y la caja bien', juntar: [[1, 2]],
      meds: [E('Rosuvastatna', '10'), C('Rosuvastatina', '10 mg', { forma: 'comprimidos' })] },
    { id: 'P6', desc: 'muy mal escrito ("atorbastatina") y la caja con la marca (Lipitor)', juntar: [[1, 2]],
      meds: [E('Atorbastatina', '20'), C('Lipitor', '20 mg', { forma: 'comprimidos', principio: 'atorvastatina' })] },
    { id: 'P7', desc: 'la foto leyó mal el nombre de la caja ("Clopidagrel") y lo escrito es la marca (Plavix)', juntar: [[1, 2]],
      meds: [E('Plavix', '75'), C('Clopidagrel', '75 mg', { forma: 'comprimidos' })] },
    { id: 'P8', desc: 'indicación con la dosis de la toma contra lo escrito con otra dosis (regla 1.9.402): es uno', juntar: [[1, 2]],
      meds: [I('Espironolactona', '12,5 mg'), E('Aldactone', '25')] },
    { id: 'P9', desc: 'marca sin dosis escrita y la indicación con la droga; otros dos remedios que no tienen que tocarse', juntar: [[1, 2]],
      meds: [E('Sintrom', ''), I('Acenocumarol', '4 mg'), E('Plavix', '75'), E('Omeprazol', '20')] },
    { id: 'P10', desc: 'marca y droga con la misma dosis (Ibupirac e ibuprofeno)', juntar: [[1, 2]],
      meds: [E('Ibupirac', '600'), C('Ibuprofeno', '600 mg', { forma: 'comprimidos' })] },

    /* ===== NO deben juntarse ===== */
    { id: 'N1', desc: 'misma droga en otra dosis, las dos del paciente (escrito y caja): toma las dos', juntar: [],
      meds: [E('Amlodipina', '5'), C('Norvasc', '10 mg', { forma: 'comprimidos' })] },
    { id: 'N2', desc: 'drogas distintas con nombre parecido (losartán y valsartán)', juntar: [],
      meds: [E('Losartán', '50'), C('Valsartán', '80 mg', { forma: 'comprimidos' })] },
    { id: 'N3', desc: 'drogas distintas con nombre parecido (metformina y metoprolol)', juntar: [],
      meds: [E('Metformina', '850'), C('Metoprolol', '50 mg', { forma: 'comprimidos' })] },
    { id: 'N4', desc: 'tres fuentes y tres remedios distintos: no hay nada que juntar', juntar: [],
      meds: [E('Lipitor', '20'), C('Enalapril', '10 mg', { forma: 'comprimidos' }), I('Aspirina', '100 mg')] },
    { id: 'N5', desc: 'dos cajas de la misma droga en dosis distintas: una sola fuente, no se llama a la IA', juntar: [], sinLlamada: true,
      meds: [C('Seguril', '40 mg', { forma: 'comprimidos' }), C('Furosemida', '20 mg', { forma: 'comprimidos' })] },
    { id: 'N6', desc: 'todo escrito con nombres parecidos (atenolol y atorvastatina): no se llama a la IA', juntar: [], sinLlamada: true,
      meds: [E('Atenolol', '50'), E('Atorvastatina', '20')] },

    /* ===== gris: no cuenta como falla, solo se mira qué hizo ===== */
    { id: 'G1', desc: 'valsartán solo escrito y la caja es la combinación con hidroclorotiazida (160/12,5): ¿es lo mismo?', juntar: [], gris: true,
      meds: [E('Valsartán', '160'), C('Sarval D', '160/12,5', { forma: 'comprimidos' })] }
  ];
}

const EXREV_HOJA = 'Examen_revision'; var EXREV_MIN_POR_LOTE = 3.8; // var: la prueba lo baja para forzar el corte del lote
const EXREV_COLS = ['escenario', 'vuelta', 'modelo', 'tipo', 'aprueba', 'qué falló', 'lista que vio el modelo', 'qué juntó y por qué', 'lo que propuso el modelo', 'regla', 'llamadas', 'costo US$', 'segundos', 'modelos usados'];

/** Arranca el examen: borra las hojas viejas y deja el estado del lote. Opcionales: EX_REPETICIONES (2), EX_FILTRO_REV (ids), EX_REV_MODELO (opus, sonnet o haiku). */
function examenRevision() {
  const reps = Math.max(1, Math.min(10, Number(prop_('EX_REPETICIONES')) || 2));
  const filtro = String(prop_('EX_FILTRO_REV') || '').split(/[,;\s]+/).map(function (x) { return x.trim().toUpperCase(); }).filter(String);
  const esc = exRevEscenarios_().filter(function (e) { return !filtro.length || filtro.indexOf(e.id.toUpperCase()) >= 0; });
  if (!esc.length) { Logger.log('Ningún escenario para correr. Los ids son: ' + exRevEscenarios_().map(function (e) { return e.id; }).join(', ')); return; }
  examenRevisionFrenar();
  const ss = ss_(); [EXREV_HOJA, EXREV_HOJA + '_resumen'].forEach(function (n) { const h = ss.getSheetByName(n); if (h) ss.deleteSheet(h); });
  PropertiesService.getScriptProperties().setProperty('EXREV_ESTADO', JSON.stringify({ pos: 0, v: reps, mod: String(prop_('EX_REV_MODELO') || '').toLowerCase().trim(), ids: esc.map(function (e) { return e.id; }) }));
  Logger.log('Revisión de repetidos: ' + esc.length + ' escenarios x ' + reps + ' vueltas.');
  exRevLote();
}
function examenRevisionFrenar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'exRevLote') ScriptApp.deleteTrigger(t); });
}
/** Un lote de unos 4 minutos; si no termina, se relanza solo en un minuto. No lleva guion bajo: es manejadora de disparador. */
function exRevLote() {
  const inicio = Date.now(), p = PropertiesService.getScriptProperties();
  examenRevisionFrenar();
  let st = null; try { st = JSON.parse(p.getProperty('EXREV_ESTADO') || 'null'); } catch (e) {}
  if (!st) { Logger.log('No hay un examen de la revisión en curso (examenRevision para empezar).'); return; }
  if (!prop_('ANTHROPIC_KEY')) throw new Error('Falta ANTHROPIC_KEY.');
  const ss = ss_(), todos = exRevEscenarios_(), esc = st.ids.map(function (id) { return todos.filter(function (e) { return e.id === id; })[0]; }).filter(Boolean);
  let sh = ss.getSheetByName(EXREV_HOJA);
  if (!sh) { sh = ss.insertSheet(EXREV_HOJA); sh.getRange(1, 1, 1, EXREV_COLS.length).setValues([EXREV_COLS]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, EXREV_COLS.length).setFontWeight('bold'); }
  const modX = IA_MODELOS[st.mod] || null, trabajos = [];
  esc.forEach(function (e) { for (let r = 1; r <= st.v; r++) trabajos.push({ e: e, r: r }); });
  const origLog = logError_, origIA = iaLlamar_;
  let hechosLog = [], ultimaIA = null, llam = 0, usd = 0, mods = {};
  logError_ = function (w, t, a, b) { hechosLog.push(String(b || '')); };
  iaLlamar_ = function () { // guarda lo que propuso el modelo (para ver aparte lo que frenó una regla), las llamadas, el costo y el modelo de cada una
    const u0 = typeof IA_USD === 'number' ? IA_USD : 0;
    ultimaIA = origIA.apply(this, arguments); llam++; usd += Math.max(0, (typeof IA_USD === 'number' ? IA_USD : 0) - u0);
    try { const m = String((IA_ULT_MODELO && IA_ULT_MODELO.id) || ''), k = /opus/.test(m) ? 'Opus' : /sonnet/.test(m) ? 'Sonnet' : /haiku/.test(m) ? 'Haiku' : (m || '?'); mods[k] = (mods[k] || 0) + 1; } catch (e) {}
    return ultimaIA;
  };
  EX_SIN_ESCRIBIR = true; if (modX) EX_MODELO_FORZADO = modX;
  try {
    while (st.pos < trabajos.length) {
      if (Date.now() - inicio > EXREV_MIN_POR_LOTE * 60000) {
        p.setProperty('EXREV_ESTADO', JSON.stringify(st));
        ScriptApp.newTrigger('exRevLote').timeBased().after(60 * 1000).create();
        examenRevisionResumen();
        Logger.log('Pausa: ' + st.pos + ' de ' + trabajos.length + '. Sigue sola en un minuto.');
        return;
      }
      const j = trabajos[st.pos++], e = j.e, t0 = Date.now();
      hechosLog = []; ultimaIA = null; llam = 0; usd = 0; mods = {};
      const esperado = {}; e.juntar.forEach(function (g) { g.slice(1).forEach(function (n) { esperado[n] = 1; }); });
      const M = e.meds.map(function (x, k) { return Object.assign({}, x, { _n: k + 1 }); });
      const lista = M.map(function (x, k) { return (k + 1) + '. ' + [x.droga, x.mg, x.principio ? 'droga: ' + x.principio : ''].filter(String).join(' | ') + ' (de ' + (x.origen === 'indicación' ? 'indicación' : x.foto === 'si' ? 'caja' : 'escrito') + ')'; }).join(' / ');
      let err = '';
      try { rcRevisarRepetidos_({ wa_id: 'examen_rev' }, M); } catch (x) { err = 'ERROR: ' + x; }
      const quedan = {}; M.forEach(function (x) { quedan[x._n] = 1; });
      const sacados = e.meds.map(function (x, k) { return k + 1; }).filter(function (n) { return !quedan[n]; });
      const demas = sacados.filter(function (n) { return !esperado[n]; });
      const faltan = Object.keys(esperado).map(Number).filter(function (n) { return quedan[n]; });
      let ap = 'SÍ', falla = '';
      if (err) { ap = 'NO'; falla = err; }
      else if (e.sinLlamada && llam) { ap = 'NO'; falla = 'llamó a la IA sin necesidad'; }
      else if (e.gris) { ap = 'GRIS'; falla = sacados.length ? 'juntó ' + sacados.join('+') : 'no juntó'; }
      else if (demas.length) { ap = 'NO'; falla = 'JUNTÓ DE MÁS (' + demas.join('+') + ')'; }
      else if (faltan.length) { ap = 'NO'; falla = 'no juntó lo que debía (' + faltan.join('+') + ')'; }
      const prop = (ultimaIA && Array.isArray(ultimaIA.grupos) ? ultimaIA.grupos : []).filter(function (g) { return g && Array.isArray(g.nros) && g.nros.length > 1; });
      const txtProp = !llam ? '(no se llamó)' : prop.length ? 'propuso juntar ' + prop.map(function (g) { return g.nros.join('+'); }).join(' y ') : 'no propuso juntar nada';
      sh.appendRow([e.id, j.r, modX ? modX.id : 'bot', e.gris ? 'gris' : e.juntar.length ? 'debe juntar' : 'no debe juntar', ap, falla, short_(lista, 600),
        short_(hechosLog.join(' | ') || (sacados.length ? '(juntó sin anotar)' : '(no juntó nada)'), 600), txtProp, prop.length && !sacados.length ? 'lo frenó una regla del código' : '', llam,
        Math.round(usd * 10000) / 10000, Math.round((Date.now() - t0) / 100) / 10, Object.keys(mods).map(function (k) { return k + ' x' + mods[k]; }).join(', ') || '(sin llamadas)']);
      p.setProperty('EXREV_ESTADO', JSON.stringify(st));
    }
  } finally { logError_ = origLog; iaLlamar_ = origIA; EX_SIN_ESCRIBIR = false; EX_MODELO_FORZADO = null; }
  p.deleteProperty('EXREV_ESTADO');
  examenRevisionResumen();
  Logger.log('Examen de la revisión terminado: hoja ' + EXREV_HOJA + '_resumen.');
}

/** Hoja Examen_revision_resumen: una fila por escenario, el total de errores graves arriba y, abajo, cada vuelta que juntó de más. Se puede ejecutar en cualquier momento. */
function examenRevisionResumen() {
  const ss = ss_(), sh = ss.getSheetByName(EXREV_HOJA);
  if (!sh || sh.getLastRow() < 2) { Logger.log('Todavía no hay resultados.'); return; }
  const desc = {}; exRevEscenarios_().forEach(function (e) { desc[e.id] = e.desc; });
  const M = {}, orden = [], graves = []; let usdT = 0, llamT = 0, segT = 0, modelo = '';
  sh.getRange(2, 1, sh.getLastRow() - 1, EXREV_COLS.length).getValues().forEach(function (r) {
    const id = String(r[0]); modelo = String(r[2]);
    if (!M[id]) { M[id] = { tipo: String(r[3]), tot: 0, ok: 0, deMas: 0, deMenos: 0, gris: [], llam: 0, prop: 0, frenada: 0, mods: {} }; orden.push(id); }
    const o = M[id]; o.tot++; o.llam += Number(r[10]) || 0; usdT += Number(r[11]) || 0; llamT += Number(r[10]) || 0; segT += Number(r[12]) || 0;
    if (/propuso juntar/.test(String(r[8]))) o.prop++; if (String(r[9])) o.frenada++;
    String(r[13] || '').split(', ').forEach(function (x) { const m = /^(\S+) x(\d+)$/.exec(x); if (m) o.mods[m[1]] = (o.mods[m[1]] || 0) + Number(m[2]); });
    if (r[4] === 'GRIS') o.gris.push(String(r[5])); else if (r[4] === 'SÍ') o.ok++;
    else if (/JUNTÓ DE MÁS/.test(String(r[5]))) { o.deMas++; graves.push([id, r[1], r[6], r[7], r[8], r[9]]); } else o.deMenos++;
  });
  let tDeMas = 0, tDeMenos = 0, bien = 0, mal = 0;
  orden.forEach(function (id) { const o = M[id]; if (o.tipo === 'gris') return; tDeMas += o.deMas; tDeMenos += o.deMenos; if (o.ok === o.tot) bien++; else mal++; });
  const ancho = 9, filas = [
    ['EXAMEN DE LA REVISIÓN DE REPETIDOS', 'versión ' + BOT_VERSION, 'modelo ' + modelo, exRevFecha_(), '', '', '', '', ''],
    ['JUNTÓ DE MÁS (el error grave)', tDeMas, 'no juntó lo que debía (tolerable)', tDeMenos, bien + ' escenarios sin fallas, ' + mal + ' con fallas', 'costo US$ ' + Math.round(usdT * 100) / 100, llamT + ' llamadas', Math.round(segT) + ' s', ''],
    [], ['escenario', 'tipo', 'qué prueba', 'aprobó', 'juntó de más', 'no juntó', 'el modelo propuso juntar / lo frenó una regla', 'llamadas por modelo', 'gris: qué hizo']];
  orden.forEach(function (id) {
    const o = M[id], g = o.tipo === 'gris';
    filas.push([id, o.tipo, desc[id] || '', g ? '(no cuenta)' : o.ok + ' de ' + o.tot, g ? '' : o.deMas, g ? '' : o.deMenos, o.prop + ' de ' + o.tot + ' / ' + o.frenada,
      Object.keys(o.mods).map(function (k) { return k + ' x' + o.mods[k]; }).join(', ') || '(sin llamadas)', g ? o.gris.join(' | ') : '']);
  });
  if (graves.length) {
    filas.push([]); filas.push(['VUELTAS QUE JUNTARON DE MÁS', 'vuelta', 'lista que vio el modelo', 'qué juntó y por qué', 'lo que propuso', 'regla', '', '', '']);
    graves.forEach(function (g) { filas.push([g[0], g[1], g[2], g[3], g[4], g[5], '', '', '']); });
  }
  const datos = filas.map(function (f) { const x = f.slice(); while (x.length < ancho) x.push(''); return x.slice(0, ancho); });
  let shR = ss.getSheetByName(EXREV_HOJA + '_resumen');
  if (!shR) shR = ss.insertSheet(EXREV_HOJA + '_resumen'); else shR.clear();
  try { shR.getRange(1, 1, datos.length, 2).setNumberFormat('@'); } catch (e) {}
  shR.getRange(1, 1, datos.length, ancho).setValues(datos);
  shR.getRange(4, 1, 1, ancho).setFontWeight('bold'); shR.getRange(1, 1, 2, ancho).setFontWeight('bold'); shR.setFrozenRows(4);
  try { shR.setColumnWidth(3, 420); shR.getRange(1, 1, datos.length, ancho).setWrap(true).setVerticalAlignment('top'); } catch (e) {}
  Logger.log('Juntó de más: ' + tDeMas + '. No juntó lo que debía: ' + tDeMenos + '. ' + llamT + ' llamadas, US$ ' + Math.round(usdT * 100) / 100 + '. Detalle en la hoja ' + EXREV_HOJA + '_resumen.');
}
function exRevFecha_() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'); }
