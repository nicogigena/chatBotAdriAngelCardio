/**
 * EXAMEN DE RECETAS POR CHAT: charlas enteras de pacientes pidiendo recetas, con la IA real (Haiku), sin WhatsApp.
 *
 * Cómo usarlo: elegí examenRecetas y tocá Ejecutar. Tarda unos 3 a 5 minutos.
 * Resultado en la hoja "Examen_recetas": una fila por mensaje del paciente, con lo que contestó el bot y si está bien.
 * Arriba de todo, el resumen: cuántas charlas salieron bien completas.
 *
 * Cómo funciona: cada escenario es una charla armada (lo que escribe el paciente, paso a paso) y lo que el bot tiene que
 * contestar en cada paso. Se corre el mismo código del bot (recetaChatPaso_) con la IA de verdad, así se ve cómo entiende
 * lo que escriben los pacientes. Las fotos se simulan con lo que devolvería la lectura de la caja (no se manda imagen).
 * No manda nada por WhatsApp, no manda mails ni guarda solicitudes: todo queda en memoria.
 * Costo: unos centavos de dólar por vuelta.
 *
 * Para correrlo más veces (la IA no contesta siempre igual): propiedad EX_REPETICIONES (por ejemplo 3; si se pasa de
 * 5 minutos corta y anota hasta donde llegó). Para correr solo algunos: propiedad EX_FILTRO_RC (por ejemplo "R2,R7").
 */

const RC_INICIO = 'Bien, Natalia le va a preparar las recetas.';

/** Escenarios. Cada paso: u = lo que escribe, o foto = lo que lee la foto ("marca | droga | mg | forma | unidades");
 *  ok = lo que tiene que aparecer en la respuesta, no = lo que no puede aparecer, st = control del estado (devuelve '' si está bien). */
