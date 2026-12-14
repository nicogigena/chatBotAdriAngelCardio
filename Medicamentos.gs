/**
 * Medicamentos: catálogo propio de remedios que aprende de las fotos de cajas y recetas.
 *
 * Hoja "Medicamentos", una fila por presentación (marca + droga + concentración + forma + unidades por caja):
 *   sku            identificador con una regla fija (ver medSku_). Se genera una vez, al crear la fila, y no se vuelve a calcular.
 *   marca          nombre comercial, sin el número de la dosis ("Coroval", no "Coroval 5"). Vacío si es un genérico.
 *   droga          principio activo ("amlodipina", "vitamina d3").
 *   concentracion  "5 mg", "100.000 UI", "1 g/100 g".
 *   unica          "Sí": ese remedio se vende en una sola concentración (lo confirmó el equipo): el bot la completa sola y no la pregunta.
 *                  "PAMI: sí": en el listado de PAMI aparece en una sola concentración (puede haber otras que PAMI no cubre): la completa con aviso a Natalia.
 *                  "IA: sí": lo propuso la IA, también con aviso. "No": hay varias (se pregunta). Vacío: no se sabe.
 *                  Si es única y no tiene concentración escrita (Deblax, Calcimax Forte), el bot anota "única" y no la pregunta.
 *   forma          comprimidos, cápsulas, gotas, jarabe, crema, inhalador, ampollas, sobres, parches, inyectable.
 *   x_caja         unidades por caja o envase.
 *   unidad         en qué se pide por mes: caja, frasco, pomo, ampolla, inhalador, sobre.
 *   otros_nombres  otros nombres con que lo piden los pacientes, separados por coma ("T4, Eutirox"). Lo llena el equipo.
 *   presentacion   lo que dice la caja, tal cual se leyó.
 *   veces_visto    cuántas fotos lo trajeron.
 *   ultima_vez     la última foto.
 *   fuente         foto, receta, IA o equipo.
 *   notas          libre, para el equipo.
 *   laboratorio, cobertura_pami   del listado de PAMI (datos.gob.ar), para consulta.
 *   venta_libre    "Sí": es de venta libre. El bot no pregunta quién lo indicó y, si se toma a demanda, tampoco cuántas cajas por mes (rcVentaLibre_).
 *                  Vacío: no. La llena el equipo; si la hoja todavía no tiene la columna, se agrega a mano al final con ese nombre.
 *                  Por defecto, sin tocar la hoja, ya cuentan paracetamol, ibuprofeno, diclofenac, dipirona, hioscina, loratadina, loperamida, simeticona, bisacodilo y los antiácidos con aluminio (RC_VENTA_LIBRE, en Code.gs).
 *
 * El equipo puede editar cualquier celda. El bot NUNCA pisa una celda con algo escrito: si la fila ya existe, solo completa
 * celdas vacías y suma veces_visto. Para buscar si ya existe, primero el sku y después los datos (por si se corrigió a mano).
 *
 * Orden para completar un remedio que pidió un paciente: 1) esta hoja, 2) la IA (rcPresentaciones_), 3) se pregunta una sola vez.
 */
const H_MED = ['sku', 'marca', 'droga', 'concentracion', 'unica', 'forma', 'x_caja', 'unidad', 'otros_nombres', 'presentacion', 'veces_visto', 'ultima_vez', 'fuente', 'notas', 'laboratorio', 'cobertura_pami', 'venta_libre'];
const MED_CAMPOS = ['sku', 'marca', 'droga', 'concentracion', 'unica', 'forma', 'x_caja', 'unidad', 'otros_nombres', 'veces_visto', 'venta_libre']; // los que se usan para buscar (lo demás no va a la caché)
let MED_MEMO = null; // la tabla leída en esta ejecución
const MED_FORMA_SKU = { 'comprimidos': 'COMP', 'cápsulas': 'CAPS', 'gotas': 'GOT', 'jarabe': 'JAR', 'crema': 'CREM', 'inhalador': 'INH', 'parches': 'PARCH', 'inyectable': 'INY', 'ampollas': 'AMP', 'sobres': 'SOB' };

