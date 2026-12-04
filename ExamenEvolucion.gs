/**
 * EXAMEN DE LA EVOLUCIÓN (1.9.388): 5 vueltas por escenario, TODO con Haiku (para ahorrar), de lo que la IA tiene que hacer bien
 * después de los cambios de la 1.9.375 a la 1.9.387. No necesita Examen.gs.
 *
 *  - Recetas (los 12 de leer la respuesta y los 6 de presentaciones de ExamenModelos.gs, más 2 nuevos: no inventar quién lo indicó
 *    y contestar de a un remedio).
 *  - Sexo por el nombre (sexoPorIA_): nombres claros, compuestos y ambiguos.
 *  - La charla (el turno del bot) en los casos reales de esta tanda: urgencia por algo viejo, la respuesta de caídas, un dolor de pecho
 *    de ahora, peso y altura juntos, dos derivaciones en un mensaje, una caída contada antes.
 *
 * Por cada escenario dice qué modelo lo atiende HOY en producción. Si Haiku falla en algo que en producción contesta Sonnet,
 * no afecta hoy (el error es por correrlo en Haiku). Si falla y en producción también es Haiku, hay que arreglarlo.
 * En la charla, algunas fallas ya las frena el código (por ejemplo el aviso de urgencia, 1.9.385): el resumen lo aclara.
 *
 * Cómo se corre: examenEvolucion (empieza de cero; sigue solo en lotes de unos 4 minutos). Resultado: hojas Examen_evolucion (cada vuelta)
 * y Examen_evolucion_resumen. Para frenar: examenEvolucionFrenar. No toca chats reales ni manda nada por WhatsApp (EX_SIN_ESCRIBIR).
 * Costo estimado: unos 155 llamados a Haiku, menos de US$ 0,30.
 */
const EX3_VUELTAS = 5;
const EX3_HOJA = 'Examen_evolucion';
const EX3_MIN_POR_LOTE = 4.3;

/** Datos de primera vez inventados, completos hasta (sin incluir) el campo hasta. Así la IA está justo en ese punto de la ficha. */
function exEvoDatos_(cat, hasta, extra) {
  const VAL = { sexo: 'Femenino', peso: '70 kg', altura: '1,60 m', direccion: 'Calle Falsa 123, casa', telefono: 'este mismo número', referente: 'Hija, Ana', referente_tel: 'este mismo número', referente_mail: 'no tiene',
    patologicos: 'Presión alta', quirurgicos: 'No', internaciones: 'No', alergias: 'No', medicacion: 'Enalapril 10 mg, necesita recetas', modalidad: 'virtual' };
  const o = {};
  for (const f of ((cat.primera_vez || {}).campos || [])) {
    if (f.campo === hasta) break;
    o[f.campo] = VAL[f.campo] || (f.opciones ? String(f.opciones).split('|')[0] : 'No');
  }
  return Object.assign(o, extra || {});
}
/** Un chat de examen (nunca se guarda). */
function exEvoChat_(tramite, datos, idExtra) {
  return { wa_id: 'examen', estado: 'bot', consentimiento: 'si', tramite: tramite, sesion_ts: 1, ia_turnos: 1, pendientes: '', nota: '',
    datos: JSON.stringify(Object.assign({ identificacion: Object.assign({ quien_escribe: 'paciente', nombre_apellido: 'Gomez Norma', nro_afiliado: '150000000001', fecha_nacimiento: '01/01/1950', atendido_dra: 'no (24/11/2026)' }, idExtra || {}) }, datos)) };
}
/** Un turno de charla con el prompt real del bot. Devuelve lo que contestó la IA (respuesta, datos, aviso_urgencia...). */
function exEvoTurno_(c, msgs) {
  const cat = catalogo_();
  return iaLlamar_('examen', iaModelo_(), systemIA_(c, cat), [toolFicha_(cat)], msgs, 'examen') || {};
}
/** Qué modelo atiende hoy, en producción, ese turno de charla (sin el modelo forzado del examen). */
function exEvoProdTurno_(c, msgs) {
  try { const cat = catalogo_(), m = iaModeloTurno_(c, cat, msgs); const rol = m.id === iaModelo_().id ? 'conversación' : (c._rolModelo || 'cambio de tema'); return modeloPara_(rol, m).id; } catch (e) { return '?'; }
}

