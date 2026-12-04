/**
 * Importa las fichas clínicas del formulario viejo a la hoja Fichas, con los campos del bot.
 *
 * 1. Copiá la pestaña de respuestas del formulario a esta planilla y llamala "Fichas_form"
 *    (o pegá el TSV en una hoja con ese nombre, con los encabezados en la fila 1).
 * 2. Para probar, ejecutá importarFichasPrueba() (solo las primeras 20). Después importarFichas() para todas.
 *    Las dos reescriben la hoja Fichas entera; Fichas_form no se toca.
 * 3. En Fichas_form quedan marcadas las filas: rojo = fue a la hoja Revisar, amarillo = entró con algo para mirar (el motivo está en la nota de la primera celda).
 *    En Fichas, la columna "faltan" es lo que el bot le va a pedir al paciente.
 *
 * Se puede volver a ejecutar cuando lleguen más respuestas: lo que el bot completó en Fichas se conserva (mismo afiliado),
 * y las fichas que no vienen del formulario (las que armó el bot por chat), la columna telefonos y cualquier otra columna de Fichas quedan como estaban.
 */

const IMP_ORIGEN = 'Fichas_form';

/** Encabezado normalizado del formulario -> campo del bot. Si un campo aparece en varias columnas (el form tiene algunas repetidas), gana la primera con dato. */
const IMP_MAPA = [
  [/^nombre y apellido$|^apellido y nombre/, 'nombre_apellido'],
  [/marca temporal/, 'fecha_ficha'],
  [/^omnia/, 'omnia'],
  [/cuanto pesa/, 'peso'],
  [/cuanto mide/, 'altura'],
  [/pami.*beneficio|afiliado/, 'nro_afiliado'],
  [/^dni/, 'dni'],
  [/fecha de nacimiento/, 'fecha_nacimiento'],
  [/^edad/, 'edad'],
  [/^sexo/, 'sexo'],
  [/^patologicos/, 'patologicos'],
  [/^quirurgicos/, 'quirurgicos'],
  [/medicamento.*dosis/, 'medicacion'],
  [/internaciones previas/, 'internaciones'],
  [/^alergias/, 'alergias'],
  [/estado civil/, 'estado_civil'],
  [/escolaridad/, 'escolaridad'],
  [/direccion donde vive/, 'direccion'],
  [/^telefono$/, 'telefono'],
  [/otra cobertura/, 'otra_cobertura'],
  [/referente familiar/, 'referente'],
  [/telefono del referente/, 'referente_tel'],
  [/mail de familiar/, 'referente_mail'],
  [/antecedentes familiares cardiovascular/, 'fam_cardiovascular'],
  [/antecedentes familiares diabetes/, 'fam_diabetes'],
  [/antecedentes familiares cancer/, 'fam_cancer'],
  [/antecedentes familiares.*demencia/, 'fam_demencia'],
  [/vacunacion antigripal/, 'vac_antigripal'],
  [/vacunacion neumococo/, 'vac_neumococo'],
  [/vacunacion covid/, 'vac_covid'],
  [/vacunacion herpes/, 'vac_herpes'],
  [/vacunacion doble adulto/, 'vac_doble_adulto'],
  [/^tabaquismo/, 'tabaquismo'],
  [/^alcohol/, 'alcohol'],
  [/actividad fisica/, 'actividad_fisica'],
  [/alimentacion verdura/, 'alim_verdura'],
  [/alimentacion fruta/, 'alim_fruta'],
  [/alimentacion carne roja/, 'alim_carne_roja'],
  [/alimentacion pescado/, 'alim_pescado'],
  [/alimentacion legumbres/, 'alim_legumbres'],
  [/alimentacion semillas/, 'alim_semillas'],
  [/alimentacion aceites/, 'alim_aceites_saludables'],
  [/alimentacion sal$/, 'alim_sal'],
  [/puede hacerlo solo manejo dinero/, 'puede_dinero'],
  [/puede hacerlo solo uso telefono/, 'puede_telefono_uso'],
  [/puede hacerlo solo compras/, 'puede_compras'],
  [/puede hacerlo solo medicacion/, 'puede_medicacion_sola'],
  [/puede hacerlo solo transporte/, 'puede_transporte'],
  [/puede hacerlo solo cocina/, 'puede_cocina'],
  [/caidas se cayo/, 'caida_ultimo_anio'],
  [/caidas usa baston/, 'baston_andador'],
  [/caidas presenta mareos/, 'mareos'],
  [/caidas tiene alteraciones visuales/, 'alteraciones_visuales'],
  [/esfera social vive solo/, '_conv_solo'],
  [/esfera social con familia/, '_conv_familia'],
  [/esfera social con cuidador/, '_conv_cuidador'],
  [/esfera social en institucion/, '_conv_institucion'],
  [/actividades sociales/, 'actividades_sociales'],
  [/observaciones/, 'observaciones_form'],
  [/mail de contacto/, 'mail'],
  [/usa panales/, '_usa_panales'],
  [/tipo y tamano de panal/, '_tipo_panal'],
  [/internacion domiciliaria/, 'internacion_domiciliaria'],
  [/tipo de domicilio/, 'tipo_domicilio']
];

