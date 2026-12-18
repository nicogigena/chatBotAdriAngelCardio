/**
 * Revisar.gs: busca las respuestas de la ficha que el bot pudo haber anotado mal (antecedentes familiares y vacunas).
 * Por qué existe: bloqueLista_ interpreta solo con código la pregunta de lista ("¿En la familia hubo enfermedades del corazón,
 * diabetes, cáncer o demencia?") y anotó al revés respuestas como "no, nada de eso, ni corazón ni diabetes" o "yo tuve 2 infartos"
 * (lo de él mismo, tomado como de la familia). Cada vez que lo hace deja una fila en Errores con origen bloque_lista.
 *
 * revisarAntecedentes: recorre esas filas de Errores, trae de Mensajes la pregunta del bot y la respuesta entera del paciente,
 * mira qué hay hoy en Fichas (si alguien ya lo corrigió, lo dice) y marca las sospechosas. Arma la hoja Revisar_antecedentes.
 * No cambia nada en Fichas: la corrección la hace el equipo a mano (el bot no pisa lo que edita el equipo, ver fichaUpsert_).
 */

const REV_HOJA = 'Revisar_antecedentes';
const REV_ENC = ['sospechosa', 'motivos', 'estado en Fichas', 'fecha', 'telefono', 'bloque', 'anotó el bot', 'hoy en Fichas', 'fila de Fichas', 'pregunta del bot', 'respuesta del paciente'];
const REV_FAM_RE = /\b(papa|mama|padre|madre|herman[oa]s?|abuel[oa]s?|ti[oa]s?|hij[oa]s?|familia|familiares?|parientes?|prim[oa]s?|vieja|viejo|mis padres)\b/;
const REV_YO_RE = /\b(yo|tuve|tengo|me (operaron|pusieron|hicieron|dio|dieron|agarro|detectaron|diagnosticaron|colocaron|sacaron)|soy|estoy|sufro|padezco|mis (infartos|stents?))\b/;

/** Entrada manual (Ejecutar): arma la hoja Revisar_antecedentes. */
function revisarAntecedentes() {
  if (EX_SIN_ESCRIBIR) return;
  const ss = ss_();
  const casos = revCasos_(ss);
  if (!casos.length) { revEscribir_(ss, [['No hay filas bloque_lista en Errores.']]); return; }
  revMensajes_(ss, casos);
  revFichas_(ss, casos);
  casos.forEach(function (x) {
    const m = revMotivos_(x);
    x.motivos = m.join('; ');
    x.sospechosa = m.length ? 'SI' : '';
  });
  // primero las que hay que mirar: sospechosas sin corregir; después las demás. Dentro de cada grupo, de la más nueva a la más vieja
  const peso = function (x) { return (x.sospechosa ? 0 : 2) + (x.estado === 'ya corregido' ? 1 : 0); };
  casos.sort(function (a, b) { return peso(a) - peso(b) || b.ts - a.ts; });
  const filas = casos.map(function (x) {
    return [x.sospechosa, x.motivos, x.estado, x.fecha, x.wa, x.bloque, revTxt_(x.anotado), revTxt_(x.hoy), x.filas, x.pregunta, x.respuesta];
  });
  revEscribir_(ss, [REV_ENC].concat(filas));
}