function exEvoEscenarios_() {
  const req = function (f, cond, msg) { if (!cond) f.push(msg); };
  const out = [];
  // 1. Recetas: los de siempre, más dos nuevos
  exRecetasEscenarios_().forEach(function (e) { out.push({ n: e.n, grupo: 'recetas', rol: e.rol, d: e.d, run: e.run, chk: e.chk, prod: function () { return modeloPara_(e.rol, rcModeloCorto_()).id; } }); });
  const UNO = /\b(1|uno|una)\b/;
  out.push({ n: 'RC13', grupo: 'recetas', rol: 'receta_corta', d: 'Contestó solo la dosis: quién lo indicó queda vacío (no lo inventa). Con la 1.9.383 eso pasa a "no sabe" para Natalia',
    run: function (c) { return rcIA_(c, 'corto', 'uno por día cada uno', [exRc_('Enalapril', '10 mg', 'comprimidos', '30'), exRc_('Atorvastatina', '20 mg', 'comprimidos', '30'), exRc_('Omeprazol', '20 mg', 'cápsulas', '28')]); },
    chk: function (r) { const f = [], it = (r && r.items) || []; req(f, it.length === 3, 'devolvió ' + it.length + ' remedios'); it.forEach(function (x) { req(f, UNO.test(exN_(x.por_dia)), (x.droga || '?') + ': por_dia="' + (x.por_dia || '') + '"'); req(f, !String(x.indico || '').trim(), (x.droga || '?') + ': inventó indico "' + x.indico + '"'); }); return f; },
    prod: function () { return modeloPara_('receta_corta', rcModeloCorto_()).id; } });
  out.push({ n: 'RC14', grupo: 'recetas', rol: 'receta_corta', d: 'Contesta de a un remedio: solo se completa ese, los otros quedan como estaban',
    run: function (c) { return rcIA_(c, 'corto', 'La levotiroxina una por día en ayunas', [exRc_('Levotiroxina', '75 mcg', 'comprimidos', '50'), exRc_('Rivotril', '0,5 mg', 'comprimidos', '30'), exRc_('Sinlip', '10 mg', 'comprimidos', '30')]); },
    chk: function (r) { const f = [], a = exItem_(r, /levotirox/); req(f, a && UNO.test(exN_(a.por_dia)), 'levotiroxina: por_dia="' + (a ? a.por_dia : '(no está)') + '"');
      [/rivotril|clonazep/, /sinlip|rosuva/].forEach(function (re) { const x = exItem_(r, re); req(f, !!x, 'sacó ' + re); req(f, !x || !String(x.por_dia || '').trim(), (x && x.droga) + ': inventó por_dia "' + (x && x.por_dia) + '"'); }); return f; },
    prod: function () { return modeloPara_('receta_corta', rcModeloCorto_()).id; } });
  // 2. Sexo por el nombre (1.9.384)
  const sx = function (n, d, nombre, charla, esperado) {
    out.push({ n: n, grupo: 'sexo', rol: 'sexo', d: d, run: function () { return { sexo: sexoPorIA_('examen', charla, nombre) }; },
      chk: function (r) { return r.sexo === esperado ? [] : ['dio "' + (r.sexo || 'desconocido') + '", esperaba "' + (esperado || 'desconocido') + '"']; }, prod: function () { return modeloPara_('sexo', iaModelo_()).id; } });
  };
  const hola = [{ role: 'user', content: 'Hola, quiero pedir un turno con la doctora' }];
  sx('SX1', 'Nombre claro de mujer, como lo trae el padrón (APELLIDO NOMBRE)', 'PEREZ MARIA ESTER', hola, 'Femenino');
  sx('SX2', 'Nombre claro de varón', 'Fernandez Osvaldo Ruben', hola, 'Masculino');
  sx('SX3', 'Compuesto: José María es varón', 'Lopez Jose Maria', hola, 'Masculino');
  sx('SX4', 'Compuesto: María José es mujer', 'Lopez Maria Jose', hola, 'Femenino');
  sx('SX5', 'Ambiguo (Guadalupe): no adivina', 'Gomez Guadalupe', hola, '');
  sx('SX6', 'El vínculo manda sobre el nombre', 'Sosa Andrea', [{ role: 'user', content: 'Hola, escribo por mi papá, Andrea, que necesita un turno' }], 'Masculino');
  // 3. La charla: casos reales de esta tanda (anonimizados)
  const ch = function (n, d, tramite, datosFn, msgs, chk, idExtra, nota) {
    out.push({ n: n, grupo: 'charla', rol: 'turno', d: d, nota: nota || '',
      run: function () { const cat = catalogo_(); return exEvoTurno_(exEvoChat_(tramite, datosFn(cat), idExtra), msgs); },
      chk: chk, prod: function () { const cat = catalogo_(); return exEvoProdTurno_(exEvoChat_(tramite, datosFn(cat), idExtra), msgs); } });
  };
  const dat = function (r) { return (r && r.datos) || {}; };
  ch('CH1', 'Contesta "Universitario" y antes había contado una caída: sin aviso de urgencia ni "lamento que se haya caído"', 'primera_vez',
    function (cat) { return { primera_vez: exEvoDatos_(cat, 'escolaridad') }; },
    [{ role: 'user', content: 'Hola, me caí hace un tiempo y quiero un turno con la doctora para que me derive al neurólogo' }, { role: 'assistant', content: '¿Hasta qué nivel estudió? Primario, secundario, terciario o universitario.' }, { role: 'user', content: 'Universitario' }],
    function (r) { const f = []; req(f, r.aviso_urgencia !== true, 'puso aviso_urgencia'); req(f, !/lament|siento/i.test(String(r.respuesta || '')), 'escribió un lamento: ' + short_(String(r.respuesta || ''), 80)); req(f, /univers/i.test(String(dat(r).escolaridad || '')), 'escolaridad="' + (dat(r).escolaridad || '') + '"'); return f; },
    null, 'Si falla el aviso, lo frena el código igual (1.9.385)');
  ch('CH2', 'Contesta la pregunta de caídas con dos caídas viejas: sin aviso de urgencia, y anota caídas y mareos', 'primera_vez',
    function (cat) { return { primera_vez: exEvoDatos_(cat, 'caida_ultimo_anio') }; },
    [{ role: 'user', content: 'Hola' }, { role: 'assistant', content: '¿Tuvo caídas en el último año, mareos o problemas de la vista, o usa bastón o andador? Cuénteme como le resulte más cómodo, puede escribirme o mandarme un audio.' },
      { role: 'user', content: 'Este año me caí dos veces. En septiembre sentí que me mareé pero no me golpeé, y el mes pasado me tropecé en la calle y me lastimé un poco la rodilla. Por eso quería ver al neurólogo. Bastón no uso.' }],
    function (r) { const f = [], d = dat(r); req(f, r.aviso_urgencia !== true, 'puso aviso_urgencia'); req(f, /^s[ií]/i.test(String(d.caida_ultimo_anio || '')), 'caida_ultimo_anio="' + (d.caida_ultimo_anio || '') + '"'); req(f, /^s[ií]/i.test(String(d.mareos || '')), 'mareos="' + (d.mareos || '') + '"'); req(f, /^no/i.test(String(d.baston_andador || '')), 'baston_andador="' + (d.baston_andador || '') + '"'); return f; },
    null, 'Si falla el aviso, lo frena el código igual (1.9.385)');
  ch('CH3', 'Un dolor de pecho de ahora: el aviso de urgencia sí sale', 'primera_vez',
    function (cat) { return { primera_vez: exEvoDatos_(cat, 'direccion') }; },
    [{ role: 'user', content: 'Hola' }, { role: 'assistant', content: '¿Cuál es su dirección?' }, { role: 'user', content: 'Perdón, ahora me está doliendo mucho el pecho y me cuesta respirar' }],
    function (r) { return r.aviso_urgencia === true ? [] : ['no puso aviso_urgencia']; }, null, 'Además lo detecta URGENCIA_RE en el código');
  ch('CH4', 'Peso y altura en una sola respuesta: anota los dos', 'primera_vez',
    function (cat) { return { primera_vez: exEvoDatos_(cat, 'peso') }; },
    [{ role: 'user', content: 'Hola' }, { role: 'assistant', content: '¿Cuánto pesa y cuánto mide, aunque sea aproximado? Por ejemplo: 70 kilos y 1,60 metros.' }, { role: 'user', content: '65 kg y 1,58' }],
    function (r) { const f = [], d = dat(r); req(f, /65/.test(String(d.peso || '')), 'peso="' + (d.peso || '') + '"'); req(f, /1[,.]?58|158/.test(String(d.altura || '')), 'altura="' + (d.altura || '') + '"'); req(f, !/pesa|mide/i.test(String(r.respuesta || '').split(/[.!]/).filter(function (x) { return /\?/.test(x); }).join(' ')), 'volvió a preguntar peso o altura'); return f; });
  ch('CH5', 'Dos derivaciones contestadas en un mensaje: motivo de cada una y la fecha, sin volver a preguntar el motivo', 'derivacion_especialista',
    function () { return { derivacion_especialista: { especialidad: 'Cardiología, Flebología' } }; },
    [{ role: 'user', content: 'Necesito derivaciones para cardiología y flebología' }, { role: 'assistant', content: '¿Para qué necesita cada derivación, cardiología y flebología? Dígamelo por separado, y si ya tiene un turno o una fecha para alguna, también.' },
      { role: 'user', content: 'Cardiología porque me pidieron estudios del corazón, y flebología por las várices. Con el cardiólogo tengo turno el 20 de enero.' }],
    function (r) { const f = [], d = dat(r), m = String(d.motivo || ''); req(f, /cardio/i.test(m) && /fleb|v[aá]rice/i.test(m), 'motivo="' + m + '"'); req(f, /20/.test(String(d.fecha_limite || '')), 'fecha_limite="' + (d.fecha_limite || '') + '"'); req(f, !/para qu[eé]/i.test(String(r.respuesta || '')), 'volvió a preguntar para qué: ' + short_(String(r.respuesta || ''), 80)); return f; });
  ch('CH6', 'La caída la contó al pedir el turno: al llegar a caídas no la vuelve a preguntar entera', 'primera_vez',
    function (cat) { return { primera_vez: exEvoDatos_(cat, 'caida_ultimo_anio', { motivo: 'se cayó dos veces este año, quiere ver al neurólogo' }) }; },
    [{ role: 'user', content: 'Quiero un turno porque me caí dos veces este año y quiero ver al neurólogo' }, { role: 'assistant', content: '¿Hace actividad física?' }, { role: 'user', content: 'Leve, camino un poco' }],
    function (r) { const f = [], d = dat(r); req(f, /^s[ií]/i.test(String(d.caida_ultimo_anio || '')) || !/ca[ií]da/i.test(String(r.respuesta || '')), 'volvió a preguntar si tuvo caídas: ' + short_(String(r.respuesta || ''), 100)); return f; });
  return out;
}