/** Prueba: importa solo las primeras 20 respuestas, para revisar cómo quedan antes de pasar todas. */
function importarFichasPrueba() { return importarFichas(20); }

function importarFichas(limite) {
  const ss = ss_();
  const src = ss.getSheetByName(IMP_ORIGEN);
  if (!src || src.getLastRow() < 2) throw new Error('Falta la hoja ' + IMP_ORIGEN + ' con las respuestas del formulario.');
  let vals = src.getDataRange().getValues();
  if (typeof limite === 'number' && limite > 0) vals = vals.slice(0, limite + 1);
  const hd = vals[0].map(function (h) { return norm_(String(h).replace(/[\[\]?¿:☐]/g, ' ')); });
  const col = hd.map(function (h) { for (let i = 0; i < IMP_MAPA.length; i++) if (IMP_MAPA[i][0].test(h)) return IMP_MAPA[i][1]; return ''; });
  const sinMapa = vals[0].filter(function (h, i) { return String(h).trim() && !col[i] && !/facil le resulto|pudo completar/.test(hd[i]); });

  const PAD = padron_(); // se lee una sola vez (antes se consultaba por cada fila y tardaba minutos)
  const cat = catalogo_();
  const camposFicha = (cat[FICHA_T] || { campos: [] }).campos;
  const obligatorios = camposFicha.filter(function (f) { return f.obl; }).map(function (f) { return f.campo; });

  // 1) Cada respuesta a un objeto con los campos del bot, normalizado
  const fichas = [], aRevisar = [];
  for (let r = 1; r < vals.length; r++) {
    const o = {}, rev = [];
    vals[r].forEach(function (v, i) {
      const k = col[i];
      if (!k) return;
      let s = v instanceof Date ? Utilities.formatDate(v, TZ, k === 'fecha_ficha' ? 'yyyy-MM-dd HH:mm' : 'dd/MM/yyyy')
        : String(v).split(/\s*\n\s*/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join(' / '); // la medicación viene en varias líneas
      if (k === 'fecha_ficha' && !(v instanceof Date)) { // "7/7/2026 16:29:21" (día/mes) -> ordenable
        const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
        if (m) s = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) + ' ' + ('0' + (m[4] || '0')).slice(-2) + ':' + (m[5] || '00');
      }
      if (s && !o[k]) o[k] = s;
    });
    if (!Object.keys(o).length) continue;
    impNormalizar_(o, rev, PAD);
    if (!o._mal && !o.nombre_apellido) o._mal = 'sin nombre';
    if (o._mal) { aRevisar.push([o._mal, r + 1].concat(vals[r])); continue; } // no se puede vincular: va a la hoja Revisar con la fila original
    o._rev = rev;
    o._fila = r + 1;
    fichas.push(o);
  }

  // 2) Varias respuestas del mismo afiliado: queda la más nueva, completada con lo que tenían las anteriores
  const porAfil = {}, salida = [];
  fichas.sort(function (a, b) { return String(b.fecha_ficha || '').localeCompare(String(a.fecha_ficha || '')); });
  fichas.forEach(function (o) {
    const k = /^\d{12}$/.test(o.nro_afiliado || '') ? o.nro_afiliado + '/' + (o.par || '') : '';
    if (k && porAfil[k]) {
      const base = porAfil[k];
      Object.keys(o).forEach(function (c) { if (c.charAt(0) !== '_' && !base[c] && o[c]) base[c] = o[c]; });
      base._dup = (base._dup || 1) + 1;
      return;
    }
    if (k) porAfil[k] = o;
    salida.push(o);
  });

  // 3) Lo que el bot ya completó en la hoja Fichas (por afiliado) no se pierde al reimportar
  const prevH = impFichasPrevias_(ss), previas = prevH.porAfil, usadas = {};

  const extras = ['mail', 'edad', 'omnia', 'observaciones_form', 'telefonos'];
  const headers = ['nro_afiliado', 'par', 'nombre_apellido', 'dni', 'fecha_nacimiento', 'fecha_ficha', 'faltan', 'revisar', 'cobertura', 'info']
    .concat(camposFicha.map(function (f) { return f.campo; })).concat(extras)
    .concat(prevH.headers) // ninguna columna que ya tenía la hoja Fichas se pierde
    .filter(function (h, i, a) { return h && a.indexOf(h) === i; });
  const filas = salida.map(function (o) {
    const kP = (o.nro_afiliado || '') + '/' + (o.par || '');
    const prev = previas[kP];
    if (prev) usadas[kP] = true;
    if (prev) Object.keys(prev).forEach(function (c) { if (!o[c] && prev[c] && c !== 'faltan' && c !== 'revisar') o[c] = prev[c]; });
    const rev = o._rev.slice();
    o.info = o._dup ? o._dup + ' respuestas del mismo afiliado unidas (quedó la más nueva)' : '';
    o.faltan = obligatorios.filter(function (c) { return !String(o[c] || '').trim(); }).join(', ');
    o.revisar = rev.join(' | ');
    return headers.map(function (h) { return o[h] || ''; });
  });
  // Las fichas que armó el bot por chat (o que se cargaron a mano) y no están en el formulario quedan como estaban
  let deLaHoja = 0;
  prevH.filas.forEach(function (o) {
    const kP = (o.nro_afiliado || '') + '/' + (o.par || '');
    if (o.nro_afiliado && usadas[kP]) return;
    filas.push(headers.map(function (h) { return o[h] || ''; })); deLaHoja++;
  });
  const iFF = headers.indexOf('fecha_ficha'); // de la más vieja a la más nueva (las que arma el bot se agregan abajo); sin fecha, al final
  filas.sort(function (a, b) { return impClaveFecha_(a[iFF]).localeCompare(impClaveFecha_(b[iFF])); });

  let dst = ss.getSheetByName('Fichas');
  if (!dst) dst = ss.insertSheet('Fichas');
  dst.clear();
  dst.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  dst.getRange(1, 1, Math.max(filas.length + 1, 2), 4).setNumberFormat('@');
  if (filas.length) dst.getRange(2, 1, filas.length, headers.length).setValues(filas);
  dst.setFrozenRows(1);
  try { CacheService.getScriptCache().remove('fichas2'); } catch (e) {}

  // Hoja Revisar: las respuestas que no se pudieron pasar, tal como vinieron. Se reescribe en cada importación.
  let rv = ss.getSheetByName('Revisar');
  if (!rv) rv = ss.insertSheet('Revisar');
  rv.clear();
  const hRv = ['motivo', 'fila en ' + IMP_ORIGEN].concat(vals[0]);
  rv.getRange(1, 1, 1, hRv.length).setValues([hRv]).setFontWeight('bold');
  if (aRevisar.length) { rv.getRange(2, 1, aRevisar.length, hRv.length).setNumberFormat('@'); rv.getRange(2, 1, aRevisar.length, hRv.length).setValues(aRevisar.map(function (x) { while (x.length < hRv.length) x.push(''); return x.slice(0, hRv.length); })); }
  rv.setFrozenRows(1);

  // Marcas en Fichas_form, para ir corrigiendo a mano: rojo = fue a Revisar (no se pudo vincular), amarillo = entró pero con algo para mirar.
  // El motivo queda como nota en la primera celda de la fila. Cada importación borra las marcas anteriores.
  try {
    const nF = src.getLastRow() - 1, nC = src.getLastColumn();
    if (nF > 0) {
      const fondo = [], notas = [];
      for (let i = 0; i < nF; i++) { fondo.push(new Array(nC).fill(null)); notas.push(['']); }
      const pintar = function (fila, color, nota) { const i = fila - 2; if (i < 0 || i >= nF) return; fondo[i] = new Array(nC).fill(color); notas[i] = [nota]; };
      salida.forEach(function (o) { const nota = o._rev.filter(Boolean).join('\n'); if (nota) pintar(o._fila, '#fff2cc', nota); }); // amarillo solo si hay algo para corregir
      aRevisar.forEach(function (x) { pintar(x[1], '#f4cccc', 'A la hoja Revisar: ' + x[0]); });
      src.getRange(2, 1, nF, nC).setBackgrounds(fondo);
      src.getRange(2, 1, nF, 1).setNotes(notas);
    }
  } catch (e) { console.error('Marcas en ' + IMP_ORIGEN + ': ' + e); }

  // Cuántas filas hay por cada motivo (sin datos de pacientes), para saber qué corregir primero
  const cuenta = {};
  const tipo = function (t) { return String(t).replace(/\s*[:(].*$/, '').replace(/^\d+ respuestas.*/, 'respuestas repetidas del mismo afiliado').trim(); };
  salida.forEach(function (o) { o._rev.map(tipo).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).forEach(function (x) { cuenta['amarillo: ' + x] = (cuenta['amarillo: ' + x] || 0) + 1; }); if (o._dup) cuenta['info: respuestas repetidas unidas'] = (cuenta['info: respuestas repetidas unidas'] || 0) + 1; if (o.cobertura === 'extra cápita') cuenta['info: extra cápita (no figura en el padrón)'] = (cuenta['info: extra cápita (no figura en el padrón)'] || 0) + 1; });
  aRevisar.forEach(function (x) { cuenta['rojo: ' + x[0]] = (cuenta['rojo: ' + x[0]] || 0) + 1; });
  const resumen = Object.keys(cuenta).sort(function (a, b) { return cuenta[b] - cuenta[a]; }).map(function (k) { return '- ' + k + ': ' + cuenta[k]; }).join('\n');
  let padronFilas = 0;
  try { padronFilas = Object.keys(PAD || {}).length; } catch (e) {}

  const conRev = filas.filter(function (f) { return f[7]; }).length, completas = filas.filter(function (f) { return !f[6]; }).length;
  const msg = (typeof limite === 'number' && limite > 0 ? 'PRUEBA con las primeras ' + limite + '. ' : '') + 'Fichas importadas: ' + (filas.length - deLaHoja) + ' (de ' + (vals.length - 1) + ' respuestas). Fichas que ya estaban en la hoja y no vienen del formulario (quedaron igual): ' + deLaHoja + '. Completas: ' + completas + '. Con algún dato raro (columna revisar): ' + conRev + '. A la hoja Revisar: ' + aRevisar.length + '.' +
    (sinMapa.length ? ' Columnas sin usar: ' + sinMapa.join(' / ') : '');
  const detalle = msg + '\nAfiliados en el padrón: ' + padronFilas + (padronFilas ? '' : ' (¡la hoja Padron está vacía o no se pudo leer!)') + '\nMOTIVOS:\n' + (resumen || '- ninguno');
  console.log(detalle);
  try { SpreadsheetApp.getUi().alert('Importar fichas', detalle, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) {} // desde el editor no hay ventana: el detalle queda en el registro de ejecución
  try { SpreadsheetApp.getActive().toast(msg, 'Importar fichas', 15); } catch (e) {}
  return detalle;
}

/** Deja cada valor en el formato del bot (las mismas opciones de la hoja Trámites). Lo que no entiende lo deja como vino y lo anota en "revisar". */
function impNormalizar_(o, rev, PAD) {
  const n = function (v) { return norm_(v); };
  ['peso', 'altura'].forEach(function (k) { // "67k 500" -> "67,5 kg"; la altura "1.6" que la planilla convirtió en fecha -> "1,60 m"; "No sé" queda vacío y lo pregunta el bot
    if (!o[k]) return;
    const x = medidaParse_(k, o[k]);
    if (x.nota) rev.push(x.nota);
    o[k] = x.v;
  });
  const pon = function (k, fn) {
    if (!o[k]) return;
    const orig = String(o[k]).trim(), x = fn(n(orig));
    if (!x) { rev.push(k + ': "' + orig.slice(0, 40) + '"'); return; }
    // "Habitual" -> "Frecuente"; "Hace 20 años no fumo" -> "Ex fumador (Hace 20 años no fumo)": el detalle no se pierde
    o[k] = orig.length <= 15 || n(orig).indexOf(n(x)) === 0 || x.indexOf(orig) >= 0 ? x : x + ' (' + orig + ')';
  };
  // Afiliado: 12 dígitos + parentesco (2). "15-00000000-01/00", "150000000001 00", etc.
  if (o.nro_afiliado) {
    o.nro_afiliado_orig = o.nro_afiliado;
    const a = normAfiliado_(o.nro_afiliado, PAD || {}); // mismas reglas que el bot
    if (a.ok) { o.nro_afiliado = a.afiliado; if (a.par) o.par = a.par; o.cobertura = a.padron ? 'cápita' : 'extra cápita'; } // no figurar en el padrón no es un error: es extra cápita
    else o._mal = a.arriba ? 'puso el número de arriba de la credencial, no el de afiliado' : a.dudoso ? 'afiliado dudoso (no se sabe dónde termina el número) y no figura en el padrón' : 'afiliado con formato desconocido';
  } else o._mal = 'sin número de afiliado';
  if (o.dni) o.dni = String(o.dni).replace(/\D/g, '') || o.dni;
  // Afiliado mal puesto (el número de arriba, dudoso, raro o vacío): se busca por DNI en el padrón. Si aparece y el nombre o la fecha de nacimiento coinciden, se toma de ahí
  if (o._mal && /afiliado/.test(o._mal) && /^\d{6,9}$/.test(String(o.dni || ''))) {
    const p = impPorDni_(PAD, o);
    if (p.ok) {
      rev.push('afiliado tomado del padrón por DNI (había puesto: "' + String(o.nro_afiliado_orig || '(nada)').slice(0, 30) + '")');
      o.nro_afiliado = p.afil; o.par = p.par; o.cobertura = 'cápita'; delete o._mal;
    } else if (p.motivo) o._mal += ' (' + p.motivo + ')';
  }
  // Fecha de nacimiento: si el afiliado está en el padrón, manda la del padrón. Si no, la del formulario ya limpia ("O5/08/1965", "28 - 02 - '56"...).
  const fRaw = String(o.fecha_nacimiento || '').trim(), fForm = fechaNorm_(fRaw);
  let fPad = '';
  try {
    const lista = /^\d{12}$/.test(o.nro_afiliado || '') ? ((PAD || {})[o.nro_afiliado] || []) : [];
    const f = lista.filter(function (x) { return o.par && x.par === o.par; })[0] || (lista.length === 1 ? lista[0] : null);
    fPad = f && f.nac ? f.nac : '';
  } catch (e) {}
  if (fPad) {
    o.fecha_nacimiento = fPad;
  } else if (fForm) {
    o.fecha_nacimiento = fForm;
    const edad = new Date().getFullYear() - Number(fForm.slice(-4));
    if (edad < 18 || edad > 110) rev.push('fecha de nacimiento rara: ' + fForm + ' (' + edad + ' años)');
  } else {
    o.fecha_nacimiento = '';
    if (fRaw) rev.push('fecha de nacimiento ilegible: "' + fRaw + '"');
  }
  if (o.nombre_apellido) o.nombre_apellido = String(o.nombre_apellido).toLowerCase().replace(/(^|\s)\S/g, function (m) { return m.toUpperCase(); });

  const siNo = function (v) { return /^(si|sí|s|x|yes|true)\b/.test(v) ? 'Si' : /^no\b(?! (se|lo se|recuerd|sabe))/.test(v) ? 'No' : /no (lo )?(se|sabe|recuerd)|desconoc|no sabe/.test(v) ? 'No recuerdo' : ''; };
  ['fam_diabetes', 'fam_cancer', 'fam_demencia', 'vac_neumococo', 'vac_covid', 'vac_herpes', 'vac_doble_adulto', 'fam_cardiovascular', 'vac_antigripal'].forEach(function (k) { pon(k, siNo); });
  ['puede_dinero', 'puede_telefono_uso', 'puede_compras', 'puede_medicacion_sola', 'puede_transporte', 'puede_cocina', 'caida_ultimo_anio', 'baston_andador', 'mareos', 'alteraciones_visuales', 'internacion_domiciliaria'].forEach(function (k) { pon(k, function (v) { const x = siNo(v); return x === 'No recuerdo' ? '' : x; }); });
  // Alimentación: estaba a lo ancho (una columna por alimento); queda un campo por alimento con las opciones del bot
  ['alim_verdura', 'alim_fruta', 'alim_carne_roja', 'alim_pescado', 'alim_legumbres', 'alim_semillas', 'alim_aceites_saludables', 'alim_sal'].forEach(function (k) {
    pon(k, function (v) { return /diari|todos los dias/.test(v) ? 'DIARIO' : /3|mas veces|varias/.test(v) ? '3 O MÁS VECES' : /1|una vez|semana/.test(v) ? '1 VEZ POR SEMANA' : /nunca|^no\b/.test(v) ? 'NUNCA' : ''; });
  });
  pon('otra_cobertura', function (v) { return /^(pami|no|ninguna|solo pami|nada)$/.test(v) ? 'No' : 'Si: ' + o.otra_cobertura; });
  pon('sexo', function (v) { return /^f|mujer|^.emenin/.test(v) ? 'Femenino' : /^m|hombre|varon|^.asculin/.test(v) ? 'Masculino' : /otro/.test(v) ? 'Otro' : ''; });
  pon('escolaridad', function (v) { return /univers|posgrado|postgrado|maestr|doctor|licenciad|abogad|ingenier|contador|medic/.test(v) ? 'Universitario' : /terciar|profesor|tecnic|magisterio|maestra|enfermer|pedicur|instructor|arbitro/.test(v) ? 'Terciario' : /secundar|bachiller|perito/.test(v) ? 'Secundario' : /primar/.test(v) ? 'Primario' : /sin escolar|no (me )?escolari|ningun|analfabet/.test(v) ? 'Sin escolaridad' : ''; });
  pon('tabaquismo', function (v) { return /\bex\b|exfumador|dej[eo]|hasta|fume|fumaba|hace (mucho|\d+)|de los \d+|adolesc|adolec|juventud|\d+\s*a(nos)?\b|antes/.test(v) ? 'Ex fumador' : /nunca|^no\b|ningun|jamas/.test(v) ? 'Nunca' : /^si\b|fum|cigarr|por dia|x dia|social|ocasional|esporadic/.test(v) ? 'Fumador' : ''; });
  pon('alcohol', function (v) { return /^no\b|nunca|sin tomar|\bex\b|ex consumidor|dej[eo]|no tomo|abstem/.test(v) ? 'No' : /ocasion|a veces|vez en cuando|social|poco|fin(es)? de semana|eventual|esporad/.test(v) ? 'Ocasional' : /frecuen|habitual|diari|todos|comidas|almuerzo|cena|alcoholism|^si\b/.test(v) ? 'Frecuente' : ''; });
  pon('actividad_fisica', function (v) { return /sedentar|^no\b|ninguna|nada|postrad|en cama/.test(v) ? 'Sedentario' : /intens/.test(v) ? 'Intensa' : /moderad|tenis|bici|gimnas|natacion|nado|corr|futbol|deporte|paddle|padel|baile|danza|\d+ veces por semana/.test(v) ? 'Moderada' : /leve|camin|poca|kinesio|hidroterap|rehabilit|rutina|yoga|pilates|estiramient|tai chi/.test(v) ? 'Leve' : ''; });
  pon('medicacion', function (v) { return /^(no|ninguno|ninguna|nada)\b/.test(v) ? 'No tomo' : 'Toma: ' + o.medicacion; });
  // Con quién vive: el form lo tenía en cuatro columnas
  const marcado = function (k) { return o[k] && /^(si|x|s)\b|true|^1$/.test(n(o[k])); };
  const conv = marcado('_conv_institucion') ? 'En institución' : marcado('_conv_cuidador') ? 'Con cuidador' : marcado('_conv_familia') ? 'Con familia' : marcado('_conv_solo') ? 'Solo/a' : '';
  if (conv) o.convivencia = conv;
  if (o._usa_panales) o.usa_panales = /^si|^s\b/.test(n(o._usa_panales)) ? 'Si' + (o._tipo_panal ? ': ' + o._tipo_panal : '') : 'No';
  pon('tipo_domicilio', function (v) { return /residencia|geriatr|institu/.test(v) ? 'En residencia de adultos PAMI' : /cuidad|otra persona|familia/.test(v) ? 'En domicilio al cuidado de otra persona' : /solo|sola/.test(v) ? 'En domicilio vive solo' : 'Otro'; });
  Object.keys(o).forEach(function (k) { if (k.charAt(0) === '_' && k !== '_rev' && k !== '_mal') delete o[k]; });
  delete o.nro_afiliado_orig;
}

/** Lo que ya había en la hoja Fichas (para no perder lo que completó el bot): { 'afiliado/par': {campo: valor} }. */
/** Fecha de la ficha para ordenar: "2026-07-07 16:29", "7/7/2026 16:29:21" o una fecha de la planilla -> "2026-07-07 16:29". Sin fecha: "9999" (va al final). */
function impClaveFecha_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm');
  const t = String(v || '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3] + ' ' + ('0' + (m[4] || '0')).slice(-2) + ':' + (m[5] || '00');
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) + ' ' + ('0' + (m[4] || '0')).slice(-2) + ':' + (m[5] || '00');
  return '9999';
}