/** Las filas bloque_lista de Errores: fecha, teléfono, lo anotado ({campo: valor}) y la respuesta cortada. */
function revCasos_(ss) {
  const sh = ss.getSheetByName('Errores');
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getRange(1, 1, sh.getLastRow(), 5).getValues();
  const out = [];
  for (let r = 1; r < v.length; r++) {
    if (String(v[r][2]).trim() !== 'bloque_lista') continue;
    const ts = revTs_(v[r][0]);
    if (!ts) continue;
    const anotado = {};
    String(v[r][3] || '').split(/\s*,\s*/).forEach(function (p) { const m = /^(\w+)\s*=\s*(.+)$/.exec(p.trim()); if (m) anotado[m[1]] = m[2].trim(); });
    const ks = Object.keys(anotado);
    if (!ks.length) continue;
    out.push({ ts: ts, fecha: Utilities.formatDate(new Date(ts), TZ, 'yyyy-MM-dd HH:mm'), wa: String(v[r][1] || '').replace(/^'/, '').trim(),
      bloque: /^fam_/.test(ks[0]) ? 'antecedentes familiares' : /^vac_/.test(ks[0]) ? 'vacunas' : 'otro',
      anotado: anotado, detalle: String(v[r][4] || ''), pregunta: '', respuesta: String(v[r][4] || ''), hoy: {}, filas: '', estado: '' });
  }
  return out;
}

/** Trae de Mensajes la pregunta del bot y la respuesta entera: los mensajes del paciente desde el último del bot hasta el momento en que se anotó.
 *  Recorre la hoja entera en tandas (el bot lee solo las últimas filas, y acá hacen falta las de fines de noviembre). */
function revMensajes_(ss, casos) {
  const sh = ss.getSheetByName('Mensajes');
  if (!sh || sh.getLastRow() < 2) return;
  const wa = {};
  casos.forEach(function (x) { wa[x.wa] = []; });
  const total = sh.getLastRow(), TANDA = 5000;
  for (let r0 = 2; r0 <= total; r0 += TANDA) {
    const n = Math.min(TANDA, total - r0 + 1);
    sh.getRange(r0, 1, n, 6).getValues().forEach(function (f) {
      const w = String(f[1] || '').replace(/^'/, '').trim();
      if (!wa[w]) return;
      const ts = revTs_(f[0]);
      if (ts) wa[w].push({ ts: ts, dir: String(f[2] || ''), autor: String(f[3] || ''), texto: String(f[5] || '') });
    });
  }
  Object.keys(wa).forEach(function (w) { wa[w].sort(function (a, b) { return a.ts - b.ts; }); });
  casos.forEach(function (x) {
    const ms = wa[x.wa].filter(function (m) { return m.ts <= x.ts + 5000; }); // 5 s de margen: el mensaje y el registro del error casi a la vez
    let i = ms.length - 1;
    const resp = [];
    while (i >= 0 && ms[i].dir === 'in') { resp.unshift(ms[i].texto); i--; }
    while (i >= 0 && ms[i].dir !== 'in' && !resp.length) i--; // ya contestó el bot antes de anotarse: se busca la tanda del paciente anterior
    if (!resp.length) { while (i >= 0 && ms[i].dir === 'in') { resp.unshift(ms[i].texto); i--; } }
    for (; i >= 0; i--) { if (ms[i].dir !== 'in' && ms[i].autor !== 'sistema') { x.pregunta = short_(ms[i].texto, 400); break; } }
    if (resp.length) x.respuesta = resp.join('\n');
  });
}

/** Qué hay hoy en Fichas para ese teléfono (columna telefonos). Si un teléfono maneja varias fichas, las mira todas. */
function revFichas_(ss, casos) {
  const sh = ss.getSheetByName('Fichas');
  if (!sh || sh.getLastRow() < 2) { casos.forEach(function (x) { x.estado = 'sin ficha'; }); return; }
  const v = sh.getDataRange().getValues(), hd = v[0].map(function (x) { return String(x).trim(); });
  const iT = hd.indexOf('telefonos'), iN = hd.indexOf('nombre_apellido');
  casos.forEach(function (x) {
    const rows = [];
    if (iT >= 0) for (let r = 1; r < v.length; r++) { if (String(v[r][iT] || '').split(/[\s,;]+/).indexOf(x.wa) >= 0) rows.push(r); }
    if (!rows.length) { x.estado = 'sin ficha'; return; }
    // si hay varias, la que tiene lo que anotó el bot (o la primera)
    const igual = function (r) { return Object.keys(x.anotado).filter(function (k) { const c = hd.indexOf(k); return c >= 0 && revN_(v[r][c]) === revN_(x.anotado[k]); }).length; };
    rows.sort(function (a, b) { return igual(b) - igual(a); });
    const r = rows[0];
    x.filas = rows.map(function (q) { return (q + 1) + (iN >= 0 && rows.length > 1 ? ' (' + String(v[q][iN] || '') + ')' : ''); }).join(', ');
    let iguales = 0, distintos = 0, vacios = 0;
    Object.keys(x.anotado).forEach(function (k) {
      const c = hd.indexOf(k), hoy = c >= 0 ? String(v[r][c] == null ? '' : v[r][c]).trim() : '';
      x.hoy[k] = hoy;
      if (!hoy) vacios++; else if (revN_(hoy) === revN_(x.anotado[k])) iguales++; else distintos++;
    });
    x.estado = distintos ? 'ya corregido' : iguales ? 'igual a lo que anotó el bot' : 'vacío en Fichas';
  });
}

/** Por qué una respuesta es sospechosa, con los mismos criterios que fallaron en bloqueLista_. Vacío = parece bien. */
function revMotivos_(x) {
  const t = revN_(x.respuesta), m = [];
  const si = Object.keys(x.anotado).filter(function (k) { return revN_(x.anotado[k]) === 'si'; });
  const neg = (t.match(/\b(no|ni|nunca|ninguna|ninguno|ningun|nada|tampoco|sin)\b/g) || []).length;
  if (neg && si.length) m.push('tiene negación y quedó algo en Sí');
  if (neg >= 2) m.push('varias negaciones');
  if (/^(no|nada|ninguna|ninguno|ningun|nunca)\b/.test(t) && si.length) m.push('empieza con "no" y quedó algo en Sí');
  if (x.bloque === 'antecedentes familiares' && REV_YO_RE.test(t) && !REV_FAM_RE.test(t)) m.push('habla de él mismo, no de la familia');
  if ((t.match(/\b(si|no)\b/g) || []).length >= 3) m.push('sí y no alternados');
  if (si.length && si.length === Object.keys(x.anotado).length && si.length >= 3) m.push('todo en Sí');
  if (x.respuesta === x.detalle && x.detalle.length >= 100) m.push('no se encontró la respuesta entera (mirar el chat)');
  return m;
}

function revEscribir_(ss, filas) {
  const sh = ss.getSheetByName(REV_HOJA) || ss.insertSheet(REV_HOJA);
  sh.clear();
  const nc = filas.reduce(function (a, f) { return Math.max(a, f.length); }, 1);
  const v = filas.map(function (f) { const y = f.map(sinFormula_); while (y.length < nc) y.push(''); return y; });
  try { sh.getRange(1, 5, v.length, 1).setNumberFormat('@'); } catch (e) {} // teléfono como texto
  sh.getRange(1, 1, v.length, nc).setValues(v);
  try { sh.getRange(1, 1, 1, nc).setFontWeight('bold'); sh.setFrozenRows(1); } catch (e) {}
}

function revTs_(x) {
  if (x instanceof Date) return x.getTime();
  if (typeof x === 'number') return x > 1e11 ? x : 0;
  const s = String(x || '').trim();
  if (/^\d{12,}$/.test(s)) return Number(s);
  const d = Date.parse(s.replace(' ', 'T'));
  return isNaN(d) ? 0 : d;
}
function revN_(x) { return String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
function revTxt_(o) { return Object.keys(o).map(function (k) { return k.replace(/^(fam|vac)_/, '') + '=' + (o[k] || '(vacío)'); }).join(', '); }

/**
 * revisarCapita (1.9.525, Nico 18/12): después de pegar un padrón nuevo encima del viejo, recorre la hoja Fichas una por una y corrige la columna
 * cobertura según el padrón nuevo: "cápita" si la persona está, "extra cápita" si no. Arma la hoja Revisar_capita con cada cambio (entró, salió,
 * confirmado) y con lo que no tocó (un texto que puso el equipo, un parentesco que no coincide).
 * Cómo decide si una ficha está en el padrón: mismo número de beneficio (12 números) y
 *   - con parentesco en la ficha: ese parentesco está en el padrón; si no está pero el nombre coincide con otra persona de ese número, no se toca
 *     (puede ser el parentesco mal anotado): va a revisar;
 *   - sin parentesco: el nombre coincide con alguien de ese número, o hay una sola persona.
 * Qué pisa: vacío, "cápita", "extra cápita" y "Cápita (Revisar)" (si ahora está, queda "cápita": se confirmó; si no, sigue a revisar).
 * Lo demás que haya escrito el equipo no se pisa: va a la hoja como "texto del equipo". También sube PADRON_VER, así el bot relee el padrón nuevo.
 */
const CAP_HOJA = 'Revisar_capita';
function revisarCapita() {
  if (EX_SIN_ESCRIBIR) return;
  try { PropertiesService.getScriptProperties().setProperty('PADRON_VER', String(Date.now())); } catch (e) {}
  PADRON_MEM_ = null;
  const pad = padron_();
  if (!Object.keys(pad).length) { console.log('El padrón está vacío o no se pudo leer: no se cambió nada.'); return 'padrón vacío'; }
  const ss = ss_(), sh = ss.getSheetByName('Fichas');
  if (!sh || sh.getLastRow() < 2) { console.log('La hoja Fichas no tiene filas.'); return 'sin fichas'; }
  const v = sh.getDataRange().getValues(), hd = v[0].map(function (x) { return String(x).trim(); });
  const ia = hd.indexOf('nro_afiliado'), ip = hd.indexOf('par'), inom = hd.indexOf('nombre_apellido');
  let ic = hd.indexOf('cobertura');
  if (ia < 0) { console.log('Fichas no tiene la columna nro_afiliado.'); return 'sin columna'; }
  if (ic < 0) { ic = hd.length; sh.getRange(1, ic + 1).setValue('cobertura').setFontWeight('bold'); }
  const res = capRevisar_(v.slice(1).map(function (r) { return { afil: r[ia], par: ip >= 0 ? r[ip] : '', nombre: inom >= 0 ? r[inom] : '', cob: r[ic] }; }), pad);
  const col = res.filas.map(function (x) { return [x.nueva]; });
  if (res.cambios.length) sh.getRange(2, ic + 1, col.length, 1).setValues(col); // una sola escritura: la columna entera
  const rep = ss.getSheetByName(CAP_HOJA) || ss.insertSheet(CAP_HOJA);
  rep.clear();
  const filas = [['fila de Fichas', 'nro_afiliado', 'par', 'nombre', 'antes', 'ahora', 'qué pasó']].concat(res.informe.map(function (x) { return [x.fila, x.afil, x.par, x.nombre, x.antes, x.ahora, x.que]; }));
  rep.getRange(1, 1, filas.length, filas[0].length).setNumberFormat('@').setValues(filas);
  rep.getRange(1, 1, 1, filas[0].length).setFontWeight('bold'); rep.setFrozenRows(1);
  const msg = 'Fichas revisadas: ' + res.filas.length + '. Cambiadas: ' + res.cambios.length + ' (entraron ' + res.n.entro + ', salieron ' + res.n.salio + ', confirmadas ' + res.n.conf + '). Para revisar a mano: ' + res.n.revisar + '. Detalle en la hoja ' + CAP_HOJA + '.';
  console.log(msg);
  return msg;
}
/** La parte que decide, sin hojas (la usa la prueba). fichas: [{afil, par, nombre, cob}]; pad: el mapa de padron_(). */
function capRevisar_(fichas, pad) {
  const out = { filas: [], cambios: [], informe: [], n: { entro: 0, salio: 0, conf: 0, revisar: 0 } };
  const conocida = function (c) { return !c || /^(extra )?c[aá]pita$/i.test(c) || /^c[aá]pita \(revisar\)$/i.test(c); };
  fichas.forEach(function (f, i) {
    const afil = String(f.afil || '').replace(/\D/g, '').slice(0, 12), par = String(f.par || '').replace(/\D/g, ''), parN = par ? ('0' + par).slice(-2) : '';
    const antes = String(f.cob == null ? '' : f.cob).trim(), nombre = String(f.nombre || '').trim();
    const fila = { fila: i + 2, afil: afil, par: parN, nombre: nombre, antes: antes, nueva: antes };
    out.filas.push(fila);
    if (afil.length !== 12) return;
    const ps = pad[afil] || [];
    const coincide = function (p) { const m = nombreFicha_(nombre, p.nombre); return nombre && m.n > 0 && m.n >= Math.min(2, m.total); };
    let en = false, revisar = '';
    if (ps.length) {
      if (parN) { en = ps.some(function (p) { return p.par === parN; }); if (!en && ps.some(coincide)) revisar = 'el parentesco de la ficha (' + parN + ') no está en el padrón, pero el nombre coincide con otra persona de ese número'; }
      else { en = ps.some(coincide) || ps.length === 1; if (!en) revisar = 'sin parentesco en la ficha y el nombre no coincide con nadie de ese número'; }
    }
    const reg = function (ahora, que) { fila.ahora = ahora; fila.que = que; out.informe.push(fila); };
    if (revisar) { out.n.revisar++; reg(antes, 'revisar: ' + revisar); return; }
    if (!conocida(antes)) { out.n.revisar++; reg(antes, 'no se tocó (texto del equipo); según el padrón nuevo: ' + (en ? 'cápita' : 'extra cápita')); return; }
    const revisa = /revisar/i.test(antes);
    const nueva = en ? 'cápita' : revisa ? antes : 'extra cápita';
    if (nueva === antes) return;
    fila.nueva = nueva; out.cambios.push(fila);
    if (revisa && en) { out.n.conf++; reg(nueva, 'confirmado: ya figura en el padrón'); }
    else if (en) { out.n.entro++; reg(nueva, antes ? 'entró a la cápita' : 'completado: está en el padrón'); }
    else { out.n.salio++; reg(nueva, antes ? 'salió de la cápita' : 'completado: no está en el padrón'); }
  });
  return out;
}

/**
 * podaRedes (1.9.527, Nico 18/12: "¿por qué siempre se suman filas y nunca se restan?"): cruza la lista de registros del código (REDES_LISTA,
 * Redes.gs, generada por tests/redes_lista.js) con la hoja Errores de los últimos `dias` (30 por defecto) y arma la hoja Poda_redes: una fila por
 * registro con cuántas veces saltó, la última vez y un ejemplo. Arriba, las redes que no saltaron nunca (candidatas a sacar, con su prueba);
 * después, las que saltan mucho (señal de un problema de fondo, que conviene arreglar en la causa). Los errores de verdad van aparte.
 * Una red que se sumó hace menos de `dias` días puede figurar en cero sin estar de más: mirar la versión en CLAUDE.md antes de sacarla.
 * No cambia nada del bot.
 */
const PODA_HOJA = 'Poda_redes';
function podaRedes(dias) {
  if (EX_SIN_ESCRIBIR) return;
  dias = Number(dias) > 0 ? Number(dias) : 30;
  const ss = ss_(), sh = ss.getSheetByName('Errores');
  const n = sh ? sh.getLastRow() - 1 : 0;
  const filasE = n > 0 ? sh.getRange(2, 1, n, Math.min(5, sh.getLastColumn())).getValues() : [];
  const res = podaCalcular_(REDES_LISTA, filasE, dias, Date.now());
  const rep = ss.getSheetByName(PODA_HOJA) || ss.insertSheet(PODA_HOJA);
  rep.clear();
  const enc = ['qué hacer', 'registro', 'tipo', 'función', 'veces (' + dias + ' días)', 'veces (7 días)', 'última vez', 'ejemplo'];
  const filas = [enc].concat(res.filas.map(function (x) { return [x.que, x.k, x.tipo, x.fn, x.n, x.n7, x.ult ? Utilities.formatDate(x.ult, TZ, 'dd/MM/yyyy HH:mm') : '', x.ej]; }));
  rep.getRange(1, 1, filas.length, enc.length).setNumberFormat('@').setValues(filas.map(function (r) { return r.map(String); }));
  rep.getRange(1, 1, 1, enc.length).setFontWeight('bold'); rep.setFrozenRows(1);
  const msg = 'Redes: ' + res.cuenta.redes + ' (' + res.cuenta.cero + ' no saltaron nunca en ' + dias + ' días, ' + res.cuenta.mucho + ' saltan mucho). Errores: ' + res.cuenta.errores + '. Registros de Errores que ya no están en el código: ' + res.cuenta.viejos + '. Detalle en la hoja ' + PODA_HOJA + '.';
  console.log(msg);
  return msg;
}
/** La parte que cuenta, sin hojas (la usa la prueba). lista: [[registro, función]]; filasE: filas de Errores [fecha, wa, origen, código, detalle]. */
function podaCalcular_(lista, filasE, dias, ahora) {
  const desde = ahora - dias * 86400000, desde7 = ahora - 7 * 86400000;
  const cnt = {};
  filasE.forEach(function (r) {
    const f = r[0] instanceof Date ? r[0].getTime() : new Date(r[0]).getTime();
    if (!(f >= desde)) return;
    const k = String(r[2] || '').trim(); if (!k) return;
    const x = cnt[k] = cnt[k] || { n: 0, n7: 0, ult: null, ej: '' };
    x.n++; if (f >= desde7) x.n7++;
    if (!x.ult || f > x.ult.getTime()) { x.ult = new Date(f); x.ej = short_([String(r[3] || ''), String(r[4] || '')].filter(String).join(' | '), 150); }
  });
  const enLista = {}; const filas = [];
  const cuenta = { redes: 0, cero: 0, mucho: 0, errores: 0, viejos: 0 };
  const mucho = Math.max(10, Math.round(dias / 2)); // más de una vez cada dos días
  lista.forEach(function (l) {
    const k = l[0]; enLista[k] = true;
    const x = cnt[k] || { n: 0, n7: 0, ult: null, ej: '' };
    const red = MET_NO_ERROR.test(k);
    let que = '';
    if (red) { cuenta.redes++; if (!x.n) { cuenta.cero++; que = '1. no saltó nunca: candidata a sacar'; } else if (x.n >= mucho) { cuenta.mucho++; que = '2. salta mucho: arreglar la causa'; } else que = '3. salta a veces: dejar'; }
    else { cuenta.errores++; que = x.n ? '4. error: ' + (x.n >= mucho ? 'frecuente, mirar' : 'mirar si sigue') : '5. error sin casos'; }
    filas.push({ que: que, k: k, tipo: red ? 'red' : 'error', fn: l[1], n: x.n, n7: x.n7, ult: x.ult, ej: x.ej });
  });
  Object.keys(cnt).forEach(function (k) { if (enLista[k]) return; cuenta.viejos++; const x = cnt[k]; filas.push({ que: '6. ya no está en el código (o lo deja otro archivo)', k: k, tipo: MET_NO_ERROR.test(k) ? 'red' : 'error', fn: '', n: x.n, n7: x.n7, ult: x.ult, ej: x.ej }); });
  filas.sort(function (a, b) { return a.que.charAt(0) !== b.que.charAt(0) ? (a.que < b.que ? -1 : 1) : b.n - a.n || (a.k < b.k ? -1 : 1); });
  return { filas: filas, cuenta: cuenta };
}

/**
 * revisarRecetasSinTurno (1.9.528, Nico 18/12): con lo que ya está en la hoja S_receta, arma la hoja Recetas_sin_turno con cada persona que pidió
 * recetas por el chat sin haberse atendido con la Dra.: desde cuándo, cuántas veces, y si ya pasaron los tres meses o en cuántos días se cumplen.
 * Si ya se atendió (según la hoja Pacientes o la última solicitud), va como "ya se atendió". No cambia nada: el aviso a la Dra. y al paciente lo
 * hace la receta nueva (rcSinTurno_). Primero los que ya pasaron el plazo.
 */
const RST_HOJA = 'Recetas_sin_turno';
function revisarRecetasSinTurno() {
  if (EX_SIN_ESCRIBIR) return;
  const ss = ss_(), pp = recetasPorPersona_();
  const aten = {}; // afiliado/par -> lo que dice la hoja Pacientes de la primera consulta
  try {
    const sh = ss.getSheetByName('Pacientes');
    if (sh && sh.getLastRow() > 1) {
      const v = sh.getDataRange().getValues(), hd = v[0].map(function (x) { return String(x).trim(); });
      const iA = hd.indexOf('nro_afiliado'), iP = hd.indexOf('par'), iT = hd.indexOf('atendido_dra');
      if (iA >= 0 && iT >= 0) for (let r = 1; r < v.length; r++) { const a = String(v[r][iA] || '').replace(/\D/g, '').slice(0, 12), p = iP >= 0 ? String(v[r][iP] || '').replace(/\D/g, '') : ''; if (a.length === 12 && String(v[r][iT] || '').trim()) aten[a + '/' + (p ? ('0' + p).slice(-2) : '')] = String(v[r][iT]); }
    }
  } catch (e) { console.error('Pacientes: ' + e); }
  const res = rstCalcular_(pp, aten, Date.now());
  const rep = ss.getSheetByName(RST_HOJA) || ss.insertSheet(RST_HOJA);
  rep.clear();
  const enc = ['estado', 'nombre', 'nro_afiliado', 'par', 'teléfono', 'primera receta sin atención', 'días', 'recetas por el chat', 'última'];
  const fmt = function (t) { return t ? Utilities.formatDate(new Date(t), TZ, 'dd/MM/yyyy') : ''; };
  const filas = [enc].concat(res.filas.map(function (x) { return [x.estado, x.nombre, x.afil, x.par, x.wa, fmt(x.primeraSin), x.dias, x.n, fmt(x.ult)]; }));
  rep.getRange(1, 1, filas.length, enc.length).setNumberFormat('@').setValues(filas.map(function (r) { return r.map(String); }));
  rep.getRange(1, 1, 1, enc.length).setFontWeight('bold'); rep.setFrozenRows(1);
  const msg = 'Personas con recetas por el chat: ' + res.filas.length + '. Pasaron los tres meses sin atenderse: ' + res.pasados + '. Se cumplen en los próximos 30 días: ' + res.pronto + '. Detalle en la hoja ' + RST_HOJA + '.';
  console.log(msg);
  return msg;
}
/** La parte que decide, sin hojas (la usa la prueba). */
function rstCalcular_(pp, aten, ahora) {
  const filas = []; let pasados = 0, pronto = 0;
  Object.keys(pp).forEach(function (k) {
    const x = pp[k], at = aten[k] || aten[x.afil + '/'] || '';
    const ya = /^s/i.test(at) || /^s/i.test(x.pc);
    const dias = x.primeraSin ? Math.floor((ahora - x.primeraSin) / 86400000) : 0;
    let estado;
    if (ya || !x.primeraSin) estado = '3. ya se atendió con la Dra.';
    else if (dias >= RC_SIN_TURNO_DIAS) { estado = '1. pasaron los tres meses (' + dias + ' días)'; pasados++; }
    else { const falta = RC_SIN_TURNO_DIAS - dias; estado = '2. se cumplen en ' + falta + ' días'; if (falta <= 30) pronto++; }
    filas.push({ estado: estado, nombre: x.nombre, afil: x.afil, par: x.par, wa: x.wa, primeraSin: ya ? 0 : x.primeraSin, dias: ya ? '' : dias, n: x.n, ult: x.ult });
  });
  filas.sort(function (a, b) { return a.estado.charAt(0) !== b.estado.charAt(0) ? (a.estado < b.estado ? -1 : 1) : (Number(b.dias) || 0) - (Number(a.dias) || 0); });
  return { filas: filas, pasados: pasados, pronto: pronto };
}
