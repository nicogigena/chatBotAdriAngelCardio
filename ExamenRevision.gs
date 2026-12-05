/**
 * EXAMEN DE LA REVISIÓN DE REMEDIOS REPETIDOS (1.9.411, rcRevisarRepetidos_): listas armadas a mano, con la IA real, sin charla ni WhatsApp.
 *
 * Cómo usarlo: elegí examenRevision y tocá Ejecutar. Resultado en la hoja "Examen_revision": arriba el resumen, después un renglón por escenario
 * y abajo cada vuelta con la lista que vio el modelo y lo que juntó.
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
 * Corta a los 5 minutos, con escenarios completos, y dice cuáles faltaron: se vuelve a correr con EX_FILTRO_REV.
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

function examenRevision() {
  const inicio = Date.now(), reps = Number(prop_('EX_REPETICIONES')) || 2;
  const filtro = String(prop_('EX_FILTRO_REV') || '').split(',').map(function (x) { return x.trim().toUpperCase(); }).filter(String);
  const modX = IA_MODELOS[String(prop_('EX_REV_MODELO') || '').toLowerCase().trim()] || null;
  const esc = exRevEscenarios_().filter(function (e) { return !filtro.length || filtro.indexOf(e.id) >= 0; });
  const origLog = logError_, origIA = iaLlamar_;
  let llamadas = 0, hechosLog = [], ultimaIA = null;
  logError_ = function (w, t, a, b) { hechosLog.push(String(b || '')); };
  iaLlamar_ = function () { llamadas++; ultimaIA = origIA.apply(this, arguments); return ultimaIA; }; // se guarda lo que propuso el modelo, para ver aparte lo que frenó una regla
  const filas = [], porEsc = [], faltaron = [];
  EX_SIN_ESCRIBIR = true; if (modX) EX_MODELO_FORZADO = modX;
  try {
    for (let i = 0; i < esc.length; i++) {
      const e = esc[i];
      if (Date.now() - inicio > 5 * 60 * 1000) { faltaron.push(e.id); continue; }
      const esperado = {}; e.juntar.forEach(function (g) { g.slice(1).forEach(function (n) { esperado[n] = 1; }); });
      let bien = 0, deMas = 0, deMenos = 0, llam = 0, juntoAlgo = 0, propuso = 0;
      for (let r = 1; r <= reps; r++) {
        const M = e.meds.map(function (x, k) { return Object.assign({}, x, { _n: k + 1 }); });
        const lista = M.map(function (x, k) { return (k + 1) + '. ' + [x.droga, x.mg, x.principio ? 'droga: ' + x.principio : ''].filter(String).join(' | ') + ' (de ' + (x.origen === 'indicación' ? 'indicación' : x.foto === 'si' ? 'caja' : 'escrito') + ')'; }).join(' / ');
        hechosLog = []; ultimaIA = null; const antes = llamadas; let err = '';
        try { rcRevisarRepetidos_({ wa_id: 'examen_rev' }, M); } catch (x) { err = 'ERROR: ' + x; }
        const quedan = {}; M.forEach(function (x) { quedan[x._n] = 1; });
        const sacados = e.meds.map(function (x, k) { return k + 1; }).filter(function (n) { return !quedan[n]; });
        const demas = sacados.filter(function (n) { return !esperado[n]; });
        const faltan = Object.keys(esperado).map(Number).filter(function (n) { return quedan[n]; });
        const llamo = llamadas - antes;
        if (sacados.length) juntoAlgo++;
        llam += llamo;
        let res = 'sí';
        if (err) res = 'NO (' + err + ')';
        else if (e.sinLlamada && llamo) res = 'NO (llamó a la IA sin necesidad)';
        else if (e.gris) res = sacados.length ? 'gris: juntó' : 'gris: no juntó';
        else if (demas.length) res = 'NO, JUNTÓ DE MÁS';
        else if (faltan.length) res = 'NO, no juntó lo que debía';
        if (!e.gris) { if (res === 'sí') bien++; else if (demas.length) deMas++; else deMenos++; }
        // Lo que PROPUSO el modelo, antes de las reglas del código: si propone juntar y no se junta, lo frenó una regla (dosis distintas, drogas sabidas distintas)
        const prop = (ultimaIA && Array.isArray(ultimaIA.grupos) ? ultimaIA.grupos : []).filter(function (g) { return g && Array.isArray(g.nros) && g.nros.length > 1; });
        if (prop.length) propuso++;
        const txtProp = !llamo ? '(no se llamó)' : prop.length ? 'propuso juntar ' + prop.map(function (g) { return g.nros.join('+'); }).join(' y ') : 'no propuso juntar nada';
        filas.push([e.id, r, lista, hechosLog.join(' | ') || (sacados.length ? '(juntó sin anotar)' : '(no juntó nada)'), res, txtProp, prop.length && !sacados.length ? 'lo frenó una regla del código' : '']);
      }
      porEsc.push([e.id, e.gris ? 'gris' : e.juntar.length ? 'debe juntar' : 'no debe juntar', e.desc, e.gris ? '(no cuenta)' : bien + ' de ' + reps, e.gris ? juntoAlgo + ' de ' + reps + ' juntó' : deMas, e.gris ? '' : deMenos, llam + ' llamadas, el modelo propuso juntar en ' + propuso]);
    }
  } finally { logError_ = origLog; iaLlamar_ = origIA; EX_SIN_ESCRIBIR = false; EX_MODELO_FORZADO = null; }

  const ss = ss_();
  let sh = ss.getSheetByName('Examen_revision');
  if (!sh) sh = ss.insertSheet('Examen_revision');
  sh.clear();
  const nCuenta = porEsc.filter(function (x) { return x[1] !== 'gris'; }), graves = nCuenta.reduce(function (n, x) { return n + (Number(x[4]) || 0); }, 0);
  const dMenos = nCuenta.reduce(function (n, x) { return n + (Number(x[5]) || 0); }, 0);
  const out = [['Examen de la revisión de repetidos', Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'), 'versión ' + BOT_VERSION, (modX ? 'modelo ' + modX.id : 'modelo del bot'), reps + ' vueltas', llamadas + ' llamadas a la IA', ''],
    ['JUNTÓ DE MÁS (el error grave)', graves, 'no juntó lo que debía (tolerable)', dMenos, faltaron.length ? 'Cortó por tiempo, faltaron: ' + faltaron.join(', ') : '', '', ''],
    ['', '', '', '', '', '', ''], ['escenario', 'tipo', 'qué prueba', 'bien', 'juntó de más', 'no juntó', 'llamadas']];
  porEsc.forEach(function (x) { out.push(x); });
  out.push(['', '', '', '', '', '', '']); out.push(['escenario', 'vuelta', 'lista que vio el modelo', 'qué juntó y por qué', 'resultado', 'lo que propuso el modelo', 'regla']);
  filas.forEach(function (f) { out.push(f); });
  sh.getRange(1, 1, out.length, 7).setValues(out);
  sh.getRange(1, 1, 1, 7).setFontWeight('bold'); sh.getRange(2, 1, 1, 7).setFontWeight('bold'); sh.getRange(4, 1, 1, 7).setFontWeight('bold');
  sh.setColumnWidth(3, 420); sh.setColumnWidth(4, 360);
  sh.getRange(1, 1, out.length, 7).setWrap(true).setVerticalAlignment('top');
  console.log('Juntó de más: ' + graves + '. No juntó lo que debía: ' + dMenos + '. ' + llamadas + ' llamadas. Detalle en la hoja Examen_revision.' + (faltaron.length ? ' Faltaron por tiempo: ' + faltaron.join(', ') : ''));
}