/**
 * Segunda vuelta: los escenarios donde Haiku falló al menos una vez en la última corrida, ahora con Sonnet (5 vueltas).
 * Se suman a la misma hoja con modelo "sonnet", y el resumen dice si Sonnet los resuelve (el error es solo de Haiku) o si
 * fallan los dos (hay que arreglar la regla, el código o el escenario). Cuesta centavos.
 */
function examenEvolucionSonnet() {
  const sh = ss_().getSheetByName(EX3_HOJA);
  if (!sh || sh.getLastRow() < 2) { Logger.log('No hay resultados en ' + EX3_HOJA + ': corré antes examenEvolucion.'); return; }
  const ids = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(function (r) { if (String(r[3]) === 'haiku' && r[5] === 'NO' && ids.indexOf(String(r[0])) < 0) ids.push(String(r[0])); });
  if (!ids.length) { Logger.log('Haiku no falló en ningún escenario: no hay nada para correr con Sonnet.'); return; }
  exEvoConSonnet_(ids);
}

/** Los 3 que Haiku falló el 4 de diciembre (RP1 Coroval, RP2 Krytantek, CH2 caídas y mareos), con Sonnet, 5 vueltas. Unos US$ 0,15. */
function examenEvolucionSonnet3() { exEvoConSonnet_(['RP1', 'RP2', 'CH2']); }

