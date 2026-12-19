/**
 * MÉTRICAS DEL BOT
 *
 * 1. Registro (hoja "Metricas"): con la propiedad METRICAS = si, cada webhook y cada turno de IA deja una fila
 *    (tiempos, candado, cola, y en cada turno: trámite, qué llamadas a la IA hizo y cuánto costó). No guarda texto de pacientes.
 * 2. Informe: ejecutá metricasInforme. Lee las hojas IA (siempre registra todo), Metricas y Errores de los últimos
 *    METRICAS_DIAS días (por defecto 7) y arma estas hojas:
 *      Metricas_resumen  números clave y señales de qué conviene podar
 *      Metricas_rol      cada tipo de llamada a la IA: cuántas, cada cuántos turnos, cuánto cuesta, con qué modelo
 *      Metricas_turnos   combinaciones de llamadas por turno y costo por trámite (necesita METRICAS = si)
 *      Metricas_chats    cada chat: turnos, llamadas, costo, ajustes (los más caros arriba)
 *      Metricas_dia      por día
 *      Metricas_tiempos  demoras de webhook y turnos, candado y cola (necesita METRICAS = si)
 *      Metricas_autonomia  qué solicitudes resolvió el bot solo, cuáles con ayuda del equipo y cuáles derivó (por día, por trámite y motivos)
 *    Para que se arme solo todos los días: metricasDiario (una vez). Para sacarlo: metricasDiarioFrenar.
 * 3. El día: metricasHoy arma Metricas_hoy (autonomía, movimiento, gasto, encuesta, avisos y el detalle de cada solicitud).
 */
const METRICAS_HOJA = 'Metricas';
const METRICAS_HEADERS = ['ts', 'fecha', 'wa_id', 'evento', 'dur_ms', 'lock_ms', 'ia_calls', 'encolado', 'estado', 'detalle', 'tramite', 'roles', 'usd'];
const METRICAS_MAX_FILAS = 20000; // al pasarse, se borran las 10000 más viejas
// Llamadas que arrancan un turno (la respuesta normal al paciente). Todo lo demás dentro del turno es un ajuste o reintento.
const MET_TURNO = ['conversación', 'cambio de tema', 'bloque', 'camino', 'abierta']; // 'abierta' es el turno con Sonnet por IA_ABIERTAS: es la respuesta, no un ajuste
/** ¿Es el turno de charla (no un ajuste)? Desde la 1.9.393 la abierta lleva el motivo: abierta_tarde, abierta_varios, abierta_larga, abierta_lista, abierta_corta. */
/** Las llamadas de los exámenes (wa "examen", "examen_rc", "examen_rn") y las del propio informe (wa "metricas") van a la hoja IA porque cuestan
 *  plata de verdad (y cuentan para el tope del mes), pero no son de pacientes: sumadas, inflaban el gasto por rol y las llamadas del día (Nico, 4 de diciembre). */
function metIaReal_(wa) { return !/^(examen|metricas)/i.test(String(wa || '').trim()); }
function metEsTurno_(rol) { return MET_TURNO.indexOf(rol) >= 0 || /^abierta_/.test(String(rol || '')); }
/** Registros de la hoja Errores que no son errores: cómo se cargó un bloque, preguntas repetidas (tienen su tabla), avisos de urgencia frenados. No suman en "errores". */
const MET_NO_ERROR = /^(consulta_estado|receta_bloque_texto|receta_numero_por_dia|turno_por_atendido|instruccion_mantiene|receta_otro_en_confirma|receta_corregida_texto|genero_corregido|receta_psico_corto|horario_humano|receta_saludo|receta_para_mes|aviso_ficha_presentacion|bloque_|algo_mas|peso_codigo|indicado_codigo|cola_espera|receta_enviar_junto|disculpa_quitada|receta_repetido|receta_unido|receta_uno_a_uno|estudio_con_orden|credencial_repetida|quien_escribe_codigo|modalidad_repetida|receta_no_remedio|receta_agregado_codigo|receta_recordatorio|alim_vegetariano|receta_revision|turno_ya_tiene|modalidad_pausa|pregunta_anotado|pide_dato_cargado|receta_repregunta|receta_no_dijo|urgencia_ignorada|orden_derivacion|fuera_de_orden|otro_paciente_nombre|nuevo_paciente_diferido|turno_sin_saber|ya_dije_relee|receta_parecido|receta_forma|instruccion_dato|derivar_con_pregunta|turno_de_otro|sintomas_turno|estado_civil_codigo|receta_sin_pedido|presencial_pregunta|sin_medicacion|compartido_no_pedido|especialidad_quitada|turno_encolado_codigo|par_inventado|receta_primera_lista|fam_lo_unico|receta_cajas_recalc|receta_muestra|receta_pregunta_nota|consulta_dra|receta_forma_inferida|receta_mas_de_5|pedido_previo|afiliado_corregido|receta_indico_numerado|aviso_ficha_doble|sintomas_pedido|receta_lista_otra_cosa|receta_ant_no_ofrecida|receta_otra_no_la_misma|ficha_ya_tiene|receta_cortesia_confirma|receta_gracias_listo|atendido_codigo|pedido_de_cola|receta_ind_dicha|turno_ya_hecho|turno_confirmar|capita_revisar|receta_sin_turno|ficha_presentacion|afiliado_por_dni|receta_droga_distinta|receta_nombre_corregido|instruccion|modalidad|presencial_pausa|primera_vez_a_control|ome_es_receta|disponibilidad_codigo|motivo_codigo|receta_solo_estos|ficha_postergada|ficha_promesa_quitada|receta_ant_parcial|empalme_quitado|credencial_sin_numero)/;

function logMetrica_(m) {
  try {
    m = m || {};
    const ahora = Date.now();
    const ss = ss_();
    let sh = ss.getSheetByName(METRICAS_HOJA);
    if (!sh) sh = hoja_(ss, METRICAS_HOJA, METRICAS_HEADERS);
    else if (sh.getLastColumn() < METRICAS_HEADERS.length) sh.getRange(1, 1, 1, METRICAS_HEADERS.length).setValues([METRICAS_HEADERS]).setFontWeight('bold'); // hoja vieja con menos columnas
    sh.appendRow([
      ahora,
      Utilities.formatDate(new Date(ahora), TZ, 'yyyy-MM-dd HH:mm:ss'),
      m.wa_id ? String(m.wa_id) : '',
      m.evento ? String(m.evento) : '',
      Number(m.dur_ms) || 0,
      Number(m.lock_ms) || 0,
      Number(m.ia_calls) || 0,
      m.encolado === true ? 'si' : (m.encolado === false || !m.encolado ? 'no' : String(m.encolado)),
      m.estado ? String(m.estado) : '',
      m.detalle ? String(m.detalle).slice(0, 300) : '',
      m.tramite ? String(m.tramite) : '',
      m.roles ? String(m.roles).slice(0, 300) : '',
      Math.round((Number(m.usd) || 0) * 100000) / 100000
    ]);
    if (sh.getLastRow() > METRICAS_MAX_FILAS) sh.deleteRows(2, 10000);
  } catch (err) {
    console.error('logMetrica_: ' + (err && err.stack ? err.stack : err));
  }
}

/* ===================== Informe ===================== */