/** Ordena la hoja Fichas como está, de la ficha más vieja a la más nueva (columna fecha_ficha), sin volver a importar. */
function ordenarFichas() {
  const sh = ss_().getSheetByName('Fichas');
  if (!sh || sh.getLastRow() < 3) { Logger.log('No hay fichas para ordenar.'); return; }
  const lock = LockService.getScriptLock(); lock.waitLock(30000); // que el bot no escriba una ficha mientras se reordena
  try {
    const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
    const iFF = hd.indexOf('fecha_ficha');
    if (iFF < 0) { Logger.log('Falta la columna fecha_ficha en Fichas.'); return; }
    const rg = sh.getRange(2, 1, sh.getLastRow() - 1, hd.length), v = rg.getValues();
    v.sort(function (a, b) { return impClaveFecha_(a[iFF]).localeCompare(impClaveFecha_(b[iFF])); });
    rg.setValues(v);
    try { CacheService.getScriptCache().remove('fichas2'); } catch (e) {}
    Logger.log('Listo: ' + v.length + ' fichas ordenadas de la más vieja a la más nueva.');
  } finally { lock.releaseLock(); }
}

/** Busca en el padrón por DNI. Devuelve { ok, afil, par } si hay una sola persona con ese DNI cuyo nombre (algún apellido o nombre) o fecha de nacimiento coincide con la ficha;
 *  si no, { ok: false, motivo } para que quede escrito en la hoja Revisar. */