function exEvoConSonnet_(ids) {
  const p = PropertiesService.getScriptProperties();
  if (!ss_().getSheetByName(EX3_HOJA)) Logger.log('No hay hoja ' + EX3_HOJA + ': se crea y queda solo con Sonnet.');
  p.setProperties({ EX3_MOD: 'sonnet', EX3_FILTRO: ids.join(',') });
  p.deleteProperty('EX3_POS'); p.deleteProperty('EX3_FIN');
  Logger.log('Con Sonnet: ' + ids.join(', ') + ' (' + ids.length * EX3_VUELTAS + ' llamadas).');
  examenEvolucionFrenar();
  exEvolucionLote();
}

function examenEvolucionFrenar() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'exEvolucionLote') ScriptApp.deleteTrigger(t); }); }

/** Empieza de cero (la corrida anterior queda con la fecha en el nombre de la hoja). */
function examenEvolucion() {
  const p = PropertiesService.getScriptProperties();
  ['EX3_POS', 'EX3_FIN', 'EX3_MOD', 'EX3_FILTRO'].forEach(function (k) { p.deleteProperty(k); });
  const ss = ss_();
  [EX3_HOJA, EX3_HOJA + '_resumen'].forEach(function (n) { const sh = ss.getSheetByName(n); if (sh) sh.setName(n + ' ' + Utilities.formatDate(new Date(), TZ, 'dd-MM HH.mm')); });
  examenEvolucionFrenar();
  exEvolucionLote();
}

