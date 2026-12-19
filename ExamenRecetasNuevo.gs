/**
 * EXAMEN DE LO NUEVO EN RECETAS (1.9.275 a 1.9.287): charlas cortas con la IA real, sin WhatsApp, solo de lo último que se cambió.
 *
 * Desde la 1.9.555 también trae las charlas viejas de recetas (J1 a J10, R13 y R14, que estaban en ExamenRecetas.gs, ya borrado): con EX_FILTRO_RN vacío corre todo.
 *
 * Cómo usarlo: elegí examenRecetasNuevo y tocá Ejecutar. Tarda unos 2 a 4 minutos.
 * Resultado en la hoja "Examen_recetas_nuevo": arriba el resumen (cuántas charlas salieron bien), abajo cada paso con lo que contestó el bot.
 *
 * Qué prueba:
 *  N1  La receta electrónica ("comp. x 50") vale como la caja: no pregunta forma, cuántas trae ni la foto de la caja.
 *  N2  La foto de la caja se pide una sola vez: si contesta otra cosa, sigue sin insistir.
 *  N3  Psicofármaco (aunque lo haya indicado el cabecera anterior): pide la indicación con el aviso del psiquiatra, sin "poco probable".
 *      Lo del cabecera anterior que no es psicofármaco no pide indicación.
 *  N4  Remedio de un especialista: la indicación se pide sin exigirla ("Si tiene...", "no hay problema").
 *  N5  "Las gotas del glaucoma se llaman Krytantek": le cambia el nombre, no agrega otro remedio.
 *  N6  "Losarcor 50 mg" y "Listo" en la misma tanda: el remedio entra en la lista.
 *  N7  Gotas y ampollas: habla de frascos y ampollas, no de cajas ni de ml; la IA mayor mira las presentaciones una sola vez.
 *  N8  Frustración: ofrece pasar con una persona; "No, sigamos" vuelve a la pregunta pendiente.
 *  N9  Frustración: "Sí" pasa el chat a Natalia.
 *  N10 Mensaje que WhatsApp no deja ver ("unsupported"): nota clara en el hub y el bot le pide que lo mande de otra forma.
 *
 * Las fotos se simulan con lo que devolvería la lectura (no se manda imagen). No manda nada por WhatsApp ni mails, no guarda solicitudes.
 * Costo: unos centavos de dólar por vuelta (usa Haiku y, para leer las respuestas largas y las presentaciones, Sonnet).
 * Para correrlo más veces: propiedad EX_REPETICIONES (por ejemplo 3). Para correr solo algunos: EX_FILTRO_RN (por ejemplo "N3,N7").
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

function rnEscenarios_() {
  const LISTO = { u: 'Listo, es todo' };
  const item = function (st, re) { return (st.lista || []).concat(st.cola || [], st.actual ? [st.actual] : []).filter(function (x) { return re.test(String(x.droga || '')); })[0] || {}; };
  const textos = function (st) { return (st.adjs || []).filter(function (a) { return a.tipo === 'texto'; }).reduce(function (n, a) { return n + a.items.length; }, 0); };
  return [
    { id: 'N1', desc: 'Receta electrónica: vale como la caja (forma, cuántas trae y foto salen de la receta)', pasos: [
      { foto: 'TIPO: receta\nMEDICO: Pablo Grosso\n | LEVOTIROXINA | 75 mcg | comp.x 50 |  |  | tomar', ok: /levotiroxina/i },
      { foto: 'TIPO: receta\nMEDICO: Dr. Pablo Grosso\nRIVOTRIL | CLONAZEPAM | 0.5 mg | comp. | 30 |  | tomar', ok: /rivotril|clonazepam/i },
      Object.assign({ ok: /por d[ií]a/i, no: /si son pastillas|pastillas trae|foto de la caja|qui[eé]n se (lo|los) indic/i,
        st: function (st) { const l = item(st, /levotirox/i), r = item(st, /rivotril|clonazepam/i); return l.x_caja === '50' && l.forma === 'comprimidos' && l.foto === 'si' && r.x_caja === '30' && r.foto === 'si' && r.foto_ind === 'si' ? '' : 'no tomó la presentación de la receta: ' + JSON.stringify([l, r]); } }, LISTO),
      { u: 'una de cada una por día, me quedan 10 días', no: /foto de la caja|si tiene a mano la caja|indicaci[oó]n del m[eé]dico/i, ok: /solicitud de recetas|an[aá]lisis/i }
    ] },
    { id: 'N2', desc: 'La foto de la caja se pide una sola vez y sin exigir', pasos: [
      { u: 'enalapril de 10 mg, pastillas', ok: /anotado/i }, // 1.9.499: sin las unidades por caja (escrito con la presentación completa, la foto ya no se pide)
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { u: 'una por día, me la indicó la doctora Angel, la caja trae 30, me quedan 20 días', ok: /si tiene a mano la caja/i, no: /necesita una foto/i },
      { u: 'no sé dónde la dejé', no: /caja de enalapril|foto de la caja/i, ok: /solicitud de recetas|an[aá]lisis|d[ií]as/i,
        st: function (st) { return item(st, /enalapril/i).foto === 'no sabe' ? '' : 'no quedó la foto como "no sabe"'; } }
    ] },
    { id: 'N3', desc: 'Psicofármaco del cabecera anterior: pide la indicación con el aviso del psiquiatra; el losartán del cabecera, no', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\nRivotril | Clonazepam | 0,5 mg | comprimidos | 30 |  | tomar', ok: /rivotril|clonazepam/i },
      { foto: 'TIPO: caja\nMEDICO:\nLosacor | Losartán | 50 mg | comprimidos | 30 |  | tomar', ok: /losacor|losart/i },
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { u: 'el rivotril uno a la noche y el losacor uno a la mañana, los dos me los daba mi médico de cabecera anterior, me quedan 15 días',
        ok: /psicof[aá]rmaco[\s\S]*psiquiatra/i, no: /poco probable|losacor[^.]*indicaci[oó]n|indicaci[oó]n[^.]*losacor/i },
      { u: 'No la tengo', ok: /no hay problema|solicitud de recetas|d[ií]as/i, no: /psicof[aá]rmaco/i }
    ] },
    { id: 'N4', desc: 'Remedio de un especialista: la indicación se pide sin exigirla', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\n | Atorvastatina | 20 mg | comprimidos | 30 |  | tomar', ok: /atorvastat(ina|[ií]n)/i }, // 1.9.554: el catálogo de PAMI dice "atorvastatín"
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { u: 'una por día, me la dio el cardiólogo, me quedan 10 días', ok: /si tiene la (indicaci[oó]n|receta o la hoja)[\s\S]*(no hay problema|no la tengo)/i, no: /necesita (la indicaci|ver la receta)|psicof/i },
      { u: 'No la tengo', ok: /no hay problema|solicitud de recetas/i }
    ] },
    { id: 'N5', desc: '"Las gotas del glaucoma se llaman Krytantek": cambia el nombre, no duplica', pasos: [
      { u: 'En cuanto a las gotas del glaucoma no tengo la receta, pero las uso siempre', ok: /anotado/i },
      { u: 'Las gotas de glaucoma se llaman KRYTANTEK', ok: /cambi[eé][\s\S]*krytantek/i, no: /anotado: krytantek/i,
        st: function (st) { return textos(st) === 1 ? '' : 'quedaron ' + textos(st) + ' remedios escritos'; } }
    ] },
    { id: 'N6', desc: '"Losarcor 50 mg" + "Listo" juntos: el remedio entra', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\nRovartal | Rosuvastatina | 10 mg | comprimidos | 30 |  | tomar', ok: /rovartal|rosuvastatina/i },
      { u: 'Losarcor 50 mg\nListo', ok: /losarcor|losacor|losart[aá]n/i, st: function (st) { return (st.cola || []).length + (st.lista || []).length + (st.actual ? 1 : 0) >= 2 ? '' : 'quedó 1 solo remedio'; } } // puede preguntar "¿Es Losartán?": está bien, el remedio no se perdió
    ] },
    { id: 'N7', desc: 'Gotas y ampollas: frascos y ampollas, sin cajas ni ml', pasos: [
      { u: 'uso krytantek ofteno gotas para el glaucoma', ok: /anotado/i },
      { foto: 'TIPO: caja\nMEDICO:\nRaquiferol D3 | Colecalciferol | 2,5 mg | solución oral |  |  | tomar', ok: /raquiferol/i },
      Object.assign({ ok: /frascos[\s\S]*por mes|ampollas[\s\S]*por mes/i, no: /krytantek[^•\n]*(cajas|ml|envase|miligramos)|raquiferol[^•\n]*(cajas|ml|envase)|¿Es Timolol/i,
        st: function (st) { const k = item(st, /krytantek/i); return k.unidad === 'frasco' || /gota/.test(k.forma || '') ? '' : 'el krytantek no quedó como frasco: ' + JSON.stringify(k); } }, LISTO),
      { u: 'del krytantek uso 2 goteros por mes, me lo da la oftalmóloga; el raquiferol una ampolla por mes, me lo dio la doctora Angel; me quedan 10 días',
        no: /cu[aá]ntas cajas|envase|ml\b/i, st: function (st) { return String(item(st, /krytantek/i).cajas) === '2' ? '' : 'no anotó 2 frascos'; } }
    ] },
    { id: 'N8', desc: 'Frustración: ofrece una persona; "No, sigamos" vuelve a la receta', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\nIlduc | Amlodipina | 5 mg | comprimidos | 30 |  | tomar', ok: /amlodipina|ilduc/i },
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { frus: 'ya te dije que es una por día!! no me entendés nada', ok: /inconvenientes[\s\S]*persona del equipo[\s\S]*S[ií], con una persona/i },
      { frusResp: 'No, sigamos', ok: /sigamos[\s\S]*(por d[ií]a|indic|d[ií]as)/i, no: /pas[oó] al equipo/i }
    ] },
    { id: 'N9', desc: 'Frustración: "Sí" pasa el chat a Natalia', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\n | Metformina | 850 mg | comprimidos | 30 |  | tomar', ok: /metformina/i },
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { frus: 'qué complicado esto, quiero hablar con una persona', ok: /inconvenientes/i },
      { frusResp: 'Sí, por favor', ok: /pas[oó] al equipo \(Natalia\)[\s\S]*persona del equipo/i }
    ] },
    { id: 'N10', desc: '"Unsupported": nota clara y le pide que lo mande de otra forma', pasos: [
      { raro: { type: 'unsupported', errors: [{ code: 131051, title: 'Message type unknown' }] }, ok: /ver una vez[\s\S]*No pude abrir lo que me mand[oó]/i }
    ] }
  ];
}

function examenRecetasNuevo() {
  const inicio = Date.now(), reps = Number(prop_('EX_REPETICIONES')) || 1;
  const filtro = String(prop_('EX_FILTRO_RN') || prop_('EX_FILTRO_RC') || '').split(',').map(function (x) { return x.trim().toUpperCase(); }).filter(String);
  const esc = rcEscenarios_().concat(rnEscenarios_()).filter(function (e) { return !filtro.length || filtro.indexOf(e.id) >= 0; });
  // Todo queda en memoria: nada por WhatsApp, nada por mail, nada en las hojas de solicitudes ni de errores
  const orig = { botText_: botText_, botButtons_: botButtons_, botLista_: botLista_, rcFoto_: rcFoto_, rcLeer_: rcLeer_, cerrarTramite_: cerrarTramite_, derivar_: derivar_, logError_: logError_, notify_: notify_ };
  let salida = [], fotoTxt = '';
  botText_ = function (ctx, t) { salida.push(String(t)); return true; };
  botButtons_ = function (ctx, t, b) { salida.push(String(t) + ' [' + (b || []).map(function (x) { return x.title; }).join(' | ') + ']'); return true; };
  botLista_ = function (ctx, t, f) { salida.push(String(t) + ' [' + (f || []).map(function (x) { return x.title; }).join(' | ') + ']'); return true; };
  rcLeer_ = function () { return /TIPO:/i.test(fotoTxt) ? rcLeerTexto_(fotoTxt) : { tipo: fotoTxt ? 'caja' : '', medico: '', items: rcFotoTexto_(fotoTxt) }; };
  rcFoto_ = function () { return rcLeer_().items.filter(function (x) { return !x.suspender; }); };
  cerrarTramite_ = function () { salida.push('(cerró la solicitud)'); };
  derivar_ = function (ctx, motivo, texto, destino) { ctx.c.estado = 'humano'; salida.push('(pasó al equipo (' + (destino || '-') + '): ' + motivo + ')'); if (texto) salida.push(String(texto)); };
  logError_ = function () {}; notify_ = function () {};
  const filas = [], porCharla = [];
  const testAntes = TEST_CHAT;
  TEST_CHAT = true;
  try {
    for (let r = 1; r <= reps; r++) {
      for (let i = 0; i < esc.length; i++) {
        if (Date.now() - inicio > 5 * 60 * 1000) { filas.push(['', '', '', '', 'Cortó por tiempo: faltaron escenarios', '', '']); r = reps + 1; break; }
        const e = esc[i];
        const ctx = { c: { wa_id: 'examen_rn', estado: 'bot', consentimiento: 'si', tramite: 'receta', sesion_ts: Date.now(), datos: JSON.stringify({ identificacion: { nombre_apellido: 'Examen' }, receta: { primera_consulta: 'Si' }, _receta_ant: e.ant ? { ts: Date.now() - 90 * 86400000, lista: e.ant } : undefined }) } };
        let bien = true;
        try { salida = []; if (!e.pasos[0].raro) recetaChatInicio_(ctx, RC_INICIO); if (e.inicio && !e.inicio.test(salida.join('\n'))) { bien = false; filas.push([e.id, r, 0, '(inicio)', salida.join('\n').slice(0, 600), 'NO', 'faltó ' + e.inicio]); } }
        catch (err) { filas.push([e.id, r, 0, '(inicio)', 'ERROR: ' + err, 'NO', '']); bien = false; }
        for (let k = 0; bien && k < e.pasos.length; k++) {
          const p = e.pasos[k];
          salida = [];
          let err = '', escribe = '';
          try {
            if (p.foto !== undefined) { escribe = '(foto) ' + p.foto.split('\n').slice(2).join(' / '); fotoTxt = p.foto; recetaChatPaso_(ctx, '', 'media_examen'); }
            else if (p.frus !== undefined) { escribe = p.frus; if (!frustracionOfrecer_(ctx, [{ role: 'assistant', content: 'pregunta' }, { role: 'user', content: p.frus }])) salida.push('(no ofreció pasar con una persona)'); }
            else if (p.frusResp !== undefined) { escribe = p.frusResp; if (!frustracionRespuesta_(ctx, { tipo: 'text', texto: p.frusResp, btn: '' })) salida.push('(no tomó la respuesta al ofrecimiento)'); }
            else if (p.raro !== undefined) { escribe = '(mensaje de tipo ' + p.raro.type + ')'; const pm = parseMsg_(Object.assign({ from: 'examen_rn' }, p.raro)); salida.push('[hub] ' + pm.texto); salida.push(txt_('no_soportado')); }
            else { escribe = p.u; if (!recetaChatPaso_(ctx, p.u, '')) salida.push('(el paso de recetas no lo tomó: le hubiera contestado la IA general)'); }
          } catch (x) { err = 'ERROR: ' + x; }
          const txt = salida.join('\n---\n');
          const st = rcEstado_(ctx.c) || {};
          const fallas = [];
          if (err) fallas.push(err);
          if (p.ok && !p.ok.test(txt)) fallas.push('faltó ' + p.ok);
          if (p.no && p.no.test(txt)) fallas.push('no debía decir ' + p.no);
          if (p.st) { try { const m = p.st(st); if (m) fallas.push(m); } catch (x) { fallas.push('control: ' + x); } }
          if (fallas.length) bien = false;
          filas.push([e.id, r, k + 1, escribe, txt.slice(0, 1200), fallas.length ? 'NO' : 'sí', fallas.join('; ')]);
        }
        porCharla.push([e.id, e.desc, r, bien ? 'sí' : 'NO']);
      }
    }
  } finally {
    botText_ = orig.botText_; botButtons_ = orig.botButtons_; botLista_ = orig.botLista_; rcFoto_ = orig.rcFoto_; rcLeer_ = orig.rcLeer_;
    cerrarTramite_ = orig.cerrarTramite_; derivar_ = orig.derivar_; logError_ = orig.logError_; notify_ = orig.notify_;
    TEST_CHAT = testAntes;
  }
  const ss = ss_();
  let sh = ss.getSheetByName('Examen_recetas_nuevo');
  if (!sh) sh = ss.insertSheet('Examen_recetas_nuevo');
  sh.clear();
  const okN = porCharla.filter(function (x) { return x[3] === 'sí'; }).length;
  const out = [['Examen de lo nuevo en recetas', Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'), 'versión ' + BOT_VERSION, okN + ' de ' + porCharla.length + ' charlas bien', '', '', ''], ['', '', '', '', '', '', ''],
    ['escenario', 'qué prueba', 'vuelta', 'bien', '', '', '']];
  porCharla.forEach(function (x) { out.push([x[0], x[1], x[2], x[3], '', '', '']); });
  out.push(['', '', '', '', '', '', '']);
  out.push(['escenario', 'vuelta', 'paso', 'escribe el paciente', 'contesta el bot', 'bien', 'por qué no']);
  filas.forEach(function (f) { out.push(f); });
  sh.getRange(1, 1, out.length, 7).setValues(out);
  sh.getRange(1, 1, 1, 7).setFontWeight('bold');
  sh.setColumnWidth(4, 260); sh.setColumnWidth(5, 560); sh.setColumnWidth(7, 280);
  sh.getRange(1, 1, out.length, 7).setWrap(true).setVerticalAlignment('top');
  console.log(okN + ' de ' + porCharla.length + ' charlas bien. Detalle en la hoja Examen_recetas_nuevo.');
}