var IMP_DNI_ = null;
function impPorDni_(PAD, o) {
  if (!PAD) return { ok: false, motivo: '' };
  if (!IMP_DNI_ || IMP_DNI_.src !== PAD) { // índice DNI -> personas, se arma una sola vez por importación
    const idx = {};
    Object.keys(PAD).forEach(function (afil) { (PAD[afil] || []).forEach(function (x) { if (x.dni) (idx[x.dni] = idx[x.dni] || []).push({ afil: afil, par: x.par, nombre: x.nombre, nac: x.nac }); }); });
    IMP_DNI_ = { src: PAD, idx: idx };
  }
  const dni = String(o.dni).replace(/^0+/, '');
  const cands = IMP_DNI_.idx[dni] || [];
  if (!cands.length) return { ok: false, motivo: 'el DNI tampoco figura en el padrón' };
  const tok = function (t) { return norm_(t).split(' ').filter(function (w) { return w.length >= 3; }); };
  const mios = tok(o.nombre_apellido || ''), nac = fechaNorm_(String(o.fecha_nacimiento || ''));
  const buenos = cands.filter(function (c) { const suyos = tok(c.nombre); return mios.some(function (w) { return suyos.indexOf(w) >= 0; }) || (nac && c.nac && nac === c.nac); });
  if (buenos.length === 1) return { ok: true, afil: buenos[0].afil, par: buenos[0].par };
  if (!buenos.length) return { ok: false, motivo: 'el DNI está en el padrón con otro nombre y otra fecha de nacimiento' };
  return { ok: false, motivo: 'el DNI aparece más de una vez en el padrón' };
}