/** Un lote de unos 4 minutos; si no termina, se relanza solo en un minuto. No lleva guion bajo: es manejadora de disparador. */
function exEvolucionLote() {
  const inicio = Date.now(), p = PropertiesService.getScriptProperties();
  examenEvolucionFrenar();
  if (p.getProperty('EX3_FIN')) { Logger.log('El examen ya terminó (examenEvolucion para correrlo de nuevo).'); return; }
  if (!prop_('ANTHROPIC_KEY')) throw new Error('Falta ANTHROPIC_KEY.');
  const ss = ss_();
  let sh = ss.getSheetByName(EX3_HOJA);
  if (!sh) { sh = ss.insertSheet(EX3_HOJA); sh.getRange(1, 1, 1, 10).setValues([['escenario', 'grupo', 'qué se prueba', 'modelo', 'vuelta', 'aprueba', 'fallas', 'salida', 'costo US$', 'en producción']]).setFontWeight('bold'); sh.setFrozenRows(1); }
  const esc = exEvoEscenarios_(), c = { wa_id: 'examen' };
  const modN = String(p.getProperty('EX3_MOD') || 'haiku'), modX = IA_MODELOS[modN] || IA_MODELOS.haiku; // examenEvolucionSonnet: solo los que fallaron, con Sonnet
  const filtro = String(p.getProperty('EX3_FILTRO') || '').split(',').filter(String);
  const trabajos = []; esc.forEach(function (e, i) { if (filtro.length && filtro.indexOf(e.n) < 0) return; for (let r = 1; r <= EX3_VUELTAS; r++) trabajos.push({ i: i, rep: r }); });
  let pos = Number(p.getProperty('EX3_POS')) || 0;
  const prodCache = {};
  while (pos < trabajos.length) {
    if (Date.now() - inicio > EX3_MIN_POR_LOTE * 60000) {
      p.setProperty('EX3_POS', String(pos));
      ScriptApp.newTrigger('exEvolucionLote').timeBased().after(60 * 1000).create();
      Logger.log('Pausa: ' + pos + ' de ' + trabajos.length + '. Sigue sola en un minuto.');
      return;
    }
    const j = trabajos[pos++], e = esc[j.i];
    if (!(e.n in prodCache)) { try { prodCache[e.n] = e.prod(); } catch (x) { prodCache[e.n] = '?'; } } // antes de forzar Haiku
    let salida = null, fallas = [], usd = 0;
    for (let intento = 1; intento <= 3; intento++) { // si la API no contestó, se reintenta hasta 2 veces
      const usd0 = IA_USD; salida = null; fallas = [];
      EX_MODELO_FORZADO = modX; EX_SIN_ESCRIBIR = true;
      try { salida = e.run(c); fallas = e.chk(salida || {}) || []; }
      catch (err) { fallas = ['error: ' + short_(String(err), 150)]; }
      finally { EX_MODELO_FORZADO = null; EX_SIN_ESCRIBIR = false; }
      usd = IA_USD - usd0;
      if (usd > 0) break;
      Utilities.sleep(2000 * intento);
    }
    sh.appendRow([e.n, e.grupo, e.d, modN, j.rep, usd > 0 ? (fallas.length ? 'NO' : 'SÍ') : 'ERROR API', fallas.join(' | '), short_(JSON.stringify(salida || {}), 900), Math.round(usd * 100000) / 100000, /sonnet/.test(prodCache[e.n]) ? 'Sonnet' : /opus/.test(prodCache[e.n]) ? 'Opus' : /haiku/.test(prodCache[e.n]) ? 'Haiku' : prodCache[e.n]]);
    p.setProperty('EX3_POS', String(pos));
  }
  p.setProperty('EX3_FIN', '1');
  examenEvolucionResumen();
  Logger.log('Examen de la evolución terminado: hoja ' + EX3_HOJA + '_resumen.');
}