function metricasInforme() {
  const dias = Number(prop_('METRICAS_DIAS')) || 7;
  const desde = Date.now() - dias * 86400000;
  const ss = ss_();
  const ia = metLeer_(ss, 'IA', 14, function (r) { return Number(r[0]) >= desde && metIaReal_(r[1]); }, desde);
  const raw = metLeer_(ss, METRICAS_HOJA, METRICAS_HEADERS.length, function (r) { return Number(r[0]) >= desde; }, desde);
  const err = metLeer_(ss, 'Errores', 5, function (r) { const t = r[0] instanceof Date ? r[0].getTime() : Date.parse(r[0]); return t >= desde; }, desde);

  // ---------- llamadas a la IA (hoja IA) ----------
  const L = ia.map(function (r) {
    const mod = String(r[7] || r[8] || '');
    return { ts: Number(r[0]), wa: String(r[1] || ''), usd: Number(r[4]) || 0, ok: r[5] === 'ok', mod: /sonnet/i.test(mod) ? 'sonnet' : /opus/i.test(mod) ? 'opus' : /haiku/i.test(mod) ? 'haiku' : 'otro',
      cw: Number(r[10]) || 0, tin: Number(r[2]) || 0, rol: String(r[11] || '(sin rol)').trim() || '(sin rol)', dia: Utilities.formatDate(new Date(Number(r[0])), TZ, 'yyyy-MM-dd') };
  });
  const tipoRol = function (rol) { return metEsTurno_(rol) ? 'turno' : rol === 'resumen' ? 'mail al equipo' : rol === 'hub' ? 'hub' : rol === 'escalado' ? 'escalada a modelo mayor' : /^respaldo/.test(rol) ? 'respaldo (falló el modelo)' : 'ajuste o reintento'; };
  const turnos = L.filter(function (x) { return metEsTurno_(x.rol); }).length;
  const usdTot = L.reduce(function (a, x) { return a + x.usd; }, 0);
  const R = {};
  L.forEach(function (x) {
    const o = R[x.rol] = R[x.rol] || { n: 0, usd: 0, haiku: 0, sonnet: 0, opus: 0, otro: 0, err: 0, cw: 0, tin: 0, chats: {} };
    o.n++; o.usd += x.usd; o[x.mod]++; if (!x.ok) o.err++; o.cw += x.cw; o.tin += x.tin; o.chats[x.wa] = 1;
  });
  const roles = Object.keys(R).sort(function (a, b) { return R[b].usd - R[a].usd; });
  const filasRol = [['rol', 'tipo', 'llamadas', '% de llamadas', 'cada 100 turnos', 'US$ total', '% del gasto', 'US$ promedio', 'haiku', 'sonnet', 'opus', 'errores', 'tokens entrada prom.', 'caché escrito prom.', 'chats distintos']];
  roles.forEach(function (k) {
    const o = R[k];
    filasRol.push([k, tipoRol(k), o.n, metPct_(o.n, L.length), turnos ? Math.round(o.n / turnos * 1000) / 10 : '', metUsd_(o.usd), metPct_(o.usd, usdTot), metUsd_(o.usd / o.n), o.haiku, o.sonnet, o.opus, o.err, Math.round(o.tin / o.n), Math.round(o.cw / o.n), Object.keys(o.chats).length]);
  });

  // ---------- por chat ----------
  const C = {};
  L.forEach(function (x) {
    const o = C[x.wa] = C[x.wa] || { turnos: 0, n: 0, usd: 0, aj: 0, ajR: {}, mayor: 0, desde: x.ts, hasta: x.ts };
    o.n++; o.usd += x.usd; if (metEsTurno_(x.rol)) o.turnos++; else if (tipoRol(x.rol) !== 'mail al equipo' && tipoRol(x.rol) !== 'hub') { o.aj++; o.ajR[x.rol] = (o.ajR[x.rol] || 0) + 1; }
    if (x.mod === 'sonnet' || x.mod === 'opus') o.mayor++;
    o.desde = Math.min(o.desde, x.ts); o.hasta = Math.max(o.hasta, x.ts);
  });
  const filasChat = [['wa_id', 'turnos', 'llamadas', 'llamadas por turno', 'US$', 'US$ por turno', 'ajustes', 'ajuste más frecuente', 'llamadas sonnet/opus', 'desde', 'hasta']];
  Object.keys(C).sort(function (a, b) { return C[b].usd - C[a].usd; }).slice(0, 500).forEach(function (k) {
    const o = C[k];
    const top = Object.keys(o.ajR).sort(function (a, b) { return o.ajR[b] - o.ajR[a]; })[0] || '';
    filasChat.push([k, o.turnos, o.n, o.turnos ? Math.round(o.n / o.turnos * 10) / 10 : '', metUsd_(o.usd), o.turnos ? metUsd_(o.usd / o.turnos) : '', o.aj, top ? top + ' (' + o.ajR[top] + ')' : '', o.mayor, metFecha_(o.desde), metFecha_(o.hasta)]);
  });

  // ---------- por día ----------
  const D = {};
  L.forEach(function (x) { const o = D[x.dia] = D[x.dia] || { chats: {}, turnos: 0, n: 0, usd: 0, mayor: 0 }; o.chats[x.wa] = 1; o.n++; o.usd += x.usd; if (metEsTurno_(x.rol)) o.turnos++; if (x.mod === 'sonnet' || x.mod === 'opus') o.mayor += x.usd; });
  const filasDia = [['fecha', 'chats', 'turnos', 'llamadas', 'US$', 'US$ por turno', '% del gasto en sonnet/opus']];
  Object.keys(D).sort().forEach(function (k) { const o = D[k]; filasDia.push([k, Object.keys(o.chats).length, o.turnos, o.n, metUsd_(o.usd), o.turnos ? metUsd_(o.usd / o.turnos) : '', metPct_(o.mayor, o.usd)]); });

  // ---------- tiempos y turnos (hoja Metricas) ----------
  const M = raw.map(function (r) { return { ev: String(r[3]), dur: Number(r[4]) || 0, lock: Number(r[5]) || 0, calls: Number(r[6]) || 0, enc: r[7] === 'si', est: String(r[8]), tr: String(r[10] || ''), roles: String(r[11] || ''), usd: Number(r[12]) || 0 }; });
  const filasT = [['evento', 'estado', 'cantidad', 'demora p50 (s)', 'demora p90 (s)', 'demora máx (s)', 'espera candado p50 (s)', 'espera candado p90 (s)', '% en cola', 'llamadas IA prom.']];
  const E = {};
  M.forEach(function (x) { const k = x.ev + '|' + x.est; (E[k] = E[k] || []).push(x); });
  Object.keys(E).sort().forEach(function (k) {
    const xs = E[k], p = k.split('|');
    const du = xs.map(function (x) { return x.dur; }), lk = xs.map(function (x) { return x.lock; });
    filasT.push([p[0], p[1], xs.length, metSeg_(metPctl_(du, 50)), metSeg_(metPctl_(du, 90)), metSeg_(Math.max.apply(null, du)), metSeg_(metPctl_(lk, 50)), metSeg_(metPctl_(lk, 90)), metPct_(xs.filter(function (x) { return x.enc; }).length, xs.length), Math.round(xs.reduce(function (a, x) { return a + x.calls; }, 0) / xs.length * 10) / 10]);
  });
  const TT = M.filter(function (x) { return x.ev === 'iaTurno' && x.roles; });
  const patron = function (r) { return r.split(' + ').map(function (z) { return z.replace(/\/[HSO]$/, function (m) { return m === '/H' ? '' : m === '/S' ? ' (sonnet)' : ' (opus)'; }); }).join(' + '); };
  const P = {};
  TT.forEach(function (x) { const k = patron(x.roles); const o = P[k] = P[k] || { n: 0, usd: 0, dur: 0, tr: {} }; o.n++; o.usd += x.usd; o.dur += x.dur; o.tr[x.tr] = (o.tr[x.tr] || 0) + 1; });
  const filasTurnos = [['llamadas del turno', 'turnos', '% de turnos', 'US$ prom.', 'demora prom. (s)', 'trámites donde pasa']];
  Object.keys(P).sort(function (a, b) { return P[b].n - P[a].n; }).forEach(function (k) {
    const o = P[k];
    filasTurnos.push([k, o.n, metPct_(o.n, TT.length), metUsd_(o.usd / o.n), metSeg_(o.dur / o.n), Object.keys(o.tr).sort(function (a, b) { return o.tr[b] - o.tr[a]; }).slice(0, 4).map(function (t) { return t + ' (' + o.tr[t] + ')'; }).join(', ')]);
  });
  filasTurnos.push(['', '', '', '', '', '']);
  filasTurnos.push(['trámite (al terminar el turno)', 'turnos', '% con ajustes', 'US$ prom.', 'demora prom. (s)', 'llamadas prom.']);
  const T = {};
  TT.forEach(function (x) { const o = T[x.tr] = T[x.tr] || { n: 0, aj: 0, usd: 0, dur: 0, calls: 0 }; o.n++; if (x.roles.split(' + ').length > 1) o.aj++; o.usd += x.usd; o.dur += x.dur; o.calls += x.calls; });
  Object.keys(T).sort(function (a, b) { return T[b].n - T[a].n; }).forEach(function (k) { const o = T[k]; filasTurnos.push([k, o.n, metPct_(o.aj, o.n), metUsd_(o.usd / o.n), metSeg_(o.dur / o.n), Math.round(o.calls / o.n * 10) / 10]); });

  // ---------- errores ----------
  const ER = {}, errReal = err.filter(function (r) { return !MET_NO_ERROR.test(String(r[2] || '')); });
  errReal.forEach(function (r) { const k = String(r[2] || '') + ' / ' + String(r[3] || ''); ER[k] = (ER[k] || 0) + 1; });

  // ---------- resumen y señales ----------
  const ajustes = L.filter(function (x) { return tipoRol(x.rol) === 'ajuste o reintento' || tipoRol(x.rol) === 'escalada a modelo mayor' || /^respaldo/.test(x.rol); });
  const usdAj = ajustes.reduce(function (a, x) { return a + x.usd; }, 0);
  const usdMayor = L.filter(function (x) { return x.mod === 'sonnet' || x.mod === 'opus'; }).reduce(function (a, x) { return a + x.usd; }, 0);
  const res = [['Métricas del bot', ''], ['Período', 'últimos ' + dias + ' días (desde ' + metFecha_(desde) + ')'], ['Versión', typeof BOT_VERSION !== 'undefined' ? BOT_VERSION : ''], ['', ''],
    ['Chats con IA', Object.keys(C).length], ['Turnos (respuestas al paciente)', turnos], ['Llamadas a la IA', L.length], ['Llamadas por turno', turnos ? Math.round(L.length / turnos * 100) / 100 : ''],
    ['Gasto total US$', metUsd_(usdTot)], ['Gasto por turno US$', turnos ? metUsd_(usdTot / turnos) : ''], ['Proyección mensual US$', metUsd_(usdTot / dias * 30)],
    ['% del gasto en ajustes, reintentos y escaladas', metPct_(usdAj, usdTot)], ['% del gasto en sonnet/opus', metPct_(usdMayor, usdTot)], ['Errores registrados', errReal.length + (err.length > errReal.length ? ' (más ' + (err.length - errReal.length) + ' registros que no son errores: bloques de la ficha, preguntas repetidas, avisos frenados)' : '')], ['', ''], ['SEÑALES (qué mirar para podar)', '']];
  const senales = [];
  roles.forEach(function (k) {
    const o = R[k], cada = turnos ? o.n / turnos * 100 : 0;
    if (tipoRol(k) === 'ajuste o reintento' && (cada >= 8 || o.usd / Math.max(usdTot, 1e-9) >= 0.08)) senales.push('"' + k + '" pasa en ' + Math.round(cada) + ' de cada 100 turnos y se lleva el ' + metPct_(o.usd, usdTot) + ' del gasto: el modelo no está haciendo bien eso a la primera. Revisar la regla o la instrucción que lo causa.');
    if (/^respaldo/.test(k) && o.n >= 3) senales.push('"' + k + '": el modelo principal falló ' + o.n + ' veces. Mirar en la hoja IA el detalle de los errores.');
  });
  const abT = { n: 0, usd: 0 }; Object.keys(R).forEach(function (k) { if (/^abierta/.test(k)) { abT.n += R[k].n; abT.usd += R[k].usd; } }); // todas las abiertas juntas (cada motivo figura aparte en Metricas_rol)
  if (abT.usd && usdTot && abT.usd / usdTot >= 0.3) { // no es un ajuste: es Sonnet contestando a propósito (IA_ABIERTAS). Antes salía como "el modelo no lo hace bien a la primera"
    const modoAb = String(prop_('IA_ABIERTAS') || '').trim() || '(sin valor)';
    senales.push('"abierta" (respuestas sin botones contestadas con Sonnet, IA_ABIERTAS = ' + modoAb + ') se lleva el ' + metPct_(abT.usd, usdTot) + ' del gasto de IA. Es por configuración, no una falla. En Metricas_rol figura por motivo (abierta_varios, abierta_larga, abierta_lista...): para bajarlo, MODELO_ABIERTA_<MOTIVO> = haiku en el que más gaste, después de probarlo con el examen.');
  }
  if (R['escalado'] && turnos && R['escalado'].n / turnos > 0.05) senales.push('Escaladas a Sonnet en el ' + metPct_(R['escalado'].n, turnos) + ' de los turnos: revisar si son cambios de tema reales (hoja Metricas_chats).');
  if (usdTot && usdMayor / usdTot > 0.6) senales.push('Más del 60% del gasto se va en Sonnet/Opus: ver en Metricas_rol qué roles los usan.');
  const doP = M.filter(function (x) { return x.ev === 'doPost'; }).map(function (x) { return x.dur; });
  if (doP.length && metPctl_(doP, 90) > 20000) senales.push('El 10% de los webhooks tarda más de ' + metSeg_(metPctl_(doP, 90)) + ' s: ver en Metricas_tiempos si es espera de candado.');
  const encN = M.filter(function (x) { return x.enc; }).length;
  if (encN) senales.push(encN + ' mensajes o respuestas quedaron en cola por candado ocupado (se procesan solos, pero llegan más tarde).');
  Object.keys(ER).sort(function (a, b) { return ER[b] - ER[a]; }).slice(0, 5).forEach(function (k) { if (ER[k] >= 3) senales.push('Error frecuente: ' + k + ' (' + ER[k] + ' veces). Ver hoja Errores.'); });
  if (!M.length) senales.push('La hoja Metricas no tiene datos del período: poné la propiedad METRICAS = si para ver tiempos y combinaciones de llamadas por turno.');
  if (!senales.length) senales.push('Nada llamativo en el período.');
  senales.forEach(function (x) { res.push(['•', x]); });
  let fmtRep = null; // dónde quedó la tabla de preguntas repetidas, para darle formato de número a las cantidades después de escribir
  try { const rep = metRepetidas_(err, true, metNombresChats_(ss, err.filter(function (r) { return MET_REP_ORIGEN.test(String(r[2])); }).map(function (r) { return r[1]; }))); if (rep.length) { res.push(['', '']); fmtRep = [res.length + 1, rep.nTabla]; rep.forEach(function (x) { res.push(x); }); } } catch (e) { console.error('repetidas: ' + e); }
  res.push(['', '']); res.push(['ERRORES POR ORIGEN', 'cantidad']);
  Object.keys(ER).sort(function (a, b) { return ER[b] - ER[a]; }).forEach(function (k) { res.push([k, ER[k]]); });

  metEscribir_(ss, 'Metricas_resumen', res);
  metFmtRepetidas_(ss, 'Metricas_resumen', fmtRep);
  metEscribir_(ss, 'Metricas_rol', filasRol);
  metEscribir_(ss, 'Metricas_turnos', M.length ? filasTurnos : [['Sin datos: poné la propiedad METRICAS = si y esperá unos días.']]);
  metEscribir_(ss, 'Metricas_chats', filasChat);
  metEscribir_(ss, 'Metricas_dia', filasDia);
  metEscribir_(ss, 'Metricas_tiempos', M.length ? filasT : [['Sin datos: poné la propiedad METRICAS = si y esperá unos días.']]);
  Logger.log('Informe listo: hoja Metricas_resumen (' + L.length + ' llamadas, ' + turnos + ' turnos, US$ ' + metUsd_(usdTot) + ').');
  try { metricasMensajes(); } catch (e) { console.error('metricasMensajes: ' + e); }
  try { metricasAutonomia(); } catch (e) { console.error('metricasAutonomia: ' + e); }
}

/* ===================== Mensajes de WhatsApp: cuántos lleva cada proceso ===================== */

/** Nombre en castellano de las partes del código que más mensajes de más mandan (si no está, se muestra el nombre de la función). */
const QUE_ORIGEN_ = {
  pasoIA_: 'respuesta de la IA partida en varios mensajes', avisoUrgencia_: 'aviso de urgencias (PAMI 138 / guardia)', cerrarTramite_: 'cierre de la solicitud',
  pedirConsentimiento_: 'bienvenida', consRecordar_: 'recordatorio del permiso', onInbound_: 'mensaje fijo al recibir algo (audio, foto, clave)',
  recetaPlazo_: 'aviso del plazo de las recetas', derivar_: 'pase a una persona del equipo', iaTurno_: 'turno de la IA'
};

/**
 * Hoja Metricas_mensajes. Meta cobra cada mensaje que sale (del bot o del equipo) después de los 1000 gratis del mes (MSG_GRATIS),
 * a unos $37,70 cada uno en Argentina (propiedad MSG_COSTO_ARS). Los que manda el paciente no se cobran.
 *  1. Totales de los últimos METRICAS_MENSAJES_DIAS días (30 si no está), proyección a 30 días y costo estimado.
 *  2. Por solicitud cerrada (hojas S_, sin las de prueba): cuántos mensajes salieron para ese chat desde la solicitud anterior
 *     (o desde 48 h antes) hasta 2 min después de cerrarla. Sirve con todo el historial.
 *  METRICAS_EXCLUIR_WA: números de prueba separados por coma (no cuentan en nada).
 *  3. Por etapa (desde la 1.9.257, que anota trámite y etapa en la hoja Mensajes): dónde se van los mensajes.
 */