function medHoja_() {
  const ss = ss_();
  let sh = ss.getSheetByName('Medicamentos');
  if (!sh) { sh = hoja_(ss, 'Medicamentos', H_MED, ['TODO']); }
  else if (String(sh.getRange(1, 1).getValue() || '') !== 'sku') sh.getRange(1, 1, 1, H_MED.length).setValues([H_MED]).setFontWeight('bold');
  return sh;
}
/** Concentración comparable: "100.000 UI" -> "100000UI", "2,5 mg" -> "2.5MG", "5" -> "5MG", "0.50 mg" -> "0.5MG".
 *  Las combinaciones quedan iguales se escriban como se escriban: "160/12,5 mg", "160 mg / 12,5 mg" y "160 mg + 12,5 mg" -> "160MG/12.5MG"
 *  (antes eran distintas y la misma caja de Sarval D quedó en tres filas). "100 mcg/dosis" no cambia. */
function medConcNorm_(c) {
  let s = String(c || '').trim().toUpperCase().replace(/\b([1-9]\d{0,2})[.,](?=\d{3}\b)/g, '$1').replace(/,/g, '.').replace(/\s+/g, ''); // separador de miles fuera
  if (/^\d+(\.\d+)?$/.test(s)) s += 'MG';
  s = s.replace(/[^A-Z0-9.\/%+]/g, '').replace(/(\.\d*?)0+(?=[^\d]|$)/g, '$1').replace(/\.(?=[^\d]|$)/g, ''); // 0.50 -> 0.5, 22.0 -> 22
  const ps = s.split(/[\/+]/);
  if (ps.length < 2 || !ps.every(function (p) { return /^\d/.test(p); })) return s.replace(/\+/g, '/');
  const u = (ps[ps.length - 1].match(/[A-Z%]+$/) || [''])[0]; // la unidad del último vale para los que no la tienen
  return ps.map(function (p) { return /[A-Z%]$/.test(p) ? p : p + u; }).join('/');
}
/** Marca sin el número de la dosis ni lo que va entre paréntesis: "Coroval 5 (amlodipina)" -> "Coroval". */
function medMarca_(m) { return String(m || '').replace(/\([^)]*\)/g, ' ').replace(/\s+\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*\s*(mg|mcg|g|ui)?\s*$/i, '').replace(/\s+/g, ' ').trim(); } // también "Sarval D 160/12,5" -> "Sarval D" (antes quedaba como otra marca)
/**
 * La regla del sku: MARCA-DROGA-CONCENTRACION-FORMA-UNIDADES, en mayúsculas, sin espacios ni tildes; X si falta un dato.
 * Ejemplos: COROVAL-AMLODIPINA-5MG-COMP-30, DEBLAX-VITAMINAD3-100000UI-CAPS-2, X-LOSARTAN-50MG-COMP-30 (genérico).
 */