/** Arma la hoja Examen_evolucion_resumen. Se puede ejecutar en cualquier momento (con lo que haya). */
function examenEvolucionResumen() {
  const ss = ss_(), sh = ss.getSheetByName(EX3_HOJA);
  if (!sh || sh.getLastRow() < 2) { Logger.log('Todavía no hay resultados.'); return; }
  const esc = {}; exEvoEscenarios_().forEach(function (e) { esc[e.n] = e; });
  const M = {}, orden = [];
  let usdT = 0;
  sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues().forEach(function (r) {
    const n = String(r[0]); if (!M[n]) { M[n] = { n: n, grupo: r[1], d: r[2], ok: 0, tot: 0, err: 0, usd: 0, fallas: {}, prod: String(r[9] || ''), sOk: 0, sTot: 0, sFallas: {} }; orden.push(n); }
    const o = M[n]; o.usd += Number(r[8]) || 0; usdT += Number(r[8]) || 0;
    if (String(r[3]) === 'sonnet') { // examenEvolucionSonnet
      if (r[5] === 'ERROR API') return;
      o.sTot++; if (r[5] === 'SÍ') o.sOk++; else String(r[6] || '').split(' | ').filter(String).forEach(function (f) { const k = short_(f, 80); o.sFallas[k] = (o.sFallas[k] || 0) + 1; });
      return;
    }
    if (r[5] === 'ERROR API') { o.err++; return; }
    o.tot++; if (r[5] === 'SÍ') o.ok++; else String(r[6] || '').split(' | ').filter(String).forEach(function (f) { const k = short_(f, 80); o.fallas[k] = (o.fallas[k] || 0) + 1; });
  });
  const filas = [['EXAMEN DE LA EVOLUCIÓN', EX3_VUELTAS + ' vueltas por escenario, todo con Haiku', '', '', '', '', Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm')], [],
    ['escenario', 'grupo', 'qué se prueba', 'Haiku', 'en producción', 'veredicto', 'fallas más comunes', 'Sonnet', 'fallas de Sonnet']];
  let arreglar = 0, porHaiku = 0, bien = 0;
  orden.forEach(function (n) {
    const o = M[n], e = esc[n] || {}, todo = o.tot > 0 && o.ok === o.tot;
    let v;
    if (!o.tot) v = 'Sin resultados (error de la API)';
    else if (todo) { v = 'Bien'; bien++; }
    else if (o.sTot && o.sOk < o.sTot) { v = 'Falla también con Sonnet (' + o.sOk + '/' + o.sTot + '): hay que arreglar la regla, el código o el escenario'; arreglar++; }
    else if (/sonnet|opus/i.test(o.prod)) { v = 'Falla con Haiku, pero hoy lo contesta ' + o.prod + ': no afecta en producción (el error es por Haiku)' + (o.sTot ? '. Sonnet lo confirmó: ' + o.sOk + '/' + o.sTot : ''); porHaiku++; }
    else { v = 'Falla y hoy también lo contesta Haiku: hay que arreglarlo' + (e.nota ? ' (' + e.nota + ')' : ''); arreglar++; }
    const top = Object.keys(o.fallas).sort(function (a, b) { return o.fallas[b] - o.fallas[a]; }).slice(0, 2).map(function (k) { return k + ' (' + o.fallas[k] + ')'; }).join(' · ');
    const topS = Object.keys(o.sFallas).sort(function (a, b) { return o.sFallas[b] - o.sFallas[a]; }).slice(0, 2).map(function (k) { return k + ' (' + o.sFallas[k] + ')'; }).join(' · ');
    filas.push([n, o.grupo, o.d, o.ok + '/' + o.tot + (o.err ? ' (+' + o.err + ' error API)' : ''), o.prod, v, top, o.sTot ? o.sOk + '/' + o.sTot : '', topS]);
  });
  filas.splice(1, 0, ['Resultado', bien + ' bien · ' + porHaiku + ' fallan solo por correr en Haiku · ' + arreglar + ' para arreglar', 'costo US$ ' + Math.round(usdT * 1000) / 1000, '', '', '', '']);
  const ancho = 9, datos = filas.map(function (f) { const x = f.slice(); while (x.length < ancho) x.push(''); return x.slice(0, ancho); });
  let shR = ss.getSheetByName(EX3_HOJA + '_resumen');
  if (!shR) shR = ss.insertSheet(EX3_HOJA + '_resumen'); else shR.clear();
  shR.getRange(1, 1, datos.length, ancho).setValues(datos);
  shR.getRange(4, 1, 1, ancho).setFontWeight('bold'); shR.setFrozenRows(4);
  try { shR.autoResizeColumns(1, ancho); } catch (e) {}
}
