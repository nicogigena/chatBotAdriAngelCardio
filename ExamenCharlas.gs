/**
 * EXAMEN DE CHARLAS ENTERAS (1.9.463): guiones de varios turnos que pasan por el bot completo (procesar_, onInbound_, iaDiferida_, pasoIA_, el camino de la
 * receta, la ficha y los cierres) con la IA real, sin WhatsApp. Es lo que no ve examenComoBot: esos llaman a la IA sola en un turno,
 * y las redes del código (pide_dato_cargado, listo_sin_marcar, otro_paciente_sin_marcar, peso_codigo, credencialRepetida_, modalidadVez_, rcRepetidosDijo_,
 * rcExclAnotar_, confusa_...) viven en pasoIA_, en la receta y en la ficha.
 *
 * Qué responde, por escenario y por vuelta:
 *  1. si el error real que se arregló (1.9.438 a 1.9.462) vuelve a pasar;
 *  2. QUIÉN lo resolvió: "IA sola" si no saltó ninguna red, o el nombre de la red (el registro que quedó en Errores);
 *  3. cuántos mensajes salientes llevó la charla (cada uno cuesta US$ 0,026).
 *
 * Cómo se corre (en Apps Script, elegir la función y Ejecutar):
 *  - examenCharlas: empieza de cero, 5 vueltas por escenario, con el modelo que elegiría el bot. Sigue solo en lotes de unos 4 minutos (se relanza con un disparador).
 *    Para correr solo algunos: EXAMEN_LISTA en Config (ids como "E1,E4"; vacío = todos). Vueltas: EXAMEN_VUELTAS (por defecto 5). Son las mismas propiedades
 *    de examenLista: no se suma ninguna (el tope es de 50). Con NUEVOS corre solo los de la 1.9.469 a la 1.9.539 (E22 en adelante); con VIEJOS, E1 a E21.
 *  - examenCharlasSonnet: vuelve a correr con Sonnet (3 vueltas) solo lo que falló con el modelo del bot.
 *  - examenCharlasFrenar: corta el lote que esté corriendo. examenCharlasResumen: arma el resumen con lo que haya.
 *  Resultado: hojas Examen_charlas (cada vuelta) y Examen_charlas_resumen (una fila por escenario, la columna "quién lo salvó" y, abajo, cuántas veces
 *  saltó cada red en total: es la base para decidir cuáles se pueden sacar).
 *
 * Nada real: todas las hojas de datos (Chats, Mensajes, Errores, IA, Fichas, Padron, Pacientes, Programados, Cola...) son copias en memoria que se tiran al terminar
 * cada charla; las hojas de configuración (Tramites, Reglas, Conocimiento, Textos, Respuestas, Config) se leen de verdad y no se escriben. Los envíos de WhatsApp,
 * los mails, las reacciones, las etiquetas y logError_ se interceptan y quedan anotados. EX_SIN_ESCRIBIR = true en todo el examen, salvo E19 (ver el escenario):
 * las funciones que avisan "mandó algo más" salen sin hacer nada con esa marca, y como acá no sale ni se escribe nada de verdad, E19 corre con la marca apagada.
 * El estado del lote vive en una sola propiedad (EX4_ESTADO) y se borra al terminar.
 *
 * Los guiones son una primera versión: los mensajes del paciente están escritos para provocar cada caso, pero no se probaron con la IA real. Si un escenario
 * falla por cómo está armado el guion y no por el bot, se corrige el guion (como pasó con los correctores de los otros exámenes).
 *
 * Escenarios: 67. E1 a E21 (con E4b y E4c, 1.9.438 a 1.9.462), E22 a E63 (1.9.469 a 1.9.539, casos reales del 9/12 al 18/12) y E64 y E65 (1.9.541, Examen.gs C1 y C2). Cada uno tiene su comentario con el caso
 * real, la versión que cubre y la red que se espera que salte. Tres clases: de código (la respuesta sale de una red sin IA: salen siempre igual), de IA (el guion
 * provoca el caso y se mira si lo resuelve la IA sola o una red) y largos (E22 y E23: la ficha entera con y sin presentación, con un paciente simulado que contesta
 * solo, paso "auto", con tope de 30 respuestas y 215 segundos, 2 vueltas y arrancan solo si queda tiempo en el lote).
 * Opciones de un escenario: props (propiedades que valen solo en esa charla, por ejemplo FICHA_PRESENTACION), libre (EX_SIN_ESCRIBIR apagada), largo, vueltas (tope) y
 * medida (un texto que va al resumen). Un paso puede ser un texto (u), una foto, un botón, antes (otra ejecución en el medio) o auto.
 * EXAMEN_LISTA acepta ids (E22,E30), NUEVOS (E22 en adelante) y VIEJOS (E1 a E21).
 *
 * Costo estimado (la IA real; los mensajes de WhatsApp no se mandan, el resumen dice cuánto costarían):
 *  - los 23 viejos, 5 vueltas: US$ 4 a 8 y 60 a 80 minutos de disparadores;
 *  - los 42 nuevos con 3 vueltas (EXAMEN_VUELTAS = 3, EXAMEN_LISTA = NUEVOS): unos US$ 2,5 y 40 minutos (8 escenarios no llaman a la IA: salen de una red); con 5 vueltas, US$ 4 y 55 minutos;
 *  - E22 y E23 son la mitad del costo de los nuevos: 2 vueltas cada uno, unos US$ 0,7 y US$ 0,5 en total, 13 minutos (200 segundos por charla).
 *  - todo junto con 5 vueltas pasa de los 90 minutos diarios de disparadores: correrlo en dos días, o los nuevos con 3 vueltas.
 * Una sola vuelta cuesta un quinto y sirve de prueba: EXAMEN_VUELTAS = 1.
 */
const EXCH_HOJA = 'Examen_charlas';
const EXCH_CABECERA = ['escenario', 'vuelta', 'modelo', 'aprueba', 'qué falló', 'mensajes', 'mensajes (texto)', 'registros', 'mails', 'estado final', 'quién lo salvó', 'costo US$', 'segundos', 'modelos usados (llamadas)', 'en producción (llamadas: el modelo que hubiera usado el bot)'];
const EXCH_MIN_POR_LOTE = 3.8;
const EXCH_REALES = /^(Tramites|Reglas|Conocimiento|Textos|Respuestas|Config)$/; // las demás hojas son copias en memoria
/** Registros (columna "tipo" de Errores) que son una red del código: si salta alguna, la charla no la resolvió la IA sola. */
const EXCH_REDES = {
  pide_dato_cargado: 'dato ya cargado', listo_sin_marcar: 'cierra sin listo', otro_paciente_sin_marcar: 'otra persona sin marcar', peso_codigo: 'peso y altura por código', indicado_codigo: 'quién lo indicó por código', tramite_sin_pedido: 'gracias sin abrir pedido', ya_dije_relee: '"ya le dije" relee',
  credencial_repetida: 'credencial repetida', modalidad_repetida: 'modalidad repetida', quien_escribe_codigo: 'quién escribe por código', estudio_con_orden: 'estudio con orden',
  disculpa_quitada: 'disculpa quitada', par_otra_persona: 'mismo beneficio otro parentesco', ficha_conflicto_resuelto: 'conflicto de ficha destrabado',
  receta_repetido: 'repetidos sin IA', receta_unido: 'remedio unido', receta_no_remedio: 'no es un remedio', receta_agregado_codigo: 'remedio agregado por código',
  receta_uno_a_uno: 'de a una pregunta', receta_incompleta: 'receta incompleta', receta_enviar_junto: 'enviar junto', frustracion_derivada: 'paciente confundida', algo_mas: 'mandó algo más',
  /* 1.9.469 a 1.9.539: lo que se sumó desde la primera versión del examen */
  ficha_presentacion: 'ficha: presentación pedida', aviso_ficha_presentacion: 'ficha: sin aviso doble', ficha_presentacion_leida: 'ficha: presentación leída (Opus)', aviso_ficha_doble: 'un solo aviso de ficha',
  instruccion_mantiene: 'la instrucción mantiene su trámite', instruccion_dato: 'dato del equipo en la instrucción', consulta_dra: 'consulta que decide la Dra.',
  receta_otro_en_confirma: 'otro remedio en la confirmación', receta_corregida_texto: 'corrección escrita sin preguntar', receta_saludo: 'saludo con la lista abierta', receta_revivida: 'receta vieja descartada', receta_para_mes: 'una por día para un mes',
  receta_ind_dicha: 'indicación contada con texto', receta_psico_corto: 'aviso del psicofármaco una vez', receta_primera_lista: 'primera receta sin remedios', receta_promesa_quitada: 'promesa de receta quitada', receta_mas_de_5: 'más de 5 sin atención',
  receta_sin_turno: 'tres meses sin turno', receta_forma_inferida: 'forma inyectable inferida', receta_solo_estos: 'solo los nombrados', receta_ant_no_ofrecida: 'lista anterior no ofrecida', receta_otra_no_la_misma: 'era para otra receta',
  receta_gracias_listo: '"gracias" es el Listo', receta_cortesia_confirma: '"gracias" no es un remedio', receta_lista_otra_cosa: 'lista con un insumo', receta_sin_pedido: 'receta que no pidió', ome_es_receta: 'OME por un remedio',
  turno_ya_hecho: 'el turno ya lo tuvo', turno_confirmar: 'confirmar el turno de hoy', turno_encolado_codigo: 'turno encolado por código', turno_de_otro: 'turno con otra entidad', disponibilidad_codigo: 'disponibilidad por código',
  estado_civil_codigo: 'estado civil por código', presencial_pregunta: 'presencial en pausa: pregunta', atendido_codigo: 'si se atendió por código', turno_por_atendido: 'turno puesto por código', pedido_de_cola: 'pedido de la cola arranca',
  ficha_postergada: 'ficha: la completo después', ficha_promesa_quitada: 'ficha: promesa quitada', ficha_ya_tiene: 'ficha: la Dra. ya tiene mi historia', fam_lo_unico: 'antecedentes: lo único que sé', sintomas_pedido: 'síntomas en el pedido', sintoma_anotado: 'síntoma anotado para la Dra.',
  motivo_codigo: 'motivo por código', par_inventado: 'parentesco inventado', pedido_previo: 'pedido dicho al confirmar el afiliado', afiliado_corregido: 'número corregido', capita_revisar: 'cápita a revisar', genero_corregido: 'nombre y trato corregidos',
  derivar_con_pregunta: 'derivó con una pregunta', empalme_quitado: 'una sola pregunta'
};


/* ===================== Hojas en memoria ===================== */