function metricasMensajes() {
  const dias = Number(prop_('METRICAS_MENSAJES_DIAS')) || 30, desde = Date.now() - dias * 86400000;
  const gratis = Number(prop_('MSG_GRATIS') || 1000), costo = Number(prop_('MSG_COSTO_ARS') || 37.7);
  const ss = ss_();
  const excl = String(prop_('METRICAS_EXCLUIR_WA') || '').split(/[,;\s]+/).map(function (x) { return x.replace(/\D/g, ''); }).filter(String); // números de prueba: no cuentan
  const msgs = metLeer_(ss, 'Mensajes', 15, function (r) { return r[2] === 'out' && Number(r[0]) >= desde - 3 * 86400000 && r[7] !== 'failed'; }, desde - 3 * 86400000)
    .map(function (r) { return { ts: Number(r[0]), wa: String(r[1]).replace(/\D/g, ''), autor: String(r[3]), tipo: String(r[4]), texto: String(r[5]), tramite: String(r[10] || ''), etapa: String(r[11] || ''), test: r[12] === 'si', origen: String(r[13] || ''), n: Number(r[14]) || 0 }; })
    .filter(function (m) { return m.etapa !== 'en_espera' && !/^⏳ Sale cuando/.test(m.texto) && excl.indexOf(m.wa) < 0; });
  const enPer = msgs.filter(function (m) { return m.ts >= desde; });
  const reales = enPer.filter(function (m) { return !m.test && m.etapa !== 'prueba'; });
  const prim = enPer.length ? enPer[0].ts : Date.now(), diasReales = Math.max(1, (Date.now() - Math.max(prim, desde)) / 86400000);
  const cuenta = function (xs, f) { return xs.filter(f).length; };
  const proy = Math.round(reales.length / diasReales * 30);
  const filas = [['Mensajes de WhatsApp que salen', 'cantidad', 'nota']];
  filas.push(['Período', Math.round(diasReales * 10) / 10 + ' días', 'desde ' + metFecha_(Math.max(prim, desde))]);
  if (excl.length) filas.push(['Números de prueba excluidos', excl.length, 'propiedad METRICAS_EXCLUIR_WA']);
  filas.push(['Salieron (sin los de prueba marcados)', reales.length, enPer.length - reales.length ? (enPer.length - reales.length) + ' de chats en modo test, aparte' : 'antes de la 1.9.257 no se marcaban las pruebas: quedan mezcladas']);
  filas.push(['  del bot', cuenta(reales, function (m) { return m.autor === 'bot' && m.tipo !== 'template'; }), '']);
  filas.push(['  del equipo (hub)', cuenta(reales, function (m) { return m.autor === 'equipo' && m.tipo !== 'template'; }), '']);
  filas.push(['  plantillas (avisos de 24 h, recordatorios)', cuenta(reales, function (m) { return m.tipo === 'template'; }), '']);
  filas.push(['Por día', Math.round(reales.length / diasReales * 10) / 10, '']);
  filas.push(['Proyección a 30 días', proy, '']);
  filas.push(['Costo estimado del mes (ARS)', Math.round(Math.max(0, proy - gratis) * costo), (proy > gratis ? (proy - gratis) + ' cobrados' : 'dentro de los ' + gratis + ' gratis') + ' a $' + costo + ' (MSG_COSTO_ARS)']);
  filas.push([]);

  // 2. Por solicitud cerrada
  const porWa = {};
  msgs.forEach(function (m) { (porWa[m.wa] = porWa[m.wa] || []).push(m); });
  const sols = [];
  ss.getSheets().forEach(function (sh) {
    const n = sh.getName();
    if (!/^S_/.test(n) || sh.getLastRow() < 2) return;
    const v = sh.getDataRange().getValues(), hd = v[0].map(String), iW = hd.indexOf('wa_id'), iF = hd.indexOf('fecha'), iE = hd.indexOf('estado');
    if (iW < 0 || iF < 0) return;
    for (let r = 1; r < v.length; r++) {
      const est = iE >= 0 ? String(v[r][iE]) : '';
      if (est === 'test' || est === 'cargada por el equipo') continue;
      let ts = 0; try { ts = v[r][iF] instanceof Date ? v[r][iF].getTime() : Utilities.parseDate(String(v[r][iF]).slice(0, 16), TZ, 'yyyy-MM-dd HH:mm').getTime(); } catch (e) {}
      const waS = String(v[r][iW]).replace(/\D/g, '');
      if (ts >= desde && excl.indexOf(waS) < 0) sols.push({ t: n.slice(2), wa: waS, ts: ts });
    }
  });
  sols.sort(function (a, b) { return a.ts - b.ts; });
  const ultSol = {}, porT = {};
  sols.forEach(function (x) {
    // Desde la solicitud anterior del mismo chat (o 48 h antes) hasta 2 min después de esta (el mensaje de cierre sale en el momento).
    // La fecha de la hoja S_ va al minuto: se suma 1 min para no contar el cierre de la anterior.
    const ini = Math.max(x.ts - 48 * 3600000, ultSol[x.wa] ? ultSol[x.wa] + 2 * 60000 : 0), fin = x.ts + 2 * 60000;
    ultSol[x.wa] = x.ts;
    const ms = (porWa[x.wa] || []).filter(function (m) { return m.ts > ini && m.ts <= fin && !m.test; });
    const o = porT[x.t] = porT[x.t] || { n: 0, tot: [], bot: 0, eq: 0, pl: 0 };
    o.n++; o.tot.push(ms.length);
    ms.forEach(function (m) { if (m.tipo === 'template') o.pl++; else if (m.autor === 'equipo') o.eq++; else o.bot++; });
  });
  filas.push(['Por solicitud cerrada', 'solicitudes', 'mensajes promedio', 'del bot', 'del equipo', 'plantillas', 'mediana', 'la más larga', 'proyección mensual de mensajes']);
  Object.keys(porT).sort(function (a, b) { return porT[b].tot.reduce(function (s, x) { return s + x; }, 0) - porT[a].tot.reduce(function (s, x) { return s + x; }, 0); }).forEach(function (t) {
    const o = porT[t], sum = o.tot.reduce(function (s, x) { return s + x; }, 0), prom = sum / o.n;
    filas.push([etiquetaTramite_(t), o.n, Math.round(prom * 10) / 10, Math.round(o.bot / o.n * 10) / 10, Math.round(o.eq / o.n * 10) / 10, Math.round(o.pl / o.n * 10) / 10, metPctl_(o.tot, 50), Math.max.apply(null, o.tot), Math.round(sum / diasReales * 30)]);
  });
  if (!sols.length) filas.push(['(todavía no hay solicitudes cerradas en el período)']);
  filas.push([]);

  // 3. Por etapa
  const conEt = reales.filter(function (m) { return m.etapa; });
  filas.push(['Por etapa (desde la 1.9.257)', 'mensajes', '% del total', 'qué es']);
  const QUE = { charla: 'la charla normal del bot (preguntas y respuestas)', partido: 'segunda parte o más de una respuesta partida en varios mensajes: se podría juntar',
    escuchando: '"Escuchando su audio…" antes de responder un audio', permiso: 'bienvenida y pedido de permiso', recordatorio: 'recordatorios de trámite a medias o de la ficha',
    cierre: 'el cierre y lo que sigue después ("gracias", "¿algo más?")', equipo: 'mensajes de Pablo, Natalia o la Dra. desde el hub', equipo_aviso24: 'avisos de 24 h mandados desde el hub', plantilla: 'otras plantillas' };
  const et = {};
  conEt.forEach(function (m) { et[m.etapa] = (et[m.etapa] || 0) + 1; });
  Object.keys(et).sort(function (a, b) { return et[b] - et[a]; }).forEach(function (k) { filas.push([k, et[k], metPct_(et[k], conEt.length), QUE[k] || '']); });
  if (!conEt.length) filas.push(['(todavía sin datos: se empieza a anotar con la 1.9.257)']);
  filas.push([]);
  // trámite x etapa
  const tx = {}, ets = Object.keys(et);
  conEt.forEach(function (m) { const t = m.tramite || '(sin trámite)'; tx[t] = tx[t] || {}; tx[t][m.etapa] = (tx[t][m.etapa] || 0) + 1; });
  if (ets.length) {
    filas.push(['Trámite / etapa'].concat(ets).concat(['total']));
    Object.keys(tx).forEach(function (t) { const tot = ets.reduce(function (s, k) { return s + (tx[t][k] || 0); }, 0); filas.push([t === '(sin trámite)' ? t : etiquetaTramite_(t)].concat(ets.map(function (k) { return tx[t][k] || 0; })).concat([tot])); });
  }
  filas.push([]);
  // 4. Mensajes de más en un mismo turno (el 2.º en adelante antes de que el paciente vuelva a escribir): por qué salieron
  const conN = reales.filter(function (m) { return m.n > 0; }), extra = conN.filter(function (m) { return m.n >= 2; });
  filas.push(['Mensajes de más en el mismo turno (desde la 1.9.258)', 'mensajes', '% de los del bot', 'etapa más común', 'trámite más común', 'qué parte del código']);
  if (!conN.length) filas.push(['(todavía sin datos: se empieza a anotar con la 1.9.258)']);
  else {
    const turnos = conN.filter(function (m) { return m.n === 1; }).length, tmulti = conN.filter(function (m) { return m.n === 2; }).length;
    filas.push(['Turnos del bot', turnos, '', tmulti + ' con más de un mensaje (' + metPct_(tmulti, turnos) + ')']);
    const g = {};
    extra.forEach(function (m) { const k = m.origen || '(sin dato)'; const o = g[k] = g[k] || { n: 0, et: {}, tr: {} }; o.n++; o.et[m.etapa] = (o.et[m.etapa] || 0) + 1; o.tr[m.tramite || '-'] = (o.tr[m.tramite || '-'] || 0) + 1; });
    const top = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0] || ''; };
    Object.keys(g).sort(function (a, b) { return g[b].n - g[a].n; }).forEach(function (k) { const o = g[k], t = top(o.tr); filas.push([QUE_ORIGEN_[k.split(' < ')[0]] || k, o.n, metPct_(o.n, conN.length), top(o.et), t === '-' ? '-' : etiquetaTramite_(t), k]); });
  }
  metEscribir_(ss, 'Metricas_mensajes', filas);
  Logger.log('Listo: hoja Metricas_mensajes (' + reales.length + ' mensajes, proyección ' + proy + ' por mes).');
}

/** Arma el informe todos los días a las 7. */
function metricasDiario() {
  metricasDiarioFrenar();
  ScriptApp.newTrigger('metricasInforme').timeBased().everyDays(1).atHour(7).create();
  metricasInforme();
}
function metricasDiarioFrenar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'metricasInforme') ScriptApp.deleteTrigger(t); });
}

/* ---------- auxiliares ---------- */
/** Lee las últimas filas de una hoja (de abajo hacia arriba, hasta 30000) que cumplen la condición. */
/** Las filas de una hoja de registro que cumplen ok. Con desdeTs (la hoja va en orden de llegada), primero lee solo la columna de la hora
 *  y después las filas desde esa fecha: el informe diario ya no lee 30.000 filas completas de Mensajes. */
function metLeer_(ss, nombre, cols, ok, desdeTs) {
  const sh = ss.getSheetByName(nombre);
  if (!sh || sh.getLastRow() < 2) return [];
  const last = sh.getLastRow();
  let n = Math.min(last - 1, 30000);
  if (desdeTs) {
    const ts = sh.getRange(last - n + 1, 1, n, 1).getValues();
    let i = 0;
    while (i < ts.length && tsDe_(ts[i][0]) < desdeTs) i++;
    n -= i;
    if (n <= 0) return [];
  }
  return sh.getRange(last - n + 1, 1, n, Math.min(cols, sh.getLastColumn())).getValues().filter(function (r) { try { return ok(r); } catch (e) { return false; } });
}
function metEscribir_(ss, nombre, filas) {
  const sh = ss.getSheetByName(nombre) || ss.insertSheet(nombre);
  sh.clear();
  const ancho = filas.reduce(function (a, f) { return Math.max(a, f.length); }, 1);
  const datos = filas.map(function (f) { const x = f.slice(); while (x.length < ancho) x.push(''); return x; });
  sh.getRange(1, 1, datos.length, ancho).setValues(datos);
  sh.getRange(1, 1, 1, ancho).setFontWeight('bold');
  sh.setFrozenRows(1);
  try { sh.autoResizeColumns(1, Math.min(ancho, 6)); } catch (e) {}
}
function metPctl_(xs, p) { if (!xs.length) return 0; const s = xs.slice().sort(function (a, b) { return a - b; }); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; }
function metPct_(a, b) { return b ? Math.round(a / b * 1000) / 10 + '%' : ''; }
function metUsd_(x) { return Math.round((Number(x) || 0) * 10000) / 10000; }
function metSeg_(ms) { return Math.round((Number(ms) || 0) / 100) / 10; }
function metFecha_(ts) { return Utilities.formatDate(new Date(ts), TZ, 'yyyy-MM-dd HH:mm'); }

