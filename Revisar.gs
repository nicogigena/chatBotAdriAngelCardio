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
