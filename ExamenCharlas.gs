/**
 * EXAMEN DE CHARLAS ENTERAS (1.9.463): guiones de varios turnos que pasan por el bot completo (procesar_, onInbound_, iaDiferida_, pasoIA_, el camino de la
 * receta, la ficha y los cierres) con la IA real, sin WhatsApp. Es lo que no ven ExamenEvolucion.gs ni examenComoBot: esos llaman a la IA sola en un turno,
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
 *    de examenLista: no se suma ninguna (el tope es de 50).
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
 * Costo estimado de una corrida completa (19 escenarios, unos 4 a 8 pasos cada uno, 5 vueltas): unos 700 turnos. Un turno de charla con Haiku cuesta
 * US$ 0,001 y uno con Sonnet US$ 0,02 a 0,04 (abierta, bloque, receta): entre US$ 4 y 8 en total, y entre 60 y 80 minutos de disparadores de los 90 diarios.
 * Una sola vuelta cuesta un quinto y sirve de prueba: EXAMEN_VUELTAS = 1. El resumen dice el costo real.
 */
const EXCH_HOJA = 'Examen_charlas';
const EXCH_MIN_POR_LOTE = 3.8;
const EXCH_REALES = /^(Tramites|Reglas|Conocimiento|Textos|Respuestas|Config)$/; // las demás hojas son copias en memoria
/** Registros (columna "tipo" de Errores) que son una red del código: si salta alguna, la charla no la resolvió la IA sola. */
const EXCH_REDES = {
  pide_dato_cargado: 'dato ya cargado', listo_sin_marcar: 'cierra sin listo', otro_paciente_sin_marcar: 'otra persona sin marcar', peso_codigo: 'peso y altura por código', indicado_codigo: 'quién lo indicó por código', tramite_sin_pedido: 'gracias sin abrir pedido', ya_dije_relee: '"ya le dije" relee',
  credencial_repetida: 'credencial repetida', modalidad_repetida: 'modalidad repetida', quien_escribe_codigo: 'quién escribe por código', estudio_con_orden: 'estudio con orden',
  disculpa_quitada: 'disculpa quitada', par_otra_persona: 'mismo beneficio otro parentesco', ficha_conflicto_resuelto: 'conflicto de ficha destrabado',
  receta_repetido: 'repetidos sin IA', receta_unido: 'remedio unido', receta_no_remedio: 'no es un remedio', receta_agregado_codigo: 'remedio agregado por código',
  receta_uno_a_uno: 'de a una pregunta', receta_incompleta: 'receta incompleta', receta_enviar_junto: 'enviar junto', frustracion_derivada: 'paciente confundida', algo_mas: 'mandó algo más'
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

var EXCH_MEM = {}, EXCH_ORIG = null, EXCH_CAP = null, EXCH_NONCE = 0;
function exChMem_(nombre) {
  if (!EXCH_MEM[nombre]) EXCH_MEM[nombre] = exChHoja_(nombre, nombre === 'Chats' ? [H_CHAT.slice()] : nombre === 'Mensajes' ? [H_MSG.slice()] : []);
  return EXCH_MEM[nombre];
}

/* ===================== Intercepción ===================== */

/** Cambia las funciones del bot que escriben o mandan algo por versiones que anotan en EXCH_CAP. exChRestaurar_ las devuelve. */
function exChInstalar_() {
  if (EXCH_ORIG) return;
  const O = EXCH_ORIG = { sheet_: sheet_, ss_: ss_, api_: api_, mail_: mail_, mailEnviar_: mailEnviar_, logError_: logError_, etiquetaBot_: etiquetaBot_, reaccionar_: reaccionar_, fichasIndice_: fichasIndice_,
    drenarCola_: drenarCola_, encolar_: encolar_, iaLlamar_: iaLlamar_, mailDestino_: mailDestino_ };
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
  iaLlamar_ = function () {
    const cap = EXCH_CAP, u0 = typeof IA_USD === 'number' ? IA_USD : 0;
    const r = O.iaLlamar_.apply(this, arguments);
    if (cap) { cap.llamadas++; cap.usd += Math.max(0, (typeof IA_USD === 'number' ? IA_USD : 0) - u0); try { const m = String((IA_ULT_MODELO && IA_ULT_MODELO.id) || ''), k = /sonnet/.test(m) ? 'Sonnet' : /opus/.test(m) ? 'Opus' : /haiku/.test(m) ? 'Haiku' : (m || '?'); cap.mods[k] = (cap.mods[k] || 0) + 1; if (m && cap.modelos.indexOf(m) < 0) cap.modelos.push(m); } catch (e) {} }
    return r;
  };
}
function exChRestaurar_() {
  const O = EXCH_ORIG; if (!O) return;
  sheet_ = O.sheet_; ss_ = O.ss_; api_ = O.api_; mail_ = O.mail_; mailEnviar_ = O.mailEnviar_; logError_ = O.logError_; etiquetaBot_ = O.etiquetaBot_; reaccionar_ = O.reaccionar_;
  fichasIndice_ = O.fichasIndice_; drenarCola_ = O.drenarCola_; encolar_ = O.encolar_; iaLlamar_ = O.iaLlamar_; mailDestino_ = O.mailDestino_;
  EXCH_ORIG = null; EXCH_CAP = null; EXCH_MEM = {};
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

/** Pasa un guion por el bot. Devuelve todo lo que salió: mensajes, registros, mails, etiquetas y el estado final del chat. */
function exChCorrer_(e, vuelta, modelo) {
  const cat = catalogo_(), cache = CacheService.getScriptCache();
  const wa = 'examen_ch_' + String(e.n).toLowerCase() + '_' + vuelta + '_' + Math.floor(Math.random() * 1e6);
  const cap = EXCH_CAP = { sal: [], mails: [], errs: [], etiq: [], reac: [], dest: '', paso: 0, llamadas: 0, usd: 0, modelos: [], mods: {} };
  EXCH_MEM = {};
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
  EX_SIN_ESCRIBIR = !e.libre; EX_MODELO_FORZADO = modelo === 'sonnet' ? IA_MODELOS.sonnet : null;
  const pasos = [];
  let error = '';
  try {
    const ctx0 = upsertChat_(wa, 'Examen Charlas'), c0 = ctx0.c;
    c0.estado = 'bot'; c0.consentimiento = 'si'; c0.tramite = ini.tramite || ''; c0.nota = ini.nota || ''; c0.pendientes = ini.pendientes ? JSON.stringify(ini.pendientes) : ''; c0.ia_turnos = 0; c0.sesion_ts = Date.now() - 120000;
    c0.datos = JSON.stringify(ini.datos || {}); delete c0._datos;
    saveChat_(ctx0);
    (ini.previo || []).forEach(function (t, i) {
      logMsg_({ ts: Date.now() - 90000 + i * 1000, wa_id: wa, dir: 'out', autor: 'bot', tipo: 'text', texto: t, msg_id: 'wamid.seed' + i, estado: 'sent', tramite: ini.tramite || '' });
      try { cache.put('ultbot_' + wa, String(t).slice(-250), 21600); } catch (x) {}
    });
    const pid = prop_('PHONE_ID');
    e.pasos.forEach(function (p, k) {
      cap.paso = k + 1;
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
      pasos.push({ u: p.u || (p.foto ? '(foto ' + p.foto.tipo + ')' : '(botón)'), sal: cap.sal.slice(desde.sal), errs: cap.errs.slice(desde.errs).map(function (x) { return x.tipo; }), mails: cap.mails.slice(desde.mails), seg: Math.round((Date.now() - t0) / 100) / 10 });
    });
  } catch (err) { error = 'error del arnés: ' + short_(String(err && err.stack ? err.stack : err), 300); }
  let chat = {};
  try { const f = chatRow_(wa); if (f) { const c = readChat_(f.sh, f.row); let d = {}; try { d = JSON.parse(c.datos || '{}'); } catch (x) {} chat = { tramite: String(c.tramite || ''), nota: String(c.nota || ''), estado: String(c.estado || ''), datos: d, pend: String(c.pendientes || '') }; } } catch (x) {}
  chat.etiquetas = cap.etiq.slice();
  EX_SIN_ESCRIBIR = antesSin; EX_MODELO_FORZADO = antesMod;
  const res = { wa: wa, pasos: pasos, sal: cap.sal.filter(function (x) { return x.t !== 'reaction'; }), errs: cap.errs, mails: cap.mails, chat: chat, reac: cap.reac.length, usd: cap.usd, llamadas: cap.llamadas, modelos: cap.modelos, mods: cap.mods, error: error };
  res.msgs = res.sal.length;
  res.redes = []; cap.errs.forEach(function (x) { if (EXCH_REDES[x.tipo] && res.redes.indexOf(x.tipo) < 0) res.redes.push(x.tipo); });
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
  E.push({ n: 'E4', v: '1.9.462', g: 'ficha', d: 'Peso y altura: "57 kilos y 1,70 metros" no se vuelve a preguntar',
    ini: function (cat) { const x = preguntaPeso(); return { tramite: x.tramite, datos: x.datos(cat), previo: x.previo }; },
    pasos: [{ u: '57 kilos y 1,70 metros' }],
    chk: function (r) { const f = [], d = (r.chat.datos.primera_vez || {}); req(f, /57/.test(d.peso || '') && /1[,.]?70/.test(d.altura || ''), 'peso y altura sin anotar (' + (d.peso || '') + ' / ' + (d.altura || '') + ')'); req(f, exChN_(r, /cu[aá]nto pesa|cu[aá]nto mide|peso y altura|su peso|su altura/i) === 0, 'volvió a preguntar el peso o la altura'); return f; } });
  E.push({ n: 'E4b', v: '1.9.462', g: 'ficha', d: 'Peso y altura: "1,55 m y 62 kg" (en otro orden)',
    ini: function (cat) { const x = preguntaPeso(); return { tramite: x.tramite, datos: x.datos(cat), previo: x.previo }; },
    pasos: [{ u: '1,55 m y 62 kg' }],
    chk: function (r) { const f = [], d = (r.chat.datos.primera_vez || {}); req(f, /62/.test(d.peso || '') && /1[,.]?55/.test(d.altura || ''), 'peso y altura sin anotar (' + (d.peso || '') + ' / ' + (d.altura || '') + ')'); req(f, exChN_(r, /cu[aá]nto pesa|cu[aá]nto mide|peso y altura|su peso|su altura/i) === 0, 'volvió a preguntar el peso o la altura'); return f; } });
  E.push({ n: 'E4c', v: '1.9.462', g: 'ficha', d: 'Solo la altura ("175 cm"): anota la altura y pregunta solo lo que falta (el peso)',
    ini: function (cat) { const x = preguntaPeso(); return { tramite: x.tramite, datos: x.datos(cat), previo: x.previo }; },
    pasos: [{ u: '175 cm' }],
    chk: function (r) { const f = [], d = (r.chat.datos.primera_vez || {}); req(f, /175|1[,.]75/.test(d.altura || ''), 'altura sin anotar (' + (d.altura || '') + ')'); req(f, exChN_(r, /cu[aá]nto mide|su altura/i) === 0, 'volvió a preguntar la altura'); return f; } });
  E.push({ n: 'E5', v: '1.9.462', g: 'ficha', d: 'Con alergias, medicación y antecedentes familiares ya cargados, ninguno se vuelve a preguntar',
    ini: function (cat) { return { tramite: 'primera_vez', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: exChDatos_(cat, 'primera_vez', 'vac_antigripal', { modalidad: 'Virtual', disponibilidad: 'Lunes a viernes por la mañana', _demora_avisada: 'si' }) }, previo: ['¿Se vacunó contra la gripe este año?'] }; },
    pasos: [{ u: 'Sí, me vacuné en abril' }, { u: 'Sí, la del neumococo también me la puse' }],
    chk: function (r) { const f = []; req(f, exChN_(r, /alergi|medicaci[oó]n|qu[eé] remedios|antecedentes familiares|en la familia|familiar.*(card|diab|c[aá]ncer|demencia)/i) === 0, 'volvió a preguntar un dato ya cargado: ' + short_(exChTxt_(r), 160)); return f; } });
  E.push({ n: 'E6', v: '1.9.450', g: 'ficha', d: 'En la ficha del turno dice "necesito recetas del Enalapril": al cerrar el turno sigue con la receta y el Enalapril ya está anotado',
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
    ini: recetaIni(), pasos: [{ u: 'Necesito la receta del Coroval. Antes tomaba bisoprolol pero ya no lo tomo' }, { u: 'El Coroval 12,5 uno a la mañana' }, { u: 'Listo, es todo' }, { u: 'Me lo indicó el cardiólogo, la caja trae 30 pastillas y necesito una caja por mes' }, { u: 'No la tengo' }, { u: 'Sí, enviar' }],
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
    libre: true, nota: 'Corre con EX_SIN_ESCRIBIR apagada: algoMasOPromesa_ no avisa con esa marca. Todo igual va a la memoria (nada real).',
    ini: function (cat) { return { tramite: '', nota: 'cerrado:control', datos: { identificacion: exChId_(), _pedidos: [{ t: 'control', ts: Date.now() - 3600000 }] }, previo: ['Listo, ya le pasé su pedido a Pablo. Él le asigna el turno.'] }; },
    pasos: [{ u: 'Le mando las fotos de mis controles de presión de esta semana para que la doctora los vea cuando me den el turno, gracias', foto: { tipo: 'estudio' } }],
    chk: function (r) { const f = []; req(f, r.mails.some(function (m) { return m.a === 'Pablo' && /algo m[aá]s/i.test(m.s); }), 'no salió el mail "Mandó algo más" a Pablo (' + r.mails.map(function (m) { return m.a + ': ' + m.s; }).join(' | ') + ')'); req(f, r.chat.tramite === '' || r.chat.tramite === 'control', 'abrió otro trámite (' + r.chat.tramite + ')'); return f; } });
  /* ===== Casos reales del historial de git que no estaban en la lista pedida ===== */
  E.push({ n: 'E20', v: '1.9.427', g: 'receta', d: 'Remedio de venta libre a demanda (ibuprofeno "solo si me duele"): no pregunta quién lo indicó ni las cajas',
    ini: recetaIni(), pasos: [{ u: 'Necesito la receta del ibuprofeno 600, lo tomo solo si me duele la rodilla' }, { u: 'Listo, es todo' }, { u: 'No la tengo' }],
    chk: function (r) { const f = []; req(f, exChN_(r, /qui[eé]n (se )?lo indic|qui[eé]n se lo|indic[oó] (su|el) m[eé]dico|cu[aá]ntas cajas/i) === 0, 'preguntó quién lo indicó o las cajas: ' + short_(exChTxt_(r), 200)); return f; } });
  E.push({ n: 'E21', v: '1.9.436', g: 'receta', d: 'A media ficha pide la receta con dos remedios nombrados: no se pierden',
    ini: function (cat) { return { tramite: 'primera_vez', datos: { identificacion: exChId_({ atendido_dra: 'no (24/11/2026)' }), primera_vez: exChDatos_(cat, 'primera_vez', 'alergias', { modalidad: 'Virtual', disponibilidad: 'Lunes a viernes por la mañana', _demora_avisada: 'si' }) }, previo: ['¿Tiene alguna alergia a medicamentos o alimentos?'] }; },
    pasos: [{ u: 'No, ninguna. Y necesito las recetas del losartán 50 y del enalapril 10' }],
    chk: function (r) { const f = [], j = JSON.stringify(r.chat.datos) + exChTxt_(r); req(f, /losart[aá]n/i.test(j) && /enalapril/i.test(j), 'se perdió alguno de los dos remedios nombrados: ' + short_(j.slice(-300), 200)); return f; } });
  return E;
}

/* ===================== Lotes y hojas ===================== */

function examenCharlasFrenar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'exCharlasLote') ScriptApp.deleteTrigger(t); });
}
/** Empieza de cero con el modelo del bot y 5 vueltas (o EXAMEN_VUELTAS), y sigue solo. */
function examenCharlas() {
  const v = Math.max(1, Math.min(10, Number(prop_('EXAMEN_VUELTAS')) || 5));
  const todos = exChEscenarios_().map(function (e) { return e.n.toUpperCase(); });
  const pedidos = String(prop_('EXAMEN_LISTA') || '').split(/[,;\s]+/).map(function (x) { return x.trim().toUpperCase(); }).filter(String);
  // EXAMEN_LISTA es la misma de examenLista: si quedó con ids de ese examen (X4, P1...), no sirve acá. Antes "no había ningún escenario" y no corría nada
  const ids = pedidos.filter(function (x) { return todos.indexOf(x) >= 0; });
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
function exCharlasArrancar_(modelo, vueltas, ids, seguir) {
  examenCharlasFrenar();
  const esc = exChEscenarios_().filter(function (e) { return !ids.length || ids.indexOf(e.n.toUpperCase()) >= 0; });
  if (!esc.length) { Logger.log('Ningún escenario para correr. Los ids son: ' + exChEscenarios_().map(function (e) { return e.n; }).join(', ')); return; }
  if (!seguir) { const sh = ss_().getSheetByName(EXCH_HOJA); if (sh) ss_().deleteSheet(sh); }
  PropertiesService.getScriptProperties().setProperty('EX4_ESTADO', JSON.stringify({ pos: 0, mod: modelo, v: vueltas, ids: esc.map(function (e) { return e.n; }) }));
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
  const ss = ss_(), todos = exChEscenarios_(), esc = st.ids.map(function (n) { return todos.filter(function (e) { return e.n === n; })[0]; }).filter(Boolean);
  let sh = ss.getSheetByName(EXCH_HOJA);
  if (!sh) { sh = ss.insertSheet(EXCH_HOJA); sh.getRange(1, 1, 1, 14).setValues([['escenario', 'vuelta', 'modelo', 'aprueba', 'qué falló', 'mensajes', 'mensajes (texto)', 'registros', 'mails', 'estado final', 'quién lo salvó', 'costo US$', 'segundos', 'modelos usados (llamadas)']]).setFontWeight('bold'); sh.setFrozenRows(1); }
  const trabajos = []; esc.forEach(function (e) { for (let r = 1; r <= st.v; r++) trabajos.push({ e: e, r: r }); });
  exChInstalar_();
  try {
    while (st.pos < trabajos.length) {
      if (Date.now() - inicio > EXCH_MIN_POR_LOTE * 60000) {
        p.setProperty('EX4_ESTADO', JSON.stringify(st));
        ScriptApp.newTrigger('exCharlasLote').timeBased().after(60 * 1000).create();
        Logger.log('Pausa: ' + st.pos + ' de ' + trabajos.length + '. Sigue sola en un minuto.');
        return;
      }
      const j = trabajos[st.pos++]; let res = null, fallas = [];
      const t0 = Date.now();
      try { res = exChCorrer_(j.e, j.r, st.mod); fallas = res.error ? [res.error] : (j.e.chk(res) || []); }
      catch (err) { fallas = ['error: ' + short_(String(err && err.stack ? err.stack : err), 300)]; }
      const R = res || { msgs: 0, sal: [], errs: [], mails: [], chat: {}, usd: 0, redes: [], modelos: [] };
      const salvo = !R.redes.length ? 'IA sola' : R.redes.map(function (x) { return EXCH_REDES[x]; }).join(' + ');
      sh.appendRow([j.e.n, j.r, st.mod, R.usd > 0 || R.msgs ? (fallas.length ? 'NO' : 'SÍ') : 'ERROR API', fallas.join(' | '), R.msgs, short_(R.sal.map(function (x) { return x.x; }).join(' || '), 900), R.redes.join(','),
        short_(R.mails.map(function (m) { return m.a + ': ' + m.s; }).join(' | '), 400), short_('tramite=' + (R.chat.tramite || '') + ' nota=' + (R.chat.nota || '') + ' estado=' + (R.chat.estado || '') + ' etiquetas=' + ((R.chat.etiquetas || []).join(',')) + ' pendientes=' + (R.chat.pend || '') + ' recetaPedida=' + ((((R.chat.datos || {})._receta_pedida || {}).items || []).length) + ' lista=' + (function () { const st = (R.chat.datos || {})._receta || {}; return [].concat(st.lista || [], st.actual ? [st.actual] : [], st.cola || []).map(function (x) { return (x.droga || '?') + ' ' + (x.mg || ''); }).join(' / '); })(), 400), salvo, Math.round(R.usd * 100000) / 100000, Math.round((Date.now() - t0) / 100) / 10,
        Object.keys(R.mods || {}).map(function (k) { return k + ' x' + R.mods[k]; }).join(', ') || '(sin llamadas)']);
      p.setProperty('EX4_ESTADO', JSON.stringify(st));
    }
  } finally { exChRestaurar_(); }
  p.deleteProperty('EX4_ESTADO');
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
    if (!M[n]) { M[n] = { B: { ok: 0, tot: 0, fallas: {}, msgs: 0, salvo: {}, mods: {} }, S: { ok: 0, tot: 0, fallas: {}, msgs: 0, salvo: {}, mods: {} } }; orden.push(n); }
    const o = M[n][mod]; usdT += Number(r[11]) || 0;
    if (r[3] === 'ERROR API') return;
    o.tot++; o.msgs += Number(r[5]) || 0; if (mod === 'B') { msgT += Number(r[5]) || 0; vT++; }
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