/** La hoja Fichas como está ahora: { porAfil: fila por afiliado/par, filas: todas, headers: sus columnas }. */
function impFichasPrevias_(ss) {
  const out = { porAfil: {}, filas: [], headers: [] };
  const sh = ss.getSheetByName('Fichas');
  if (!sh || sh.getLastRow() < 2) return out;
  const v = sh.getDataRange().getDisplayValues(), hd = v[0].map(function (h) { return String(h).trim(); }); // como se ven: las fechas no se convierten
  out.headers = hd.filter(String);
  const ia = hd.indexOf('nro_afiliado'), ip = hd.indexOf('par');
  for (let r = 1; r < v.length; r++) {
    const o = {};
    hd.forEach(function (h, i) { if (h && String(v[r][i]).trim()) o[h] = String(v[r][i]).trim(); });
    if (!Object.keys(o).length) continue;
    out.filas.push(o);
    if (ia >= 0 && o.nro_afiliado) out.porAfil[o.nro_afiliado + '/' + (o.par || '')] = o;
  }
  return out;
}

/** Corrige peso y altura de toda la hoja Fichas al formato "67,5 kg" / "1,63 m". Lo dudoso queda anotado en la columna revisar;
 *  lo que no se entiende o "no sé" queda vacío (y en faltan), así el bot se lo pregunta al paciente.
 *  corregirAlturaYPesoPrueba() solo muestra en el registro lo que cambiaría, sin tocar la hoja. */