/* ===================== Autonomía del bot y resumen del día =====================
 * Para cada solicitud (hojas S_), mira el tramo de la charla que terminó en ella (desde que el paciente arrancó, cortando en un silencio de 6 h
 * o en la solicitud anterior del mismo chat, hasta 2 minutos después) y la clasifica:
 *   Bot solo          nadie del equipo escribió en ese tramo y nadie le dio una instrucción al bot
 *   Con ayuda         el equipo escribió (sin contar las respuestas rápidas de cierre: "Turno asignado", "Receta lista"...) o le dio una instrucción
 *   Derivada          el bot la pasó al equipo (frustración, urgencia, algo que no sabía): estado "derivada" en la hoja S_, con su motivo
 *   La cargó el equipo  se armó desde el hub (Generar solicitud)
 * Lo que manda el equipo DESPUÉS de la solicitud es el trabajo esperado de Pablo y Natalia: no cuenta.
 * metricasHoy: arma la hoja Metricas_hoy con el día (o el de la propiedad METRICAS_FECHA, yyyy-MM-dd). metricasInforme suma Metricas_autonomia por día.
 */
const MET_SILENCIO_MS = 6 * 3600000;
/** El día (yyyy-MM-dd) de una celda de fecha: Sheets convierte "2026-12-01 18:40" en fecha al guardarlo, y String(fecha) ya no empieza con el día. */
function metDia_(x) { if (x instanceof Date) return Utilities.formatDate(x, TZ, 'yyyy-MM-dd'); if (typeof x === 'number') return Utilities.formatDate(new Date(x), TZ, 'yyyy-MM-dd'); return String(x || '').slice(0, 10); }
function metAutonomia_(ss, desde, hasta) {
  const excl = String(prop_('METRICAS_EXCLUIR_WA') || '').split(/[,;\s]+/).map(function (x) { return x.replace(/\D/g, ''); }).filter(String);
  const msgs = metLeer_(ss, 'Mensajes', 15, function (r) { const t = Number(r[0]); return t >= desde - 2 * 86400000 && t <= hasta + 3 * 60000; }, desde - 2 * 86400000)
    .map(function (r) { return { ts: Number(r[0]), wa: String(r[1]).replace(/\D/g, ''), dir: String(r[2]), autor: String(r[3]), tipo: String(r[4]), texto: String(r[5]), etapa: String(r[11] || ''), test: r[12] === 'si', origen: String(r[13] || '') }; })
    .filter(function (m) { return !m.test && m.etapa !== 'en_espera' && excl.indexOf(m.wa) < 0; });
  const porWa = {};
  msgs.forEach(function (m) { (porWa[m.wa] = porWa[m.wa] || []).push(m); });
  Object.keys(porWa).forEach(function (w) { porWa[w].sort(function (a, b) { return a.ts - b.ts; }); });
  // instrucciones al bot desde el hub (hoja IA, rol instrucción)
  const instr = metLeer_(ss, 'IA', 14, function (r) { return String(r[11]) === 'instrucción' && Number(r[0]) >= desde - 2 * 86400000; }, desde - 2 * 86400000)
    .map(function (r) { return { ts: Number(r[0]), wa: String(r[1]).replace(/\D/g, '') }; });
  // respuestas rápidas (cierres): no cuentan como ayuda
  let rapidas = [];
  try { const shR = ss.getSheetByName('Respuestas'); if (shR && shR.getLastRow() >= 2) rapidas = shR.getRange(2, 2, shR.getLastRow() - 1, 1).getValues().map(function (r) { return norm_(String(r[0])).slice(0, 40); }).filter(function (x) { return x.length >= 10; }); } catch (e) {}
  const esRapida = function (t) { const n = norm_(String(t).replace(/^\*[^*]{1,30}:\*\s*/, '')).slice(0, 40); return rapidas.some(function (r) { return n.indexOf(r.slice(0, 30)) === 0; }); };
  const quien = function (m) { const q = m.origen.match(/^quien:(.+)/); if (q) return q[1]; const f = String(m.texto).match(/^\*([^*]{1,30}):\*/); return f ? f[1] : (m.tipo === 'template' ? 'aviso' : 'equipo'); };
  // solicitudes
  const sols = [];
  ss.getSheets().forEach(function (sh) {
    const n = sh.getName();
    if (!/^S_/.test(n) || sh.getLastRow() < 2) return;
    const v = sh.getDataRange().getValues(), hd = v[0].map(String), iW = hd.indexOf('wa_id'), iF = hd.indexOf('fecha'), iE = hd.indexOf('estado'), iM = hd.indexOf('motivo'), iN = hd.indexOf('nombre_apellido');
    if (iW < 0 || iF < 0) return;
    for (let r = 1; r < v.length; r++) {
      const est = iE >= 0 ? String(v[r][iE]) : '';
      if (est === 'test') continue;
      const ts = tsDe_(v[r][iF] instanceof Date ? v[r][iF] : String(v[r][iF]).slice(0, 16));
      const wa = String(v[r][iW]).replace(/\D/g, '');
      if (!ts || excl.indexOf(wa) >= 0) continue;
      sols.push({ t: n.slice(2), wa: wa, ts: ts, est: est, motivo: iM >= 0 ? String(v[r][iM] || '') : '', nombre: iN >= 0 ? String(v[r][iN] || '') : '', enPer: ts >= desde && ts <= hasta });
    }
  });
  sols.sort(function (a, b) { return a.ts - b.ts; });
  const ult = {}, out = [];
  sols.forEach(function (s) {
    const ms = porWa[s.wa] || [], fin = s.ts + 2 * 60000;
    let ini = Math.max(s.ts - 48 * 3600000, ult[s.wa] ? ult[s.wa] + 2 * 60000 : 0);
    ult[s.wa] = s.ts;
    if (!s.enPer) return;
    // el arranque de esta charla: hacia atrás desde la solicitud, hasta un silencio de 6 h
    const antes = ms.filter(function (m) { return m.ts > ini && m.ts <= fin; });
    for (let i = antes.length - 1; i > 0; i--) { if (antes[i].ts - antes[i - 1].ts > MET_SILENCIO_MS) { ini = antes[i].ts - 1; break; } }
    const tramo = antes.filter(function (m) { return m.ts > ini; });
    const eq = tramo.filter(function (m) { return m.dir === 'out' && m.autor === 'equipo' && !esRapida(m.texto); });
    const ins = instr.filter(function (x) { return x.wa === s.wa && x.ts > ini && x.ts <= fin; });
    let cat = s.est === 'derivada' ? 'Derivada' : s.est === 'cargada por el equipo' ? 'La cargó el equipo' : (eq.length || ins.length) ? 'Con ayuda' : 'Bot solo';
    // Derivación a especialista sin ningún mensaje (1.9.434): la genera el bot al cerrar la ficha, con lo que la ficha ya dice. No es una charla, así que no
    // habla de la autonomía: antes contaba como "Bot solo" con 0 mensajes, y subía el porcentaje y bajaba el promedio de mensajes. Va aparte.
    if (cat === 'Bot solo' && s.t === 'derivacion_especialista' && !tramo.length) cat = MET_AUTO;
    const quienes = {};
    eq.forEach(function (m) { const q = quien(m); quienes[q] = (quienes[q] || 0) + 1; });
    out.push({ s: s, cat: cat, msgs: tramo.length, deP: tramo.filter(function (m) { return m.dir === 'in'; }).length, deBot: tramo.filter(function (m) { return m.dir === 'out' && m.autor === 'bot'; }).length,
      deEq: eq.length, instr: ins.length, quienes: quienes, min: tramo.length ? Math.max(0, Math.round((s.ts - tramo[0].ts) / 60000)) : 0 }); // nunca negativo: el tramo toma mensajes hasta 2 min después de la solicitud (caso real: un control de las 9:33 salía con -1)
  });
  return out;
}
const MET_AUTO = 'Automática (sale de la ficha)';
/** Los registros cola_espera del día (filas de Errores [fecha, wa, origen, código, detalle]): cantidad de mensajes, demora máxima y promedio, en segundos. */
function metCola_(err) {
  const xs = []; let vueltas = 0;
  (err || []).forEach(function (r) { if (String(r[2]) !== 'cola_espera') return; const m = String(r[4] || '').match(/esperas=([\d,]+)/); if (!m) return; vueltas++; m[1].split(',').forEach(function (x) { if (x !== '') xs.push(Number(x) || 0); }); });
  return { n: xs.length, vueltas: vueltas, max: xs.length ? Math.max.apply(null, xs) : 0, prom: xs.length ? Math.round(xs.reduce(function (a, x) { return a + x; }, 0) / xs.length) : 0 };
}
/** 75 -> "1 min 15 s"; 40 -> "40 s". */
function metMinSeg_(s) { s = Math.round(Number(s) || 0); return s >= 60 ? Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '') : s + ' s'; }
/** Las solicitudes que cuentan para la autonomía: sin la ficha clínica y sin las automáticas. */
function metCuentan_(lista) { return lista.filter(function (x) { return x.s.t !== FICHA_T && x.cat !== MET_AUTO; }); }
function metTablaAutonomia_(lista, titulo) {
  const filas = [[titulo, 'solicitudes', '%', 'mensajes promedio']];
  const sinFicha = metCuentan_(lista), tot = sinFicha.length, auto = lista.filter(function (x) { return x.cat === MET_AUTO; }).length;
  ['Bot solo', 'Con ayuda', 'Derivada', 'La cargó el equipo'].forEach(function (k) {
    const g = sinFicha.filter(function (x) { return x.cat === k; });
    filas.push([k, g.length, metPct_(g.length, tot), g.length ? Math.round(g.reduce(function (a, x) { return a + x.msgs; }, 0) / g.length * 10) / 10 : '']);
  });
  filas.push(['Total (sin la ficha clínica' + (auto ? ' ni las automáticas' : '') + ')', tot, '', tot ? Math.round(sinFicha.reduce(function (a, x) { return a + x.msgs; }, 0) / tot * 10) / 10 : '']);
  if (auto) filas.push([MET_AUTO, auto, 'aparte', 'derivaciones a especialista sin charla: no entran en el porcentaje ni en el promedio']);
  return filas;
}
/** Metricas_autonomia: por día y por trámite, para el período del informe. */
function metricasAutonomia(dias) {
  const ss = ss_(), n = Number(dias) || Number(prop_('METRICAS_DIAS')) || 7, desde = Date.now() - n * 86400000;
  const lista = metAutonomia_(ss, desde, Date.now());
  const filas = metTablaAutonomia_(lista, 'Autonomía del bot, últimos ' + n + ' días');
  filas.push([]);
  filas.push(['Por día', 'solicitudes', 'bot solo', 'con ayuda', 'derivadas', 'cargadas por el equipo', '% bot solo']);
  const porDia = {};
  metCuentan_(lista).forEach(function (x) { const d = Utilities.formatDate(new Date(x.s.ts), TZ, 'yyyy-MM-dd'); const o = porDia[d] = porDia[d] || { n: 0, 'Bot solo': 0, 'Con ayuda': 0, 'Derivada': 0, 'La cargó el equipo': 0 }; o.n++; o[x.cat]++; });
  Object.keys(porDia).sort().forEach(function (d) { const o = porDia[d]; filas.push([d, o.n, o['Bot solo'], o['Con ayuda'], o['Derivada'], o['La cargó el equipo'], metPct_(o['Bot solo'], o.n)]); });
  filas.push([]);
  filas.push(['Por trámite', 'solicitudes', 'bot solo', 'con ayuda', 'derivadas', 'cargadas por el equipo', '% bot solo', 'mensajes promedio']);
  const porT = {};
  lista.filter(function (x) { return x.cat !== MET_AUTO; }).forEach(function (x) { const o = porT[x.s.t] = porT[x.s.t] || { n: 0, m: 0, 'Bot solo': 0, 'Con ayuda': 0, 'Derivada': 0, 'La cargó el equipo': 0 }; o.n++; o.m += x.msgs; o[x.cat]++; });
  Object.keys(porT).sort(function (a, b) { return porT[b].n - porT[a].n; }).forEach(function (t) { const o = porT[t]; filas.push([etiquetaTramite_(t), o.n, o['Bot solo'], o['Con ayuda'], o['Derivada'], o['La cargó el equipo'], metPct_(o['Bot solo'], o.n), Math.round(o.m / o.n * 10) / 10]); });
  filas.push([]);
  filas.push(['Motivos de derivación', 'veces']);
  const mot = {};
  lista.filter(function (x) { return x.cat === 'Derivada'; }).forEach(function (x) { const k = short_(x.s.motivo || '(sin motivo)', 80); mot[k] = (mot[k] || 0) + 1; });
  Object.keys(mot).sort(function (a, b) { return mot[b] - mot[a]; }).forEach(function (k) { filas.push([k, mot[k]]); });
  if (!Object.keys(mot).length) filas.push(['(ninguna)']);
  metEscribir_(ss, 'Metricas_autonomia', filas);
  return lista;
}
/** El día en una hoja: Metricas_hoy. Ejecutá metricasHoy (hoy) o poné METRICAS_FECHA = 2026-12-01 para otro día. */
/** Mensajes que salieron (no fallidos): el día pedido y el mes hasta ese día, leyendo solo las columnas que hacen falta (la hoja crece unas 3000 filas por día). */
function metWhatsApp_(ss, desde, hasta) {
  const costo = Number(prop_('MSG_COSTO_USD')) || 0.026, gratis = Number(prop_('MSG_GRATIS') || 1000);
  // El principio del mes y el día del mes salen con la zona horaria del consultorio (TZ), no con la del reloj de la máquina: la cuenta por día hábil depende de eso
  const fD = metDia_(desde), pD = fD.split('-').map(Number), ini = Utilities.parseDate(fD.slice(0, 8) + '01 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime(), out = { dia: 0, mes: 0, proy: 0, costo: costo, gratis: gratis };
  const sh = ss.getSheetByName('Mensajes');
  if (!sh || sh.getLastRow() < 2) return out;
  const last = sh.getLastRow();
  let fila = last;
  while (fila > 2) { // hacia atrás en tandas de 2000, mirando solo la hora, hasta el principio del mes
    const desdeF = Math.max(2, fila - 1999), ts = sh.getRange(desdeF, 1, fila - desdeF + 1, 1).getValues();
    if (tsDe_(ts[0][0]) < ini) { let i = 0; while (i < ts.length && tsDe_(ts[i][0]) < ini) i++; fila = desdeF + i; break; }
    fila = desdeF; if (desdeF === 2) break;
  }
  if (fila > last) return out;
  const porDia = {};
  sh.getRange(fila, 1, last - fila + 1, 8).getValues().forEach(function (r) {
    const t = tsDe_(r[0]);
    if (t < ini || t > hasta || String(r[2]) !== 'out' || String(r[7]) === 'failed') return;
    out.mes++; if (t >= desde) out.dia++;
    const d = Math.floor((t - ini) / 86400000) + 1; porDia[d] = (porDia[d] || 0) + 1; // día del mes (en Argentina no hay cambio de hora: cada día son 24 h justas)
  });
  const diaMes = Number(metDia_(hasta).slice(8, 10)), diasMes = new Date(Date.UTC(pD[0], pD[1], 0)).getUTCDate();
  // Proyección por días hábiles (1.9.435). Antes era lo del mes dividido los días corridos, por los días del mes (1884 / 7 x 31): contaba los sábados,
  // domingos y feriados que quedan como si fueran días hábiles, y un día hábil mueve unos 285 mensajes contra 12 de un sábado.
  try {
    const p2 = function (n) { return (n < 10 ? '0' : '') + n; }, ym = fD.slice(0, 8), dias = [];
    for (let d = 1; d <= diaMes; d++) dias.push({ f: ym + p2(d), out: porDia[d] || 0, parcial: d === diaMes && Date.now() < hasta });
    const py = metProyectar_(dias, out.mes, costo, gratis), e = py.esc[1];
    out.proy = e.total;
    out.proyNota = e.porHabil + ' por día hábil (' + py.ventana + ') y ' + e.porFinde + ' por no hábil; quedan ' + py.habiles + ' hábiles y ' + py.findes + ' no hábiles';
  } catch (e) { console.error('proyección por hábiles: ' + e); out.proy = Math.round(out.mes / Math.max(1, diaMes) * diasMes); }
  return out;
}
function metricasHoy() {
  const ss = ss_(), f = String(prop_('METRICAS_FECHA') || '').trim() || Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const desde = Utilities.parseDate(f + ' 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime(), hasta = desde + 86400000 - 1;
  const excl = String(prop_('METRICAS_EXCLUIR_WA') || '').split(/[,;\s]+/).map(function (x) { return x.replace(/\D/g, ''); }).filter(String);
  const filas = [['Resumen del día ' + f, '', 'armado ' + metFecha_(Date.now())]];
  // 1. Autonomía
  const lista = metAutonomia_(ss, desde, hasta);
  filas.push([]);
  metTablaAutonomia_(lista, 'Solicitudes del día').forEach(function (r) { filas.push(r); });
  // 2. Movimiento
  const msgs = metLeer_(ss, 'Mensajes', 13, function (r) { const t = Number(r[0]); return t >= desde && t <= hasta && r[12] !== 'si'; }, desde)
    .filter(function (r) { return excl.indexOf(String(r[1]).replace(/\D/g, '')) < 0 && String(r[11]) !== 'en_espera'; });
  const was = {}; msgs.forEach(function (r) { was[String(r[1])] = 1; });
  const ia = metLeer_(ss, 'IA', 12, function (r) { const t = Number(r[0]); return t >= desde && t <= hasta && metIaReal_(r[1]); }, desde);
  const usd = ia.reduce(function (a, r) { return a + (Number(r[4]) || 0); }, 0);
  filas.push([]);
  filas.push(['Movimiento', 'cantidad', 'nota']);
  filas.push(['Chats con mensajes', Object.keys(was).length, '']);
  filas.push(['Mensajes de pacientes', msgs.filter(function (r) { return r[2] === 'in'; }).length, '']);
  filas.push(['Mensajes que salieron', msgs.filter(function (r) { return r[2] === 'out'; }).length, 'del bot: ' + msgs.filter(function (r) { return r[2] === 'out' && r[3] === 'bot'; }).length + ' · del equipo: ' + msgs.filter(function (r) { return r[2] === 'out' && r[3] === 'equipo'; }).length]);
  filas.push(['Llamadas a la IA', ia.length, 'US$ ' + metUsd_(usd)]);
  const porT = {}; lista.forEach(function (x) { porT[x.s.t] = (porT[x.s.t] || 0) + 1; });
  filas.push(['Solicitudes por trámite', lista.length, Object.keys(porT).sort(function (a, b) { return porT[b] - porT[a]; }).map(function (t) { return etiquetaTramite_(t) + ' ' + porT[t]; }).join(' · ')]);
  // 2b. WhatsApp: desde el 1/10/2026 Meta cobra cada mensaje que sale (del bot o del equipo, también los de prueba) después de los 1000 gratis del mes por número.
  //     En Argentina, US$ 0,026 por mensaje (propiedad MSG_COSTO_USD). Los que manda el paciente son gratis.
  try {
    const wa = metWhatsApp_(ss, desde, hasta);
    filas.push([]);
    filas.push(['WhatsApp (lo que cobra Meta)', 'mensajes', 'US$', 'nota']);
    filas.push(['Salieron hoy (entregados)', wa.dia, metUsd_(wa.dia * wa.costo), 'si ya se pasaron los ' + wa.gratis + ' gratis del mes']);
    filas.push(['En el mes, hasta hoy', wa.mes, metUsd_(Math.max(0, wa.mes - wa.gratis) * wa.costo), wa.mes > wa.gratis ? (wa.mes - wa.gratis) + ' cobrados' : 'quedan ' + (wa.gratis - wa.mes) + ' gratis']);
    filas.push(['Proyección del mes', wa.proy, metUsd_(Math.max(0, wa.proy - wa.gratis) * wa.costo), (wa.proyNota || 'al ritmo del mes hasta hoy') + ', a US$ ' + wa.costo + ' cada uno']);
  } catch (e) { console.error('metricas whatsapp: ' + e); }
  // 3. Quién ayudó
  const q = {}; lista.forEach(function (x) { Object.keys(x.quienes).forEach(function (k) { q[k] = (q[k] || 0) + x.quienes[k]; }); });
  if (Object.keys(q).length) { filas.push([]); filas.push(['Quién escribió antes de la solicitud', 'mensajes']); Object.keys(q).sort(function (a, b) { return q[b] - q[a]; }).forEach(function (k) { filas.push([k, q[k]]); }); }
  // 4. Encuesta
  const shC = ss.getSheetByName('Conformidad');
  if (shC && shC.getLastRow() >= 2) {
    const v = shC.getDataRange().getValues(), hd = v[0].map(String), iP = hd.indexOf('puntaje'), iR = hd.indexOf('respuesta'), iQ = hd.indexOf('pregunta'), iCo = hd.indexOf('comentario'), iT = hd.indexOf('prueba');
    const hoy = v.slice(1).filter(function (r) { return metDia_(r[0]) === f && String(r[iT]) !== 'si'; });
    filas.push([]);
    filas.push(['Encuesta', 'respuestas', 'promedio (1 a 4)', 'detalle']);
    if (!hoy.length) filas.push(['(ninguna hoy)']);
    else {
      const dist = {}; hoy.forEach(function (r) { const k = String(r[iR]) + (iQ >= 0 && r[iQ] === 'esfuerzo' ? '' : ' (pregunta vieja)'); dist[k] = (dist[k] || 0) + 1; });
      filas.push(['Respondieron', hoy.length, Math.round(hoy.reduce(function (a, r) { return a + (Number(r[iP]) || 0); }, 0) / hoy.length * 100) / 100, Object.keys(dist).map(function (k) { return k + ' ' + dist[k]; }).join(' · ')]);
      hoy.filter(function (r) { return iCo >= 0 && String(r[iCo] || '').trim(); }).forEach(function (r) { filas.push(['  Comentario', String(r[iR]), '', String(r[iCo])]); });
    }
  }
  // 5. Alertas del día (hoja Errores)
  const err = metLeer_(ss, 'Errores', 5, function (r) { return metDia_(r[0]) === f; }, desde - 3600000).filter(function (r) { return excl.indexOf(String(r[1]).replace(/\D/g, '')) < 0; });
  // bloque_global / bloque_lista no son errores: anotan cómo se cargaron las respuestas en bloque de la ficha. Se cuentan aparte, sin el detalle.
  const cod = {}; let bloques = 0;
  err.forEach(function (r) { if (MET_NO_ERROR.test(String(r[2]))) { bloques++; return; } const k = String(r[2]) + (r[3] && String(r[3]).length < 40 ? ' / ' + r[3] : ''); cod[k] = (cod[k] || 0) + 1; });
  // 5a. La cola por el candado ocupado (1.9.457): cuántos mensajes esperaron y cuánto, de los registros cola_espera de drenarCola_
  try {
    const co = metCola_(err);
    filas.push([]);
    filas.push(['Cola (candado ocupado)', 'mensajes', 'demora máxima', 'demora promedio', 'nota']);
    filas.push(['Pasaron por la cola', co.n, co.n ? metMinSeg_(co.max) : '', co.n ? metMinSeg_(co.prom) : '', co.n ? 'desde que entraron a la cola hasta que se procesaron (' + co.vueltas + ' vueltas)' : 'ninguno esperó el candado']);
  } catch (e) { console.error('metricas cola: ' + e); }
  let fmtRep = null;
  try { const rep = metRepetidas_(err, true, metNombresChats_(ss, err.filter(function (r) { return MET_REP_ORIGEN.test(String(r[2])); }).map(function (r) { return r[1]; }))); if (rep.length) { filas.push([]); fmtRep = [filas.length + 1, rep.nTabla]; rep.forEach(function (x) { filas.push(x); }); } } catch (e) { console.error('repetidas: ' + e); }
  filas.push([]);
  const iAv = filas.length; // las cantidades de esta tabla salían como "0:00": la columna quedaba con formato de hora (ver abajo)
  filas.push(['Avisos y errores del día (hoja Errores)', 'veces', bloques ? '(aparte: ' + bloques + ' registros que no son errores: bloques de la ficha, preguntas repetidas, avisos frenados)' : '']);
  Object.keys(cod).sort(function (a, b) { return cod[b] - cod[a]; }).slice(0, 25).forEach(function (k) { filas.push([k, cod[k]]); });
  if (!Object.keys(cod).length) filas.push(['(ninguno)']);
  const nAv = filas.length - iAv;
  // 6. Detalle
  filas.push([]);
  filas.push(['Detalle de solicitudes', 'hora', 'paciente', 'trámite', 'cómo salió', 'mensajes', 'del paciente', 'del bot', 'del equipo', 'minutos', 'motivo o quién']);
  lista.forEach(function (x) {
    filas.push(['', "'" + Utilities.formatDate(new Date(x.s.ts), TZ, 'HH:mm'), x.s.nombre || ('+' + x.s.wa), etiquetaTramite_(x.s.t), x.cat, x.msgs, x.deP, x.deBot, x.deEq + (x.instr ? ' + ' + x.instr + ' instr.' : ''), x.min,
      x.cat === 'Derivada' ? x.s.motivo : Object.keys(x.quienes).join(', ')]);
  });
  metEscribir_(ss, 'Metricas_hoy', filas);
  try { const shH = ss.getSheetByName('Metricas_hoy'); shH.getRange(iAv + 1, 2, nAv, 1).setNumberFormat('0'); } catch (e) {}
  metFmtRepetidas_(ss, 'Metricas_hoy', fmtRep);
  Logger.log('Listo: hoja Metricas_hoy (' + f + ', ' + lista.length + ' solicitudes).');
}

/* ===================== Preguntas repetidas (1.9.387) ===================== */
/** Qué se le volvió a preguntar al paciente, por dato de la ficha o de un trámite y por dato de cada remedio, con la cantidad, cuántas se frenaron,
 *  cuántas le llegaron y a cuántos pacientes. Sale de los registros de la hoja Errores (pregunta_anotado, pregunta_anotado_frenada/_salio,
 *  pide_dato_cargado, receta_repregunta, receta_no_dijo). Cada fila trae hasta 2 ejemplos reales de lo que dijo el bot (en recetas, por qué se
 *  repreguntó). Solo con METRICAS_IA = si (apagada por defecto desde la 1.9.433) y conIA, Haiku suma en otra columna la causa probable de las 4 más
 *  frecuentes: la causa era una suposición de la IA sobre un par de frases, y los ejemplos dicen más y no gastan. err: filas de la hoja Errores [fecha, wa, origen, código, detalle]. */
const MET_REP_ORIGEN = /^(pregunta_anotado|pide_dato_cargado|receta_repregunta|receta_no_dijo)/; // los registros de Errores que son preguntas repetidas
const MET_RC_DATO = { por_dia: 'cuántas toma por día', indico: 'quién lo indicó', mg: 'los miligramos', forma: 'la forma (pastillas, gotas...)', x_caja: 'cuántas trae la caja', cajas: 'cuántas cajas por mes' };
/** Nombre del paciente (identificacion.nombre_apellido de sus datos) por teléfono, de la hoja Chats: para el detalle de las preguntas repetidas.
 *  Solo se abre el JSON de los teléfonos pedidos. Si la hoja no responde, el detalle sale sin nombres. */
function metNombresChats_(ss, was) {
  const out = {}, pide = {};
  (was || []).forEach(function (w) { pide[String(w).replace(/\D/g, '')] = 1; });
  try {
    const sh = ss.getSheetByName('Chats'), iD = H_CHAT.indexOf('datos');
    if (!sh || sh.getLastRow() < 2 || !Object.keys(pide).length) return out;
    sh.getRange(2, 1, sh.getLastRow() - 1, iD + 1).getValues().forEach(function (r) {
      const w = String(r[0]).replace(/\D/g, '');
      if (!pide[w]) return;
      try { const n = String(((JSON.parse(String(r[iD] || '{}')) || {}).identificacion || {}).nombre_apellido || '').trim(); if (n) out[w] = n; } catch (e) {}
    });
  } catch (e) { console.error('nombres de Chats: ' + e); }
  return out;
}
/** Las cantidades de la tabla de preguntas repetidas (columnas B a E: veces, se frenaron, le llegaron, pacientes) salían como "0:00": las celdas
 *  quedaban con formato de hora, igual que pasaba en Avisos. Se les pone formato de número después de escribir. donde = [fila del título, filas de la tabla]. */
function metFmtRepetidas_(ss, hoja, donde) {
  if (!donde || !(donde[1] > 0)) return;
  try { ss.getSheetByName(hoja).getRange(donde[0], 2, donde[1], 4).setNumberFormat('0'); } catch (e) { console.error('formato repetidas: ' + e); }
}
function metRepetidas_(err, conIA, nombres) {
  const G = {};
  const g = function (k) { return G[k] = G[k] || { det: 0, fren: 0, salio: 0, pac: {}, ej: [], rem: {}, porQue: {}, msj: {} }; };
  // Por MENSAJE además de por dato (1.9.440): un mensaje que repregunta 3 datos de 2 remedios son 6 registros, pero al paciente le llegó un solo mensaje repetido.
  // Los registros de un mismo chat en el mismo minuto son el mismo mensaje. Solo los que llegaron (receta_repregunta y pregunta_anotado_salio).
  const MSJ = {}, PACM = {};
  const msj = function (x, r) { const t = r[0] instanceof Date ? r[0].getTime() : (typeof r[0] === 'number' ? r[0] : Date.parse(r[0]) || 0), k = String(r[1] || '') + '|' + Math.floor(t / 60000); x.msj[k] = 1; MSJ[k] = 1; PACM[String(r[1] || '')] = 1; };
  // Detalle, una fila por pregunta repetida (1.9.430): antes el teléfono se guardaba para contar pacientes y se imprimía solo la cantidad,
  // así que para ver un caso había que buscarlo a mano en la hoja Errores. La frenada o la salida de una pregunta de la ficha viene en un registro
  // aparte, justo después: se le pone a la fila de esa pregunta en vez de sumar otra.
  const D = [];
  const d = function (r, dato, rem, que) { const x = { ts: r[0], wa: String(r[1] || ''), dato: dato, rem: rem || '', que: que }; D.push(x); return x; };
  const dCierra = function (r, dato, que) { for (let i = D.length - 1; i >= 0; i--) { if (D[i].wa === String(r[1] || '') && D[i].dato === dato && D[i].que === 'sin dato') { D[i].que = que; return; } } d(r, dato, '', que); };
  err.forEach(function (r) {
    const o = String(r[2] || ''), cod = String(r[3] || ''), wa = String(r[1] || ''), det = String(r[4] || '');
    let x = null;
    if (o === 'pregunta_anotado') { x = g('ficha / trámite: ' + (cod.split(' = ')[0] || '?')); x.det++; if (x.ej.length < 5) x.ej.push(det); d(r, cod.split(' = ')[0] || '?', '', 'sin dato'); }
    else if (o === 'pregunta_anotado_frenada') { x = g('ficha / trámite: ' + (cod || '?')); x.fren++; dCierra(r, cod || '?', 'se frenó'); }
    else if (o === 'pregunta_anotado_salio') { x = g('ficha / trámite: ' + (cod || '?')); x.salio++; msj(x, r); dCierra(r, cod || '?', 'le llegó'); }
    else if (o === 'pide_dato_cargado') { x = g('dato ya cargado: ' + (cod || '(versión vieja, sin el dato)')); x.det++; if (x.ej.length < 5) x.ej.push(det); d(r, 'ya cargado: ' + (cod || '?'), '', 'sin dato'); }
    else if (o === 'receta_repregunta' || o === 'receta_no_dijo') {
      const m = cod.match(/^(.*): ([a-z_]+)$/) || [null, cod, '?'];
      x = g('receta: ' + (MET_RC_DATO[m[2]] || m[2])); x.rc = true;
      if (o === 'receta_repregunta') { x.salio++; x.det++; msj(x, r); } else x.fren++;
      x.rem[m[1]] = (x.rem[m[1]] || 0) + 1;
      const pq = o === 'receta_repregunta' ? (det.match(/\): (.+)$/) || [])[1] : ''; // la causa que anota el bot desde la 1.9.429 ("foto nueva", "respuesta no entendida"...)
      if (pq) x.porQue[pq] = (x.porQue[pq] || 0) + 1;
      d(r, MET_RC_DATO[m[2]] || m[2], m[1], o === 'receta_repregunta' ? 'le llegó' : 'se frenó (quedó "no sabe")');
    }
    if (x) x.pac[wa] = 1;
  });
  const ks = Object.keys(G).sort(function (a, b) { return (G[b].det + G[b].fren) - (G[a].det + G[a].fren); });
  if (!ks.length) return [];
  const causas = {};
  const conCausa = !!conIA && /^s[ií]/i.test(String(prop_('METRICAS_IA') || ''));
  if (conCausa) {
    ks.filter(function (k) { return G[k].ej.length || Object.keys(G[k].rem).length; }).slice(0, 4).forEach(function (k) {
      try {
        const o = G[k], herr = { name: 'causa', description: 'Causa probable y qué cambiar.', input_schema: { type: 'object', properties: { causa: { type: 'string' } }, required: ['causa'] } };
        const u = 'Dato que el bot de WhatsApp de un consultorio le volvió a preguntar al paciente: ' + k + '. Veces: ' + (o.det + o.fren) + '.' +
          (o.ej.length ? ' Mensajes del bot que lo repetían:\n- ' + o.ej.join('\n- ') : '') + (Object.keys(o.rem).length ? '\nRemedios: ' + Object.keys(o.rem).join(', ') : '');
        const r = iaLlamar_('metricas', IA_MODELOS.haiku, 'Sos analista de un bot de WhatsApp para pacientes mayores. En UNA línea (máximo 25 palabras), en español rioplatense: la causa más probable de que se repita esa pregunta y qué cambiar (la regla, la guía del dato o el código). Sin rayas largas.', [herr], [{ role: 'user', content: u }], 'metricas');
        if (r && r.causa) causas[k] = String(r.causa).replace(/\u2014/g, ',').slice(0, 300);
      } catch (e) { console.error('causa ' + k + ': ' + e); }
    });
  }
  const filas = [['PREGUNTAS REPETIDAS (qué se le volvió a preguntar)', 'veces', 'se frenaron', 'le llegaron al paciente', 'pacientes', 'remedios', 'ejemplos de lo que dijo el bot (hasta 2)', 'en cuántos mensajes le llegó'].concat(conCausa ? ['causa probable (IA)'] : [])];
  ks.forEach(function (k) {
    const o = G[k], rem = Object.keys(o.rem).sort(function (a, b) { return o.rem[b] - o.rem[a]; });
    // Sin registro de frenada ni de salida no se sabe si le llegó (1.9.432): pide_dato_cargado no lo anota nunca, y pregunta_anotado tampoco antes de la 1.9.387.
    // Antes esas filas mostraban 0 en "le llegaron", que se leía como "se frenaron todas". Si falta el registro de una parte, se dice de cuántas.
    const sinReg = o.rc ? 0 : Math.max(0, o.det - o.fren - o.salio), nada = sinReg && !(o.fren + o.salio);
    // Hasta 2 ejemplos distintos de lo que dijo el bot; en recetas no hay frase (la pregunta la arma el código): va por qué se repreguntó
    const ej = o.ej.map(function (x) { return String(x || '').replace(/\s+/g, ' ').trim().slice(0, 160); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 2);
    const ejTxt = ej.length ? ej.map(function (x, i) { return (ej.length > 1 ? (i + 1) + ') ' : '') + x; }).join('\n') : Object.keys(o.porQue).sort(function (a, b) { return o.porQue[b] - o.porQue[a]; }).map(function (x) { return x + (o.porQue[x] > 1 ? ' (' + o.porQue[x] + ')' : ''); }).join(', ');
    filas.push([k, o.rc ? o.det + o.fren : Math.max(o.det, o.fren + o.salio), nada ? 'sin dato' : o.fren, nada ? 'sin dato' : sinReg ? o.salio + ' (y ' + sinReg + ' sin dato)' : o.salio, Object.keys(o.pac).length, rem.length ? rem.slice(0, 6).map(function (x) { return x + (o.rem[x] > 1 ? ' (' + o.rem[x] + ')' : ''); }).join(', ') : '', ejTxt, nada ? 'sin dato' : Object.keys(o.msj).length].concat(conCausa ? [causas[k] || ''] : []));
  });
  filas.push(['TOTAL: mensajes repetidos que le llegaron', '', '', Object.keys(MSJ).length, Object.keys(PACM).length, '', 'por chat y minuto: un mensaje que repite varios datos o remedios cuenta una vez', '']);
  filas.push(['  se frenaron: la pregunta no le llegó (se rehízo, o en recetas quedó "no sabe" para Natalia). Le llegaron: salió igual. Sin dato: no quedó registro de si se frenó o salió.', '', '', '', '', '', '']);
  filas.nTabla = ks.length + 2; // el título, una fila por dato y el total: lo que sigue es la nota y el detalle
  const nom = nombres || {}, hora = function (t) { try { const f = t instanceof Date ? t : new Date(typeof t === 'number' ? t : Date.parse(t)); return isNaN(f.getTime()) ? '' : "'" + Utilities.formatDate(f, TZ, 'dd/MM HH:mm'); } catch (e) { return ''; } };
  filas.push(['', '', '', '', '', '', '']);
  filas.push(['DETALLE DE PREGUNTAS REPETIDAS', 'hora', 'paciente', 'teléfono', 'dato', 'remedio', 'se frenó o le llegó']);
  D.slice(0, 300).forEach(function (x) { const w = x.wa.replace(/\D/g, ''); filas.push(['', hora(x.ts), nom[w] || '', w ? "'+" + w : '', x.dato, x.rem, x.que]); }); // el apóstrofo: que Sheets no lo convierta en número ni en hora
  if (D.length > 300) filas.push(['  (' + (D.length - 300) + ' más: ver la hoja Errores)', '', '', '', '', '', '']);
  return filas;
}

/* ===================== Informe de varios días (metricasDias) =====================
 * Una fila por día y una proyección del mes con lo que midió ese período. Las fechas salen de METRICAS_FECHAS ("2026-12-02, 2026-12-03, 2026-12-04",
 * separadas por coma, espacio o punto y coma); vacío = los últimos 3 días contando hoy. Hasta 14 días. Resultado en la hoja Metricas_dias.
 * Antes había que correr metricasHoy día por día cambiando METRICAS_FECHA y pegar los resultados a mano para proyectar. */
// Sin ningún día no hábil en las fechas medidas, se supone el 5% de un día hábil. Antes era un tercio (0,33): lo medido en diciembre de 2026 fue unos 285
// mensajes por día hábil y 12 un sábado o domingo, cerca del 4%. Con un tercio, la proyección del mes daba de más.
const MET_FINDE_FACTOR = 0.05;
const MET_DIAS_SEM = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
function metDiaSem_(f) { const p = f.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay(); }
function metFechasLista_(txt, hoy) {
  if (txt instanceof Date) txt = metDia_(txt); // Sheets convierte una fecha suelta en celda de fecha
  const out = [];
  String(txt || '').split(/[,;\s]+/).forEach(function (x) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x) || out.indexOf(x) >= 0) return;
    const p = x.split('-').map(Number);
    if (new Date(Date.UTC(p[0], p[1] - 1, p[2])).toISOString().slice(0, 10) === x) out.push(x); // descarta 2026-13-45
  });
  if (!out.length) { const p = hoy.split('-').map(Number); for (let i = 2; i >= 0; i--) out.push(new Date(Date.UTC(p[0], p[1] - 1, p[2] - i)).toISOString().slice(0, 10)); }
  return out.sort().slice(-14);
}
/** Fechas yyyy-MM-dd de una propiedad (separadas por coma, espacio o punto y coma), como un mapa. Una fecha sola Sheets la convierte en celda de fecha. */
function metFechasProp_(v) {
  const out = {};
  String(v instanceof Date ? metDia_(v) : (v || '')).split(/[,;\s]+/).forEach(function (x) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) return;
    const p = x.split('-').map(Number);
    if (new Date(Date.UTC(p[0], p[1] - 1, p[2])).toISOString().slice(0, 10) === x) out[x] = 1;
  });
  return out;
}
/** El calendario de la proyección: METRICAS_FERIADOS (no se atiende: cuentan como un sábado) y METRICAS_MEDIO_DIA (valen medio día hábil, como el 24 y el 31 de diciembre). */
function metCal_() {
  let fer = {}, medio = {};
  try { fer = metFechasProp_(prop_('METRICAS_FERIADOS')); medio = metFechasProp_(prop_('METRICAS_MEDIO_DIA')); } catch (e) {}
  return { fer: fer, medio: medio };
}
/** 'no' (sábado, domingo o feriado), 'medio' (medio día) o 'habil'. */
function metTipoDia_(f, cal) { const w = metDiaSem_(f); return w === 0 || w === 6 || (cal && cal.fer[f]) ? 'no' : (cal && cal.medio[f]) ? 'medio' : 'habil'; }
/** Lo que queda del mes después de la fecha ult: días hábiles (un medio día cuenta 0,5), no hábiles y medios días. */
function metQuedan_(ult, cal) {
  const p = ult.split('-').map(Number), finMes = new Date(Date.UTC(p[0], p[1], 0)).getUTCDate(), o = { habiles: 0, findes: 0, medios: 0, finMes: finMes };
  for (let d = p[2] + 1; d <= finMes; d++) {
    const t = metTipoDia_(p[0] + '-' + (p[1] < 10 ? '0' : '') + p[1] + '-' + (d < 10 ? '0' : '') + d, cal);
    if (t === 'no') o.findes++; else if (t === 'medio') { o.medios++; o.habiles += 0.5; } else o.habiles++;
  }
  return o;
}
/** Promedio por día hábil y por día no hábil de lo medido en dias = [{f, <campo>}]. Un medio día medido no entra en ningún promedio (no es ni una cosa ni la otra),
 *  salvo que no haya otro. Sin ningún no hábil medido, se supone MET_FINDE_FACTOR de un hábil. */