function rcEscenarios_() {
  const ultimo = function (st) { return st.lista[st.lista.length - 1] || {}; };
  const IND = 'TIPO: indicacion\nMEDICO: Dr. A. Fernández\n | Lisinopril | 10 mg | comprimidos |  |  | suspender\n | Losartán | 50 mg | comprimidos |  | 1 | tomar';
  const LISTO = { u: 'Listo, es todo' };
  return [
    { id: 'J1', desc: 'Una caja de marca: la lee entera (sin "5 5 mg"), pregunta solo cuántas toma y quién la indicó, y la confirma', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\nIlduc 5 | Amlodipina | 5 mg | comprimidos | 30 |  | tomar', ok: /amlodipina.*30 comprimidos/i, no: /5 5 mg/ },
      Object.assign({ ok: /cu[aá]ntas toma por d[ií]a/i }, LISTO),
      { u: '2', ok: /qui[eé]n le indic[oó]/i, no: /cu[aá]ntas cajas/i },
      { u: 'La Dra. Angel', ok: /est[aá] bien/i, no: /5 5 mg/, st: function (st) { return String((st.actual || {}).cajas) === '2' ? '' : 'no calculó 2 cajas por mes'; } },
      { u: 'Sí, está bien', ok: /cu[aá]ntos d[ií]as/i },
      { u: 'hasta el miércoles que viene', ok: /solicitud de recetas/i, no: /pedido|5 5 mg/i }
    ] },
    { id: 'J2', desc: 'Indicación de otro médico + caja: une todo, saca lo que deja y solo pide confirmar', pasos: [
      { foto: IND, ok: /deja lisinopril/i },
      { foto: 'TIPO: caja\nMEDICO:\nLosacor 50 | Losartán |  | comprimidos | 30 |  | tomar', ok: /losacor/i },
      Object.assign({ ok: /est[aá] bien/i, no: /qui[eé]n le indic|foto de la caja/i, st: function (st) { const a = st.actual || {}; return String(a.cajas) === '1' && a.foto_ind === 'si' && (st.suspendidos || []).join() === 'Lisinopril' ? '' : 'no unió bien caja e indicación'; } }, LISTO),
      { u: 'Sí, está bien', ok: /cu[aá]ntos d[ií]as/i }
    ] },
    { id: 'J3', desc: 'Varios remedios escritos en un mensaje', pasos: [
      { u: 'necesito amlodipina, enalapril y aspirina', ok: /anotado/i, st: function (st) { return ((st.adjs || [])[0] || { items: [] }).items.length === 3 ? '' : 'no anotó los 3'; } },
      Object.assign({ ok: /voy a pedir.*amlodipina.*enalapril.*aspirina/i }, LISTO)
    ] },
    { id: 'J4', desc: 'Nombre mal escrito: propone el correcto', pasos: [
      { u: 'basartan', ok: /anotado/i },
      Object.assign({ ok: /¿Es Valsart[aá]n\?/i }, LISTO),
      { u: 'Sí, Valsartán', ok: /foto de la caja de valsart[aá]n/i, st: function (st) { return /valsart/i.test((st.actual || {}).droga) ? '' : 'no corrigió el nombre'; } }
    ] },
    { id: 'J5', desc: 'Escribe todo junto: toma lo que dijo y pregunta solo lo que falta', pasos: [
      { u: 'losartan de 50, tomo una por dia', ok: /anotado/i },
      Object.assign({ ok: /foto de la caja/i, no: /de cu[aá]ntos miligramos|cu[aá]ntas toma/i }, LISTO),
      { u: 'No la tengo', ok: /pastillas/i },
      { u: 'Sí, pastillas', ok: /cu[aá]ntas pastillas trae/i },
      { u: '30', ok: /qui[eé]n le indic[oó]/i, st: function (st) { return /50/.test((st.actual || {}).mg || '') ? '' : 'perdió los 50 mg'; } }
    ] },
    { id: 'J6', desc: '"No sé" los mg: sigue y le avisa a Natalia', pasos: [
      { u: 'aspirina, son pastillas', ok: /anotado/i },
      Object.assign({ ok: /foto de la caja/i }, LISTO),
      { u: 'No la tengo', ok: /de cu[aá]ntos miligramos/i },
      { u: 'no sé, la de siempre', no: /miligramos/i, st: function (st) { return (st.actual || {}).mg === 'no sabe' ? '' : 'no quedó "no sabe"'; } }
    ] },
    { id: 'J7', desc: 'Corrige la forma en otra pregunta y no se traba si no entiende', pasos: [
      { u: 'valsartan en gotas', ok: /anotado/i },
      Object.assign({ ok: /foto de la caja/i }, LISTO),
      { u: 'No la tengo', ok: /caja|envase/i },
      { u: 'perdón, son pastillas', ok: /miligramos/i, st: function (st) { return (st.actual || {}).forma === 'comprimidos' ? '' : 'no cambió a pastillas'; } },
      { u: 'eh', ok: /./ },
      { u: 'mmm', ok: /./, st: function (st) { return (st.actual || {}).mg ? '' : 'se trabó en la misma pregunta'; } }
    ] },
    { id: 'J8', desc: 'Solo la indicación (sin cajas): pide la foto de la caja, que trae lo que falta', pasos: [
      { foto: IND, ok: /losart[aá]n/i },
      Object.assign({ ok: /foto de la caja de losart[aá]n/i, no: /qui[eé]n le indic/i }, LISTO),
      { foto: 'TIPO: caja\nMEDICO:\nLosacor 50 | Losartán |  | comprimidos | 30 |  | tomar', ok: /est[aá] bien/i, st: function (st) { return String((st.actual || {}).cajas) === '1' ? '' : 'no calculó la caja'; } },
      { u: 'Sí', ok: /cu[aá]ntos d[ií]as/i }
    ] },
    { id: 'J9', desc: '"Una a la mañana y otra a la noche" son 2 por día', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\n | Metformina | 500 mg | comprimidos | 30 |  | tomar', ok: /metformina/i },
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { u: 'una a la mañana y otra a la noche', ok: /indic/i, st: function (st) { return String((st.actual || {}).cajas) === '2' ? '' : 'no calculó 2 cajas por mes'; } }
    ] },
    { id: 'J10', desc: 'Corrige en el resumen final', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\n | Atorvastatina | 10 mg | comprimidos | 30 |  | tomar', ok: /atorvastatina/i },
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { u: '1', ok: /indic/i },
      { u: 'La Dra. Angel', ok: /est[aá] bien/i },
      { u: 'Sí, está bien', ok: /d[ií]as/i },
      { u: 'dos semanas', ok: /solicitud de recetas/i },
      { u: 'Corregir', ok: /qu[eé] quiere cambiar/i },
      { u: 'son 2 cajas por mes', ok: /2 cajas por mes/i, st: function (st) { return String((st.lista[0] || {}).cajas) === '2' ? '' : 'no corrigió las cajas'; } }
    ] },
    { id: 'R13', desc: 'Pide de nuevo: "sigue con la misma medicación" y repite la anterior', ant: [{ droga: 'Enalapril', mg: '10 mg', forma: 'comprimidos', x_caja: '30', por_dia: '2', cajas: '2' }], inicio: /misma medicaci[oó]n/i, pasos: [
      { u: 'Sí, la misma', ok: /foto de la caja/i },
      { u: 'No las tengo', ok: /cu[aá]ntos d[ií]as/i, st: function (st) { return st.lista.length === 1 && st.lista[0].nuevo === false ? '' : 'no repitió la anterior'; } }
    ] },
    { id: 'R14', desc: 'Pide de nuevo con cambios: otra dosis y uno que dejó', ant: [{ droga: 'Enalapril', mg: '10 mg', forma: 'comprimidos', x_caja: '30', por_dia: '2', cajas: '2' }, { droga: 'Amlodipina', mg: '5 mg', forma: 'comprimidos', x_caja: '30', por_dia: '1', cajas: '1' }], inicio: /misma medicaci[oó]n/i, pasos: [
      { u: 'Hubo cambios', ok: /qu[eé] cambi[oó]/i },
      { u: 'ahora tomo una sola de enalapril por día y dejé la amlodipina', ok: /foto de la caja de enalapril/i,
        st: function (st) { return (st.quitados || []).join(' ').indexOf('Amlodipina') >= 0 && (st.actual || {}).nuevo === true ? '' : 'no anotó el cambio o lo que dejó'; } }
    ] }
  ];
}