function corregirAlturaYPesoPrueba() { return corregirAlturaYPeso(true); }
function corregirAlturaYPeso(soloMirar) {
  const sh = ss_().getSheetByName('Fichas');
  if (!sh || sh.getLastRow() < 2) { Logger.log('No hay hoja Fichas con datos.'); return; }
  const rg = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()), v = rg.getValues(), hd = v[0].map(function (h) { return String(h).trim(); });
  const iP = hd.indexOf('peso'), iA = hd.indexOf('altura'), iR = hd.indexOf('revisar'), iF = hd.indexOf('faltan');
  if (iP < 0 || iA < 0) { Logger.log('No encuentro las columnas peso y altura en Fichas.'); return; }
  const cuenta = { cambiados: 0, vaciados: 0, aRevisar: 0 }, ej = [];
  for (let r = 1; r < v.length; r++) {
    [['peso', iP], ['altura', iA]].forEach(function (pc) {
      const campo = pc[0], i = pc[1], orig = v[r][i];
      const origTxt = orig instanceof Date ? Utilities.formatDate(orig, TZ, 'dd/MM/yyyy') : String(orig).trim();
      if (!origTxt) return;
      const x = medidaParse_(campo, orig);
      if (x.v === origTxt && !x.nota) return;
      if (x.v !== origTxt) { if (x.v) cuenta.cambiados++; else cuenta.vaciados++; if (ej.length < 60) ej.push('fila ' + (r + 1) + ' ' + campo + ': "' + origTxt + '" -> "' + (x.v || '(vacío, lo pregunta el bot)') + '"'); }
      v[r][i] = x.v;
      if (x.nota && iR >= 0 && String(v[r][iR]).indexOf(x.nota) < 0) { v[r][iR] = (String(v[r][iR]).trim() ? String(v[r][iR]).trim() + ' | ' : '') + x.nota; cuenta.aRevisar++; }
      if (!x.v && iF >= 0) { const fl = String(v[r][iF]).split(/\s*,\s*/).filter(String); if (fl.indexOf(campo) < 0) { fl.push(campo); v[r][iF] = fl.join(', '); } }
    });
  }
  Logger.log((soloMirar ? 'PRUEBA (no se cambió nada). ' : '') + 'Corregidos: ' + cuenta.cambiados + '. Vaciados para que los pregunte el bot: ' + cuenta.vaciados + '. Con nota en revisar: ' + cuenta.aRevisar + '.\n' + ej.join('\n'));
  if (soloMirar) return;
  sh.getRange(1, iP + 1, v.length, 1).setNumberFormat('@'); sh.getRange(1, iA + 1, v.length, 1).setNumberFormat('@'); // que la planilla no los vuelva a convertir en fecha
  [iP, iA, iR, iF].filter(function (i) { return i >= 0; }).forEach(function (i) { sh.getRange(1, i + 1, v.length, 1).setValues(v.map(function (row) { return [row[i]]; })); }); // solo estas columnas: el resto de la hoja no se toca
  try { CacheService.getScriptCache().remove('fichas2'); } catch (e) {}
}