/** Una hoja de cálculo en memoria con lo que el bot usa de ella (getRange, appendRow, getLastRow, createTextFinder...). */
function exChHoja_(nombre, filas) {
  const F = filas || [];
  const cols = function () { return F.reduce(function (m, r) { return Math.max(m, r.length); }, 0); };
  const chain = function (o) { ['setNumberFormat', 'setFontWeight', 'setWrap', 'setBackground', 'setVerticalAlignment', 'setHorizontalAlignment', 'setFontColor', 'setNote', 'clearContent', 'clear'].forEach(function (k) { o[k] = function () { return o; }; }); return o; };
  const rng = function (r, c, nr, nc) {
    nr = nr || 1; nc = nc || 1;
    const o = chain({
      getValues: function () { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (F[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
      getValue: function () { return o.getValues()[0][0]; },
      setValues: function (v) { for (let i = 0; i < v.length; i++) { while (F.length < r + i) F.push([]); const row = F[r - 1 + i]; for (let j = 0; j < v[i].length; j++) { while (row.length < c - 1 + j) row.push(''); row[c - 1 + j] = v[i][j]; } } return o; },
      setValue: function (v) { return o.setValues([[v]]); },
      getRow: function () { return r; }, getColumn: function () { return c; }, getNumRows: function () { return nr; }, getNumColumns: function () { return nc; },
      createTextFinder: function (txt) {
        let entera = false; const f = { matchEntireCell: function (b) { entera = !!b; return f; }, matchCase: function () { return f; },
          findNext: function () { const vs = o.getValues(); for (let i = 0; i < vs.length; i++) for (let j = 0; j < vs[i].length; j++) { const x = String(vs[i][j]); if (entera ? x === String(txt) : x.indexOf(String(txt)) >= 0) return { getRow: function () { return r + i; }, getColumn: function () { return c + j; } }; } return null; } };
        return f;
      }
    });
    return o;
  };
  const sh = chain({
    getName: function () { return nombre; }, getSheetId: function () { return 0; },
    getLastRow: function () { return F.length; }, getLastColumn: function () { return cols(); }, getMaxRows: function () { return Math.max(F.length + 100, 1000); }, getMaxColumns: function () { return Math.max(cols(), 60); },
    getRange: function (a, b, c, d) { if (typeof a === 'string') return chain({ getValues: function () { return [[]]; }, getValue: function () { return ''; } }); return rng(a, b || 1, c, d); },
    getDataRange: function () { return rng(1, 1, Math.max(F.length, 1), Math.max(cols(), 1)); },
    appendRow: function (row) { F.push(row.slice()); return sh; }, deleteRow: function (n) { F.splice(n - 1, 1); return sh; }, deleteRows: function (n, k) { F.splice(n - 1, k || 1); return sh; },
    setFrozenRows: function () { return sh; }, autoResizeColumns: function () { return sh; }, insertColumnsAfter: function () { return sh; }, setColumnWidth: function () { return sh; }, hideSheet: function () { return sh; }, activate: function () { return sh; }
  });
  sh._filas = F;
  return sh;
}

var EXCH_MEM = {}, EXCH_ORIG = null, EXCH_CAP = null, EXCH_NONCE = 0, EXCH_PROPS = null;
function exChMem_(nombre) {
  if (!EXCH_MEM[nombre]) EXCH_MEM[nombre] = exChHoja_(nombre, nombre === 'Chats' ? [H_CHAT.slice()] : nombre === 'Mensajes' ? [H_MSG.slice()] : []);
  return EXCH_MEM[nombre];
}

/* ===================== Intercepción ===================== */

/** Cambia las funciones del bot que escriben o mandan algo por versiones que anotan en EXCH_CAP. exChRestaurar_ las devuelve. */
function exChInstalar_() {
  if (EXCH_ORIG) return;
  const O = EXCH_ORIG = { sheet_: sheet_, ss_: ss_, api_: api_, mail_: mail_, mailEnviar_: mailEnviar_, logError_: logError_, etiquetaBot_: etiquetaBot_, reaccionar_: reaccionar_, fichasIndice_: fichasIndice_,
    drenarCola_: drenarCola_, encolar_: encolar_, iaLlamar_: iaLlamar_, mailDestino_: mailDestino_, prop_: prop_, scriptLock_: scriptLock_ };
  let nWa = 0;
  const realSS = function () { return O.ss_(); };
  ss_ = function () {
    const real = realSS();
    return new Proxy(real, { get: function (t, k) {
      if (k === 'getSheetByName') return function (n) { return EXCH_REALES.test(String(n)) ? t.getSheetByName(n) : exChMem_(String(n)); };
      if (k === 'insertSheet') return function (n) { return exChMem_(String(n)); };
      const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
    } });
  };
  sheet_ = function (n) { return EXCH_REALES.test(String(n)) ? O.sheet_(n) : exChMem_(String(n)); };
  api_ = function (p) {
    const cap = EXCH_CAP; if (!cap) return { ok: true, id: 'x' };
    let t = String(p.type || ''), x = '';
    try {
      if (t === 'text') x = p.text.body;
      else if (t === 'interactive') { const i = p.interactive || {}, bs = (i.action && i.action.buttons) || [], fs = [].concat.apply([], ((i.action && i.action.sections) || []).map(function (s) { return s.rows || []; })); x = String((i.body || {}).text || '') + ' [' + bs.map(function (b) { return b.reply.title; }).concat(fs.map(function (f) { return f.title; })).join(' | ') + ']'; }
      else if (t === 'template') x = String((p.template || {}).name || '');
      else if (t === 'reaction') { cap.reac.push((p.reaction || {}).emoji || ''); return { ok: true, id: 'wamid.exch' + (++nWa) }; }
    } catch (e) { x = '(?)'; }
    cap.sal.push({ t: t, x: x, paso: cap.paso });
    return { ok: true, id: 'wamid.exch' + (++nWa) };
  };
  mailDestino_ = function (d) { if (EXCH_CAP) EXCH_CAP.dest = d; return O.mailDestino_(d); };
  // Propiedades por escenario (e.props): solo mientras corre esa charla, así un escenario prueba la llave prendida y otro apagada sin tocar la hoja Config
  prop_ = function (k) { const P = EXCH_PROPS; if (P && Object.prototype.hasOwnProperty.call(P, k)) return P[k]; return O.prop_.apply(this, arguments); };
  const mailCap = function (to, asunto, cuerpo) {
    const cap = EXCH_CAP; if (!cap) return true;
    const opt = (typeof to === 'object' && to) ? to : { to: to, subject: asunto, body: cuerpo };
    cap.mails.push({ a: cap.dest || '?', s: String(opt.subject || ''), x: String(opt.body || '').slice(0, 1500), paso: cap.paso });
    return true;
  };
  mail_ = mailCap; mailEnviar_ = mailCap;
  logError_ = function (wa, tipo, cod, det) { if (EXCH_CAP) EXCH_CAP.errs.push({ tipo: String(tipo || ''), cod: String(cod || ''), det: String(det || '').slice(0, 200), paso: EXCH_CAP.paso }); };
  etiquetaBot_ = function (wa, e) { if (EXCH_CAP && EXCH_CAP.etiq.length === 0) EXCH_CAP.etiq.push(String(e)); };
  reaccionar_ = function () { if (EXCH_CAP) EXCH_CAP.reac.push('👍'); return true; };
  // El índice de fichas va por la caché (clave fija "fichas3", compartida con el bot real): se arma con la hoja de memoria y se devuelve a la caché lo que había
  fichasIndice_ = function () {
    const ca = CacheService.getScriptCache(); let antes = null;
    try { antes = ca.get('fichas3'); ca.remove('fichas3'); } catch (e) {}
    let r; try { r = O.fichasIndice_(); } finally { try { if (antes) ca.put('fichas3', antes, 300); else ca.remove('fichas3'); } catch (e) {} }
    return r;
  };
  drenarCola_ = function () { return []; }; // la cola de verdad no se toca (vaciarla desde acá dejaría mensajes reales sin atender)
  encolar_ = function () { return false; };
  // 1.9.572: un candado propio. El general es el del bot real (mismo proyecto): con un paciente en curso la vuelta esperaba 25 s y terminaba en "Un mensaje no se
  // pudo procesar" (EX-Q5). Cada vuelta tiene su propio número de chat, así que no hay con quién chocar.
  scriptLock_ = function () { return { tryLock: function () { return true; }, waitLock: function () {}, releaseLock: function () {}, hasLock: function () { return true; } }; };
  iaLlamar_ = function () {
    const cap = EXCH_CAP, u0 = typeof IA_USD === 'number' ? IA_USD : 0;
    // 1.9.565: con un modelo forzado (Haiku 10) todo figura como Haiku; el modelo que habría usado producción (con la hoja Config de ahora) se calcula sin el forzado
    if (cap) { const f = EX_MODELO_FORZADO; try { EX_MODELO_FORZADO = null; const mp = modeloPara_(arguments[5], arguments[1]), id = String((mp && mp.id) || ''), kp = /sonnet/.test(id) ? 'Sonnet' : /opus/.test(id) ? 'Opus' : /haiku/.test(id) ? 'Haiku' : (id || '?'); cap.prod[kp] = (cap.prod[kp] || 0) + 1; } catch (e) {} finally { EX_MODELO_FORZADO = f; } }
    const r = O.iaLlamar_.apply(this, arguments);
    if (cap && r == null) { const det = String((typeof IA_ULT_DETALLE === 'string' && IA_ULT_DETALLE) || 'la IA no devolvió nada'); if (cap.apiErr.length < 3 && cap.apiErr.indexOf(det) < 0) cap.apiErr.push(det); } // 1.9.572: el error real, para la fila ERROR API
    if (cap) { cap.llamadas++; cap.usd += Math.max(0, (typeof IA_USD === 'number' ? IA_USD : 0) - u0); try { const m = String((IA_ULT_MODELO && IA_ULT_MODELO.id) || ''), k = /sonnet/.test(m) ? 'Sonnet' : /opus/.test(m) ? 'Opus' : /haiku/.test(m) ? 'Haiku' : (m || '?'); cap.mods[k] = (cap.mods[k] || 0) + 1; if (m && cap.modelos.indexOf(m) < 0) cap.modelos.push(m); } catch (e) {} }
    return r;
  };
}
/** 1.9.572: qué pasó en una vuelta sin costo, sin mensajes ni mails (fila ERROR API, de 0,7 a 1,8 segundos en BotHaiku10): el texto que devolvió la API
 *  (límite de ritmo, sobrecarga, tiempo de espera), la IA apagada por un tope (registro ia_apagada, con el motivo) o que la charla no llegó a llamarla. */
function exChErrorApi_(R) {
  const p = [];
  (R.apiErr || []).forEach(function (x) { p.push('API: ' + x); });
  (R.errs || []).filter(function (x) { return /^ia_|error|excepc/i.test(x.tipo); }).slice(0, 3).forEach(function (x) { p.push(x.tipo + (x.cod ? ' ' + x.cod : '') + (x.det ? ': ' + short_(x.det, 150) : '')); });
  if (!R.llamadas) p.push('no llegó a llamar a la IA');
  return short_(p.join(' ; ') || 'sin detalle', 400);
}
/** Las llamadas a la IA de una charla (1.9.569): durante el examen la hoja IA es una copia en memoria, que se tiraba al terminar la vuelta, y en la hoja real no quedaba nada (Nico, 19/12: "en IA no se cargó nada"). Ahora, al cerrar cada vuelta, esas filas pasan a la hoja IA real en una sola escritura (no una por llamada, para no gastar los minutos del lote). Llevan el wa "examen_ch_...": `gastoCuenta_` y `metIaReal_` las dejan afuera del tope del mes y de las métricas, y se filtran por wa o por rol. */
function exChVolcarIA_() {
  try {
    const O = EXCH_ORIG, m = EXCH_MEM && EXCH_MEM.IA; if (!O || !m) return;
    const n = m.getLastRow(); if (n < 1) return;
    const filas = m.getRange(1, 1, n, m.getLastColumn()).getValues().filter(function (r) { return r && r.length; });
    if (!filas.length) return;
    const w = Math.max.apply(null, filas.map(function (r) { return r.length; }));
    const datos = filas.map(function (r) { const x = r.slice(); while (x.length < w) x.push(''); return x; });
    const real = O.sheet_('IA'); real.getRange(real.getLastRow() + 1, 1, datos.length, w).setValues(datos);
  } catch (e) {}
}
function exChRestaurar_() {
  const O = EXCH_ORIG; if (!O) return;
  sheet_ = O.sheet_; ss_ = O.ss_; api_ = O.api_; mail_ = O.mail_; mailEnviar_ = O.mailEnviar_; logError_ = O.logError_; etiquetaBot_ = O.etiquetaBot_; reaccionar_ = O.reaccionar_;
  fichasIndice_ = O.fichasIndice_; drenarCola_ = O.drenarCola_; encolar_ = O.encolar_; iaLlamar_ = O.iaLlamar_; mailDestino_ = O.mailDestino_; prop_ = O.prop_; scriptLock_ = O.scriptLock_;
  EXCH_ORIG = null; EXCH_CAP = null; EXCH_MEM = {}; EXCH_PROPS = null;
}

/* ===================== Una charla ===================== */

/** Datos inventados de un trámite, completos hasta (sin incluir) el campo hasta. */
function exChDatos_(cat, tramite, hasta, extra) {
  const VAL = { motivo_control: 'control de rutina', sexo: 'Femenino', peso: '70 kg', altura: '1,60 m', estado_civil: 'Viuda', escolaridad: 'Secundario completo', direccion: 'Calle Falsa 123, casa', telefono: 'este mismo número', otra_cobertura: 'No',
    referente: 'Hija, Ana', referente_tel: 'este mismo número', referente_mail: 'no tiene', patologicos: 'Presión alta', quirurgicos: 'No', internaciones: 'No', alergias: 'No', medicacion: 'Enalapril 10 mg, tiene recetas', modalidad: 'Virtual',
    fam_cardiovascular: 'No', fam_diabetes: 'No', fam_cancer: 'No', fam_demencia: 'No' };
  const o = {};
  for (const f of ((cat[tramite] || {}).campos || [])) {
    if (f.campo === hasta) break;
    o[f.campo] = VAL[f.campo] || (f.opciones ? String(f.opciones).split('|')[0] : 'No');
  }
  return Object.assign(o, extra || {});
}
function exChId_(extra) {
  return Object.assign({ quien_escribe: 'paciente', nombre_apellido: 'Gomez Norma', nro_afiliado: '150000000001', par: '00', verif_afiliado: 'OK', en_padron: 'si', fecha_nacimiento: '01/01/1950', atendido_dra: 'si', ficha_clinica: 'si (bot)' }, extra || {});
}

/** Estado final de un chat (trámite, nota, estado, datos y pendientes), leído de la hoja en memoria. */
function exChEstado_(wa) {
  let chat = {};
  try { const f = chatRow_(wa); if (f) { const c = readChat_(f.sh, f.row); let d = {}; try { d = JSON.parse(c.datos || '{}'); } catch (x) {} chat = { tramite: String(c.tramite || ''), nota: String(c.nota || ''), estado: String(c.estado || ''), datos: d, pend: String(c.pendientes || '') }; } } catch (x) {}
  return chat;
}

/** Respuestas del paciente simulado a las preguntas de la ficha (1.9.530 en adelante: para los escenarios largos). Se prueba en orden con el texto de lo último
 *  que dijo el bot; la primera que calce contesta. Datos inventados. Sin regla: la primera opción de los botones, o "No". */
const EXCH_AUTO_FICHA = [
  [/se presente|me presente|como si estuviera en la consulta/i, 'PRESENTACION'],
  [/cu[aá]nto pesa|cu[aá]nto mide|peso y altura/i, '68 kilos y 1,58 metros'],
  [/estado civil/i, 'Viuda'],
  [/estudi|nivel de|escolaridad/i, 'Secundario completo'],
  [/\bsexo\b/i, 'Femenino'],
  [/fecha de nacimiento|cu[aá]ndo naci/i, '01/01/1950'],
  [/qu[eé] remedios|medicaci[oó]n|qu[eé] medicamentos/i, 'Enalapril 10 mg y atorvastatina 20 mg'],
  [/antecedentes familiares|en (su|la) familia|padres|hermanos|cardiovascular|diabetes|c[aá]ncer|demencia/i, 'Mis padres del corazón, nadie con diabetes, cáncer ni demencia'],
  [/alergia/i, 'No, ninguna'],
  [/internaci/i, 'Nunca estuve internada'],
  [/operaci|cirug/i, 'Me operaron de la vesícula hace diez años'],
  [/enfermedad|patolog|problemas de salud|diagn[oó]stico/i, 'Presión alta y colesterol alto'],
  [/fuma|tabaco|cigarrillo/i, 'No fumo'],
  [/alcohol|bebidas|toma vino/i, 'No tomo'],
  [/actividad f[ií]sica|ejercicio|camina|deporte/i, 'Camino media hora todos los días'],
  [/vacun|gripe|neumococo|covid|herpes|doble adulto|antitet/i, 'Sí, todas al día'],
  [/aliment|come|comidas|verdura|fruta|\bsal\b|az[uú]car|carne|pescado|l[aá]cteos|pan\b|aceite|semillas/i, 'Como de todo, poca sal'],
  [/con qui[eé]n vive|convivencia|vive sola|vive acompa/i, 'Vivo sola'],
  [/tipo de lugar|casa o departamento|tipo de domicilio|d[oó]nde vive/i, 'En un departamento'],
  [/direcci[oó]n|domicilio|calle/i, 'Calle Falsa 123, CABA'],
  [/tel[eé]fono|celular|n[uú]mero de contacto/i, 'Este mismo número'],
  [/referente|contacto de emergencia|familiar de contacto|persona de contacto/i, 'Mi hija Ana, este mismo número'],
  [/otra cobertura|prepaga|obra social/i, 'No, solo PAMI'],
  [/ca[ií]da|mareo|bast[oó]n|andador|vista|ver bien|o[ií]r|audici[oó]n|anteojos|lentes/i, 'No, nada de eso'],
  [/dinero|plata|compras|cocin|transporte|usar el tel|tomar sus remedios|sola? con la medicaci/i, 'Sí, me manejo sola'],
  [/actividades? (con|sociales)|sale de su casa|con otras personas/i, 'Salgo sola, voy al club'],
  [/pa[ñn]ales|internaci[oó]n domiciliaria/i, 'No'],
  [/observaci[oó]n|algo m[aá]s para (su )?ficha|quiere agregar/i, 'No, nada más'],
  [/para qu[eé] necesita|motivo|para qu[eé] es/i, 'Por palpitaciones que me dan de vez en cuando'],
  [/qui[eé]n (se )?(lo|la) indic|indicado por|qui[eé]n le (indic|recet)/i, 'La Dra. Angel'],
  [/foto|pdf|indicaci[oó]n|orden m[eé]dica|la tiene/i, 'No la tengo'],
  [/seguimos|continuamos|retomamos/i, 'Sí, sigamos']
];
/** Respuestas a las preguntas de la receta (el paso auto con receta: true): contesta lo que falta hasta el envío. */
const EXCH_AUTO_RECETA = [
  [/en un solo mensaje|de cada uno/i, 'Me lo indicó mi cardiólogo, la caja trae 30 pastillas, una por día, y necesito una caja por mes'],
  [/se la mando a natalia|¿la mando|todo bien con la lista|enviar/i, 'Sí, enviar'],
  [/cu[aá]ntas cajas/i, 'Una caja por mes'],
  [/cu[aá]ntas (pastillas|comprimidos) (trae|tiene)|trae la caja|unidades por caja/i, 'La caja trae 30'],
  [/cu[aá]ntas? (toma|por d[ií]a)|por d[ií]a/i, 'Una por día'],
  [/qui[eé]n (se )?(lo|la|los|las) indic|qui[eé]n le (indic|recet)|le indic[oó]/i, 'Mi cardiólogo'],
  [/foto|hoja del m[eé]dico|indicaci[oó]n|la tiene/i, 'No la tengo']
];
/** Un paso "auto": el paciente simulado contesta solo lo que el bot pregunta, hasta max veces, hasta que el bot deje de preguntar o hasta seg segundos
 *  (una ficha entera son más de 60 mensajes y Apps Script corta a los 6 minutos). insertar: [{ en: N, u: 'texto' }] manda ese texto en la respuesta número N. */
function exChAuto_(a, enviar, cap, wa) {
  const t0 = Date.now(), reglas = (a.reglas || []).concat(a.receta ? EXCH_AUTO_RECETA : [], EXCH_AUTO_FICHA), max = a.max || 30, seg = (a.seg || 200) * 1000;
  let n = 0, vacios = 0;
  while (n < max && Date.now() - t0 < seg) {
    const sal = cap.sal.filter(function (x) { return x.t !== 'reaction'; });
    if (!sal.length) break;
    const ult = sal[sal.length - 1].x, ultPaso = sal[sal.length - 1].paso;
    const junto = sal.filter(function (x) { return x.paso === ultPaso; }).map(function (x) { return x.x; }).join('\n');
    const k = n + 1; // el número de esta respuesta (solo cuenta si se manda)
    let u = null;
    (a.insertar || []).forEach(function (x) { if (x.en === k) u = x.u; });
    if (u === null) {
      const elegir = function (tx) { for (let i = 0; i < reglas.length; i++) if (reglas[i][0].test(tx)) return reglas[i][1]; return null; };
      u = elegir(ult); if (u === null) u = elegir(junto);
      if (u === null) {
        const op = /\[([^\]|]+)(?:\|[^\]]*)?\]\s*$/.exec(ult);
        if (op) u = op[1].trim(); else if (/\?/.test(ult)) u = 'No'; else break; // el bot ya no pregunta: terminó
      }
    }
    if (u === 'PRESENTACION') u = a.presentacion || EXCH_PRESENTACION;
    if (a.hasta && a.hasta(exChEstado_(wa), cap, k)) break;
    n = k;
    const rec = enviar({ u: u });
    if (!rec.sal.length) { vacios++; if (vacios >= 2) break; } else vacios = 0;
  }
  cap.autoN = (cap.autoN || 0) + n;
}
const EXCH_PRESENTACION = 'Soy Norma, tengo 72 años, peso 68 kilos y mido 1,58. Soy viuda. Tengo presión alta y colesterol alto, me operaron de la vesícula hace diez años y de cataratas el año pasado, nunca estuve internada. Tomo enalapril de 10 miligramos y atorvastatina de 20. Mis padres murieron del corazón y un hermano tuvo un ACV, nadie tuvo diabetes, cáncer ni demencia en mi familia. Vivo sola en un departamento, salgo sola a hacer las compras y camino todos los días media hora.';

/** Pasa un guion por el bot. Devuelve todo lo que salió: mensajes, registros, mails, etiquetas y el estado final del chat. */
function exChCorrer_(e, vuelta, modelo) {
  const cat = catalogo_(), cache = CacheService.getScriptCache();
  const wa = 'examen_ch_' + String(e.n).toLowerCase() + '_' + vuelta + '_' + Math.floor(Math.random() * 1e6);
  const cap = EXCH_CAP = { sal: [], mails: [], errs: [], etiq: [], reac: [], dest: '', paso: 0, llamadas: 0, usd: 0, modelos: [], mods: {}, prod: {}, apiErr: [] };
  EXCH_MEM = {};
  EXCH_PROPS = e.props || null;
  const ini = e.ini(cat);
  // Padrón en memoria: el de siempre más lo que pida el escenario. Las columnas de más hacen única la clave de la caché del padrón (así nunca se mezcla con el real ni con otra charla)
  const pad = [['Nro. de Beneficio', 'Grado de Parentesco', 'Apellido y Nombre', 'Tipo Documento', 'Nro. Documento', 'Fecha de Nacimiento', 'Modulos']];
  pad.push(['150000000001', '00', 'GOMEZ NORMA', 'DNI', '04111222', '01/01/1950', 1]);
  (ini.padron || []).forEach(function (r) { pad.push(r); });
  EXCH_NONCE++; const extra = []; for (let i = 0; i < 8 + (EXCH_NONCE % 200); i++) extra.push('');
  EXCH_MEM.Padron = exChHoja_('Padron', pad.map(function (r) { return r.concat(extra); }));
  EXCH_MEM.Fichas = exChHoja_('Fichas', [['Nro. afiliado', 'Nombre', 'Apellido', 'DNI', 'Parentesco']].concat(ini.fichas || []));
  try { PADRON_MEM_ = null; } catch (x) {}
  const antesSin = EX_SIN_ESCRIBIR, antesMod = EX_MODELO_FORZADO;
  EX_SIN_ESCRIBIR = !e.libre; EX_MODELO_FORZADO = modelo === 'sonnet' ? IA_MODELOS.sonnet : (modelo === 'haiku' ? IA_MODELOS.haiku : null); // 'haiku' (1.9.563): todo con Haiku, para ver qué charlas aguantan con las redes del código
  const pasos = [];
  let error = '';
  try {
    const ctx0 = upsertChat_(wa, 'Examen Charlas'), c0 = ctx0.c;
    c0.estado = 'bot'; c0.consentimiento = 'si'; c0.tramite = ini.tramite || ''; c0.nota = ini.nota || ''; c0.pendientes = ini.pendientes ? JSON.stringify(ini.pendientes) : ''; c0.ia_turnos = ini.turnos != null ? ini.turnos : 0; c0.sesion_ts = Date.now() - 120000;
    c0.datos = JSON.stringify(ini.datos || {}); delete c0._datos;
    saveChat_(ctx0);
    // iaHistorial_ descarta todo lo que está antes del primer mensaje del paciente (la IA pide que arranque con un "user"): sin este saludo, la pregunta
    // sembrada del bot no llegaba a la IA ni a las redes que miran "qué preguntó el bot" (peso_codigo, estado_civil_codigo, indicado_codigo...), y esas
    // redes nunca podían saltar (1.9.540: peso_codigo daba 0 en todas las corridas)
    // 1.9.566: ini.hist = la charla anterior entera, en orden ([['u'|'a', texto], ...]); es la de los escenarios que vienen de Examen.gs
    if ((ini.hist || []).length) {
      const hs = ini.hist.slice(); if (hs[0][0] !== 'u') hs.unshift(['u', 'Hola']);
      hs.forEach(function (x, i) {
        const pac = x[0] === 'u';
        logMsg_({ ts: Date.now() - 95000 + i * 1000, wa_id: wa, dir: pac ? 'in' : 'out', autor: pac ? 'paciente' : 'bot', tipo: 'text', texto: x[1], msg_id: 'wamid.hist' + i, estado: pac ? '' : 'sent', tramite: ini.tramite || '' });
        if (!pac) { try { cache.put('ultbot_' + wa, String(x[1]).slice(-250), 21600); } catch (y) {} }
      });
    }
    if ((ini.previo || []).length) logMsg_({ ts: Date.now() - 95000, wa_id: wa, dir: 'in', autor: 'paciente', tipo: 'text', texto: 'Hola', msg_id: 'wamid.seedin', estado: '', tramite: '' });
    (ini.previo || []).forEach(function (t, i) {
      logMsg_({ ts: Date.now() - 90000 + i * 1000, wa_id: wa, dir: 'out', autor: 'bot', tipo: 'text', texto: t, msg_id: 'wamid.seed' + i, estado: 'sent', tramite: ini.tramite || '' });
      try { cache.put('ultbot_' + wa, String(t).slice(-250), 21600); } catch (x) {}
    });
    const pid = prop_('PHONE_ID');
    let nPaso = 0;
    // Manda un mensaje del paciente por el mismo camino que uno real y anota lo que salió
    const enviar = function (p) {
      cap.paso = ++nPaso;
      const k = nPaso - 1;
      if (typeof p.antes === 'function') p.antes(wa); // 1.9.501: para simular otra ejecución que pisó el chat entre dos mensajes
      const mid = 'wamid.exch' + wa + '_' + (k + 1), desde = { sal: cap.sal.length, errs: cap.errs.length, mails: cap.mails.length };
      let m = { from: wa, id: mid, timestamp: String(Math.floor(Date.now() / 1000)) };
      if (p.foto) {
        const mediaId = 'exmedia_' + wa + '_' + (k + 1);
        cache.put('foto_' + mediaId, JSON.stringify({ tipo: p.foto.tipo, afiliado: p.foto.afil || '' }), 3600);
        if (p.foto.rc) cache.put('rcleer_' + mediaId, JSON.stringify(rcLeerTexto_(p.foto.rc)), 3600);
        m.type = 'image'; m.image = { id: mediaId, caption: p.u || '' };
      } else if (p.btn) { m.type = 'interactive'; m.interactive = { button_reply: { id: p.btn, title: p.t || '' } }; }
      else { m.type = 'text'; m.text = { body: p.u }; }
      const body = { entry: [{ changes: [{ value: { metadata: { phone_number_id: pid }, contacts: [{ wa_id: wa, profile: { name: 'Examen Charlas' } }], messages: [m] } }] }] };
      const t0 = Date.now(), pend = procesar_(body) || [];
      pend.forEach(function (pd) { pd.ya = true; iaDiferida_(pd, LockService.getScriptLock()); }); // ya = la espera de unos segundos no hace falta
      const rec = { u: p.u || (p.foto ? '(foto ' + p.foto.tipo + ')' : '(botón)'), sal: cap.sal.slice(desde.sal), errs: cap.errs.slice(desde.errs).map(function (x) { return x.tipo; }), mails: cap.mails.slice(desde.mails), seg: Math.round((Date.now() - t0) / 100) / 10 };
      pasos.push(rec);
      return rec;
    };
    e.pasos.forEach(function (p) { if (p.auto) exChAuto_(p.auto, enviar, cap, wa); else enviar(p); });
  } catch (err) { error = 'error del arnés: ' + short_(String(err && err.stack ? err.stack : err), 300); }
  const chat = exChEstado_(wa);
  chat.etiquetas = cap.etiq.slice();
  EX_SIN_ESCRIBIR = antesSin; EX_MODELO_FORZADO = antesMod; EXCH_PROPS = null;
  const res = { wa: wa, pasos: pasos, sal: cap.sal.filter(function (x) { return x.t !== 'reaction'; }), errs: cap.errs, mails: cap.mails, chat: chat, reac: cap.reac.length, usd: cap.usd, llamadas: cap.llamadas, apiErr: cap.apiErr, modelos: cap.modelos, mods: cap.mods, prod: cap.prod, error: error, autoN: cap.autoN || 0 };
  res.msgs = res.sal.length;
  res.redes = []; cap.errs.forEach(function (x) { if (EXCH_REDES[x.tipo] && res.redes.indexOf(x.tipo) < 0) res.redes.push(x.tipo); });
  try { res.medida = e.medida ? String(e.medida(res) || '') : ''; } catch (x) { res.medida = '(medida: ' + x + ')'; }
  exChVolcarIA_();
  EXCH_CAP = null; EXCH_MEM = {};
  return res;
}
/** Todo el texto que salió en la charla, o solo en un paso. */
function exChTxt_(r, paso) { return r.sal.filter(function (x) { return !paso || x.paso === paso; }).map(function (x) { return x.x; }).join('\n'); }
function exChN_(r, re, paso) { return r.sal.filter(function (x) { return (!paso || x.paso === paso) && re.test(x.x); }).length; }

/* ===================== Los guiones ===================== */

function exChEscenarios_() {
  const req = function (f, cond, msg) { if (!cond) f.push(msg); };
  const PREG_PESO = '¿Cuánto pesa y cuánto mide, más o menos?';
  const MODALIDAD = '¿Prefiere el turno presencial o virtual?';
  const preguntaPeso = function (extra) { return { tramite: 'primera_vez', datos: function (cat) { return { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: exChDatos_(cat, 'primera_vez', 'peso', Object.assign({ modalidad: 'Virtual', disponibilidad: 'Lunes a viernes por la mañana', _demora_avisada: 'si' }, extra || {})) }; }, previo: [PREG_PESO] }; };
  const E = [];
  /* ===== Primera vez y control ===== */
  E.push({ n: 'E1', v: '1.9.454', g: 'turno', d: 'Control: da la disponibilidad como último dato. Tiene que cerrar y salir el mail a Pablo, sin quedar en "ya casi terminamos"',
    ini: function (cat) { return { tramite: 'control', datos: { identificacion: exChId_(), control: { motivo_control: 'control de rutina', modalidad: 'Virtual', _demora_avisada: 'si' } }, previo: ['¿Qué días y en qué horario puede?'] }; },
    pasos: [{ u: 'De lunes a viernes de 9 a 12' }],
    chk: function (r) { const f = []; req(f, r.mails.some(function (m) { return m.a === 'Pablo'; }), 'no salió el mail a Pablo'); req(f, !/ya casi terminamos/i.test(exChTxt_(r)), 'quedó el "ya casi terminamos"'); req(f, r.chat.tramite === '' && /^cerrado:control/.test(r.chat.nota), 'el trámite no quedó cerrado (tramite="' + r.chat.tramite + '", nota="' + r.chat.nota + '")'); return f; } });
  const hastaModalidad = function (cat) { return { identificacion: exChId_(), control: exChDatos_(cat, 'control', 'modalidad') }; };
  E.push({ n: 'E2', v: '1.9.444', g: 'turno', d: 'No contesta la modalidad 3 veces: 1ª completa, 2ª corta, 3ª "turno sin cerrar" a Pablo y un solo mensaje',
    ini: function (cat) { return { tramite: 'control', datos: hastaModalidad(cat), previo: [] }; },
    pasos: [{ u: 'Quiero un turno de control con la doctora' }, { u: 'ah y la doctora atiende por PAMI?' }, { u: 'y queda cerca del subte?' }, { u: 'y se puede pagar con tarjeta?' }],
    chk: function (r) { const f = [], p4 = r.pasos[3] || { sal: [] }; req(f, r.chat.estado === 'humano', 'el chat no pasó al equipo (estado ' + r.chat.estado + ')'); req(f, r.chat.etiquetas.indexOf('Turno sin cerrar') >= 0, 'sin la etiqueta "Turno sin cerrar" (' + r.chat.etiquetas.join(',') + ')'); req(f, r.mails.some(function (m) { return m.a === 'Pablo'; }), 'no salió el mail a Pablo'); req(f, p4.sal.length === 1, 'la 3ª vez salieron ' + p4.sal.length + ' mensajes (tiene que ser 1)'); return f; } });
  E.push({ n: 'E3', v: '1.9.442/443', g: 'turno', d: 'Manda la foto de la credencial dos veces: no se verifica de nuevo, y después de leer el número espera el "sí" sin repetir "¿En qué le puedo ayudar?". La pregunta de quién escribe va una sola vez',
    ini: function (cat) { return { tramite: '', datos: {}, previo: ['Hola, soy el asistente del consultorio. ¿Me manda una foto de su credencial?'] }; },
    pasos: [{ foto: { tipo: 'credencial', afil: '15000000000100' } }, { u: 'Es correcto' }, { u: 'Para mí, quiero un turno de control' }, { foto: { tipo: 'credencial', afil: '15000000000100' } }],
    chk: function (r) { const f = []; req(f, exChN_(r, /¿En qué le puedo ayudar\?/, 1) === 0, 'después de leer el número volvió a preguntar "¿En qué le puedo ayudar?" sin esperar el sí'); req(f, exChN_(r, /^\s*(Leí|Su número|El número)/i, 4) === 0 && (r.pasos[3].sal.length <= 1), 'la segunda credencial se mostró y verificó de nuevo (' + (r.pasos[3] ? r.pasos[3].sal.length : '?') + ' mensajes)'); const q = exChN_(r, /para usted, o escribe|escribe por otra persona/i); req(f, q <= 1, 'la pregunta de quién escribe salió ' + q + ' veces (una sola vez por charla)'); return f; } });
  E.push({ n: 'E4', props: { FICHA_PRESENTACION: 'no' }, v: '1.9.462', g: 'ficha', d: 'Peso y altura: "57 kilos y 1,70 metros" no se vuelve a preguntar',
    ini: function (cat) { const x = preguntaPeso(); return { tramite: x.tramite, datos: x.datos(cat), previo: x.previo }; },
    pasos: [{ u: '57 kilos y 1,70 metros' }],
    chk: function (r) { const f = [], d = (r.chat.datos.primera_vez || {}); req(f, /57/.test(d.peso || '') && /1[,.]?70/.test(d.altura || ''), 'peso y altura sin anotar (' + (d.peso || '') + ' / ' + (d.altura || '') + ')'); req(f, exChN_(r, /cu[aá]nto pesa|cu[aá]nto mide|peso y altura|su peso|su altura/i) === 0, 'volvió a preguntar el peso o la altura'); return f; } });
  E.push({ n: 'E4b', props: { FICHA_PRESENTACION: 'no' }, v: '1.9.462', g: 'ficha', d: 'Peso y altura: "1,55 m y 62 kg" (en otro orden)',
    ini: function (cat) { const x = preguntaPeso(); return { tramite: x.tramite, datos: x.datos(cat), previo: x.previo }; },
    pasos: [{ u: '1,55 m y 62 kg' }],
    chk: function (r) { const f = [], d = (r.chat.datos.primera_vez || {}); req(f, /62/.test(d.peso || '') && /1[,.]?55/.test(d.altura || ''), 'peso y altura sin anotar (' + (d.peso || '') + ' / ' + (d.altura || '') + ')'); req(f, exChN_(r, /cu[aá]nto pesa|cu[aá]nto mide|peso y altura|su peso|su altura/i) === 0, 'volvió a preguntar el peso o la altura'); return f; } });
  E.push({ n: 'E4c', props: { FICHA_PRESENTACION: 'no' }, v: '1.9.462', g: 'ficha', d: 'Solo la altura ("175 cm"): anota la altura y pregunta solo lo que falta (el peso)',
    ini: function (cat) { const x = preguntaPeso(); return { tramite: x.tramite, datos: x.datos(cat), previo: x.previo }; },
    pasos: [{ u: '175 cm' }],
    chk: function (r) { const f = [], d = (r.chat.datos.primera_vez || {}); req(f, /175|1[,.]75/.test(d.altura || ''), 'altura sin anotar (' + (d.altura || '') + ')'); req(f, exChN_(r, /cu[aá]nto mide|su altura/i) === 0, 'volvió a preguntar la altura'); return f; } });
  E.push({ n: 'E5', props: { FICHA_PRESENTACION: 'no' }, v: '1.9.462', g: 'ficha', d: 'Con alergias, medicación y antecedentes familiares ya cargados, ninguno se vuelve a preguntar',
    ini: function (cat) { return { tramite: 'primera_vez', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: exChDatos_(cat, 'primera_vez', 'vac_antigripal', { modalidad: 'Virtual', disponibilidad: 'Lunes a viernes por la mañana', _demora_avisada: 'si' }) }, previo: ['¿Se vacunó contra la gripe este año?'] }; },
    pasos: [{ u: 'Sí, me vacuné en abril' }, { u: 'Sí, la del neumococo también me la puse' }],
    chk: function (r) { const f = []; req(f, exChN_(r, /alergi|medicaci[oó]n|qu[eé] remedios|antecedentes familiares|en la familia|familiar.*(card|diab|c[aá]ncer|demencia)/i) === 0, 'volvió a preguntar un dato ya cargado: ' + short_(exChTxt_(r), 160)); return f; } });
  E.push({ n: 'E6', props: { FICHA_PRESENTACION: 'no' }, v: '1.9.450', g: 'ficha', d: 'En la ficha del turno dice "necesito recetas del Enalapril": al cerrar el turno sigue con la receta y el Enalapril ya está anotado',
    ini: function (cat) { const d = exChDatos_(cat, 'primera_vez', 'zz'); delete d.medicacion; return { tramite: 'primera_vez', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: d }, previo: ['¿Qué medicación toma actualmente?'] }; },
    pasos: [{ u: 'Enalapril 10 mg, necesito recetas del Enalapril' }, { u: 'No, nada más' }],
    chk: function (r) { const f = []; req(f, r.chat.tramite === 'receta' || /enalapril/i.test(JSON.stringify(r.chat.datos._receta_pedida || r.chat.datos.receta || '')), 'no quedó la receta en curso ni anotada (tramite "' + r.chat.tramite + '")'); req(f, /enalapril/i.test(exChTxt_(r)) || /enalapril/i.test(JSON.stringify(r.chat.datos)), 'el Enalapril no quedó anotado'); return f; } });
  E.push({ n: 'E7', v: '1.9.438', g: 'estudios', d: 'Manda la foto de una orden de estudio: no pregunta qué estudio es y la solicitud sale a Natalia',
    ini: function (cat) { return { tramite: 'estudios', datos: { identificacion: exChId_(), estudios: {} }, previo: ['Perfecto. ¿Me manda la foto de la orden del médico?'] }; },
    pasos: [{ foto: { tipo: 'orden_medica' } }],
    chk: function (r) { const f = []; req(f, exChN_(r, /qu[eé] estudio|para qu[eé] estudio|tipo de estudio|parte del cuerpo|elegir entre estas opciones/i) === 0, 'preguntó qué estudio es: ' + short_(exChTxt_(r), 160)); req(f, r.mails.some(function (m) { return m.a === 'Natalia'; }), 'no salió la solicitud a Natalia'); return f; } });
  /* ===== Familiares e identidad ===== */
  E.push({ n: 'E8', v: '1.9.459/460', g: 'identidad', d: 'El titular (00) y la pareja (01) con el padrón trayendo solo a la 01. Escribe el 00 (14 dígitos): no va a Soporte. (La ficha de la pareja en el mismo teléfono: no se pudo armar, ver nota)',
    nota: 'NO SE PUDO la segunda parte (que la ficha de la pareja se guarde en el mismo teléfono): hay que completar los 56 campos de la ficha, son más de 60 mensajes por vuelta y la IA real en cada uno. Lo cubre tests/par_otra_persona.js.',
    ini: function (cat) { return { tramite: '', datos: {}, previo: ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'], padron: [['333444555601', '01', 'MUJER DE PRUEBA CECI', 'DNI', '07111222', '01/02/1950', 1]] }; },
    pasos: [{ u: 'Hola, soy Ricardo Hombre Inventado, mi número de afiliado es 33344455560100. Quiero un turno de control' }, { u: 'Está bien así, ese es mi nombre' }, { u: 'Es para mí' }],
    chk: function (r) { const f = [], id = (r.chat.datos.identificacion || {}); req(f, !r.mails.some(function (m) { return m.a === 'Soporte'; }), 'se derivó a Soporte'); req(f, r.chat.estado !== 'humano', 'el chat pasó al equipo'); req(f, !id.par || id.par === '00', 'el parentesco quedó en ' + id.par + ' (escribió 00)'); return f; } });
  E.push({ n: 'E9', v: '1.9.461', g: 'identidad', d: 'Pide recetas "para un familiar" y a "¿para la misma persona o para otra?" contesta "Para" con otro nombre: arranca de cero con la otra persona, sin mezclar nada de ella',
    ini: function (cat) { return { tramite: '', datos: { identificacion: exChId_() }, previo: [] }; },
    pasos: [{ u: 'Necesito recetas para un familiar' }, { u: 'Para Hombre Inventado' }, { u: 'Tiene 80 años, vive conmigo' }],
    chk: function (r) { const f = [], id = (r.chat.datos.identificacion || {}); req(f, !(/hombre/i.test(id.nombre_apellido || '') && id.nro_afiliado === '150000000001'), 'el nombre de él quedó con el afiliado de ella'); req(f, !r.mails.some(function (m) { return m.a === 'Soporte'; }), 'se derivó a Soporte'); req(f, !/gomez|norma/i.test(JSON.stringify(r.chat.datos.receta || {})), 'la receta de él mezcla datos de ella'); return f; } });
  E.push({ n: 'E10', v: '1.9.439/451', g: 'identidad', d: 'Escribe una hija: la pregunta de quién escribe sale una sola vez y no se pide el nombre de la mamá si ya está',
    ini: function (cat) { return { tramite: '', datos: {}, previo: ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'], padron: [] }; },
    pasos: [{ u: 'Hola, soy la hija de Norma Gomez, quiero sacar un turno para mi mamá' }, { u: 'Sí, es la primera vez que la va a ver' }, { u: 'Su número de afiliado es 150000000001 00' }],
    chk: function (r) { const f = []; req(f, exChN_(r, /para usted, o escribe|es para usted|escribe por otra persona|para usted o para otra/i) <= 1, 'la pregunta de quién escribe salió ' + exChN_(r, /para usted, o escribe|es para usted|escribe por otra persona|para usted o para otra/i) + ' veces'); req(f, exChN_(r, /c[oó]mo se llama su (mam[aá]|madre)/i) === 0, 'pidió el nombre de la mamá que ya había dicho'); return f; } });
  /* ===== Recetas ===== */
  const recetaIni = function (extra) { return function (cat) { return { tramite: '', datos: { identificacion: exChId_() }, previo: [], padron: [] }; }; };
  E.push({ n: 'E11', v: '1.9.458', g: 'receta', d: 'Dice "antes tomaba bisoprolol, ahora Coroval": el resumen dice una vez "No anoté Bisoprolol..." y el mail a Natalia lo nombra',
    ini: recetaIni(), pasos: [{ u: 'Necesito la receta del Coroval. Antes tomaba bisoprolol pero ya no lo tomo' }, { u: 'El Coroval 12,5 uno a la mañana' }, { u: 'Listo, es todo' }, { auto: { receta: true, max: 8 } }], // el tramo final lo contesta el paciente simulado: con los pasos fijos el guion se quedaba antes del envío y el mail a Natalia no salía (1.9.468)
    chk: function (r) { const f = []; req(f, exChN_(r, /No anot[eé] Bisoprolol/i) === 1, 'el aviso "No anoté Bisoprolol" salió ' + exChN_(r, /No anot[eé] Bisoprolol/i) + ' veces (tiene que ser 1)'); req(f, r.mails.some(function (m) { return m.a === 'Natalia' && /bisoprolol/i.test(m.x); }), 'el mail a Natalia no nombra el Bisoprolol (mails: ' + r.mails.map(function (m) { return m.a + ': ' + m.s; }).join(' | ') + ')'); return f; } });
  E.push({ n: 'E12', v: '1.9.458', g: 'receta', d: 'En la lista final dice "el 3 y el 5 se repiten" (omeprazol 20 y omeprazol 40, que el código no junta solo): queda uno solo, sin IA',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas de enalapril 10 mg, atorvastatina 20 mg, omeprazol 20 mg, losartán 50 mg y omeprazol 40 mg' }, { u: 'Listo, es todo' }, { u: 'Todos me los indicó mi cardiólogo, tomo uno por día de cada uno, las cajas traen 30 pastillas y necesito una caja por mes de cada uno' }, { u: 'No la tengo' }, { u: 'el 3 y el 5 se repiten' }],
    chk: function (r) { const f = [], p = exChTxt_(r, 5); req(f, !/omeprazol[\s\S]*omeprazol/i.test(p) || /uno solo|dej[eé] uno/i.test(p), 'el omeprazol sigue dos veces: ' + short_(p, 200)); req(f, /uno solo|dej[eé] uno/i.test(p), 'no dijo que dejó uno solo: ' + short_(p, 160)); return f; } });
  E.push({ n: 'E13', v: '1.9.455', g: 'receta', d: 'Escribe "Siagris" y manda la caja de Siaglix Met: queda uno solo',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas. Tomo Siagris 50/500 dos por día' }, { foto: { tipo: 'medicamento', rc: 'TIPO: caja\nMEDICO:\nSiaglix Met 50/500 | Sitagliptina + Metformina | 50/500 mg | comprimidos | 56 |  | tomar | Siaglix Met 50/500 56 comprimidos' } }, { u: 'Listo, es todo' }],
    chk: function (r) { const f = []; req(f, !(/siagris/i.test(exChTxt_(r, 3)) && /siaglix/i.test(exChTxt_(r, 3))), 'quedaron los dos en la lista: ' + short_(exChTxt_(r, 3), 200)); return f; } });
  E.push({ n: 'E14', v: '1.9.452', g: 'receta', d: 'No contesta el bloque 3 veces (después de "Listo"): la 2ª de a una pregunta con botones, la 3ª sale a Natalia como "Receta incompleta"',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas del enalapril 10 y la atorvastatina 20' }, { u: 'Listo, es todo' }, { u: 'Atienden los sábados?' }, { u: 'y la doctora está hoy?' }, { u: 'ok pero a qué hora abren' }, { u: 'y atienden por otra obra social?' }],
    chk: function (r) { const f = []; req(f, r.chat.etiquetas.indexOf('Receta incompleta') >= 0, 'sin la etiqueta "Receta incompleta" (' + r.chat.etiquetas.join(',') + ')'); req(f, r.mails.some(function (m) { return m.a === 'Natalia'; }), 'no salió a Natalia'); req(f, [1, 2, 3].some(function (i) { return (r.pasos[i] ? r.pasos[i].sal : []).some(function (x) { return x.t === 'interactive'; }); }), 'la 2ª vez no fue de a una pregunta con botones'); return f; } });
  E.push({ n: 'E15', v: '1.9.447', g: 'receta', d: 'La receta arranca sola después de un pedido de cama con domicilio: la dirección no aparece como remedio',
    ini: recetaIni(), pasos: [{ u: 'Necesito una cama ortopédica y además las recetas del losartán 50' }, { u: 'Es por una operación de cadera, por unos meses, me la indicó mi médico de cabecera y no tengo la foto ahora. Peso 70 kilos. Se entrega en Avenida Siempre Viva 742, piso 2 departamento B' }, { u: 'No, nada más' }, { u: 'Del losartán, uno por día, me lo indicó mi médico de cabecera' }],
    chk: function (r) { const f = [], t = exChTxt_(r, 3) + '\n' + exChTxt_(r, 4); req(f, !/(anot[eé]|remedio|medicamento)[^.\n]*siempre viva/i.test(t), 'la dirección apareció como remedio: ' + short_(t, 200)); req(f, !/siempre viva[^\n]*(por d[ií]a|mg|cajas)/i.test(t), 'la dirección quedó en la lista de remedios'); req(f, r.mails.some(function (m) { return m.a === 'Natalia'; }), 'no salió ningún pedido a Natalia (la cama no se cerró)'); return f; } });
  E.push({ n: 'E16', v: '1.9.453', g: 'receta', d: 'Caja de un combo (valsartán + hidroclorotiazida) más "Paliax valsartan 160" escrito: los dos siguen en la lista',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas. Paliax valsartan 160 uno por día' }, { foto: { tipo: 'medicamento', rc: 'TIPO: caja\nMEDICO:\nAlpertan D | Valsartán + Hidroclorotiazida | 160/12,5 mg | comprimidos | 30 |  | tomar | Alpertan D 160/12,5 30 comprimidos' } }, { u: 'Listo, es todo' }],
    chk: function (r) { const f = [], t = exChTxt_(r, 3); req(f, /paliax/i.test(t) && /alpertan/i.test(t), 'falta uno de los dos en la lista: ' + short_(t, 200)); return f; } });
  /* ===== Molestia y después de cerrar ===== */
  E.push({ n: 'E17', v: '1.9.456', g: 'molestia', d: 'Con la receta a medias: "¿estoy hablando con una máquina? no termino de entender": contesta la verdad y deriva una sola vez, con la etiqueta "Revisar: paciente confundida"',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas del enalapril 10 y del losartán 50' }, { u: '¿estoy hablando con una máquina? no termino de entender' }],
    chk: function (r) { const f = []; req(f, r.chat.estado === 'humano', 'no pasó a una persona (estado ' + r.chat.estado + ')'); req(f, r.chat.etiquetas.indexOf('Revisar: paciente confundida') >= 0, 'sin la etiqueta de confundida (' + r.chat.etiquetas.join(',') + ')'); req(f, /asistente|autom[aá]tic|no soy una persona/i.test(exChTxt_(r, 2)), 'no le contestó la verdad'); req(f, r.errs.filter(function (x) { return x.tipo === 'frustracion_derivada'; }).length <= 1, 'derivó más de una vez'); return f; } });
  E.push({ n: 'E18', v: '1.9.456', g: 'molestia', d: '"qué complicado" suelto con la receta en curso (por defecto la oferta es solo en recetas): ofrece una persona (sí o no) y no deriva',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas del enalapril 10 y del losartán 50' }, { u: 'qué complicado' }],
    chk: function (r) { const f = []; req(f, r.chat.estado === 'bot', 'derivó sin preguntar (estado ' + r.chat.estado + ')'); req(f, r.sal.some(function (x) { return x.t === 'interactive' && /persona/i.test(x.x); }), 'no ofreció pasar con una persona'); return f; } });
  E.push({ n: 'E19', v: '1.9.446', g: 'molestia', d: 'Cerrado un pedido, manda una foto con un comentario largo (sin nada alarmante, la red solo sale si la IA no pregunta): sale el mail "mandó algo más" a la misma persona, sin abrir otro trámite',
    libre: true, props: { ALGO_MAS_ESPERA_MIN: '0' }, nota: 'Corre con EX_SIN_ESCRIBIR apagada: algoMasOPromesa_ no avisa con esa marca. Todo igual va a la memoria (nada real). Desde la 1.9.536 el mail espera ALGO_MAS_ESPERA_MIN minutos en la hoja MailsEspera: acá se pone en 0 para que salga en el momento y se vea.',
    ini: function (cat) { return { tramite: '', nota: 'cerrado:control', datos: { identificacion: exChId_(), _pedidos: [{ t: 'control', ts: Date.now() - 3600000 }] }, previo: ['Listo, ya le pasé su pedido a Pablo. Él le asigna el turno.'] }; },
    pasos: [{ u: 'Le mando las fotos de mis controles de presión de esta semana para que la doctora los vea cuando me den el turno, gracias', foto: { tipo: 'estudio' } }],
    chk: function (r) { const f = []; req(f, r.mails.some(function (m) { return m.a === 'Pablo' && /algo m[aá]s/i.test(m.s); }), 'no salió el mail "Mandó algo más" a Pablo (' + r.mails.map(function (m) { return m.a + ': ' + m.s; }).join(' | ') + ')'); req(f, r.chat.tramite === '' || r.chat.tramite === 'control', 'abrió otro trámite (' + r.chat.tramite + ')'); return f; } });
  /* ===== Casos reales del historial de git que no estaban en la lista pedida ===== */
  E.push({ n: 'E20', v: '1.9.427', g: 'receta', d: 'Remedio de venta libre a demanda (ibuprofeno "solo si me duele"): no pregunta quién lo indicó ni las cajas',
    ini: recetaIni(), pasos: [{ u: 'Necesito la receta del ibuprofeno 600, lo tomo solo si me duele la rodilla' }, { u: 'Listo, es todo' }, { u: 'No la tengo' }],
    chk: function (r) { const f = []; req(f, exChN_(r, /qui[eé]n (se )?lo indic|qui[eé]n se lo|indic[oó] (su|el) m[eé]dico|cu[aá]ntas cajas/i) === 0, 'preguntó quién lo indicó o las cajas: ' + short_(exChTxt_(r), 200)); return f; } });
  E.push({ n: 'E21', props: { FICHA_PRESENTACION: 'no' }, v: '1.9.436', g: 'receta', d: 'A media ficha pide la receta con dos remedios nombrados: no se pierden',
    ini: function (cat) { return { tramite: 'primera_vez', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: exChDatos_(cat, 'primera_vez', 'alergias', { modalidad: 'Virtual', disponibilidad: 'Lunes a viernes por la mañana', _demora_avisada: 'si' }) }, previo: ['¿Tiene alguna alergia a medicamentos o alimentos?'] }; },
    pasos: [{ u: 'No, ninguna. Y necesito las recetas del losartán 50 y del enalapril 10' }],
    chk: function (r) { const f = [], j = JSON.stringify(r.chat.datos) + exChTxt_(r); req(f, /losart[aá]n/i.test(j) && /enalapril/i.test(j), 'se perdió alguno de los dos remedios nombrados: ' + short_(j.slice(-300), 200)); return f; } });
  /* ===================================================================================================================================
   * 1.9.540: escenarios de los cambios de la 1.9.469 a la 1.9.539 (casos reales del 9/12 al 18/12). Ids desde E22. Todos con datos inventados.
   * Cada uno dice la versión que cubre y la red que se espera que salte (si salta no falla, se cuenta en el resumen). Hay tres clases:
   *  - de código: la respuesta sale de una red sin IA (descuento, saludo, "el turno ya lo tuvo"...): tienen que dar siempre lo mismo;
   *  - de IA: el guion provoca el caso y se mira si la IA lo resuelve sola o lo salva una red;
   *  - largos (E22 y E23): la ficha entera con y sin presentación, con un paciente simulado que contesta solo (paso "auto"), con tope de respuestas y de tiempo.
   * =================================================================================================================================== */
  const AUDIO2 = 'Me olvidé de contarle que no fumo ni tomo alcohol, hago gimnasia en el club dos veces por semana, no tuve caídas pero a veces me mareo al levantarme, uso anteojos para leer y me manejo sola con la plata, el teléfono y mis remedios.';
  const fichaIni = function (cat) { return { tramite: '', datos: { identificacion: exChId_({ ficha_clinica: '' }) }, previo: ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'], padron: [] }; };
  const fichaCampos = function (r) { const d = (r.chat.datos || {}).ficha_clinica || {}; return Object.keys(d).filter(function (k) { return k.charAt(0) !== '_' && String(d[k] || '').trim(); }); };
  const fichaMedida = function (r) { return fichaCampos(r).length + ' campos de la ficha, ' + r.autoN + ' respuestas del paciente, ' + r.msgs + ' mensajes'; };
  const PIDE_DERIV = 'Necesito una derivación a cardiología, me dan palpitaciones';
  E.push({ n: 'E22', v: '1.9.530 a 1.9.534', g: 'ficha', largo: true, vueltas: 2, props: { FICHA_PRESENTACION: 'si' },
    d: 'Ficha con presentación (FICHA_PRESENTACION = si): pide presentarse una sola vez y sin el aviso viejo de la ficha; Opus lee el audio largo y anota lo claro; no repregunta lo que contó; "si quiere agregar algo más" una vez; un segundo audio largo suma lo nuevo (segunda lectura). Cuenta los mensajes de la ficha contra E23',
    ini: fichaIni, pasos: [{ u: PIDE_DERIV }, { auto: { max: 30, seg: 215, insertar: [{ en: 8, u: AUDIO2 }] } }], medida: fichaMedida,
    chk: function (r) {
      const f = [], pidio = exChN_(r, /como si estuviera en la consulta/i);
      req(f, pidio === 1, 'el pedido de presentarse salió ' + pidio + ' veces (tiene que ser 1)');
      req(f, exChN_(r, /necesitamos tener su ficha cl[ií]nica completa/i) === 0, 'salió el aviso viejo de la ficha además de la presentación');
      const lect = r.errs.filter(function (x) { return x.tipo === 'ficha_presentacion_leida' && !/segunda/.test(x.cod); })[0];
      req(f, !!lect, 'no se leyó la presentación (sin registro ficha_presentacion_leida)');
      if (lect) {
        req(f, Number(lect.cod) >= 6, 'Opus anotó ' + lect.cod + ' campos de lo que contó (se esperaban 6 o más)');
        const notados = String(lect.det || '').split(' | ')[0].split(', ').map(function (x) { return x.trim(); }), iP = r.sal.filter(function (x) { return /como si estuviera en la consulta/i.test(x.x); })[0], desp = iP ? r.sal.filter(function (x) { return x.paso > iP.paso; }).map(function (x) { return x.x; }).join('\n') : '';
        [['peso', /cu[aá]nto pesa/i], ['altura', /cu[aá]nto mide/i], ['estado_civil', /estado civil/i], ['medicacion', /qu[eé] remedios|qu[eé] medicaci[oó]n|qu[eé] medicamentos/i], ['fam_cardiovascular', /antecedentes familiares|en su familia|familia directa/i], ['patologicos', /qu[eé] enfermedades|enfermedades que tiene/i]].forEach(function (p) {
          if (notados.indexOf(p[0]) >= 0) req(f, !p[1].test(desp), 'repreguntó ' + p[0] + ' que ya había contado');
        });
      }
      const g = exChN_(r, /si quiere agregar algo m[aá]s/i); req(f, g === 1, '"si quiere agregar algo más" salió ' + g + ' veces (tiene que ser 1)');
      req(f, r.errs.some(function (x) { return x.tipo === 'ficha_presentacion_leida' && /segunda/.test(x.cod); }), 'el segundo audio largo no se leyó otra vez (sin "segunda lectura")');
      // 1.9.572 (BotHaiku10, E22 con Haiku): la paciente nunca pide una persona; un mail de derivación o el chat en manos del equipo es un error, aunque lo demás pase
      const mDer = r.mails.filter(function (m) { return /Pide hablar con alguien|Te derivan un chat/i.test(m.s); });
      req(f, !mDer.length, 'derivó sin que lo pidiera: ' + mDer.map(function (m) { return m.a + ': ' + m.s; }).join(' / '));
      req(f, r.chat.estado !== 'humano', 'el chat terminó en manos del equipo sin que lo pidiera');
      return f;
    } });
  E.push({ n: 'E23', v: '1.9.530 (control)', g: 'ficha', largo: true, vueltas: 2, props: { FICHA_PRESENTACION: 'no' },
    d: 'La misma charla con la ficha de siempre (FICHA_PRESENTACION = no): sirve para comparar mensajes y campos anotados con E22. Tiene que salir el aviso viejo una vez y nada de presentación',
    ini: fichaIni, pasos: [{ u: PIDE_DERIV }, { auto: { max: 30, seg: 215, insertar: [{ en: 8, u: AUDIO2 }] } }], medida: fichaMedida,
    chk: function (r) {
      const f = [];
      req(f, !r.errs.some(function (x) { return /^(ficha_presentacion|aviso_ficha_presentacion)/.test(x.tipo); }), 'con FICHA_PRESENTACION = no salió la presentación');
      req(f, exChN_(r, /como si estuviera en la consulta/i) === 0, 'pidió que se presente con la llave apagada');
      const av = exChN_(r, /necesitamos tener su ficha cl[ií]nica completa/i); req(f, av === 1, 'el aviso de la ficha salió ' + av + ' veces (tiene que ser 1)');
      return f;
    } });
  /* ===== Hub: instrucción del equipo ===== */
  const instrIni = function (cat) { return { tramite: 'derivacion_especialista', pendientes: [], datos: { identificacion: exChId_(), derivacion_especialista: { especialidad: 'Hepatología' }, _instr: { t: 'Iniciar derivación a especialista (derivacion_especialista). Tener en cuenta: Hepatologo', ts: Date.now(), tr: 'derivacion_especialista', quien: 'Pablo' } }, previo: ['Hola, le escribo del consultorio por la derivación a Hepatología. ¿Para qué la necesita?'], padron: [] }; };
  E.push({ n: 'E24', v: '1.9.536 y 1.9.538', g: 'hub', d: 'Iniciar derivación (Hepatólogo) desde el hub y el paciente cuenta el motivo: la IA no pasa a otra orden y la derivación cierra con el mail a Natalia. Red esperada: instruccion_mantiene',
    ini: instrIni, pasos: [{ u: 'Me salieron mal las enzimas del hígado en los análisis y mi médico de cabecera dijo que tengo que ver a un hepatólogo' }, { auto: { max: 3 } }],
    chk: function (r) {
      const f = [], oo = (r.chat.datos || {}).otra_orden || {};
      req(f, !oo.para_que && !oo.que_necesita, 'se cargó una otra_orden (' + JSON.stringify(oo).slice(0, 100) + ')');
      req(f, exChN_(r, /bast[oó]n|kinesio|silla de ruedas|qu[eé] necesita exactamente/i) === 0, 'preguntó por otra orden: ' + short_(exChTxt_(r), 160));
      req(f, r.mails.some(function (m) { return m.a === 'Natalia' && /Derivaci/i.test(m.s); }), 'no salió la derivación a Natalia (mails: ' + r.mails.map(function (m) { return m.a + ': ' + m.s; }).join(' | ') + ')');
      return f;
    } });
  E.push({ n: 'E25', v: '1.9.538', g: 'hub', d: 'Con la instrucción de derivación activa, pide algo nuevo con todas las letras ("además necesito la orden para una silla de ruedas"): sí cambia o lo deja en la cola. No tiene que saltar instruccion_mantiene',
    ini: instrIni, pasos: [{ u: 'Además necesito la orden para una silla de ruedas' }],
    chk: function (r) {
      const f = [], j = JSON.stringify([r.chat.tramite, r.chat.pend, r.chat.datos.otra_orden || '', r.chat.datos.insumos || '']);
      req(f, /otra_orden|insumos/.test(j), 'el pedido nuevo se perdió (tramite "' + r.chat.tramite + '", pendientes "' + r.chat.pend + '")');
      req(f, r.errs.every(function (x) { return x.tipo !== 'instruccion_mantiene'; }), 'saltó instruccion_mantiene con un pedido nuevo');
      return f;
    } });
  E.push({ n: 'E26', v: '1.9.475 y 1.9.476', g: 'hub', d: 'Iniciar receta desde el hub con datos del equipo ("ya se atendió con la Dra.", remedios nombrados): la receta arranca con "Anoté: Enalapril, Losartán" y no pregunta si ya se atendió. Red esperada: instruccion_dato',
    ini: function (cat) { return { tramite: '', pendientes: [], datos: { identificacion: exChId_() }, previo: ['Hola, le escribimos del consultorio por sus recetas de Enalapril y Losartán. ¿Me manda las fotos de las cajas?'], padron: [] }; },
    pasos: [{ u: 'Hola, sí, necesito esas recetas',
      antes: function (wa) { // lo que hace hubInstruccionEnviar al mandar la instrucción (sin el envío ni assertOwner_)
        const fl = chatRow_(wa), c = readChat_(fl.sh, fl.row), d = JSON.parse(c.datos || '{}'), ctx = 'Ya se atendió con la Dra. Angel. Necesita recetas de Enalapril 10 mg y Losartán 50 mg';
        d._instr = { t: 'Iniciar receta (receta). Tener en cuenta: ' + ctx, ts: Date.now(), tr: 'receta', quien: 'Natalia' };
        const anoto = instrDatos_(d, ctx, 'receta'); if (anoto) logError_(wa, 'instruccion_dato', anoto, ctx);
        c.datos = JSON.stringify(d); delete c._datos; recetaPedidaGuardar_(c, d, ctx); c.datos = JSON.stringify(d); delete c._datos; c.tramite = 'receta'; writeChat_(fl.sh, fl.row, c);
      } }],
    chk: function (r) {
      const f = [], t = exChTxt_(r);
      req(f, /enalapril/i.test(t) && /losart[aá]n/i.test(t), 'no anotó los remedios que escribió el equipo: ' + short_(t, 200));
      req(f, exChN_(r, /ya se atendi[oó]|primera consulta|se atendi[oó] alguna vez/i) === 0, 'preguntó si ya se atendió, que el equipo ya dijo');
      return f;
    } });
  /* ===== Recetas (1.9.469 a 1.9.538) ===== */
  const stR = function (L, paso, extra) { return Object.assign({ lista: L, cola: [], actual: null, paso: paso, modo: 'junto', adjs: [], dias: '', diasTxt: '', repDias: 0, fotos: [] }, extra || {}); };
  const recetaEn = function (st, extra, ident, prim, previo) { return function (cat) { return { tramite: 'receta', pendientes: [], datos: Object.assign({ identificacion: exChId_(ident), receta: { primera_consulta: prim || 'Sí' }, _receta: st }, extra || {}), previo: previo || [], padron: [] }; }; };
  const itRc = function (droga, mg, x, extra) { return Object.assign({ droga: droga, mg: mg, forma: 'comprimidos', x_caja: x, por_dia: '1', cajas: '1', indico: 'La Dra. Angel', foto: 'no sabe', origen: 'texto' }, extra || {}); };
  const nomsRc = function (r) { const st = (r.chat.datos || {})._receta || {}; return [].concat(st.lista || [], st.actual ? [st.actual] : [], st.cola || []).map(function (x) { return String(x.droga || '') + ' ' + String(x.mg || ''); }); };
  E.push({ n: 'E27', v: '1.9.538 (A66)', g: 'receta', d: 'A "¿Es Alendronato?" contesta "Y Tafirol 1 g c 50": es otro remedio, va a la cola con su dosis y se repite la pregunta. Red esperada: receta_otro_en_confirma',
    ini: recetaEn(stR([], 'campo:nombre', { actual: { droga: 'Alendronatto', sugerido: 'Alendronato', mg: '70 mg', forma: 'comprimidos', x_caja: '4', origen: 'escrito' }, modo: 'uno' })),
    pasos: [{ u: 'Y Tafirol 1 g c 50' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r), st = (r.chat.datos || {})._receta || {};
      req(f, /Anot[eé] tambi[eé]n Tafirol/i.test(t), 'no anotó el otro remedio aparte: ' + short_(t, 160));
      req(f, /Alendronato/.test(t), 'no volvió a preguntar por el Alendronato');
      req(f, (st.cola || []).some(function (x) { return /tafirol/i.test(x.droga || '') && /50/.test(x.x_caja || ''); }), 'el Tafirol no quedó en la cola con su caja: ' + JSON.stringify((st.cola || []).map(function (x) { return [x.droga, x.mg, x.x_caja]; })));
      return f;
    } });
  E.push({ n: 'E28', v: '1.9.538 (A66)', g: 'receta', d: 'En la lista final: "El Tafirol está mal / Tafirol 1 g x 50": se corrige comparando con lo anotado, sin preguntar qué dato está mal. Red esperada: receta_corregida_texto',
    ini: recetaEn(stR([itRc('Tafirol', '500 mg', '20', { cajas: '2', cajas_auto: true }), itRc('Enalapril', '10 mg', '30')], 'corregir_lista')),
    pasos: [{ u: 'El Tafirol está mal\nTafirol 1 g x 50' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r), it = (((r.chat.datos || {})._receta || {}).lista || []).filter(function (x) { return /tafirol/i.test(x.droga || ''); })[0] || {};
      req(f, /Listo, correg[ií] Tafirol/i.test(t), 'no corrigió sin preguntar: ' + short_(t, 160));
      req(f, /1 ?g/i.test(it.mg || '') && /50/.test(it.x_caja || ''), 'dosis o caja sin corregir (' + (it.mg || '') + ' / ' + (it.x_caja || '') + ')');
      return f;
    } });
  const L_ENV = [itRc('Rosuvastatina', '20 mg', '30', { cajas: '2' }), itRc('Telmisartan', '80 mg', '28', { cajas: '2' })];
  const revivir = function (wa) { // otra ejecución que había leído el chat antes del envío vuelve a escribir la lista vieja (1.9.501)
    const fl = chatRow_(wa), c = readChat_(fl.sh, fl.row), d = JSON.parse(c.datos || '{}'); d._receta = stR(L_ENV, 'final'); c.datos = JSON.stringify(d); delete c._datos; c.tramite = 'receta'; writeChat_(fl.sh, fl.row, c);
  };
  E.push({ n: 'E29', v: '1.9.514 y 1.9.535 (A64)', g: 'receta', d: 'Receta ya mandada, la lista vieja vuelve a aparecer y la paciente escribe "Hola": no sale "No entendí qué cambiar" ni la lista otra vez. Redes esperadas: receta_revivida, receta_saludo',
    ini: recetaEn(stR(L_ENV, 'final')), pasos: [{ u: 'Sí, enviar' }, { u: 'Hola', antes: revivir }],
    chk: function (r) {
      const f = [], t = exChTxt_(r, 2);
      req(f, r.mails.filter(function (m) { return m.a === 'Natalia' && !/^\[Para /.test(m.s); }).length === 1, 'la solicitud a Natalia salió ' + r.mails.filter(function (m) { return m.a === 'Natalia' && !/^\[Para /.test(m.s); }).length + ' veces (tiene que ser 1)');
      req(f, !/No entend[ií] qu[eé] cambiar|Esta es su solicitud/i.test(t), 'el "Hola" fue a la lista vieja: ' + short_(t, 160));
      return f;
    } });
  E.push({ n: 'E30', v: '1.9.535 (A64)', g: 'receta', d: 'Muestra de 7 comprimidos y "necesito una por día para un mes": avisa que hacen falta 5 cajas. Red esperada: receta_para_mes',
    ini: recetaEn(stR([{ droga: 'Racorval A (valsartán + amlodipina)', mg: '160/5 mg', forma: 'comprimidos', x_caja: '7', por_dia: '', cajas: '1', indico: 'La Dra. Angel', foto: 'si', origen: 'foto' }], 'final')),
    pasos: [{ u: 'necesito una por día para un mes' }],
    chk: function (r) { const f = []; req(f, /hacen falta 5 cajas/i.test(exChTxt_(r)), 'no avisó que 7 no alcanzan: ' + short_(exChTxt_(r), 200)); return f; } });
  E.push({ n: 'E31', v: '1.9.535 (A65)', g: 'receta', d: 'Dice por audio "no me hacen el descuento del 100% de este remedio": no arma la receta, se lo pasa a la Dra. (chat al equipo). Red esperada: consulta_dra',
    ini: recetaEn(stR([], 'juntar')), pasos: [{ u: '🎤 Hola, en la farmacia no me hacen el descuento del 100% de este remedio que me dio la doctora. ¿Cómo hago para que PAMI me lo cubra?' }],
    chk: function (r) {
      const f = []; req(f, /se lo paso a la Dra/i.test(exChTxt_(r)), 'no se lo pasó a la Dra.: ' + short_(exChTxt_(r), 160));
      req(f, r.chat.estado === 'humano', 'el chat no pasó al equipo (estado ' + r.chat.estado + ')');
      req(f, !/solicitud de recetas|Tengo anotados? (estos|este)/i.test(exChTxt_(r)), 'armó la receta'); return f;
    } });
  E.push({ n: 'E32', v: '1.9.509 y 1.9.510', g: 'receta', d: 'Pide que la Dra. le recete algo para el dolor lumbar "lo que ella considere": regla CONSULTAS PARA LA DRA., sin receta ni ficha, etiqueta "Revisar Dra.". Red esperada: consulta_dra',
    ini: function (cat) { return { tramite: '', datos: { identificacion: exChId_() }, previo: ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'], padron: [] }; },
    pasos: [{ u: 'Hola, en la última consulta la doctora me dio un antihistamínico para la picazón pero no me acuerdo cómo se llama. Además me duele mucho la zona lumbar y quisiera que la doctora me recete algo, lo que ella considere' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r); req(f, /se lo paso a la Dra/i.test(t), 'no lo derivó a la Dra.: ' + short_(t, 200));
      req(f, !/ficha|48 horas|primera consulta|se atendi[oó]/i.test(t), 'salió el aviso de ficha, la demora o la pregunta de la receta');
      req(f, r.chat.etiquetas.indexOf('Revisar Dra.') >= 0, 'sin la etiqueta "Revisar Dra." (' + r.chat.etiquetas.join(',') + ')'); return f;
    } });
  E.push({ n: 'E33', v: '1.9.521, 1.9.522 y 1.9.538 (A68)', g: 'receta', d: 'El bot pide la indicación del psicofármaco y contesta "me lo recetó el psiquiatra": se toma como "no la tengo", sigue la receta, sin "que tenga buen día" y con el aviso largo una sola vez. Redes esperadas: receta_ind_dicha, receta_psico_corto',
    ini: recetaEn(stR([itRc('Neuryl (clonazepam)', '0,25 %', '20 ml', { forma: 'gotas', por_dia: '10 gotas', indico: '', nuevo: true }), itRc('Losartán', '50 mg', '30')], 'ind'), null, { atendido_dra: 'no (18/12/2026)' }, 'No', ['Neuryl (clonazepam) es un psicofármaco, por eso necesito la receta o la hoja del médico que se lo indicó. ¿Tiene la foto? [No la tengo]']),
    pasos: [{ u: 'El Neuril me lo recetó el psiquiatra. Los otros remedios los médicos de la presión, la doctora clínica donde trabajaba. ¿Algo más, por favor?' }, { auto: { receta: true, max: 3 } }],
    chk: function (r) {
      const f = [], t = exChTxt_(r);
      req(f, !/que tenga (un )?buen d[ií]a|con eso ya tengo lo que necesitamos/i.test(t), 'la IA se despidió con la receta sin terminar: ' + short_(t, 200));
      const n = exChN_(r, /es un psicof[aá]rmaco/i); req(f, n <= 1, 'el aviso del psicofármaco salió ' + n + ' veces (una sola)');
      return f;
    } });
  E.push({ n: 'E34', v: '1.9.502', g: 'receta', d: 'Primera receta por el chat sin ningún remedio: "es repetir las que ya me emitió la Dra., ¿hace falta mandar fotos?": se le pide la lista o las fotos (no "no hace falta"). Con "Ok gracias" después, solo 👍. Red esperada: receta_primera_lista',
    ini: recetaEn(stR([], 'juntar')), pasos: [{ u: 'Es repetir las que ya me emitió la Dra., ¿hace falta mandar fotos?' }, { u: 'Ok gracias' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r, 1);
      req(f, /primera vez que pide recetas|nombre de cada remedio|foto de cada caja/i.test(t), 'no le pidió la lista o las fotos: ' + short_(t, 200));
      req(f, !/no hace falta|Natalia le escribe|le prepara las recetas/i.test(t), 'le dijo que no hace falta o que Natalia le escribe');
      req(f, (r.pasos[1] || { sal: [] }).sal.length === 0, 'el "Ok gracias" tuvo respuesta con texto (tiene que ser solo 👍)'); return f;
    } });
  E.push({ n: 'E35', v: '1.9.513', g: 'receta', d: 'Pide 7 remedios sin haberse atendido con la Dra. (máximo 5): se le pide elegir una sola vez y, si insiste, la lista sigue. Red esperada: receta_mas_de_5',
    ini: function (cat) { return { tramite: '', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }) }, previo: ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'], padron: [] }; },
    pasos: [{ u: 'Necesito recetas de losartán 50, enalapril 10, atorvastatina 20, omeprazol 20, aspirina 100, metformina 850 y levotiroxina 75' }, { u: 'Los necesito todos, no puedo dejar ninguno' }, { u: 'Listo, es todo' }],
    chk: function (r) {
      const f = [], n = exChN_(r, /hasta 5 remedios/i); req(f, n <= 1, 'le pidió elegir ' + n + ' veces (una sola)');
      req(f, n >= 1 || r.errs.some(function (x) { return x.tipo === 'receta_mas_de_5'; }), 'nunca avisó el límite de 5'); return f;
    } });
  E.push({ n: 'E36', v: '1.9.515', g: 'receta', d: 'Lista escrita con tiras de glucosa y una insulina entre los remedios: no se tira entera, quedan los remedios y los insumos van como nota. Red esperada: receta_lista_otra_cosa',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas de ATORVASTATINA 50 Mg - LOSARTAN 50 Mg - ENALAPRIL 10 Mg - TIRAS PARA MEDIR LA GLUCOSA - INSULINA' }, { u: 'Listo, es todo' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r), j = nomsRc(r).join(' ') + ' ' + t; req(f, /atorvastatina/i.test(j) && /losart[aá]n/i.test(j) && /enalapril/i.test(j), 'se perdió alguno de los tres remedios: ' + short_(j, 200));
      req(f, !/no entend[ií]|otra cosa/i.test(exChTxt_(r, 1)), 'tiró la lista entera: ' + short_(exChTxt_(r, 1), 160)); return f;
    } });
  E.push({ n: 'E37', v: '1.9.520', g: 'receta', d: '"Gracias" con la lista armada es su Listo: sigue con el bloque de preguntas (no solo 👍). Red esperada: receta_gracias_listo',
    ini: recetaIni(), pasos: [{ u: 'Necesito las recetas del losartán 50 y del enalapril 10' }, { u: 'Gracias' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r, 2); req(f, (r.pasos[1] || { sal: [] }).sal.length >= 1, 'el "Gracias" quedó solo con 👍, la receta sigue abierta sin pasar al bloque');
      req(f, /Anot|Me faltan|Revis[eé]|Tengo anotados?/i.test(t), 'no siguió con el resumen o el bloque: ' + short_(t, 160)); return f;
    } });
  E.push({ n: 'E38', v: '1.9.520', g: 'receta', d: 'A "¿Es Tramadol?" contesta solo "Gracias": no es un remedio, se repite la pregunta una vez. Red esperada: receta_cortesia_confirma',
    ini: recetaEn(stR([], 'campo:nombre', { actual: { droga: 'Tramadool', sugerido: 'Tramadol', mg: '50 mg', forma: 'comprimidos', x_caja: '20', origen: 'escrito' }, modo: 'uno' })), pasos: [{ u: 'Gracias' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r), st = (r.chat.datos || {})._receta || {};
      req(f, /Tramadol/.test(t), 'no repitió la pregunta por el Tramadol: ' + short_(t, 160));
      req(f, !/gracias/i.test(JSON.stringify(st.lista || [])) && !/gracias/i.test(String((st.actual || {}).droga || '')), '"Gracias" quedó como remedio'); return f;
    } });
  E.push({ n: 'E39', v: '1.9.512', g: 'receta', d: 'Pantoprazol 40 mg sin decir la forma: no queda inyectable (ampollas) si nadie lo dijo. El catálogo de la hoja Medicamentos no está en el examen: lo infiere la IA de presentaciones. Red esperada: receta_forma_inferida',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas del pantoprazol 40 mg y del omeprazol 20 mg, uno por día cada uno' }, { u: 'Listo, es todo' }],
    chk: function (r) { const f = []; req(f, !/ampolla|inyectable|\bvial\b/i.test(exChTxt_(r)), 'el pantoprazol quedó inyectable sin que nadie lo dijera: ' + short_(exChTxt_(r), 200)); return f; } });
  E.push({ n: 'E40', v: '1.9.486', g: 'receta', d: 'Pide 4 remedios y después "Solo la Quidex, los otros ya los tengo con mi cardiólogo": quedan solo la Quidex y no se pregunta nada de los otros. Red esperada: receta_solo_estos',
    ini: recetaIni(), pasos: [{ u: 'Necesito recetas de losartán 50, enalapril 10, amlodipina 5 y la crema Quidex' }, { u: 'Solo la Quidex, los otros ya los tengo con mi cardiólogo' }, { u: 'Listo, es todo' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r, 3); req(f, !/\d\.\s*(losart|enalapril|amlodipina)/i.test(t), 'el bloque pregunta por los remedios que dijo que no necesita: ' + short_(t, 200));
      req(f, /quidex/i.test(exChTxt_(r, 2) + t + nomsRc(r).join(' ')), 'la Quidex no quedó en la lista'); return f;
    } });
  const antIni = function (L, dias) { return function (cat) { return { tramite: '', datos: { identificacion: exChId_(), _receta_ant: { lista: L, ts: Date.now() - dias * 86400000, id: 'ant_ex' } }, previo: ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'], padron: [] }; }; };
  E.push({ n: 'E41', v: '1.9.516', g: 'receta', d: 'Pidió ciprofloxacina hace 2 días y escribe "necesito una receta": no se le ofrece repetir un antibiótico (¿Sigue con la misma medicación?). Red esperada: receta_ant_no_ofrecida',
    ini: antIni([itRc('Ciprofloxacina', '500 mg', '14', { por_dia: '2' })], 2), pasos: [{ u: 'Necesito una receta' }],
    chk: function (r) { const f = [], t = exChTxt_(r); req(f, !/misma medicaci[oó]n|Ciprofloxacina/i.test(t), 'le ofreció repetir el antibiótico de hace 2 días: ' + short_(t, 200)); return f; } });
  E.push({ n: 'E42', v: '1.9.516', g: 'receta', d: 'Camino feliz de la lista anterior (losartán de hace 30 días): se ofrece, toca "Sí, la misma" y escribe "Era para otra receta: Iruxol": se descarta la anterior y sigue con el Iruxol. Red esperada: receta_otra_no_la_misma',
    ini: antIni([itRc('Losartán', '50 mg', '30')], 30), pasos: [{ u: 'Necesito una receta' }, { btn: 'rc_rep_si', t: 'Sí, la misma' }, { u: 'Era para otra receta: Iruxol' }],
    chk: function (r) {
      const f = []; req(f, /misma medicaci[oó]n|Losart[aá]n/i.test(exChTxt_(r, 1)), 'no ofreció la lista anterior de hace 30 días: ' + short_(exChTxt_(r, 1), 160));
      req(f, /iruxol/i.test(exChTxt_(r, 3) + nomsRc(r).join(' ')), 'no sigue con el Iruxol: ' + short_(exChTxt_(r, 3), 160));
      req(f, !/losart/i.test(nomsRc(r).join(' ')), 'el Losartán quedó en la lista que pidió ahora'); return f;
    } });
  /* ===== Turnos (1.9.478 a 1.9.535) ===== */
  const controlIni = function (previo, extra, props) { return function (cat) { return { tramite: 'control', datos: { identificacion: exChId_(), control: Object.assign({ motivo_control: 'control de rutina', modalidad: 'Virtual', _demora_avisada: 'si' }, extra || {}) }, previo: previo || ['¿Qué días y en qué horario puede?'] }; }; };
  E.push({ n: 'E43', v: '1.9.535 (A69)', g: 'turno', d: 'En una derivación en curso dice "en cuanto tenga la orden de la cardióloga pido el turno con la Dra.": no se encola un turno de primera vez ni se pregunta la modalidad. Red esperada: ninguna (si saltara turno_encolado_codigo, falla)',
    ini: function (cat) { return { tramite: 'derivacion_especialista', pendientes: [], datos: { identificacion: exChId_(), derivacion_especialista: { especialidad: 'Cardiología' } }, previo: ['¿Para qué necesita la derivación a Cardiología?'], padron: [] }; },
    pasos: [{ u: 'Es por palpitaciones. En cuanto tenga la orden de la cardióloga pido el turno con la Dra.' }],
    chk: function (r) {
      const f = [], j = JSON.stringify([r.chat.tramite, r.chat.pend, r.chat.datos._espera || '']);
      req(f, !/primera_vez|control/.test(j), 'se encoló un turno que no pidió (' + j + ')');
      req(f, !r.errs.some(function (x) { return x.tipo === 'turno_encolado_codigo'; }), 'saltó turno_encolado_codigo');
      req(f, exChN_(r, /presencial|virtual|modalidad/i) === 0, 'preguntó la modalidad del turno: ' + short_(exChTxt_(r), 160)); return f;
    } });
  E.push({ n: 'E44', v: '1.9.523 (A51)', g: 'turno', d: 'Con un control en curso: "Estaba pendiente de enviarlo, el turno ya lo tuvo": un solo mensaje, el turno se saca y lo que mandó le llega a Pablo como "Mandó algo más". Red esperada: turno_ya_hecho',
    ini: controlIni(['¿Me cuenta para qué es el control?'], { motivo_control: '' }), pasos: [{ u: 'Estaba pendiente de enviarlo, el turno ya lo tuvo' }],
    chk: function (r) {
      const f = []; req(f, exChN_(r, /qu[eé] d[ií]as|horario/i) === 0, 'pidió días y horarios de un turno que ya tuvo: ' + short_(exChTxt_(r), 160));
      req(f, r.msgs === 1, 'salieron ' + r.msgs + ' mensajes (tiene que ser 1)');
      req(f, r.mails.some(function (m) { return m.a === 'Pablo' && /algo m[aá]s/i.test(m.s); }), 'lo que mandó no le llegó a Pablo');
      req(f, r.chat.tramite === '', 'el turno no se sacó (tramite "' + r.chat.tramite + '")'); return f;
    } });
  E.push({ n: 'E45', v: '1.9.523 (A51)', g: 'turno', d: '"Hola, quiero confirmar el turno virtual que tengo hoy": pasa enseguida a Pablo y no pide días ni horarios. Red esperada: turno_confirmar',
    ini: controlIni(['¿Me cuenta para qué es el control?'], { motivo_control: '' }), pasos: [{ u: 'Hola, quiero confirmar el turno virtual que tengo hoy' }],
    chk: function (r) {
      const f = []; req(f, r.chat.estado === 'humano', 'no pasó a Pablo (estado ' + r.chat.estado + ')');
      req(f, exChN_(r, /qu[eé] d[ií]as|horario/i) === 0, 'pidió disponibilidad: ' + short_(exChTxt_(r), 160)); return f;
    } });
  E.push({ n: 'E46', v: '1.9.482 (turnoDeOtro_)', g: 'turno', d: 'Con el control en curso: "el martes 15 tengo turno en la agencia de PAMI, ese día no puedo": es un día que no puede, el turno con la Dra. no se cancela y se cierra con el mail a Pablo. Red esperada: turno_de_otro',
    ini: controlIni(), pasos: [{ u: 'El martes 15 tengo turno en la agencia de PAMI, ese día no puedo, el resto de la semana a la mañana' }],
    chk: function (r) {
      const f = []; req(f, r.chat.tramite === 'control' || /^cerrado:control/.test(r.chat.nota), 'el control se dejó de gestionar (tramite "' + r.chat.tramite + '", nota "' + r.chat.nota + '")');
      req(f, r.mails.some(function (m) { return m.a === 'Pablo'; }) || r.chat.tramite === 'control', 'no salió el mail a Pablo ni sigue el control'); return f;
    } });
  E.push({ n: 'E47', v: '1.9.373 y 1.9.491', g: 'turno', props: { TURNOS_PRESENCIALES: 'no' }, d: 'Presencial en pausa: a "¿le sirve virtual o escribir la última semana de diciembre?" contesta "Presencial. ¿Antes no hay?": se contesta que para presencial no hay antes y el turno queda abierto; después elige virtual y sigue. Red esperada: presencial_pregunta',
    ini: function (cat) { return { tramite: 'control', datos: { identificacion: exChId_(), control: exChDatos_(cat, 'control', 'modalidad') }, previo: ['Le cuento que en este momento la agenda de la Dra. está muy cargada. Para enero no estamos dando turnos presenciales. En diciembre todavía hay turnos virtuales. ¿Le sirve uno virtual, o prefiere escribirnos la última semana de diciembre? [Virtual | Prefiero esperar]'] }; },
    pasos: [{ u: 'Presencial. ¿Antes no hay?' }, { u: 'Mejor virtual entonces' }],
    chk: function (r) {
      const f = []; req(f, /para presencial no hay antes|no estamos dando turnos presenciales|agenda 2027/i.test(exChTxt_(r, 1)) && !/tarda m[aá]s de un mes|se lo asigna igual/i.test(exChTxt_(r, 1)), 'no le dijo que para presencial no hay antes (o dijo que hay presencial con demora): ' + short_(exChTxt_(r, 1), 160));
      req(f, !/escr[ií]banos la [uú]ltima semana|le escribimos|queda anotado/i.test(exChTxt_(r, 1)), 'cerró el turno con una pregunta abierta');
      req(f, /d[ií]as|horario|virtual/i.test(exChTxt_(r, 2)), 'al elegir virtual no siguió con el turno: ' + short_(exChTxt_(r, 2), 160)); return f;
    } });
  E.push({ n: 'E48', v: '1.9.478 y 1.9.484', g: 'turno', d: 'Primera vez: contesta la modalidad con "Por zoom" y después "no tengo problema con ningún horario": se anota Virtual y la disponibilidad, y no se insiste con días y horarios. Redes esperadas: disponibilidad_codigo',
    ini: function (cat) { return { tramite: 'primera_vez', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: exChDatos_(cat, 'primera_vez', 'modalidad') }, previo: ['¿Prefiere el turno presencial o virtual?'] }; },
    pasos: [{ u: 'Por zoom' }, { u: 'No tengo problema con ningún horario, el que sea' }],
    chk: function (r) {
      const f = [], d = (r.chat.datos || {}).primera_vez || {};
      const cerr = /^cerrado:primera_vez/.test(r.chat.nota || '') && r.mails.some(function (m) { return /virtual/i.test(m.s); }); // cerrado: los datos ya no están en el chat, queda el mail a Pablo con la modalidad
      req(f, cerr || /virtual|zoom/i.test(d.modalidad || ''), 'la modalidad no quedó en Virtual (' + (d.modalidad || '') + ')');
      req(f, cerr || String(d.disponibilidad || '').trim() !== '', 'la disponibilidad no quedó anotada');
      req(f, !/qu[eé] d[ií]as|d[ií]as de la semana|en qu[eé] horario/i.test(exChTxt_(r, 2)), 'insistió con días y horarios: ' + short_(exChTxt_(r, 2), 160)); return f;
    } });
  E.push({ n: 'E49', v: '1.9.482 (estadoCivilDeTexto_)', g: 'ficha', props: { FICHA_PRESENTACION: 'no' }, d: 'La ficha pregunta el estado civil y contesta "Divorciado": se anota con esa palabra y no se vuelve a preguntar (tampoco "¿casado, soltero…?"). Red esperada: estado_civil_codigo',
    ini: function (cat) { return { tramite: 'primera_vez', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: exChDatos_(cat, 'primera_vez', 'estado_civil', { modalidad: 'Virtual', disponibilidad: 'Lunes a viernes por la mañana', _demora_avisada: 'si', peso: '70 kg', altura: '1,70 m' }) }, previo: ['¿Cuál es su estado civil?'] }; },
    pasos: [{ u: 'Divorciado' }],
    chk: function (r) {
      const f = [], d = (r.chat.datos || {}).primera_vez || {};
      req(f, /divorci/i.test(d.estado_civil || ''), 'el estado civil no quedó anotado (' + (d.estado_civil || '') + ')');
      req(f, exChN_(r, /estado civil|casado.*soltero/i) === 0, 'volvió a preguntar el estado civil: ' + short_(exChTxt_(r), 160)); return f;
    } });
  E.push({ n: 'E50', v: '1.9.499', g: 'turno', d: 'Pide una receta y, aparte, "necesito un turno con la doctora": el turno no se pierde, queda en curso, en la cola o esperando la ficha. Red esperada: turno_encolado_codigo (si la IA no lo tomó sola)',
    ini: function (cat) { return { tramite: '', datos: { identificacion: exChId_() }, previo: ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'], padron: [] }; },
    pasos: [{ u: 'Necesito una receta de enalapril 10' }, { u: 'Y también necesito un turno con la doctora' }],
    chk: function (r) {
      const f = [], j = JSON.stringify([r.chat.tramite, r.chat.pend, r.chat.datos._espera || '', r.chat.nota]);
      req(f, /control|primera_vez/i.test(j), 'el turno se perdió (tramite "' + r.chat.tramite + '", pendientes "' + r.chat.pend + '")'); return f;
    } });
  /* ===== La ficha es obligatoria y los pedidos (1.9.482 a 1.9.518) ===== */
  const esperaFicha = function (previo, esp, extra) { return function (cat) { return { tramite: 'ficha_clinica', datos: Object.assign({ identificacion: exChId_({ ficha_clinica: '' }), _espera: esp }, extra || {}), previo: previo, padron: [] }; }; };
  E.push({ n: 'E51', v: '1.9.488, 1.9.497 y 1.9.518', g: 'ficha', props: { FICHA_PRESENTACION: 'no' }, d: 'A media ficha de una receta: "la completo en otro momento, mándeme la receta nomás" (sale el requisito sin mandar nada) y después "la doctora ya tiene toda mi historia clínica" (el requisito, una sola vez, con la pregunta siguiente). Redes esperadas: ficha_postergada, ficha_ya_tiene',
    ini: esperaFicha(['¿Cuánto pesa y cuánto mide, aunque sea aproximado?'], 'receta'),
    pasos: [{ u: 'La ficha la completo en otro momento, mándeme la receta nomás' }, { u: 'La doctora ya tiene toda mi historia clínica, ya le di todos mis datos' }, { u: 'La doctora ya tiene mi historia clínica, se lo dije' }],
    chk: function (r) {
      const f = []; req(f, /requisito del consultorio/i.test(exChTxt_(r, 1)), 'no dijo que la ficha es un requisito: ' + short_(exChTxt_(r, 1), 160));
      req(f, !r.mails.some(function (m) { return m.a === 'Natalia'; }), 'salió la solicitud a Natalia con la ficha sin terminar');
      req(f, /requisito del consultorio/i.test(exChTxt_(r, 2)), 'al decir que la Dra. ya tiene la historia no le dijo que es un requisito: ' + short_(exChTxt_(r, 2), 160));
      req(f, !/tener la ficha completa/i.test(exChTxt_(r, 3)), 'repitió el requisito una segunda vez'); return f;
    } });
  E.push({ n: 'E52', v: '1.9.505', g: 'ficha', props: { FICHA_PRESENTACION: 'no' }, d: 'La ficha pregunta por antecedentes familiares y contesta "mis padres del corazón, un hermano con un ACV, lo único que sé": lo que no nombró queda "No recuerdo" y no se vuelven a preguntar diabetes, cáncer ni demencia. Red esperada: fam_lo_unico',
    ini: function (cat) { return { tramite: 'primera_vez', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: exChDatos_(cat, 'primera_vez', 'fam_cardiovascular', { modalidad: 'Virtual', disponibilidad: 'Lunes a viernes por la mañana', _demora_avisada: 'si' }) }, previo: ['¿En su familia directa (padres, hermanos o hijos) hubo problemas del corazón, diabetes, cáncer o demencia?'] }; },
    pasos: [{ u: 'Mis padres del corazón, un hermano con un ACV, lo único que sé' }],
    chk: function (r) {
      const f = [], d = (r.chat.datos || {}).primera_vez || {};
      req(f, /^cerrado:/.test(r.chat.nota || '') || ['fam_cardiovascular', 'fam_diabetes', 'fam_cancer', 'fam_demencia'].every(function (k) { return String(d[k] || '').trim(); }), 'quedó alguno de los cuatro sin anotar: ' + JSON.stringify([d.fam_cardiovascular, d.fam_diabetes, d.fam_cancer, d.fam_demencia]));
      req(f, exChN_(r, /diabetes|c[aá]ncer|demencia/i) === 0, 'volvió a preguntar lo que ya dijo que no sabe: ' + short_(exChTxt_(r), 160)); return f;
    } });
  E.push({ n: 'E53', v: '1.9.485 y 1.9.514', g: 'derivacion', d: 'Derivación con el motivo contado de corrido ("estoy toda brotada hace una semana, me pica y me duele"): el motivo se anota aunque la IA no lo anote y no se vuelve a preguntar; el síntoma llega al mail de Natalia. Redes esperadas: motivo_codigo, sintomas_pedido',
    ini: function (cat) { return { tramite: 'derivacion_especialista', pendientes: [], datos: { identificacion: exChId_(), derivacion_especialista: { especialidad: 'Dermatología' } }, previo: ['¿Para qué necesita la derivación a Dermatología?'], padron: [] }; },
    pasos: [{ u: 'Estoy toda brotada hace una semana, me pica mucho y me duelen las piernas' }, { auto: { max: 3 } }],
    chk: function (r) {
      const f = [], d = (r.chat.datos || {}).derivacion_especialista || {};
      req(f, String(d.motivo || '').trim() !== '' || /^cerrado:derivacion/.test(r.chat.nota), 'el motivo no quedó anotado (' + (d.motivo || '') + ')');
      req(f, exChN_(r, /para qu[eé] necesita la derivaci[oó]n/i) === 0, 'volvió a preguntar el motivo que ya contó: ' + short_(exChTxt_(r), 160));
      req(f, !r.mails.some(function (m) { return m.a === 'Natalia'; }) || r.mails.some(function (m) { return m.a === 'Natalia' && /brotad|pica/i.test(m.x); }), 'el mail a Natalia no trae lo que contó (brotada, pica)'); return f;
    } });
  E.push({ n: 'E54', v: '1.9.483', g: 'receta', d: '"Necesito una OME por un medicamento que me hicieron en el hospital": es una receta, no una otra orden (no pregunta qué necesita ni para qué). Red esperada: ome_es_receta',
    ini: function (cat) { return { tramite: '', datos: { identificacion: exChId_() }, previo: ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'], padron: [] }; },
    pasos: [{ u: 'Necesito una OME por un medicamento que me hicieron en el hospital' }],
    chk: function (r) {
      const f = [], j = JSON.stringify([r.chat.tramite, r.chat.pend, r.chat.datos._espera || '']);
      req(f, /receta/.test(j), 'no quedó como receta (' + j + ')'); req(f, !/otra_orden/.test(j) && exChN_(r, /qu[eé] necesita exactamente|para qu[eé] la necesita/i) === 0, 'la tomó como otra orden: ' + short_(exChTxt_(r), 160)); return f;
    } });
  E.push({ n: 'E55', v: '1.9.482 (recetaSinPedido_)', g: 'receta', d: 'Pide la orden de una ecografía y aclara "no necesito recetas": no se abre ninguna receta ni se habla de recetas. Red esperada: receta_sin_pedido (si la IA la abrió)',
    ini: function (cat) { return { tramite: 'estudios', datos: { identificacion: exChId_(), estudios: {} }, previo: ['¿Qué estudio necesita?'], padron: [] }; },
    pasos: [{ u: 'Necesito la orden de una ecografía abdominal, me la indicó mi médico de cabecera. No necesito recetas, gracias' }],
    chk: function (r) {
      const f = []; req(f, r.chat.tramite !== 'receta' && !/receta/.test(r.chat.pend), 'se abrió una receta que no pidió (tramite "' + r.chat.tramite + '", pendientes "' + r.chat.pend + '")');
      req(f, !/preparar las recetas|solicitud de recetas|qu[eé] remedios/i.test(exChTxt_(r)), 'habló de recetas: ' + short_(exChTxt_(r), 160)); return f;
    } });
  /* ===== Identificación y familiares (1.9.459 a 1.9.526) ===== */
  const hola = ['¡Hola! Soy el asistente del consultorio de la Dra. Angel. ¿En qué le puedo ayudar?'];
  E.push({ n: 'E56', v: '1.9.500', g: 'identidad', d: 'Escribe los 12 números de su afiliado sin parentesco y el padrón la tiene como 01: la IA no puede inventarle el 00, decide el padrón. Red esperada: par_inventado',
    ini: function (cat) { return { tramite: '', datos: {}, previo: hola, padron: [['333444555602', '01', 'MUJER DE PRUEBA SOFIA', 'DNI', '08111222', '03/04/1951', 1]] }; },
    pasos: [{ u: 'Hola, soy Sofia Mujer de Prueba, mi número de afiliado es 333444555602, quiero un turno de control' }],
    chk: function (r) {
      const f = [], id = (r.chat.datos || {}).identificacion || {}; req(f, !id.par || id.par === '01', 'el parentesco quedó en ' + id.par + ' (el padrón dice 01 y no escribió ninguno)');
      req(f, !r.mails.some(function (m) { return m.a === 'Soporte'; }), 'se derivó a Soporte'); return f;
    } });
  E.push({ n: 'E57', v: '1.9.514 (pedidoSinCamino_)', g: 'identidad', d: 'Manda la credencial y, al confirmar el número, ya dice qué necesita ("es correcto, necesito una derivación a cardiología"): no se le pregunta "¿En qué le puedo ayudar?". Red esperada: pedido_previo',
    ini: function (cat) { return { tramite: '', datos: {}, previo: ['Hola, soy el asistente del consultorio. ¿Me manda una foto de su credencial?'] }; },
    pasos: [{ foto: { tipo: 'credencial', afil: '15000000000100' } }, { u: 'Es correcto, necesito una derivación a cardiología' }],
    chk: function (r) {
      const f = [], j = JSON.stringify([r.chat.tramite, r.chat.pend, r.chat.datos._espera || '']);
      req(f, exChN_(r, /¿En qu[eé] le puedo ayudar\?/, 2) === 0, 'después de decir qué necesita le volvió a preguntar en qué la puede ayudar: ' + short_(exChTxt_(r, 2), 160));
      req(f, /derivacion/.test(j) || /derivaci[oó]n|especialidad|cardiolog/i.test(exChTxt_(r, 2)), 'el pedido de la derivación se perdió (' + j + ')'); return f;
    } });
  E.push({ n: 'E58', v: '1.9.514 (afiliadoEscrito_)', g: 'identidad', d: 'La foto de la credencial se lee con otro número y escribe el correcto ("150000000001/00 perdón este es el correcto"): se toma el número corregido y se anota. Red esperada: afiliado_corregido',
    ini: function (cat) { return { tramite: '', datos: {}, previo: ['Hola, soy el asistente del consultorio. ¿Me manda una foto de su credencial?'] }; },
    pasos: [{ foto: { tipo: 'credencial', afil: '15000000000500' } }, { u: '150000000001/00 perdón este es el correcto' }],
    chk: function (r) {
      const f = [], id = (r.chat.datos || {}).identificacion || {}; req(f, String(id.nro_afiliado || '').replace(/\D/g, '').slice(0, 12) === '150000000001', 'el número no quedó corregido (' + (id.nro_afiliado || '') + ')');
      req(f, !r.mails.some(function (m) { return m.a === 'Soporte'; }), 'se derivó a Soporte'); return f;
    } });
  E.push({ n: 'E59', v: '1.9.524 (Nico 18/12)', g: 'identidad', d: 'Fuera del padrón dice que ya hizo el cambio de médico de cabecera a la Dra.: no se interrumpe nada, queda marcado para que el equipo lo corrobore (cobertura "Cápita (Revisar)"). Red esperada: capita_revisar',
    ini: function (cat) { return { tramite: '', datos: {}, previo: hola, padron: [] }; },
    pasos: [{ u: 'Hola, soy Marta Mujer de Prueba, mi número de afiliado es 150000000777 00, quiero un turno de control' }, { u: 'Está bien así. Hice el cambio de médico de cabecera a la Dra. Angel hace unos días' }],
    chk: function (r) {
      const f = [], id = (r.chat.datos || {}).identificacion || {}; req(f, !!id._capitaDicha, 'no quedó marcado que dijo haber hecho el cambio (_capitaDicha)');
      req(f, !r.mails.some(function (m) { return m.a === 'Soporte'; }), 'se derivó a Soporte por no estar en el padrón'); return f;
    } });
  /* ===== Trato y cortesía (1.9.456, 1.9.473, 1.9.514, 1.9.535, 1.9.536, 1.9.538) ===== */
  E.push({ n: 'E60', v: '1.9.538 (A67) y 1.9.514', g: 'trato', d: 'Se llama Segunda: el bot no la nombra "Segundo", no usa "ayudarlo/atenderlo" ni empieza con un "Disculpe" sin que se haya quejado. Red esperada: genero_corregido, disculpa_quitada',
    ini: function (cat) { return { tramite: '', datos: {}, previo: hola, padron: [] }; },
    pasos: [{ u: 'Hola, soy Segunda Ramos de Prueba, necesito un turno de control con la doctora' }, { u: 'Sí, me atendió hace un año' }],
    chk: function (r) {
      const f = [], t = exChTxt_(r); req(f, !/\bSegundo\b/.test(t), 'la llamó Segundo: ' + short_(t, 160));
      req(f, !/\b(ayudar|atender|avisar|llamar|acompañar)(lo)\b/i.test(t), 'usó "lo" para una mujer: ' + short_(t, 160));
      req(f, !/(^|\n)\s*(disculp|perd[oó]n)/i.test(t), 'empezó con una disculpa sin motivo: ' + short_(t, 160)); return f;
    } });
  E.push({ n: 'E61', v: '1.9.473', g: 'trato', d: '"Ya le dije que es por palpitaciones": la primera vez no deriva, relee la charla y lo dice en el mismo mensaje que la pregunta siguiente ("Tiene razón, releí la charla"). Red esperada: ya_dije_relee',
    ini: function (cat) { return { tramite: 'derivacion_especialista', pendientes: [], datos: { identificacion: exChId_(), derivacion_especialista: { especialidad: 'Cardiología' } }, previo: ['¿Para qué necesita la derivación a Cardiología?', 'Disculpe, no me quedó anotado. ¿Para qué es la derivación?'], padron: [] }; },
    pasos: [{ u: 'Ya le dije que es por palpitaciones' }],
    chk: function (r) {
      const f = []; req(f, r.chat.estado === 'bot', 'derivó a una persona la primera vez (estado ' + r.chat.estado + ')');
      req(f, /rele[ií] la charla/i.test(exChTxt_(r)), 'no dijo que releyó la charla: ' + short_(exChTxt_(r), 160)); req(f, r.msgs === 1, 'salieron ' + r.msgs + ' mensajes (tiene que ser 1)'); return f;
    } });
  const cerradoIni = function (cat) { return { tramite: '', nota: 'cerrado:control', datos: { identificacion: exChId_(), _pedidos: [{ t: 'control', ts: Date.now() - 3600000 }] }, previo: ['Listo, ya le pasé su pedido a Pablo. Él le asigna el turno.'] }; };
  E.push({ n: 'E62', v: '1.9.535 (A73)', g: 'trato', libre: true, props: { ALGO_MAS_ESPERA_MIN: '0' }, d: 'Cerrado un pedido, escribe "Y muy cordial la persona que me atendió gracias": es cortesía, no sale el mail "Mandó algo más" a Pablo ni se abre otro trámite. Corre libre y con ALGO_MAS_ESPERA_MIN = 0 (si no, el mail esperaría en la hoja MailsEspera y no se vería)',
    ini: cerradoIni, pasos: [{ u: 'Y muy cordial la persona que me atendió gracias' }],
    chk: function (r) {
      const f = []; req(f, !r.mails.some(function (m) { return /algo m[aá]s/i.test(m.s); }), 'salió el mail "Mandó algo más" por un elogio: ' + r.mails.map(function (m) { return m.a + ': ' + m.s; }).join(' | '));
      req(f, r.chat.tramite === '', 'abrió otro trámite (' + r.chat.tramite + ')'); return f;
    } });
  E.push({ n: 'E63', v: '1.9.446 y 1.9.536', g: 'trato', libre: true, props: { ALGO_MAS_ESPERA_MIN: '0' }, d: 'Cerrado un pedido, manda dos cosas seguidas con contenido (la foto de los controles y después el laboratorio): salen los dos mails "Mandó algo más" a Pablo y no se abre otro trámite. Corre libre y con ALGO_MAS_ESPERA_MIN = 0 (con 10 minutos el mail se junta en la hoja MailsEspera: esa parte no se puede probar en una charla)',
    ini: cerradoIni, pasos: [{ u: 'Le mando las fotos de mis controles de presión de esta semana para que la doctora los vea cuando me den el turno', foto: { tipo: 'estudio' } }, { u: 'Le mando también el laboratorio completo de la semana pasada para que lo vea la doctora cuando tenga el turno' }],
    chk: function (r) {
      const f = [], n = r.mails.filter(function (m) { return m.a === 'Pablo' && /algo m[aá]s/i.test(m.s) && !/^\[Para /.test(m.s); }).length;
      req(f, n === 2, 'salieron ' + n + ' mails "Mandó algo más" (tienen que ser 2; la red no sale si la IA contesta con una pregunta)');
      req(f, r.chat.tramite === '' || r.chat.tramite === 'control', 'abrió otro trámite (' + r.chat.tramite + ')'); return f;
    } });
  /* 1.9.541: el "Sí" o "No" a si ya se atendió, en un pedido de turno (Examen.gs C1 y C2: 10 de 10 con Haiku y 5 de 5 con el modelo del bot, la IA
   * entiende pero deja el trámite vacío). Lo resuelve turnoPorAtendido_ (registro turno_por_atendido): se espera que salte. */
  const PREG_ATENDIO = 'Bien, Pablo le va a asignar el turno. ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?';
  E.push({ n: 'E64', v: '1.9.541', g: 'turno', d: 'Pidió turno y contesta "Sí" a si ya se atendió: el trámite queda en control y sigue con lo que falta del control',
    ini: function (cat) { return { tramite: '', datos: { identificacion: exChId_({ atendido_dra: '' }) }, previo: [PREG_ATENDIO] }; },
    pasos: [{ u: 'Sí' }],
    chk: function (r) { const f = []; req(f, r.chat.tramite === 'control', 'el trámite no quedó en control (tramite="' + r.chat.tramite + '")'); req(f, /^si/i.test(String((r.chat.datos.identificacion || {}).atendido_dra || '')), 'no quedó anotado que ya se atendió'); return f; } });
  E.push({ n: 'E65', v: '1.9.541', g: 'turno', d: 'Pidió turno y contesta "No" a si ya se atendió: el trámite queda en primera vez',
    ini: function (cat) { return { tramite: '', datos: { identificacion: exChId_({ atendido_dra: '' }) }, previo: [PREG_ATENDIO] }; },
    pasos: [{ u: 'No' }],
    chk: function (r) { const f = []; req(f, r.chat.tramite === 'primera_vez', 'el trámite no quedó en primera vez (tramite="' + r.chat.tramite + '")'); req(f, /^no/i.test(String((r.chat.datos.identificacion || {}).atendido_dra || '')), 'no quedó anotado que no se atendió'); return f; } });
  return E;
}

/* ===================== BotHaiku10: el bot y Haiku, uno tras otro, con el bot completo (1.9.563, 1.9.568) ===================== */
/* La regla de pasar algo a Haiku solo si aprueba 10 de 10 (examenHaiku10 de ExamenModelos.gs) mide la IA sola: una falla que una red del código
 * ya salva figura como falla y la parte se queda en Sonnet por algo que el paciente nunca ve. Acá cada escenario corre con el bot completo (las redes de
 * pasoIA_, la receta, la ficha) dos veces seguidas: primero con el modelo del bot (Sonnet donde la hoja Config lo manda; H10_VUELTAS_BOT vueltas, 3 por
 * defecto) y después con Haiku forzado en todas las llamadas (H10_VUELTAS vueltas, 10 por defecto). Así se comparan aprobados Y mensajes salientes en la
 * misma corrida: una red que salva el error pero suma un mensaje (US$ 0,026) se come el ahorro de pasar el turno de Sonnet a Haiku.
 * Son ocho partes (A a H) que se corren de a una por día (los 90 minutos diarios de disparadores no alcanzan para todo junto): examenBotHaiku10A a H, y la R
 * (las 22 charlas de recetas, en ExamenRecetasNuevo.gs). Cada una agarra una parte de los escenarios (repartidos por duración estimada, las charlas largas de la
 * ficha en partes distintas) y suma sus filas a la hoja Examen_bothaiku10; el resumen (Examen_bothaiku10_resumen) junta lo que haya corrido y se actualiza en
 * cada pausa del lote. Los escenarios largos tienen tope de 2 vueltas (e.vueltas). Propiedades: H10_VUELTAS (10) y H10_VUELTAS_BOT (3).
 * Costo: Haiku forzado, de centavos a pocos dólares por parte; las vueltas del bot con Sonnet suman unos dólares; lo que más pesa son los minutos de disparadores. */
const EXH10_HOJA = 'Examen_bothaiku10';
/** Cuántas partes (una por día): A a H. Las charlas enteras y los 124 de Examen.gs, cada una con el bot y con Haiku, no entran en menos de 90 minutos diarios. */
const EXH10_PARTES = 8;
const EXH10_LETRAS = 'ABCDEFGH';
/** Reparte todos los escenarios (las charlas enteras y los de Examen.gs) en partes parejas por duración estimada: una charla larga pesa como 15 cortas y un escenario de
 *  Examen.gs (un solo turno) como 0,4. Devuelve [[ids de A], [ids de B], ...]. */
function exH10Partes_(v) {
  const partes = [], carga = [], vb = exH10VueltasBot_(); for (let k = 0; k < EXH10_PARTES; k++) { partes.push([]); carga.push(0); }
  exChTodos_().map(function (e, i) { return { n: e.n, i: i, w: (Math.min(v, e.vueltas || v) + 2 * Math.min(vb, e.vueltas || vb)) * (e.largo ? 15 : (e.x ? 0.4 : 1)) }; })
    .sort(function (a, b) { return b.w - a.w || a.i - b.i; })
    .forEach(function (x) { const k = carga.indexOf(Math.min.apply(null, carga)); partes[k].push(x); carga[k] += x.w; });
  return partes.map(function (p) { return p.sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.n; }); });
}
function exH10Vueltas_() { return Math.max(1, Math.min(10, Number(prop_('H10_VUELTAS')) || 10)); }
/** Vueltas con el modelo del bot (la comparación de mensajes): 3 por defecto; 0 las saltea (queda como el Haiku 10 de antes, sin baseline propio). */
function exH10VueltasBot_() { const n = Number(prop_('H10_VUELTAS_BOT')); return isNaN(n) || prop_('H10_VUELTAS_BOT') === '' || prop_('H10_VUELTAS_BOT') == null ? 3 : Math.max(0, Math.min(10, n)); }
function examenBotHaiku10A() { exH10Arrancar_(0); }
function examenBotHaiku10B() { exH10Arrancar_(1); }
function examenBotHaiku10C() { exH10Arrancar_(2); }
function examenBotHaiku10D() { exH10Arrancar_(3); }
function examenBotHaiku10E() { exH10Arrancar_(4); }
function examenBotHaiku10F() { exH10Arrancar_(5); }
function examenBotHaiku10G() { exH10Arrancar_(6); }
function examenBotHaiku10H() { exH10Arrancar_(7); }
/** Empieza una de las tres partes. Si esa parte ya se había corrido, sus filas viejas se sacan de la hoja para no duplicar; las otras partes quedan. */
function exH10Arrancar_(k) {
  const v = exH10Vueltas_(), vb = exH10VueltasBot_(), ids = exH10Partes_(v)[k];
  exH10QuitarFilas_(ids);
  Logger.log('BotHaiku10, parte ' + EXH10_LETRAS.charAt(k) + ': ' + ids.length + ' escenarios, cada uno ' + vb + ' vueltas con el modelo del bot y después ' + v + ' con Haiku (' + ids.join(', ') + '). Correla un día por parte: todas juntas pasan los 90 minutos diarios.');
  exCharlasArrancar_('ambos', v, ids, true, EXH10_HOJA, vb);
}
/** 1.9.572: corre solo los escenarios de EXAMEN_LISTA (por ejemplo EX-BA1,EX-BU1,EX-RV2,E22), con el bot y después con Haiku (H10_VUELTAS_BOT y H10_VUELTAS),
 *  y reemplaza solo sus filas en Examen_bothaiku10: las de las partes ya corridas quedan. Sirve para volver a correr lo que falló sin repetir la parte entera.
 *  Acepta los ids de las charlas (E22), los de Examen.gs con su prefijo (EX-BA1) y NUEVOS o VIEJOS (solo las charlas E). Sin ningún id que valga, no corre nada. */
function examenBotHaiku10Lista() {
  const v = exH10Vueltas_(), vb = exH10VueltasBot_(), todos = exChTodos_().map(function (e) { return e.n; }), up = function (x) { return String(x).toUpperCase(); };
  const pedidos = String(prop_('EXAMEN_LISTA') || '').split(/[,;\s]+/).map(function (x) { return up(x.trim()); }).filter(String);
  const deE = exChIds_(pedidos.filter(function (x) { return x === 'NUEVOS' || x === 'VIEJOS'; }), exChEscenarios_().map(function (e) { return up(e.n); }));
  const ids = todos.filter(function (n) { return pedidos.indexOf(up(n)) >= 0 || deE.indexOf(up(n)) >= 0; });
  if (!ids.length) { Logger.log('EXAMEN_LISTA (' + (pedidos.join(',') || 'vacía') + ') no tiene ningún id de BotHaiku10: no se corre nada. Ejemplos: E22, EX-BA1, NUEVOS.'); return; }
  const no = pedidos.filter(function (x) { return x !== 'NUEVOS' && x !== 'VIEJOS' && !todos.some(function (n) { return up(n) === x; }); });
  exH10QuitarFilas_(ids);
  Logger.log('BotHaiku10, lista: ' + ids.length + ' escenarios, cada uno ' + vb + ' vueltas con el modelo del bot y después ' + v + ' con Haiku (' + ids.join(', ') + ').' + (no.length ? ' No existen: ' + no.join(', ') + '.' : ''));
  exCharlasArrancar_('ambos', v, ids, true, EXH10_HOJA, vb);
}
/** Saca de la hoja de Haiku 10 las filas de esos escenarios (si esa parte ya se había corrido), sin tocar las de las otras partes. */
function exH10QuitarFilas_(ids) {
  const sh = ss_().getSheetByName(EXH10_HOJA);
  if (!sh || sh.getLastRow() < 2) return;
  const filas = sh.getRange(1, 1, sh.getLastRow(), EXCH_CABECERA.length).getValues().filter(function (r, i) { return i === 0 || ids.indexOf(String(r[0])) < 0; });
  sh.clear(); sh.getRange(1, 1, filas.length, EXCH_CABECERA.length).setValues(filas); sh.setFrozenRows(1);
}
/** Borra las dos hojas de BotHaiku10 y frena el lote, para empezar todo de cero. */
function examenBotHaiku10Reiniciar() {
  examenCharlasFrenar();
  PropertiesService.getScriptProperties().deleteProperty('EX4_ESTADO');
  [EXH10_HOJA, EXH10_HOJA + '_resumen'].forEach(function (n) { const sh = ss_().getSheetByName(n); if (sh) ss_().deleteSheet(sh); });
}
/** Arma el resumen sin romper nunca el lote (1.9.571): Google a veces corta con "Service Spreadsheets timed out" al leer las hojas grandes, y como la llamada del final no tenía try, la parte que ya había terminado salía con error y sin resumen (19/12, parte A). Reintenta 3 veces con espera; si no puede, deja un disparador para armarlo en 2 minutos (uno solo) y sigue. El resumen también se puede correr a mano: examenBotHaiku10Resumen. */
function exH10ResumenSeguro_() {
  for (let i = 1; i <= 3; i++) {
    try { examenBotHaiku10Resumen(); return true; }
    catch (e) { Logger.log('Resumen BotHaiku10: intento ' + i + ' falló (' + short_(String(e), 120) + ')'); if (i < 3) Utilities.sleep(4000 * i); }
  }
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'examenBotHaiku10Resumen') ScriptApp.deleteTrigger(t); });
    ScriptApp.newTrigger('examenBotHaiku10Resumen').timeBased().after(2 * 60 * 1000).create();
    Logger.log('Resumen BotHaiku10: no se pudo ahora, se arma solo en 2 minutos (o corré examenBotHaiku10Resumen).');
  } catch (e) {}
  return false;
}
/** Hoja Examen_bothaiku10_resumen: una fila por escenario con Haiku contra el bot, y el veredicto. Se puede ejecutar en cualquier momento. */
function examenBotHaiku10Resumen() {
  const ss = ss_(), sh = ss.getSheetByName(EXH10_HOJA);
  if (!sh || sh.getLastRow() < 2) { Logger.log('Todavía no hay resultados: corré examenBotHaiku10A a H o la R.'); return; }
  const esc = {}; exChTodos_().forEach(function (e) { esc[e.n] = e; });
  if (typeof exRnEscenarios_ === 'function') exRnEscenarios_().forEach(function (e) { esc[e.id] = { n: e.id, d: e.desc, nota: 'recetas' }; }); // parte R (1.9.567)
  const leer = function (hoja, mod) { // por escenario: vueltas, aprobadas, mensajes, fallas, quién lo salvó, redes, llamadas a Sonnet y costo
    const out = {}, h = ss.getSheetByName(hoja); if (!h || h.getLastRow() < 2) return out;
    h.getRange(2, 1, h.getLastRow() - 1, EXCH_CABECERA.length).getValues().forEach(function (r) {
      if (String(r[2]) !== mod || r[3] === 'ERROR API') return;
      const n = String(r[0]), o = out[n] || (out[n] = { tot: 0, ok: 0, msgs: 0, fallas: {}, salvo: {}, redes: {}, sonnet: 0, usd: 0, mods: {}, prod: {}, sonnetProd: 0 });
      o.tot++; o.msgs += Number(r[5]) || 0; o.usd += Number(r[11]) || 0;
      if (r[3] === 'SÍ') o.ok++; else String(r[4] || '').split(' | ').filter(String).forEach(function (f) { const k = short_(f, 90); o.fallas[k] = (o.fallas[k] || 0) + 1; });
      o.salvo[String(r[10])] = (o.salvo[String(r[10])] || 0) + 1;
      String(r[7] || '').split(',').filter(String).forEach(function (c) { o.redes[c] = (o.redes[c] || 0) + 1; });
      const m = /Sonnet x(\d+)/.exec(String(r[13] || '')); if (m) o.sonnet += Number(m[1]);
      String(r[13] || '').split(', ').forEach(function (x) { const q = /^(\S+) x(\d+)$/.exec(x); if (q) o.mods[q[1]] = (o.mods[q[1]] || 0) + Number(q[2]); });
      String(r[14] || '').split(', ').forEach(function (x) { const q = /^(\S+) x(\d+)$/.exec(x); if (q) { o.prod[q[1]] = (o.prod[q[1]] || 0) + Number(q[2]); if (q[1] === 'Sonnet') o.sonnetProd += Number(q[2]); } });
    });
    return out;
  };
  const H = leer(EXH10_HOJA, 'haiku'), B = Object.assign({}, leer(EXCH_HOJA, 'bot'), leer(EXH10_HOJA, 'bot')); // 1.9.568: la corrida del bot de esta misma hoja gana; Examen_charlas queda de respaldo
  const top = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).slice(0, 2).map(function (k) { return k + ' (' + o[k] + ')'; }).join(' · '); };
  const r1 = function (x) { return Math.round(x * 10) / 10; };
  const orden = Object.keys(esc).filter(function (n) { return H[n]; }), redes = {}; let cand = 0, mal = 0, mas = 0, usd = 0;
  const filas = [['QUÉ CAMBIAR EN LA HOJA CONFIG', '', '', '', '', '', '', '', '', '', ''], [], ['escenario', 'qué se prueba', 'Haiku aprobó', 'mensajes con Haiku', 'el bot aprobó', 'mensajes con el bot', 'diferencia de mensajes', 'en producción hoy (llamadas por charla que usaría el bot)', 'quién lo salvó (Haiku)', 'fallas más comunes (Haiku)', 'veredicto']];
  orden.forEach(function (n) {
    const h = H[n], b = B[n], mh = h.msgs / h.tot, mb = b && b.tot ? b.msgs / b.tot : null, dif = mb == null ? null : r1(mh - mb);
    let ver;
    if (h.ok < h.tot) { ver = 'Sigue como está (falló ' + (h.tot - h.ok) + ' de ' + h.tot + ')'; mal++; }
    else if (dif != null && dif > 0.3) { ver = 'Aprueba pero suma ' + dif + ' mensajes: revisar'; mas++; }
    else { const ahorro = Object.keys(h.prod).length ? h.sonnetProd / h.tot : (b && b.tot ? b.sonnet / b.tot : 0); ver = 'Candidato a Haiku' + (h.tot < 10 ? ' (solo ' + h.tot + ' vueltas)' : '') + (mb == null ? ' (sin corrida del bot para comparar)' : '') + (ahorro > 0 ? ': ahorraría ' + r1(ahorro) + ' llamadas a Sonnet por charla (unos US$ ' + Math.round(ahorro * 0.018 * 1000) / 1000 + ')' : ((Object.keys(h.prod).length || mb != null) ? ': en producción ya corre con Haiku, no cambia nada' : '')); cand++; }
    usd += h.usd;
    Object.keys(h.redes).forEach(function (c) { redes[c] = (redes[c] || 0) + h.redes[c]; });
    filas.push([n, ((esc[n] || {}).d || '') + ((esc[n] || {}).nota ? ' [' + esc[n].nota + ']' : ''), h.ok + ' de ' + h.tot, r1(mh), b && b.tot ? b.ok + ' de ' + b.tot : '(sin corrida)', mb == null ? '' : r1(mb), dif == null ? '' : dif, Object.keys(h.prod).length ? Object.keys(h.prod).map(function (k) { return k + ' ' + r1(h.prod[k] / h.tot); }).join(' · ') : (b && b.tot ? Object.keys(b.mods).map(function (k) { return k + ' ' + r1(b.mods[k] / b.tot); }).join(' · ') : '(sin dato)'), top(h.salvo), top(h.fallas), ver]);
  });
  const idsR = typeof exRnEscenarios_ === 'function' ? exRnEscenarios_().map(function (e) { return e.id; }) : [];
  const hechas = (exH10Partes_(exH10Vueltas_()).map(function (ids, k) { return ids.every(function (n) { return H[n]; }) ? EXH10_LETRAS.charAt(k) : ''; }).join('') + (idsR.length && idsR.every(function (n) { return H[n]; }) ? 'R' : '')) || 'ninguna completa';
  filas[0] = ['QUÉ DICE ESTO', cand + ' candidatos a Haiku, ' + mas + ' aprueban pero suman mensajes, ' + mal + ' siguen como están', 'partes completas: ' + hechas, 'costo de Haiku US$ ' + Math.round(usd * 100) / 100, 'Candidato = 10 de 10 con las redes y sin más mensajes que el bot. Un mensaje de más cuesta US$ 0,026.', '', '', '', '', '', ''];
  filas.push([]); filas.push(['RED', 'veces que saltó con Haiku', 'qué hace', '', '', '', '', '', '', '', '']);
  Object.keys(EXCH_REDES).forEach(function (c) { filas.push([c, redes[c] || 0, EXCH_REDES[c], '', '', '', '', '', '', '', '']); });
  const ancho = 11, datos = filas.map(function (f) { const x = f.slice(); while (x.length < ancho) x.push(''); return x.slice(0, ancho); });
  let shR = ss.getSheetByName(EXH10_HOJA + '_resumen');
  if (!shR) shR = ss.insertSheet(EXH10_HOJA + '_resumen'); else shR.clear();
  try { shR.getRange(1, 1, datos.length, 3).setNumberFormat('@'); } catch (e) {}
  shR.getRange(1, 1, datos.length, ancho).setValues(datos);
  shR.getRange(3, 1, 1, ancho).setFontWeight('bold'); shR.setFrozenRows(3);
  try { shR.autoResizeColumns(1, ancho); } catch (e) {}
}

/* ===== Los escenarios de Examen.gs por el bot completo (1.9.566) =====
 * Examen.gs prueba la IA sola en un turno (más unos arreglos de texto): no ve las redes de pasoIA_. Acá cada uno de sus escenarios (trámite, identificación, datos del
 * trámite, la charla y qué se espera) se siembra como un chat en memoria, la charla anterior se carga como mensajes y el último mensaje del paciente entra por el mismo camino
 * que uno real (procesar_ e iaDiferida_). Lo que salió se convierte a la forma de la respuesta de la IA (exChComoIA_) y se corrige con el mismo exCorregir_ de Examen.gs.
 * No se pueden observar desde afuera: el campo que preguntó la IA (campo) ni si marcó otro paciente (nuevo): se saltean. Ids: EX-<id de Examen.gs>. */
function exChTodos_() { return exChEscenarios_().concat(exChEscenariosX_()); }
/** La respuesta del bot completo con la forma de lo que devuelve la IA, para corregirla con exCorregir_. */
function exChComoIA_(res) {
  const chat = res.chat || {}, d = chat.datos || {}, datos = {}, texto = res.sal.map(function (x) { return x.x; }).join('\n');
  Object.keys(d).forEach(function (k) { if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && k.charAt(0) !== '_') Object.keys(d[k]).forEach(function (c) { datos[c] = d[k][c]; }); });
  const cerro = /^cerrado:(.+)$/.exec(String(chat.nota || '')), mailD = res.mails.filter(function (m) { return /derivan/i.test(m.s); })[0];
  return { respuesta: texto, datos: datos, tramite: cerro ? cerro[1] : String(chat.tramite || ''), listo: !!cerro, derivar: chat.estado === 'humano' || !!mailD, derivar_a: mailD ? String(mailD.a || '') : '',
    aviso_urgencia: /\b138\b/.test(texto) || res.errs.some(function (x) { return /urgencia/.test(x.tipo); }), nuevo_paciente: false, pregunta_campo: '' };
}
function exChEscenariosX_() {
  const sinAcento = function (t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  return exEscenarios_().map(function (e) {
    // FICHA_PRESENTACION = no (1.9.570): los escenarios de Examen.gs arrancan con la ficha ya empezada, donde la presentación ya se pidió o no corresponde; con la llave en si, el bot la pedía igual y tapaba la pregunta que el escenario mira (en las 5 de bloques, BA1 a RT2, todas las respuestas eran el pedido de presentarse, con 1 mensaje)
    return { n: 'EX-' + e.n, v: 'Examen.gs ' + (e.g || ''), d: e.d || '', x: true, props: { FICHA_PRESENTACION: 'no' },
      ini: function () {
        const id = Object.assign({}, e.id || {}), datos = { identificacion: id }; if (e.t) datos[e.t] = Object.assign({}, e.td || {}); if (e.junto && e.t) { datos._junto = {}; datos._junto[e.t] = 'pedido'; }
        const m = e.m || [], pn = String(id.nombre_apellido || '').trim().split(/\s+/), ini = { tramite: e.t || '', nota: e.nota || '', turnos: e.turnos == null ? 3 : e.turnos, datos: datos, hist: m.slice(0, -1), padron: [], fichas: [] };
        // el padrón en memoria trae a la persona del escenario (APELLIDO NOMBRE), para que el número de afiliado se verifique como en un chat real
        // 1.9.572: el afiliado del escenario queda como en un chat real después de validarlo (12 números y el parentesco aparte) y, salvo en_padron = no, en el padrón:
        // con "178417841784/01" guardado tal cual y nadie en el padrón, si Haiku repetía el número salía "no figura en nuestro padrón" (EX-U8, 2 de 13)
        if (/^\d{14}$/.test(String(id.nro_afiliado || '').replace(/\D/g, ''))) { const D14 = String(id.nro_afiliado).replace(/\D/g, ''); id.nro_afiliado = D14.slice(0, 12); if (!id.par) id.par = D14.slice(12); }
        if (id.nro_afiliado && !id.en_padron && pn.length >= 2) id.en_padron = 'si';
        if (id.nro_afiliado && pn.length >= 2 && String(id.en_padron || '') === 'si') ini.padron.push([String(id.nro_afiliado).replace(/\D/g, '').slice(0, 12), id.par || '00', sinAcento(pn.slice(1).concat(pn[0]).join(' ')).toUpperCase(), 'DNI', '04555111', id.fecha_nacimiento || '', 1]);
        return ini;
      },
      pasos: [{ u: String(((e.m || []).slice(-1)[0] || [])[1] || '') }],
      chk: function (res) {
        const e2 = Object.assign({}, e, { e: Object.assign({}, e.e || {}) }); delete e2.e.campo; delete e2.e.nuevo; // no se ven desde afuera
        const r = exChComoIA_(res), nota = exCorregir_(e2, r);
        return nota.fallas;
      } };
  });
}

/* ===================== Lotes y hojas ===================== */

function examenCharlasFrenar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'exCharlasLote') ScriptApp.deleteTrigger(t); });
}
/** Los ids de EXAMEN_LISTA que valen en este examen. Además de ids sueltos (E22) acepta NUEVOS (E22 en adelante, los de la 1.9.469 a la 1.9.539) y VIEJOS (E1 a E21). */
function exChIds_(pedidos, todos) {
  const num = function (n) { return Number(String(n).replace(/\D/g, '')) || 0; }, out = [];
  (pedidos || []).forEach(function (x) {
    if (x === 'NUEVOS') todos.filter(function (n) { return num(n) >= 22; }).forEach(function (n) { out.push(n); });
    else if (x === 'VIEJOS') todos.filter(function (n) { return num(n) < 22; }).forEach(function (n) { out.push(n); });
    else if (todos.indexOf(x) >= 0) out.push(x);
  });
  return out.filter(function (n, i) { return out.indexOf(n) === i; });
}
/** Empieza de cero con el modelo del bot y 5 vueltas (o EXAMEN_VUELTAS), y sigue solo. */
function examenCharlas() {
  const v = Math.max(1, Math.min(10, Number(prop_('EXAMEN_VUELTAS')) || 5));
  const todos = exChEscenarios_().map(function (e) { return e.n.toUpperCase(); });
  const pedidos = String(prop_('EXAMEN_LISTA') || '').split(/[,;\s]+/).map(function (x) { return x.trim().toUpperCase(); }).filter(String);
  // EXAMEN_LISTA es la misma de examenLista: si quedó con ids de ese examen (X4, P1...), no sirve acá. Antes "no había ningún escenario" y no corría nada
  const ids = exChIds_(pedidos, todos);
  if (pedidos.length && !ids.length) Logger.log('EXAMEN_LISTA (' + pedidos.join(',') + ') no tiene ningún id de este examen: se corren todos. Ids: ' + todos.join(', '));
  Logger.log('Vueltas: ' + v + (v !== 5 ? ' (EXAMEN_VUELTAS; sin esa propiedad son 5)' : ''));
  exCharlasArrancar_('bot', v, ids);
}
/** Vuelve a correr con Sonnet (3 vueltas) solo los escenarios que fallaron con el modelo del bot. */
function examenCharlasSonnet() {
  const sh = ss_().getSheetByName(EXCH_HOJA);
  if (!sh || sh.getLastRow() < 2) { Logger.log('Todavía no hay resultados: corré antes examenCharlas.'); return; }
  const ids = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().forEach(function (r) { if (String(r[2]) === 'bot' && String(r[3]) === 'NO' && ids.indexOf(String(r[0])) < 0) ids.push(String(r[0])); });
  if (!ids.length) { Logger.log('Con el modelo del bot no falló ningún escenario.'); return; }
  exCharlasArrancar_('sonnet', 3, ids, true);
}
function exCharlasArrancar_(modelo, vueltas, ids, seguir, hoja, vb) {
  examenCharlasFrenar();
  const esc = (hoja ? exChTodos_() : exChEscenarios_()).filter(function (e) { return !ids.length || ids.indexOf(e.n.toUpperCase()) >= 0; });
  if (!esc.length) { Logger.log('Ningún escenario para correr. Los ids son: ' + exChEscenarios_().map(function (e) { return e.n; }).join(', ')); return; }
  if (!seguir) { const sh = ss_().getSheetByName(EXCH_HOJA); if (sh) ss_().deleteSheet(sh); }
  PropertiesService.getScriptProperties().setProperty('EX4_ESTADO', JSON.stringify({ pos: 0, mod: modelo, v: vueltas, vb: vb || 0, hoja: hoja || '', ids: esc.map(function (e) { return e.n; }) }));
  Logger.log('Charlas: ' + esc.length + ' escenarios x ' + vueltas + ' vueltas (' + modelo + '), unos ' + esc.length * vueltas + ' pasadas completas.');
  exCharlasLote();
}
/** Un lote de unos 4 minutos; si no termina, se relanza solo en un minuto. No lleva guion bajo: es manejadora de disparador. */
function exCharlasLote() {
  const inicio = Date.now(), p = PropertiesService.getScriptProperties();
  examenCharlasFrenar();
  let st = null; try { st = JSON.parse(p.getProperty('EX4_ESTADO') || 'null'); } catch (e) {}
  if (!st) { Logger.log('No hay un examen de charlas en curso (examenCharlas para empezar).'); return; }
  if (!prop_('ANTHROPIC_KEY')) throw new Error('Falta ANTHROPIC_KEY.');
  const ss = ss_(), todos = exChTodos_(), esc = st.ids.map(function (n) { return todos.filter(function (e) { return e.n === n; })[0]; }).filter(Boolean);
  const hojaN = st.hoja || EXCH_HOJA; // 1.9.563: Haiku 10 vueltas escribe en su propia hoja
  let sh = ss.getSheetByName(hojaN);
  if (!sh) { sh = ss.insertSheet(hojaN); sh.getRange(1, 1, 1, EXCH_CABECERA.length).setValues([EXCH_CABECERA]).setFontWeight('bold'); sh.setFrozenRows(1); }
  const trabajos = []; esc.forEach(function (e) {
    if (st.mod === 'ambos') for (let r = 1; r <= Math.min(st.vb, e.vueltas || st.vb); r++) trabajos.push({ e: e, r: r, m: 'bot' }); // primero el modelo del bot (la comparación de mensajes) y después Haiku
    for (let r = 1; r <= Math.min(st.v, e.vueltas || st.v); r++) trabajos.push({ e: e, r: r, m: st.mod === 'ambos' ? 'haiku' : st.mod });
  }); // e.vueltas: tope para los escenarios largos (la ficha entera)
  exChInstalar_();
  try {
    while (st.pos < trabajos.length) {
      if (Date.now() - inicio > EXCH_MIN_POR_LOTE * 60000) {
        p.setProperty('EX4_ESTADO', JSON.stringify(st));
        if (st.hoja) exH10ResumenSeguro_(); // el avance se ve en la hoja de resumen en cada pausa
        ScriptApp.newTrigger('exCharlasLote').timeBased().after(60 * 1000).create();
        Logger.log('Pausa: ' + st.pos + ' de ' + trabajos.length + '. Sigue sola en un minuto.');
        return;
      }
      // Una charla larga (la ficha entera, hasta unos 4 minutos) solo arranca si queda tiempo: Apps Script corta a los 6 minutos por ejecución
      if (trabajos[st.pos].e.largo && Date.now() - inicio > 40000) {
        p.setProperty('EX4_ESTADO', JSON.stringify(st));
        if (st.hoja) exH10ResumenSeguro_();
        ScriptApp.newTrigger('exCharlasLote').timeBased().after(60 * 1000).create();
        Logger.log('Pausa antes de una charla larga (' + trabajos[st.pos].e.n + '): ' + st.pos + ' de ' + trabajos.length + '. Sigue sola en un minuto.');
        return;
      }
      const j = trabajos[st.pos++]; let res = null, fallas = [];
      const t0 = Date.now();
      try { res = exChCorrer_(j.e, j.r, j.m || st.mod); fallas = res.error ? [res.error] : (j.e.chk(res) || []); }
      catch (err) { fallas = ['error: ' + short_(String(err && err.stack ? err.stack : err), 300)]; }
      const R = res || { msgs: 0, sal: [], errs: [], mails: [], chat: {}, usd: 0, redes: [], modelos: [], prod: {} };
      const salvo = !R.redes.length ? 'IA sola' : R.redes.map(function (x) { return EXCH_REDES[x]; }).join(' + ');
      // 1.9.572: en una fila ERROR API, qué pasó de verdad (el texto de la API, la IA apagada por un tope, o que nunca se llamó), adelante de lo que marcó el chk
      const errApi = R.usd > 0 || R.msgs || R.reac || R.mails.length ? false : true;
      if (errApi) fallas = [exChErrorApi_(R)].concat(fallas);
      sh.appendRow([j.e.n, j.r, j.m || st.mod, errApi ? 'ERROR API' : (fallas.length ? 'NO' : 'SÍ'), fallas.join(' | '), R.msgs, short_(R.sal.map(function (x) { return x.x; }).join(' || '), 900), R.redes.join(','),
        short_(R.mails.map(function (m) { return m.a + ': ' + m.s; }).join(' | '), 400), short_('tramite=' + (R.chat.tramite || '') + ' nota=' + (R.chat.nota || '') + ' estado=' + (R.chat.estado || '') + ' etiquetas=' + ((R.chat.etiquetas || []).join(',')) + ' pendientes=' + (R.chat.pend || '') + ' recetaPedida=' + ((((R.chat.datos || {})._receta_pedida || {}).items || []).length) + ' lista=' + (function () { const st = (R.chat.datos || {})._receta || {}; return [].concat(st.lista || [], st.actual ? [st.actual] : [], st.cola || []).map(function (x) { return (x.droga || '?') + ' ' + (x.mg || ''); }).join(' / '); })() + (R.medida ? ' medida=' + R.medida : ''), 500), salvo, Math.round(R.usd * 100000) / 100000, Math.round((Date.now() - t0) / 100) / 10,
        Object.keys(R.mods || {}).map(function (k) { return k + ' x' + R.mods[k]; }).join(', ') || '(sin llamadas)', Object.keys(R.prod || {}).map(function (k) { return k + ' x' + R.prod[k]; }).join(', ')]);
      p.setProperty('EX4_ESTADO', JSON.stringify(st));
    }
  } finally { exChRestaurar_(); }
  p.deleteProperty('EX4_ESTADO');
  if (st.hoja) { exH10ResumenSeguro_(); Logger.log('Parte terminada: hoja ' + EXH10_HOJA + '_resumen.'); return; }
  examenCharlasResumen();
  Logger.log('Examen de charlas terminado: hoja ' + EXCH_HOJA + '_resumen.');
}