function examenRecetas() {
  const inicio = Date.now(), reps = Number(prop_('EX_REPETICIONES')) || 1;
  const filtro = String(prop_('EX_FILTRO_RC') || '').split(',').map(function (x) { return x.trim().toUpperCase(); }).filter(String);
  const esc = rcEscenarios_().filter(function (e) { return !filtro.length || filtro.indexOf(e.id) >= 0; });
  // Lo que sale del bot se guarda en memoria: nada por WhatsApp, nada por mail, nada en las hojas de solicitudes
  const orig = { botText_: botText_, botButtons_: botButtons_, rcFoto_: rcFoto_, rcLeer_: rcLeer_, cerrarTramite_: cerrarTramite_ };
  let salida = [], fotoTxt = '';
  botText_ = function (ctx, t) { salida.push(String(t)); return true; };
  botButtons_ = function (ctx, t, b) { salida.push(String(t) + ' [' + (b || []).map(function (x) { return x.title; }).join(' | ') + ']'); return true; };
  rcLeer_ = function () { return /TIPO:/i.test(fotoTxt) ? rcLeerTexto_(fotoTxt) : { tipo: fotoTxt ? 'caja' : '', medico: '', items: rcFotoTexto_(fotoTxt) }; };
  rcFoto_ = function () { return rcLeer_().items.filter(function (x) { return !x.suspender; }); };
  cerrarTramite_ = function () { salida.push('(cerró la solicitud)'); };
  const filas = [], porCharla = [];
  const testAntes = TEST_CHAT;
  TEST_CHAT = true;
  try {
    for (let r = 1; r <= reps; r++) {
      for (let i = 0; i < esc.length; i++) {
        if (Date.now() - inicio > 5 * 60 * 1000) { filas.push(['', '', '', '', 'Cortó por tiempo: faltaron escenarios', '', '']); r = reps + 1; break; }
        const e = esc[i];
        const ctx = { c: { wa_id: 'examen_rc', tramite: 'receta', sesion_ts: Date.now(), datos: JSON.stringify({ identificacion: { nombre_apellido: 'Examen' }, receta: { primera_consulta: 'Si' }, _receta_ant: e.ant ? { ts: Date.now() - 90 * 86400000, lista: e.ant } : undefined }) } };
        let bien = true;
        try { salida = []; recetaChatInicio_(ctx, RC_INICIO); if (e.inicio && !e.inicio.test(salida.join('\n'))) { bien = false; filas.push([e.id, r, 0, '(inicio)', salida.join('\n').slice(0, 600), 'NO', 'faltó ' + e.inicio]); } } catch (err) { filas.push([e.id, r, 0, '(inicio)', 'ERROR: ' + err, 'NO', '']); bien = false; }
        for (let k = 0; bien && k < e.pasos.length; k++) {
          const p = e.pasos[k];
          salida = [];
          let err = '';
          try {
            if (p.foto !== undefined) { fotoTxt = p.foto; recetaChatPaso_(ctx, '', 'media_examen'); }
            else if (!recetaChatPaso_(ctx, p.u, '')) salida.push('(el paso de recetas no lo tomó: le hubiera contestado la IA general)');
          } catch (x) { err = 'ERROR: ' + x; }
          const txt = salida.join('\n---\n');
          const st = rcEstado_(ctx.c) || {};
          const fallas = [];
          if (err) fallas.push(err);
          if (p.ok && !p.ok.test(txt)) fallas.push('faltó ' + p.ok);
          if (p.no && p.no.test(txt)) fallas.push('no debía decir ' + p.no);
          if (p.st) { try { const m = p.st(st); if (m) fallas.push(m); } catch (x) { fallas.push('control: ' + x); } }
          if (fallas.length) bien = false;
          filas.push([e.id, r, k + 1, p.foto !== undefined ? '(foto) ' + (p.foto || 'indicación') : p.u, txt.slice(0, 900), fallas.length ? 'NO' : 'sí', fallas.join('; ')]);
        }
        porCharla.push([e.id, e.desc, r, bien ? 'sí' : 'NO']);
      }
    }
  } finally {
    botText_ = orig.botText_; botButtons_ = orig.botButtons_; rcFoto_ = orig.rcFoto_; rcLeer_ = orig.rcLeer_; cerrarTramite_ = orig.cerrarTramite_;
    TEST_CHAT = testAntes;
  }
  // Hoja de resultados: resumen arriba, detalle abajo
  const ss = ss_();
  let sh = ss.getSheetByName('Examen_recetas');
  if (!sh) sh = ss.insertSheet('Examen_recetas');
  sh.clear();
  const okN = porCharla.filter(function (x) { return x[3] === 'sí'; }).length;
  const out = [['Examen de recetas por chat', Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'), 'versión ' + BOT_VERSION, okN + ' de ' + porCharla.length + ' charlas bien', '', '', ''], ['', '', '', '', '', '', ''],
    ['escenario', 'qué prueba', 'vuelta', 'bien', '', '', '']];
  porCharla.forEach(function (x) { out.push([x[0], x[1], x[2], x[3], '', '', '']); });
  out.push(['', '', '', '', '', '', '']);
  out.push(['escenario', 'vuelta', 'paso', 'escribe el paciente', 'contesta el bot', 'bien', 'por qué no']);
  filas.forEach(function (f) { out.push(f); });
  sh.getRange(1, 1, out.length, 7).setValues(out);
  sh.getRange(1, 1, 1, 7).setFontWeight('bold');
  sh.setColumnWidth(4, 260); sh.setColumnWidth(5, 520); sh.setColumnWidth(7, 260);
  sh.getRange(1, 1, out.length, 7).setWrap(true).setVerticalAlignment('top');
  console.log(okN + ' de ' + porCharla.length + ' charlas bien. Detalle en la hoja Examen_recetas.');
}