function medSku_(o) {
  const P = function (s) { return norm_(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  const forma = MED_FORMA_SKU[String(o.forma || '').toLowerCase()] || P(o.forma).slice(0, 5);
  return [P(medMarca_(o.marca)) || 'X', P(o.droga) || 'X', medConcNorm_(o.concentracion) || 'X', forma || 'X', String(o.x_caja || '').replace(/\D/g, '') || 'X'].join('-');
}
/** La hoja, leída una vez cada 10 minutos (o al agregar una fila). Con miles de filas (el listado de PAMI) no entra en una sola entrada
 *  de la caché (100 KB): va en partes, como listas compactas, y en memoria durante la ejecución. */
function medTabla_() {
  if (MED_MEMO) return MED_MEMO;
  try { if (typeof paso_ === 'function') paso_('leer Medicamentos'); } catch (x) {} // A24 (1.9.480): en el rastro
  const ca = CacheService.getScriptCache();
  const desarmar = function (arr) { return arr.map(function (r) { const o = { _fila: r[0] }; MED_CAMPOS.forEach(function (k, j) { if (r[j + 1]) o[k] = r[j + 1]; }); return o; }); };
  try {
    const n = Number(ca.get('med_n'));
    if (n > 0) {
      const keys = []; for (let i = 0; i < n; i++) keys.push('med_t' + i);
      const got = ca.getAll ? ca.getAll(keys) : keys.reduce(function (o, k) { o[k] = ca.get(k); return o; }, {});
      if (keys.every(function (k) { return got[k]; })) { let arr = []; keys.forEach(function (k) { arr = arr.concat(JSON.parse(got[k])); }); MED_MEMO = desarmar(arr); return MED_MEMO; }
    }
  } catch (e) {}
  let filas = [];
  try {
    const sh = ss_().getSheetByName('Medicamentos');
    if (sh && sh.getLastRow() >= 2) {
      const v = sh.getRange(1, 1, sh.getLastRow(), Math.max(sh.getLastColumn(), 1)).getValues(), hd = v[0].map(String);
      const idx = MED_CAMPOS.map(function (k) { return hd.indexOf(k); });
      filas = v.slice(1).map(function (r, i) { return [i + 2].concat(idx.map(function (j) { return j >= 0 ? String(r[j] == null ? '' : r[j]).trim() : ''; })); })
        .filter(function (r) { return r[2] || r[3]; }); // marca o droga
    }
  } catch (e) { console.error('medTabla: ' + e); }
  try { // a la caché, en partes de ~90 KB
    const partes = [], tope = 90000; let cur = [], tam = 2;
    filas.forEach(function (r) { const t = JSON.stringify(r).length + 1; if (tam + t > tope && cur.length) { partes.push(cur); cur = []; tam = 2; } cur.push(r); tam += t; });
    if (cur.length) partes.push(cur);
    const o = {}; partes.forEach(function (p, i) { o['med_t' + i] = JSON.stringify(p); }); o.med_n = String(partes.length);
    if (ca.putAll) ca.putAll(o, 600); else Object.keys(o).forEach(function (k) { ca.put(k, o[k], 600); });
  } catch (e) { console.error('medTabla caché: ' + e); }
  MED_MEMO = desarmar(filas);
  return MED_MEMO;
}
function medOlvidar_() { MED_MEMO = null; MED_MARCAS = null; MED_DROGAS = null; try { CacheService.getScriptCache().remove('med_n'); } catch (e) {} }
/** ¿Esta fila es la misma presentación? Por sku, o por los datos (si el equipo corrigió algo a mano el sku viejo ya no coincide). */
function medMisma_(f, o, sku) {
  if (f.sku && f.sku === sku) return true;
  const N = function (s) { return norm_(s).replace(/\s+/g, ''); };
  // Con marca, la droga no cuenta (el equipo pudo corregirla: "vitamina d3" -> "colecalciferol"); sin marca (genérico), la droga es el nombre
  const mismaMarca = N(medMarca_(f.marca)) === N(medMarca_(o.marca)), mismaDroga = !!N(medMarca_(o.marca)) || !f.droga || !o.droga || N(f.droga) === N(o.droga);
  return mismaMarca && mismaDroga && medConcNorm_(f.concentracion) === medConcNorm_(o.concentracion) &&
    (!f.forma || !o.forma || N(f.forma) === N(o.forma)) && String(f.x_caja || '').replace(/\D/g, '') === String(o.x_caja || '').replace(/\D/g, '');
}
/**
 * Anota (o suma) una presentación leída en una foto. o = { marca, droga, concentracion, forma, x_caja, unidad, presentacion, fuente, unica }.
 * Nunca pisa una celda escrita. Devuelve la fila como quedó (o null).
 */
function medAnotar_(o) {
  if (!o || (!String(o.marca || '').trim() && !String(o.droga || '').trim()) || !String(o.concentracion || '').trim()) return null;
  o.marca = medMarca_(o.marca); o.droga = norm_(o.droga);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return null; // es solo un catálogo: si está ocupado, se anota con la próxima foto
  try {
    const sh = medHoja_(), sku = medSku_(o), ahora = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    const tabla = medTabla_(), f = tabla.filter(function (x) { return medMisma_(x, o, sku); })[0];
    const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), col = function (k) { return hd.indexOf(k) + 1; };
    if (f) {
      let lleno = false;
      ['marca', 'droga', 'concentracion', 'unica', 'forma', 'x_caja', 'unidad', 'presentacion'].forEach(function (k) { // solo celdas vacías (lo de la fila se relee: la caché no tiene todo)
        if (!col(k) || !String(o[k] || '').trim()) return;
        const cel = sh.getRange(f._fila, col(k));
        if (String(cel.getValue() || '').trim()) return;
        cel.setValue(o[k]); lleno = true;
      });
      if (o.fuente !== 'IA') { // la IA no suma vistas: no vio ninguna caja
        if (col('veces_visto')) sh.getRange(f._fila, col('veces_visto')).setValue((Number(f.veces_visto) || 0) + 1);
        if (col('ultima_vez')) sh.getRange(f._fila, col('ultima_vez')).setValue(ahora);
        f.veces_visto = String((Number(f.veces_visto) || 0) + 1);
      }
      if (lleno) medOlvidar_();
      return f;
    }
    const val = { sku: sku, veces_visto: o.fuente === 'IA' ? 0 : 1, ultima_vez: o.fuente === 'IA' ? '' : ahora };
    sh.appendRow(hd.map(function (k) { return k in val ? val[k] : String(o[k] == null ? '' : o[k]); })); // en el orden de la hoja (el equipo puede agregar o mover columnas)
    medOlvidar_();
    return { sku: sku };
  } catch (e) { console.error('medAnotar: ' + e); return null; }
  finally { lock.releaseLock(); }
}
/** Lo leído en una foto de caja o receta, al catálogo. */
function medAnotarFoto_(leido) {
  if (!leido || !/^(caja|receta)$/.test(String(leido.tipo || ''))) return;
  (leido.cat || []).forEach(function (o) { try { medAnotar_(Object.assign({ fuente: leido.tipo === 'receta' ? 'receta' : 'foto' }, o)); } catch (e) { console.error('med foto: ' + e); } });
}
/** Las filas que corresponden a un remedio que pidió el paciente (por marca, otros nombres o droga). Si escribió "Calcimax Forte",
 *  van las de Calcimax Forte y no las de Calcimax D3: gana la marca que coincide con más palabras de lo que escribió. */
function medFilas_(it) {
  const tabla = medTabla_();
  if (!tabla.length || !it || !it.droga) return [];
  if (it._medBase) return tabla.filter(function (f) { return /^d:/.test(it._medBase) ? 'd:' + norm_(f.droga) === it._medBase : norm_(medMarca_(f.marca)) === it._medBase; }); // la eligió Haiku entre las parecidas
  const palabras = function (s) { return norm_(s).split(' ').filter(function (w) { return w.length >= 2 && !/^\d/.test(w); }); };
  const nom = palabras(medMarca_(it.droga)), w = nom.filter(function (x) { return x.length >= 3; })[0];
  if (!w) return [];
  const gen = it.principio ? norm_(it.principio) : '';
  const cand = tabla.filter(function (f) {
    const m = palabras(medMarca_(f.marca))[0], otros = String(f.otros_nombres || '').split(/[,;]/).map(function (x) { return palabras(x)[0] || ''; });
    if (otros.indexOf(w) >= 0) return true;
    if (m) return m === w;
    const d = norm_(f.droga); // genérico (sin marca): por la droga
    return !!d && (d === norm_(medMarca_(it.droga)) || (gen && d === gen));
  });
  if (cand.length < 2) return cand;
  // De las marcas que tienen todas sus palabras en lo que escribió, la de más palabras
  const puntos = function (f) { const p = palabras(medMarca_(f.marca)); return p.length && p.every(function (x) { return nom.indexOf(x) >= 0; }) ? p.length : 0; };
  const mejor = Math.max.apply(null, cand.map(puntos));
  return mejor > 0 ? cand.filter(function (f) { return puntos(f) === mejor; }) : cand;
}
/**
 * Completa un remedio con el catálogo: la droga (confiable: la escribió el equipo o salió de una caja) y, si la concentración es única,
 * los mg. La forma, solo si todas las filas dicen la misma. Las unidades por caja (desde la 1.9.405), solo con la concentración ya sabida:
 * si hay una sola, se completa y no se le pregunta "cuántas trae la caja"; si hay 2 a 4 (x30 y x60, lo común), tampoco se pregunta: van como
 * opciones a Natalia (xOpc), que elige la caja con la dosis. Con más de 4 o sin filas, como antes (se pregunta una vez).
 */
function medCompletar_(it) {
  if (!it || !it.droga) return;
  if (it._medOk) { medXCaja_(it); return; } // ya se completó: las unidades por caja pueden salir ahora que se sabe la concentración
  let fs = medFilas_(it);
  if (!fs.length) return;
  it._medOk = 1;
  const dist = function (arr, k) { return arr.map(function (f) { return String(f[k] || '').trim(); }).filter(String).filter(function (x, i, a) { return a.indexOf(x) === i; }); };
  const drogas = dist(fs, 'droga');
  if (drogas.length === 1 && !it.genFoto) { // la droga del catálogo le gana a la de la IA
    const g = norm_(drogas[0]);
    if (g.length >= 4) { it.principio = g; it.genFoto = true; if (!/\(/.test(it.droga) && norm_(it.droga).indexOf(g) < 0) it.droga = it.droga + ' (' + g + ')'; }
  }
  const mgN = String(it.mg || '').trim() && !/^(no sabe|única)$/.test(it.mg) ? medConcNorm_(it.mg) : '';
  if (!mgN) {
    // Concentración única: primero lo confirmado por el equipo ("Sí"), después el listado de PAMI ("PAMI: sí") y por último la IA ("IA: sí").
    // Las dos últimas van con aviso a Natalia. Si es única y no tiene concentración escrita (Deblax), queda "única" y no se pregunta.
    const hayNo = fs.some(function (f) { return /^no/i.test(f.unica); });
    const nivel = [[/^s[ií]/i, 'mgCat'], [/^pami/i, 'mgPami'], [/^ia/i, 'mgIA']];
    for (let i = 0; i < nivel.length && !hayNo; i++) {
      const g = fs.filter(function (f) { return nivel[i][0].test(f.unica || ''); });
      if (!g.length) continue;
      const cs = dist(g, 'concentracion');
      if (cs.length > 1) break;
      it.mg = cs[0] || 'única'; it[nivel[i][1]] = true; fs = g;
      break;
    }
  } else { const fx = fs.filter(function (f) { return medConcNorm_(f.concentracion) === mgN; }); if (fx.length) fs = fx; }
  if (!String(it.forma || '').trim() || it.forma === 'no sabe') { const fo = dist(fs, 'forma'); if (fo.length === 1) it.forma = fo[0]; }
  if (!it.unidad) { const un = dist(fs, 'unidad'); if (un.length === 1 && RC_UNIDADES[un[0]]) it.unidad = un[0]; }
  if (fs.some(function (f) { return /^s[ií]/i.test(String(f.venta_libre || '')); })) it.venta_libre = true; // columna venta_libre = Sí: no se pregunta quién lo indicó
  medXCaja_(it);
}
/** Unidades por caja del catálogo, solo con la concentración ya sabida (escrita, de la foto o única): una sola, se completa (xCat); 2 a 4, quedan como
 *  opciones para Natalia (xOpc) y no se le pregunta al paciente. */
function medXCaja_(it) {
  if (String(it.x_caja || '').trim() || it.xOpc) return;
  const mgN = String(it.mg || '').trim() && !/^(no sabe)$/.test(it.mg) ? (it.mg === 'única' ? 'única' : medConcNorm_(it.mg)) : '';
  if (!mgN) return;
  let fs = medFilas_(it);
  if (mgN !== 'única') fs = fs.filter(function (f) { return medConcNorm_(f.concentracion) === mgN; });
  if (it.forma && it.forma !== 'no sabe') fs = fs.filter(function (f) { return !f.forma || norm_(f.forma) === norm_(it.forma); });
  const xs = fs.map(function (f) { return String(f.x_caja || '').replace(/\D/g, ''); }).filter(function (x) { return Number(x) > 0; })
    .filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(function (a, b) { return Number(a) - Number(b); });
  if (xs.length === 1) { it.x_caja = xs[0]; it.xCat = true; }
  else if (xs.length >= 2 && xs.length <= 4) it.xOpc = xs;
}
/** La IA dijo que se vende en una sola concentración: queda en el catálogo como "IA: sí", para que el equipo lo confirme. */
function medAnotarIA_(it) {
  if (typeof EX_SIN_ESCRIBIR !== 'undefined' && EX_SIN_ESCRIBIR) return; // en un examen no se escribe la hoja
  try { medAnotar_({ marca: medMarca_(it.droga), droga: it.principio || '', concentracion: it.mg, forma: it.forma || '', unica: 'IA: sí', fuente: 'IA', presentacion: it.presentacion || '' }); } catch (e) {}
}

/* ===================== Nombres con errores de tipeo ("Corobal" es Coroval) ===================== */
/**
 * Cuando el nombre que escribió el paciente no coincide con ninguna marca de la hoja:
 *   1) el código busca las marcas que se le parecen (hasta 1, 2 o 3 errores según el largo, y sin contar b/v, s/z/c, ll/y, h muda);
 *   2) Haiku elige entre esas pocas marcas (no ve la hoja entera), con lo que dijo el paciente; si duda, no elige;
 *   3) se completa con las reglas de siempre (medCompletar_).
 * Una sola llamada a Haiku por tanda de remedios, y solo si hay alguno sin coincidencia exacta.
 */
/** Cómo suena: "Corobal" y "Coroval" quedan iguales. */
function medFon_(s) {
  return norm_(s).replace(/[^a-zñ0-9 ]/g, '').replace(/ñ/g, 'n').replace(/ph/g, 'f').replace(/qu/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k')
    .replace(/z/g, 's').replace(/v/g, 'b').replace(/w/g, 'u').replace(/ll/g, 'y').replace(/y(?![aeiou])/g, 'i').replace(/(^|[^c])h/g, '$1').replace(/x/g, 'ks')
    .replace(/([a-z])\1+/g, '$1').trim();
}
/** Errores de tipeo aceptados según el largo: 1 hasta 4 letras, 2 hasta 6, 3 desde 7 (con un tope fijo, "Somit" con 3 errores sería cualquier cosa). */
function medTolerancia_(n) { return n <= 4 ? 1 : n <= 6 ? 2 : 3; }
/** Distancia de edición (letras cambiadas, agregadas o de menos), cortando apenas pasa el máximo. */
function medDist_(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 99;
  let prev = []; for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (cur[j] < min) min = cur[j]; }
    if (min > max) return 99;
    prev = cur;
  }
  return prev[b.length];
}
/** Las marcas de la hoja, agrupadas (una vez por ejecución): nombre, drogas, concentraciones, formas y cómo suenan. */
let MED_MARCAS = null;
function medMarcas_() {
  if (MED_MARCAS) return MED_MARCAS;
  const g = {};
  const sumar = function (base, nombre, generico, f, extra) {
    const m = g[base] = g[base] || { base: base, nombre: nombre, generico: generico, drogas: [], concs: [], formas: [], claves: [] };
    [['drogas', f.droga], ['concs', f.concentracion], ['formas', f.forma]].forEach(function (p) { if (p[1] && m[p[0]].indexOf(p[1]) < 0) m[p[0]].push(p[1]); });
    extra.forEach(function (x) { const k = medFon_(x).replace(/\s+/g, ''); if (k.length >= 3 && m.claves.indexOf(k) < 0) m.claves.push(k); });
  };
  medTabla_().forEach(function (f) {
    const marca = norm_(medMarca_(f.marca));
    if (marca) sumar(marca, medMarca_(f.marca), false, f, String(f.otros_nombres || '').split(/[,;]/).concat([marca]));
    // también por la droga (el paciente escribe "clonazepam", no la marca): una entrada por droga sola, no por combinación
    const d = norm_(f.droga);
    if (d && !/\+/.test(f.droga)) sumar('d:' + d, f.droga, true, f, [d]);
  });
  MED_MARCAS = Object.keys(g).map(function (k) { return g[k]; });
  return MED_MARCAS;
}
/* ===================== La droga leída en la caja, con la grafía del catálogo (1.9.451) ===================== */
/** La lectura de la foto deja lo que dice la caja aunque sea un error de lectura o la forma en inglés ("clorhidrato de donepecilo" por donepezilo,
 *  "atorvastatin ezetimibe" por atorvastatina + ezetimibe). Se compara contra las drogas de la hoja Medicamentos, palabra por palabra y sin las sales
 *  (clorhidrato, maleato, sódica...): cada palabra con 1 error si es corta y 2 si es larga, contando como iguales b/v, s/z/c (medFon_). */
const MED_SALES = /^(clorhidrato|hidrocloruro|maleato|besilato|succinato|tartrato|bromhidrato|mesilato|fumarato|acetato|sodica|sodico|potasica|potasico|calcica|calcico|magnesica|magnesico|monohidrato|dihidrato|trihidrato|hemihidrato|de|y|con|mas)$/;
let MED_DROGAS = null;
function medDrogaPalabras_(s) { return norm_(String(s || '').replace(/[+\/,]/g, ' ')).split(/\s+/).filter(function (w) { return !MED_SALES.test(w); }).map(medFon_).filter(function (w) { return w.length >= 3 && !/^\d/.test(w); }).sort(); }
/** La droga del catálogo que corresponde a lo que dice la caja: { droga, exacta } , '' si no hay ninguna, o null si no hay catálogo para comparar. */
function medDrogaCatalogo_(gen) {
  if (!MED_DROGAS) {
    const vistas = {}; MED_DROGAS = [];
    try { medTabla_().forEach(function (f) { const d = String(f.droga || '').trim(), k = norm_(d); if (!d || vistas[k]) return; vistas[k] = 1; MED_DROGAS.push({ droga: d.toLowerCase(), w: medDrogaPalabras_(d) }); }); } catch (e) {}
  }
  if (!MED_DROGAS.length) return null;
  const q = medDrogaPalabras_(gen);
  if (!q.length) return '';
  let mejor = null;
  MED_DROGAS.forEach(function (m) {
    if (m.w.length !== q.length) return;
    let tot = 0; const libres = m.w.slice();
    for (let i = 0; i < q.length; i++) {
      const tol = q[i].length <= 6 ? 1 : 2; let bi = -1, bd = 99;
      libres.forEach(function (w, j) { const dd = medDist_(q[i], w, tol); if (dd < bd) { bd = dd; bi = j; } });
      if (bi < 0 || bd > tol) return;
      tot += bd; libres.splice(bi, 1);
    }
    if (!mejor || tot < mejor.d || (tot === mejor.d && m.droga.length < mejor.droga.length)) mejor = { droga: m.droga, d: tot };
  });
  return mejor ? { droga: mejor.droga, exacta: mejor.d === 0 && norm_(mejor.droga) === norm_(gen) } : '';
}
/** Las marcas que se parecen a lo que escribió (las 6 más parecidas). */
function medParecidas_(it) {
  const q = medFon_(medMarca_(it.droga)).split(' ').filter(function (w) { return w.length >= 3 && !/^\d/.test(w); });
  if (!q.length) return [];
  const qFull = q.join(''), out = [];
  medMarcas_().forEach(function (m) {
    let d = 99;
    m.claves.forEach(function (k) {
      const tolF = medTolerancia_(Math.min(qFull.length, k.length)), tol0 = medTolerancia_(Math.min(q[0].length, k.length));
      if (medDist_(qFull, k, tolF) <= tolF) d = Math.min(d, medDist_(qFull, k, tolF)); // la marca entera
      if (q.length > 1 && medDist_(q[0], k, tol0) <= tol0) d = Math.min(d, medDist_(q[0], k, tol0) + 1); // solo la primera palabra ("Coroval forte")
    });
    if (d < 99) out.push({ m: m, d: d });
  });
  return out.sort(function (a, b) { return a.d - b.d || a.m.nombre.length - b.m.nombre.length; }).slice(0, 6).map(function (x) { return x.m; });
}
/**
 * Para los remedios que no coinciden con ninguna marca de la hoja: busca parecidas y Haiku elige (una llamada para todos).
 * Deja en el remedio _medBase (la marca elegida), el nombre corregido y, si el paciente la dijo, la concentración.
 */
function medResolver_(c, items) {
  const pend = (items || []).filter(function (it) { return it && it.droga && !it._medRes && !it._medBase && !medFilas_(it).length; });
  pend.forEach(function (it) { it._medRes = 1; });
  if (!pend.length || /^no/i.test(prop_('MED_PARECIDOS'))) return;
  const casos = [];
  pend.forEach(function (it) { const cs = medParecidas_(it); if (cs.length) casos.push({ it: it, cs: cs }); });
  if (!casos.length) return;
  const txt = casos.map(function (x, i) {
    return (i + 1) + '. El paciente escribió: "' + [x.it.droga, x.it.mg, x.it.forma].filter(String).join(' ') + '"\n' + x.cs.map(function (m, j) {
      return '   ' + String.fromCharCode(97 + j) + ') ' + m.nombre + (m.generico ? ' (genérico)' : '') + ' — ' + m.drogas.slice(0, 2).join(' / ') + (m.concs.length ? ' — ' + m.concs.slice(0, 8).join(', ') : '') + (m.formas.length ? ' — ' + m.formas.slice(0, 3).join(', ') : '');
    }).join('\n');
  }).join('\n\n');
  const herr = { name: 'eleccion', description: 'Qué remedio de la lista es cada uno.', input_schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: {
    n: { type: 'number' }, opcion: { type: 'string', description: 'La letra de la opción, o vacío si ninguna o si dudás' }, concentracion: { type: 'string', description: 'Solo si el paciente la escribió: una de las de esa opción, igual que en la lista. Si no la dijo, vacío' } } } } }, required: ['items'] } };
  const sis = 'Sos farmacéutico en Argentina. Un paciente de PAMI escribió nombres de remedios, a veces con errores de tipeo. Para cada uno te paso las marcas parecidas que hay en el listado. ' +
    'Elegí la opción que es el mismo remedio que escribió, aunque tenga errores ("Corobal" es Coroval, "Sintron" es Sintrom). Si ninguna es, o dudás entre dos, dejá opcion vacía: es mejor preguntarle al paciente que elegir mal. ' +
    'No elijas por la droga ni por lo que suele tomar la gente: solo por el nombre que escribió.';
  let r = null;
  try { r = iaLlamar_(c.wa_id, IA_MODELOS.haiku, sis, [herr], [{ role: 'user', content: txt }], 'receta_catalogo'); } catch (e) { console.error('medResolver: ' + e); }
  ((r && r.items) || []).forEach(function (x) {
    const caso = casos[(Number(x.n) || 0) - 1], k = String(x.opcion || '').trim().toLowerCase().charCodeAt(0) - 97;
    if (!caso || !(k >= 0 && k < caso.cs.length)) return;
    const m = caso.cs[k], it = caso.it, antes = it.droga;
    it._medBase = m.base;
    const nom = m.generico ? m.nombre.charAt(0).toUpperCase() + m.nombre.slice(1) : m.nombre; // "Clonasepan" queda "Clonazepam"
    it.droga = nom + (/\(/.test(antes) ? ' ' + antes.match(/\([^)]*\)\s*$/)[0] : '');
    delete it.sugerido; // ya se sabe cuál es: no se le pregunta "¿Es ...?"
    const cc = String(x.concentracion || '').trim();
    if (cc && !String(it.mg || '').trim() && m.concs.indexOf(cc) >= 0) it.mg = cc;
    if (norm_(antes) !== norm_(it.droga)) logError_(c.wa_id, 'receta_nombre_corregido', antes, 'Escribió "' + antes + '": se tomó ' + it.droga + ' de la hoja Medicamentos.');
  });
}