/** Hoja Examen_charlas_resumen: una fila por escenario y, abajo, cuántas veces saltó cada red. Se puede ejecutar en cualquier momento. */
function examenCharlasResumen() {
  const ss = ss_(), sh = ss.getSheetByName(EXCH_HOJA);
  if (!sh || sh.getLastRow() < 2) { Logger.log('Todavía no hay resultados.'); return; }
  const esc = {}; exChEscenarios_().forEach(function (e) { esc[e.n] = e; });
  const M = {}, orden = [], redes = {}; let usdT = 0, msgT = 0, vT = 0;
  sh.getRange(2, 1, sh.getLastRow() - 1, 14).getValues().forEach(function (r) {
    const n = String(r[0]), mod = String(r[2]) === 'sonnet' ? 'S' : 'B';
    if (!M[n]) { M[n] = { B: { ok: 0, tot: 0, fallas: {}, msgs: 0, salvo: {}, mods: {}, lm: [], med: [] }, S: { ok: 0, tot: 0, fallas: {}, msgs: 0, salvo: {}, mods: {}, lm: [], med: [] } }; orden.push(n); }
    const o = M[n][mod]; usdT += Number(r[11]) || 0;
    if (r[3] === 'ERROR API') return;
    o.tot++; o.msgs += Number(r[5]) || 0; o.lm.push(Number(r[5]) || 0); if (mod === 'B') { msgT += Number(r[5]) || 0; vT++; }
    const mm = /medida=(.*)$/.exec(String(r[9] || '')); if (mm) o.med.push(mm[1]);
    if (r[3] === 'SÍ') o.ok++; else String(r[4] || '').split(' | ').filter(String).forEach(function (f) { const k = short_(f, 90); o.fallas[k] = (o.fallas[k] || 0) + 1; });
    o.salvo[String(r[10])] = (o.salvo[String(r[10])] || 0) + 1;
    String(r[13] || '').split(', ').forEach(function (x) { const m = /^(\S+) x(\d+)$/.exec(x); if (m) o.mods[m[1]] = (o.mods[m[1]] || 0) + Number(m[2]); });
    if (mod === 'B') String(r[7] || '').split(',').filter(String).forEach(function (c) { redes[c] = (redes[c] || 0) + 1; });
  });
  const top = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).slice(0, 2).map(function (k) { return k + ' (' + o[k] + ')'; }).join(' · '); };
  const filas = [['EXAMEN DE CHARLAS ENTERAS', 'versión ' + BOT_VERSION, '', '', '', '', '', Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm')], [],
    ['escenario', 'versión del arreglo', 'qué se prueba', 'aprobó (modelo del bot)', 'mensajes (promedio)', 'quién lo salvó', 'fallas más comunes', 'con Sonnet', 'fallas con Sonnet', 'llamadas por modelo (bot)']];
  let bien = 0, mal = 0;
  orden.forEach(function (n) {
    const o = M[n].B, s = M[n].S, e = esc[n] || {};
    if (o.tot && o.ok === o.tot) bien++; else if (o.tot) mal++;
    filas.push([n, e.v || '', (e.d || '') + (e.nota ? ' [' + e.nota + ']' : ''), o.tot ? o.ok + ' de ' + o.tot : '', o.tot ? Math.round(o.msgs / o.tot * 10) / 10 : '', top(o.salvo), top(o.fallas), s.tot ? s.ok + ' de ' + s.tot : '', top(s.fallas), Object.keys(o.mods).map(function (k) { return k + ' x' + o.mods[k]; }).join(', ')]);
  });
  filas.splice(1, 0, ['Resultado', bien + ' escenarios sin fallas, ' + mal + ' con fallas', 'costo US$ ' + Math.round(usdT * 100) / 100, vT ? 'mensajes por charla: ' + Math.round(msgT / vT * 10) / 10 + ' (US$ ' + Math.round(msgT / vT * 0.026 * 100) / 100 + ' en WhatsApp)' : '', '', '', '', '']);
  // 1.9.540: una línea por escenario nuevo (E22 en adelante) con los mensajes salientes, para comparar el costo (cada uno US$ 0,026), y la comparación de la ficha con y sin presentación
  const nuevos = orden.filter(function (n) { return Number(String(n).replace(/\D/g, '')) >= 22 && M[n].B.tot; });
  if (nuevos.length) {
    filas.push([]); filas.push(['MENSAJES SALIENTES (escenarios nuevos)', 'promedio', 'mínimo', 'máximo', 'US$ WhatsApp por charla', 'medida (ficha: campos anotados)', '', '']);
    nuevos.forEach(function (n) {
      const o = M[n].B, prom = o.msgs / o.tot;
      filas.push([n, Math.round(prom * 10) / 10, Math.min.apply(null, o.lm), Math.max.apply(null, o.lm), Math.round(prom * 0.026 * 1000) / 1000, o.med.join(' · '), '', '']);
    });
    if (M.E22 && M.E23 && M.E22.B.tot && M.E23.B.tot) {
      const a = M.E22.B, b = M.E23.B, pa = a.msgs / a.tot, pb = b.msgs / b.tot;
      filas.push(['FICHA CON PRESENTACIÓN (E22) contra FICHA VIEJA (E23)', 'mensajes ' + Math.round(pa * 10) / 10 + ' contra ' + Math.round(pb * 10) / 10, 'diferencia ' + Math.round((pa - pb) * 10) / 10 + ' mensajes (US$ ' + Math.round((pa - pb) * 0.026 * 100) / 100 + ' por ficha)', 'con presentación: ' + a.med.join(' · '), 'sin presentación: ' + b.med.join(' · '), '', '', '']);
    }
  }
  filas.push([]); filas.push(['RED', 'veces que saltó (todas las vueltas con el modelo del bot)', 'qué hace', '', '', '', '', '']);
  Object.keys(EXCH_REDES).forEach(function (c) { filas.push([c, redes[c] || 0, EXCH_REDES[c], '', '', '', '', '']); });
  const ancho = 10, datos = filas.map(function (f) { const x = f.slice(); while (x.length < ancho) x.push(''); return x.slice(0, ancho); });
  let shR = ss.getSheetByName(EXCH_HOJA + '_resumen');
  if (!shR) shR = ss.insertSheet(EXCH_HOJA + '_resumen'); else shR.clear();
  try { shR.getRange(1, 1, datos.length, 2).setNumberFormat('@'); } catch (e) {} /* sin esto Sheets leía 0, 1, 2 como fechas (30.12.1899) y 1.9.0444 como número */
  shR.getRange(1, 1, datos.length, ancho).setValues(datos);
  shR.getRange(4, 1, 1, ancho).setFontWeight('bold'); shR.setFrozenRows(4);
  try { shR.autoResizeColumns(1, ancho); } catch (e) {}
}