function metRitmo_(dias, campo, cal) {
  // El ritmo por día hábil sale de los últimos días hábiles medidos (METRICAS_VENTANA_HABILES, 3 por defecto), no de todo el mes (1.9.441): con los días de
  // arranque adentro (614 y 393 mensajes) el promedio del mes daba 372 por día cuando el ritmo real ya era de unos 284. El día en curso, que está
  // incompleto, no entra si hay otros días hábiles medidos.
  const vent = Math.max(1, Math.round(Number(prop_('METRICAS_VENTANA_HABILES')) || 3));
  const Ht = dias.filter(function (x) { return metTipoDia_(x.f, cal) === 'habil'; }), Hc = Ht.filter(function (x) { return !x.parcial; });
  const H = (Hc.length ? Hc : Ht).slice(-vent), F = dias.filter(function (x) { return metTipoDia_(x.f, cal) === 'no'; });
  const prom = function (xs) { return xs.length ? xs.reduce(function (a, x) { return a + (Number(x[campo]) || 0); }, 0) / xs.length : 0; };
  const hab = H.length ? H : dias, pH = prom(hab);
  return { hab: hab, vent: vent, usados: H.length, pH: pH, pF: F.length && H.length ? prom(F) : F.length && F.length === dias.length ? prom(F) : pH * MET_FINDE_FACTOR, medidoF: F.length > 0 && H.length > 0, prom: prom(dias) };
}
/** Proyección del mes: dias = [{f, out}] (mensajes que salieron por día), mesHasta = mensajes del mes hasta la última fecha. Cuatro escenarios para los días que quedan.
 *  Desde la 1.9.435 los feriados cuentan como no hábiles y los medios días como medio día hábil (cal, o el de las propiedades). */
function metProyectar_(dias, mesHasta, costo, gratis, cal) {
  cal = cal || metCal_();
  const ult = dias[dias.length - 1].f, q = metQuedan_(ult, cal), finMes = q.finMes, habiles = q.habiles, findes = q.findes;
  const rt = metRitmo_(dias, 'out', cal), pH = rt.pH, pF = rt.pF;
  const hab = rt.hab, mn = Math.min.apply(null, hab.map(function (x) { return x.out; })), mx = Math.max.apply(null, hab.map(function (x) { return x.out; }));
  const esc = function (nombre, nota, porHabil, porFinde) {
    const tot = Math.round(mesHasta + porHabil * habiles + porFinde * findes);
    return { nombre: nombre, nota: nota, porHabil: Math.round(porHabil), porFinde: Math.round(porFinde), total: tot, cobrados: Math.max(0, tot - gratis), usd: Math.round(Math.max(0, tot - gratis) * costo * 100) / 100 };
  };
  return { habiles: habiles, findes: findes, medios: q.medios, finMes: finMes, ult: ult, cal: cal, ventana: rt.usados === 1 ? 'el último día hábil medido' : 'promedio de los últimos ' + rt.usados + ' días hábiles',
    esc: [esc('Piso', 'el día hábil más bajo de esos', mn, mn * MET_FINDE_FACTOR), esc('Esperable', rt.medidoF ? 'últimos ' + rt.usados + ' días hábiles medidos (de hasta ' + rt.vent + ') y los no hábiles medidos' : 'últimos ' + rt.usados + ' días hábiles medidos (de hasta ' + rt.vent + '); los no hábiles al ' + Math.round(MET_FINDE_FACTOR * 100) + '% (supuesto)', pH, pF),
      esc('Techo', 'el día hábil más alto de esos', mx, mx * MET_FINDE_FACTOR), esc('Todos los días como el promedio', 'sin separar hábiles de no hábiles (lo que hacía antes el informe diario)', rt.prom, rt.prom)] };
}
function metricasDias() {
  const ss = ss_(), hoy = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), fechas = metFechasLista_(prop_('METRICAS_FECHAS'), hoy);
  const costo = Number(prop_('MSG_COSTO_USD')) || 0.026, gratis = Number(prop_('MSG_GRATIS') || 1000);
  const excl = String(prop_('METRICAS_EXCLUIR_WA') || '').split(/[,;\s]+/).map(function (x) { return x.replace(/\D/g, ''); }).filter(String);
  const t0 = Utilities.parseDate(fechas[0] + ' 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime();
  // Mensajes e IA se leen una sola vez para todo el período y se reparten por día
  const msgs = metLeer_(ss, 'Mensajes', 13, function (r) { return Number(r[0]) >= t0 && r[12] !== 'si' && excl.indexOf(String(r[1]).replace(/\D/g, '')) < 0 && String(r[11]) !== 'en_espera'; }, t0);
  // La IA se lee desde el principio del mes de la última fecha (o desde la primera fecha, si es anterior): hace falta lo gastado en el mes para proyectarlo
  const iniMes = Utilities.parseDate(fechas[fechas.length - 1].slice(0, 8) + '01 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime();
  const finUlt = Utilities.parseDate(fechas[fechas.length - 1] + ' 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime() + 86400000 - 1, tIA = Math.min(t0, iniMes);
  const ia = metLeer_(ss, 'IA', 12, function (r) { return Number(r[0]) >= tIA && metIaReal_(r[1]); }, tIA);
  const iaMes = ia.reduce(function (a, r) { const t = Number(r[0]); return a + (t >= iniMes && t <= finUlt ? Number(r[4]) || 0 : 0); }, 0);
  const filas = [['Informe de ' + fechas.length + ' días', 'armado ' + metFecha_(Date.now())], [],
    ['Día', 'semana', 'chats', 'mensajes de pacientes', 'salieron', 'del bot', 'del equipo', 'WhatsApp entregados', 'WhatsApp US$ (si ya pasaron los gratis)', 'llamadas IA', 'IA US$', 'solicitudes (sin ficha)', 'bot solo', '% bot solo', 'fichas', 'nota']];
  const dias = [], tot = { pac: 0, out: 0, wa: 0, ia: 0, usd: 0, sol: 0, bs: 0, fi: 0, bot: 0 };
  let mesHasta = 0;
  fechas.forEach(function (f) {
    const desde = Utilities.parseDate(f + ' 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime(), hasta = desde + 86400000 - 1;
    const dm = msgs.filter(function (r) { const t = Number(r[0]); return t >= desde && t <= hasta; }), di = ia.filter(function (r) { const t = Number(r[0]); return t >= desde && t <= hasta; });
    const was = {}; dm.forEach(function (r) { was[String(r[1])] = 1; });
    const out = dm.filter(function (r) { return r[2] === 'out'; }), bot = out.filter(function (r) { return r[3] === 'bot'; }).length, pac = dm.filter(function (r) { return r[2] === 'in'; }).length;
    const usd = di.reduce(function (a, r) { return a + (Number(r[4]) || 0); }, 0);
    const lista = metAutonomia_(ss, desde, hasta), sin = metCuentan_(lista), bs = sin.filter(function (x) { return x.cat === 'Bot solo'; }).length, fi = lista.filter(function (x) { return x.s.t === FICHA_T; }).length;
    const wa = metWhatsApp_(ss, desde, hasta); mesHasta = wa.mes;
    filas.push([f, MET_DIAS_SEM[metDiaSem_(f)], Object.keys(was).length, pac, out.length, bot, out.length - bot, wa.dia, metUsd_(wa.dia * costo), di.length, metUsd_(usd), sin.length, bs, metPct_(bs, sin.length), fi, f === hoy ? 'día en curso, incompleto' : '']);
    dias.push({ f: f, out: wa.dia, usd: usd, parcial: f === hoy });
    tot.pac += pac; tot.out += out.length; tot.bot += bot; tot.wa += wa.dia; tot.ia += di.length; tot.usd += usd; tot.sol += sin.length; tot.bs += bs; tot.fi += fi;
  });
  const n = fechas.length;
  filas.push(['Total', '', '', tot.pac, tot.out, tot.bot, tot.out - tot.bot, tot.wa, metUsd_(tot.wa * costo), tot.ia, metUsd_(tot.usd), tot.sol, tot.bs, metPct_(tot.bs, tot.sol), tot.fi, '']);
  filas.push(['Promedio por día', '', '', Math.round(tot.pac / n), Math.round(tot.out / n), Math.round(tot.bot / n), Math.round((tot.out - tot.bot) / n), Math.round(tot.wa / n), metUsd_(tot.wa * costo / n), Math.round(tot.ia / n), metUsd_(tot.usd / n), Math.round(tot.sol / n * 10) / 10, '', '', Math.round(tot.fi / n * 10) / 10, '']);
  filas.push([]);
  if (dias.length) {
    // La IA se proyecta igual que los mensajes (1.9.435): lo gastado en el mes, más el promedio por día hábil por los hábiles que quedan, más los no hábiles
    // (medidos, o al 5%). Antes era el promedio de las fechas elegidas por los 31 días del mes, con sábados, domingos y feriados como hábiles.
    const py = metProyectar_(dias, mesHasta, costo, gratis), rIA = metRitmo_(dias, 'usd', py.cal), usdIaMes = Math.round((iaMes + rIA.pH * py.habiles + rIA.pF * py.findes) * 100) / 100;
    filas.push(['Proyección del mes', 'mensajes por día hábil', 'por día no hábil', 'mensajes del mes', 'cobrados', 'WhatsApp US$', 'IA US$ (del mes)', 'total US$', 'supuesto']);
    py.esc.forEach(function (e) { filas.push([e.nombre, e.porHabil, e.porFinde, e.total, e.cobrados, e.usd, usdIaMes, Math.round((e.usd + usdIaMes) * 100) / 100, e.nota]); });
    filas.push([]);
    filas.push(['Base', 'En el mes hasta el ' + py.ult + ': ' + mesHasta + ' mensajes. Quedan ' + py.habiles + ' días hábiles' + (py.medios ? ' (' + py.medios + ' medio día, que vale la mitad)' : '') + ' y ' + py.findes + ' no hábiles (sábados, domingos y feriados). ' +
      (Object.keys(py.cal.fer).length ? 'Feriados: ' + Object.keys(py.cal.fer).sort().join(', ') + '.' : 'Sin feriados cargados (propiedad METRICAS_FERIADOS).') + ' WhatsApp: US$ ' + costo + ' cada uno después de ' + gratis + ' gratis.']);
    filas.push(['', 'Los primeros días del mes pesan por el arranque (fichas); si el período incluye ese pico, el "Esperable" queda alto. La IA: US$ ' + metUsd_(iaMes) + ' gastados en el mes hasta esa fecha, más US$ ' + metUsd_(rIA.pH) + ' por día hábil y US$ ' + metUsd_(rIA.pF) + ' por no hábil en lo que queda.']);
  }
  metEscribir_(ss, 'Metricas_dias', filas);
  Logger.log('Listo: hoja Metricas_dias (' + fechas.join(', ') + ').');
}

/* ===================== Pedidos de turno sin cerrar (1.9.445) =====================
 * Los chats que tienen un turno (primera vez o control) en curso y no llegaron a la solicitud: el paciente dejó de contestar, se trabó en una
 * pregunta o el bot lo pasó al equipo sin terminar. Antes no había forma de verlos: en el hub son un chat más y a Pablo no le llega nada hasta
 * que la solicitud se cierra. metricasSinCerrar arma la hoja Metricas_sin_cerrar con los del día (o el de METRICAS_FECHA) y, con
 * METRICAS_SIN_CERRAR_MAIL = si, le manda la lista a Pablo por mail (Brevo). Nunca por WhatsApp: no suma mensajes.
 * Pensado para correr una vez al final del día, con un disparador diario.
 */
/** "35 min", "2 h 15 min", "1 día 3 h". */
function metHace_(ms) {
  const m = Math.max(0, Math.round((Number(ms) || 0) / 60000));
  if (m < 60) return m + ' min';
  if (m < 1440) return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d + (d === 1 ? ' día' : ' días') + (h ? ' ' + h + ' h' : '');
}
/** Los chats con un turno en curso que se movieron entre desde y hasta. Cada uno: { wa, nombre, tramite, tiene, frase, ultimo, ts }. */
function metSinCerrar_(ss, desde, hasta) {
  const sh = ss.getSheetByName('Chats');
  if (!sh || sh.getLastRow() < 2) return [];
  const excl = String(prop_('METRICAS_EXCLUIR_WA') || '').split(/[,;\s]+/).map(function (x) { return x.replace(/\D/g, ''); }).filter(String);
  const I = function (k) { return H_CHAT.indexOf(k); }, por = {};
  sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(H_CHAT.length, sh.getLastColumn())).getValues().forEach(function (r) {
    const wa = String(r[0]).replace(/\D/g, ''), t = String(r[I('tramite')] || '');
    if (!wa || excl.indexOf(wa) >= 0) return;
    let d = {}; try { d = JSON.parse(String(r[I('datos')] || '{}')) || {}; } catch (e) {}
    // el turno en curso, o la ficha que se está llenando para ese turno (el pedido queda en _espera)
    const turno = esTurno_(t) ? t : (t === FICHA_T && esTurno_(String(d._espera || '')) ? String(d._espera) : '');
    if (!turno) return;
    const mov = Math.max(Number(r[I('ultimo_ts')]) || 0, Number(r[I('ultimo_in_ts')]) || 0);
    if (mov < desde || mov > hasta) return;
    por[wa] = { wa: wa, nombre: String((d[ID_TRAMITE] || {}).nombre_apellido || r[I('nombre')] || '').trim(), tramite: etiquetaTramite_(turno) + (t === FICHA_T ? ' (llenando la ficha)' : ''),
      tiene: String(r[I('estado')]) === 'humano' ? 'el equipo' : 'el bot', frase: '', ultimo: '', ts: mov, _txt: String(r[I('ultimo_texto')] || '') };
  });
  if (!Object.keys(por).length) return [];
  // La última frase del paciente y quién habló último salen de Mensajes (la hoja Chats solo guarda el último texto, sea de quien sea)
  metLeer_(ss, 'Mensajes', 13, function (r) { const t = Number(r[0]); return t >= desde && t <= hasta && r[12] !== 'si' && !!por[String(r[1]).replace(/\D/g, '')]; }, desde).forEach(function (r) {
    if (String(r[11]) === 'en_espera') return; // quedó en cola, no salió
    const o = por[String(r[1]).replace(/\D/g, '')], tx = String(r[5] || '').trim();
    if (String(r[2]) === 'in') { o.frase = tx || '[' + (String(r[4]) || 'mensaje') + ']'; o.ultimo = 'el paciente'; }
    else o.ultimo = /^bot$/i.test(String(r[3])) ? 'el bot' : (String(r[3]) || 'el equipo');
    o.ts = Number(r[0]) || o.ts;
  });
  // primero los que esperan una respuesta nuestra (habló el paciente), y dentro de cada grupo el que más tiempo lleva
  return Object.keys(por).map(function (k) { const o = por[k]; if (!o.ultimo) o.ultimo = '(sin mensajes en el día)'; if (!o.frase) o.frase = o.ultimo === 'el paciente' ? o._txt : ''; delete o._txt; return o; })
    .sort(function (a, b) { return (a.ultimo === 'el paciente' ? 0 : 1) - (b.ultimo === 'el paciente' ? 0 : 1) || a.ts - b.ts; });
}
function metricasSinCerrar() {
  if (typeof EX_SIN_ESCRIBIR !== 'undefined' && EX_SIN_ESCRIBIR) return; // durante los exámenes no se escribe ni se manda nada
  const ss = ss_(), fP = String(prop_('METRICAS_FECHA') || '').trim(), f = fP || Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const desde = Utilities.parseDate(f + ' 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime(), hasta = desde + 86400000 - 1, ahora = Math.min(Date.now(), hasta);
  const lista = metSinCerrar_(ss, desde, hasta);
  const filas = [['Pedidos de turno sin cerrar del ' + f, '', 'armado ' + metFecha_(Date.now())], [],
    ['Paciente', 'Teléfono', 'Trámite', 'Lo tiene', 'Última frase del paciente', 'Quién habló último', 'Hace cuánto']];
  // el nombre y la frase los escribió el paciente: con sinFormula_, para que un "=..." no quede como fórmula
  lista.forEach(function (o) { filas.push([sinFormula_(o.nombre || '(sin nombre)'), "'+" + o.wa, o.tramite, o.tiene, sinFormula_(short_(o.frase, 200)), o.ultimo, metHace_(ahora - o.ts)]); });
  if (!lista.length) filas.push(['Ninguno: no hay turnos a medio pedir con movimiento en el día.']);
  metEscribir_(ss, 'Metricas_sin_cerrar', filas);
  let mando = false;
  if (lista.length && /^si/i.test(String(prop_('METRICAS_SIN_CERRAR_MAIL') || 'no').trim())) {
    const hub = prop_('HUB_URL'), E = function (x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    const link = function (o) { return hub ? linkHub_(hub, o.wa, 'Pablo') : 'https://wa.me/' + o.wa; };
    const intro = 'Estos pacientes empezaron a pedir un turno hoy y no terminaron. Arriba van los que escribieron último y están esperando una respuesta.';
    const cuerpo = [intro, ''].concat(lista.map(function (o) { return '- ' + (o.nombre || '(sin nombre)') + ' (+' + o.wa + '), ' + o.tramite + '. Lo tiene ' + o.tiene + '. Habló último ' + o.ultimo + ', hace ' + metHace_(ahora - o.ts) + (o.frase ? '. Lo último que dijo: "' + short_(o.frase, 200) + '"' : '') + '\n  ' + link(o); })).join('\n');
    const td = 'padding:6px 10px;border-bottom:1px solid #e5e7eb;vertical-align:top;font-size:13px;color:#111827';
    const html = '<div style="font-family:Arial,Helvetica,sans-serif"><p style="font-size:14px;color:#111827">' + E(intro) + '</p><table style="border-collapse:collapse">' +
      '<tr>' + ['Paciente', 'Trámite', 'Lo tiene', 'Lo último que dijo', 'Habló último', 'Hace'].map(function (h) { return '<th style="padding:6px 10px;text-align:left;font-size:11px;color:#6b7280;border-bottom:2px solid #e5e7eb">' + h + '</th>'; }).join('') + '</tr>' +
      lista.map(function (o) { return '<tr><td style="' + td + '"><a href="' + E(link(o)) + '">' + E(o.nombre || '(sin nombre)') + '</a><br><span style="color:#6b7280">+' + E(o.wa) + '</span></td><td style="' + td + '">' + E(o.tramite) + '</td><td style="' + td + '">' + E(o.tiene) + '</td><td style="' + td + '">' + E(short_(o.frase, 200)) + '</td><td style="' + td + '">' + E(o.ultimo) + '</td><td style="' + td + '">' + E(metHace_(ahora - o.ts)) + '</td></tr>'; }).join('') + '</table></div>';
    mail_(prop_('MAIL_PABLO') || notifyTo_(), 'Pedidos de turno sin cerrar (' + lista.length + ') - ' + f, cuerpo, html);
    mando = true;
  }
  Logger.log('Listo: hoja Metricas_sin_cerrar (' + lista.length + ' del ' + f + ')' + (mando ? ', con mail a Pablo.' : ', sin mail (METRICAS_SIN_CERRAR_MAIL = si lo manda).'));
}
