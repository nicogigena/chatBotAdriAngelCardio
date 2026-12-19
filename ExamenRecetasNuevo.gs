/**
 * EXAMEN DE LO NUEVO EN RECETAS (1.9.275 a 1.9.287): charlas cortas con la IA real, sin WhatsApp, solo de lo último que se cambió.
 *
 * Desde la 1.9.555 también trae las charlas viejas de recetas (J1 a J10, R13 y R14, que estaban en ExamenRecetas.gs, ya borrado): con EX_FILTRO_RN vacío corre todo.
 *
 * Cómo usarlo: elegí examenRecetasNuevo y tocá Ejecutar. Corre en lotes de unos 4 minutos que se relanzan solos (examenRecetasNuevoFrenar los corta).
 * Resultado: hoja "Examen_recetas_nuevo" con una fila por charla que se llena a medida que termina cada una (se puede mirar en vivo: la charla entera,
 * paso por paso, con lo que escribe el paciente y lo que contesta el bot) y "Examen_recetas_nuevo_resumen" (una fila por escenario: aprobó X de N,
 * fallas más comunes, costo), que se actualiza en cada pausa. examenRecetasNuevoResumen la rearma en cualquier momento.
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
  // todos los remedios que tiene el estado (en la lista final, en la cola o el que se está completando)
  const todos = function (st) { return (st.lista || []).concat(st.cola || [], st.actual ? [st.actual] : []); };
  return [
    { id: 'J1', desc: 'Una caja de marca: la lee entera (sin "5 5 mg"), pregunta solo cuántas toma y quién la indicó, y la confirma', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\nIlduc 5 | Amlodipina | 5 mg | comprimidos | 30 |  | tomar', ok: /amlodipina.*30 comprimidos/i, no: /5 5 mg/ },
      Object.assign({ ok: /cu[aá]ntas toma por d[ií]a/i }, LISTO),
      // 1.9.528: "quién lo indicó" se pregunta una sola vez; si contesta solo cuántas toma, queda "no sabe" y sigue a la confirmación
      { u: '2', ok: /est[aá] bien/i, no: /5 5 mg|cu[aá]ntas cajas/i, st: function (st) { return String(((st.lista || [])[0] || {}).cajas) === '2' ? '' : 'no calculó 2 cajas por mes'; } },
      { u: 'Sí, enviar', ok: /./ }
    ] },
    { id: 'J2', desc: 'Indicación de otro médico + caja: une todo, saca lo que deja y solo pide confirmar', pasos: [
      { foto: IND, ok: /deja lisinopril/i },
      { foto: 'TIPO: caja\nMEDICO:\nLosacor 50 | Losartán |  | comprimidos | 30 |  | tomar', ok: /losacor/i },
      Object.assign({ ok: /est[aá] bien/i, no: /qui[eé]n le indic|foto de la caja/i, st: function (st) { const a = (st.lista || [])[0] || {}; return String(a.cajas) === '1' && a.foto_ind === 'si' && /^lisinopril$/i.test((st.suspendidos || []).join()) ? '' : 'no unió bien caja e indicación'; } }, LISTO),
      { u: 'Sí, enviar', ok: /./ }
    ] },
    { id: 'J3', desc: 'Varios remedios escritos en un mensaje', pasos: [
      { u: 'necesito amlodipina, enalapril y aspirina', ok: /anotado/i, st: function (st) { return ((st.adjs || [])[0] || { items: [] }).items.length === 3 ? '' : 'no anotó los 3'; } },
      Object.assign({ ok: /anotados estos 3 remedios[\s\S]*amlodipina[\s\S]*enalapril[\s\S]*aspirina/i }, LISTO)
    ] },
    { id: 'J4', desc: 'Nombre mal escrito: propone el correcto', pasos: [
      { u: 'basartan', ok: /anotado/i },
      Object.assign({ ok: /¿Es Valsart[aá]n\?/i }, LISTO),
      { u: 'Sí, Valsartán', ok: /anotado este remedio[\s\S]*valsart[aá]n/i, st: function (st) { return todos(st).some(function (x) { return /valsart/i.test(x.droga); }) && !todos(st).some(function (x) { return /basartan/i.test(x.droga); }) ? '' : 'no corrigió el nombre'; } }
    ] },
    { id: 'J5', desc: 'Escribe todo junto: toma lo que dijo y pregunta solo lo que falta', pasos: [
      { u: 'losartan de 50, tomo una por dia', ok: /anotado/i },
      Object.assign({ ok: /qui[eé]n se lo indic[oó]/i, no: /de cu[aá]ntos miligramos|cu[aá]ntas toma/i }, LISTO),
      // la foto de la caja se pide una sola vez y sin exigir; sin ella, sigue a la lista final
      { u: 'La Dra. Angel', ok: /caja de losart[aá]n|mándeme una foto/i },
      { u: 'No la tengo', ok: /est[aá] bien/i, st: function (st) { return todos(st).some(function (x) { return /50/.test(x.mg || ''); }) ? '' : 'perdió los 50 mg'; } },
      { u: 'Sí, enviar', ok: /./ }
    ] },
    { id: 'J6', desc: '"No sé" los mg: sigue y no se traba en la misma pregunta', pasos: [
      { u: 'aspirina, son pastillas', ok: /anotado/i },
      Object.assign({ ok: /cu[aá]ntas toma por d[ií]a/i }, LISTO),
      { u: 'una por día, la Dra. Angel, no sé los mg, la de siempre', no: /de cu[aá]ntos miligramos/i, st: function (st) { return todos(st).some(function (x) { return /aspirina/i.test(x.droga); }) ? '' : 'se perdió la aspirina'; } }
    ] },
    { id: 'J7', desc: 'Corrige la forma en otra pregunta y no se traba si no entiende', pasos: [
      { u: 'valsartan en gotas', ok: /anotado/i },
      Object.assign({ ok: /frascos|qui[eé]n se lo indic[oó]/i }, LISTO),
      // 1.9.512: el bloque pregunta quién lo indicó y los frascos juntos; ya no hay una pregunta aparte de la forma, así que solo se mira que no se pierda el remedio
      { u: 'perdón, son pastillas', ok: /./, st: function (st) { return todos(st).some(function (x) { return /valsart/i.test(x.droga); }) ? '' : 'se perdió el remedio'; } },
      { u: 'eh', ok: /./ },
      { u: 'mmm', ok: /./, st: function (st) { return todos(st).some(function (x) { return /valsart/i.test(x.droga); }) ? '' : 'se perdió el remedio' ; } }
    ] },
    { id: 'J8', desc: 'Solo la indicación (sin cajas): pide cuántas trae la caja o la foto, que trae lo que falta', pasos: [
      { foto: IND, ok: /losart[aá]n/i },
      Object.assign({ ok: /caja de losart[aá]n|mándeme una foto|trae la caja/i, no: /qui[eé]n le indic/i }, LISTO),
      { foto: 'TIPO: caja\nMEDICO:\nLosacor 50 | Losartán |  | comprimidos | 30 |  | tomar', ok: /est[aá] bien/i, st: function (st) { return String(((st.lista || [])[0] || {}).cajas) === '1' ? '' : 'no calculó la caja'; } },
      { u: 'Sí, enviar', ok: /./ }
    ] },
    { id: 'J9', desc: '"Una a la mañana y otra a la noche" son 2 por día', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\n | Atorvastatina | 20 mg | comprimidos | 30 |  | tomar', ok: /atorvastatina/i },
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { u: 'una a la mañana y otra a la noche, me la indicó la Dra. Angel', ok: /est[aá] bien/i, st: function (st) { return String(((st.lista || [])[0] || {}).cajas) === '2' ? '' : 'no calculó 2 cajas por mes'; } }
    ] },
    { id: 'J10', desc: 'Corrige en el resumen final', pasos: [
      { foto: 'TIPO: caja\nMEDICO:\n | Atorvastatina | 10 mg | comprimidos | 30 |  | tomar', ok: /atorvastatina/i },
      Object.assign({ ok: /por d[ií]a/i }, LISTO),
      { u: '1', ok: /est[aá] bien/i },
      { u: 'Corregir', ok: /qu[eé] quiere cambiar/i },
      { u: 'son 2 cajas por mes', ok: /2 cajas por mes/i, st: function (st) { return String(((st.lista || [])[0] || {}).cajas) === '2' ? '' : 'no corrigió las cajas'; } }
    ] },
    { id: 'R13', desc: 'Pide de nuevo: "sigue con la misma medicación" y repite la anterior', ant: [{ droga: 'Enalapril', mg: '10 mg', forma: 'comprimidos', x_caja: '30', por_dia: '2', cajas: '2' }], inicio: /misma medicaci[oó]n/i, pasos: [
      { u: 'Sí, la misma', ok: /caja de enalapril|mándeme una foto/i },
      { u: 'No la tengo', ok: /cerró la solicitud/i }
    ] },
    { id: 'R14', desc: 'Pide de nuevo con cambios: otra dosis y uno que dejó', ant: [{ droga: 'Enalapril', mg: '10 mg', forma: 'comprimidos', x_caja: '30', por_dia: '2', cajas: '2' }, { droga: 'Amlodipina', mg: '5 mg', forma: 'comprimidos', x_caja: '30', por_dia: '1', cajas: '1' }], inicio: /misma medicaci[oó]n/i, pasos: [
      { u: 'Hubo cambios', ok: /qu[eé] cambi[oó]/i },
      { u: 'ahora tomo una sola de enalapril por día y dejé la amlodipina', ok: /./,
        st: function (st) { return (st.quitados || []).join(' ').indexOf('Amlodipina') >= 0 ? '' : 'no anotó lo que dejó'; } }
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

const EXRN_HOJA = 'Examen_recetas_nuevo';
var EXRN_MIN_POR_LOTE = 3.8;
const EXRN_COLS = ['escenario', 'vuelta', 'qué prueba', 'aprueba', 'qué falló', 'la charla (cada paso: lo que escribe el paciente y lo que contesta el bot)', 'costo US$', 'segundos', 'modelos usados (llamadas)'];

function exRnEscenarios_() { return rcEscenarios_().concat(rnEscenarios_()); }

/** Corta el lote en curso (saca el disparador que lo relanza). Lo hecho queda en la hoja. */
function examenRecetasNuevoFrenar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'exRecetasNuevoLote') ScriptApp.deleteTrigger(t); });
}

/** Arranca el examen: corre en lotes de unos 4 minutos que se relanzan solos (límite de 6 minutos de Apps Script y de 90 de disparadores por día).
 *  Cada charla, una por una, deja su fila en la hoja Examen_recetas_nuevo apenas termina, y el resumen se actualiza en cada pausa. */
function examenRecetasNuevo() {
  const reps = Number(prop_('EX_REPETICIONES')) || 1;
  const filtro = String(prop_('EX_FILTRO_RN') || prop_('EX_FILTRO_RC') || '').split(/[,;\s]+/).map(function (x) { return x.trim().toUpperCase(); }).filter(String);
  const esc = exRnEscenarios_().filter(function (e) { return !filtro.length || filtro.indexOf(e.id.toUpperCase()) >= 0; });
  if (!esc.length) { Logger.log('Ningún escenario para correr. Los ids son: ' + exRnEscenarios_().map(function (e) { return e.id; }).join(', ')); return; }
  examenRecetasNuevoFrenar();
  const ss = ss_(); [EXRN_HOJA, EXRN_HOJA + '_resumen'].forEach(function (nom) { const h = ss.getSheetByName(nom); if (h) ss.deleteSheet(h); });
  PropertiesService.getScriptProperties().setProperty('EXRN_ESTADO', JSON.stringify({ pos: 0, v: reps, ids: esc.map(function (e) { return e.id; }) }));
  exRecetasNuevoLote();
}

/** Parte R de BotHaiku10 (1.9.567, 1.9.568): las charlas de recetas (J1 a J10, R13, R14, N1 a N10), cada una primero con el modelo del bot (H10_VUELTAS_BOT vueltas, 3 por
 *  defecto) y después con Haiku forzado en todas las llamadas (H10_VUELTAS vueltas, 10 por defecto), para ver con las redes del código si Haiku alcanza y cuántos mensajes
 *  salientes suma. Escribe en la misma hoja que las partes A a H (Examen_bothaiku10, mismas columnas) y el resumen (Examen_bothaiku10_resumen) las junta: la columna "en
 *  producción" dice qué modelo hubiera usado el bot en cada llamada. Una corrida de unos 30 a 45 minutos de disparadores: sola en su día. */
function examenBotHaiku10R() {
  const v = exH10Vueltas_(), vb = exH10VueltasBot_(), ids = exRnEscenarios_().map(function (e) { return e.id; });
  exH10QuitarFilas_(ids);
  examenRecetasNuevoFrenar();
  Logger.log('BotHaiku10, parte R: ' + ids.length + ' charlas de recetas, cada una ' + vb + ' vueltas con el modelo del bot y después ' + v + ' con Haiku (' + ids.join(', ') + ').');
  PropertiesService.getScriptProperties().setProperty('EXRN_ESTADO', JSON.stringify({ pos: 0, v: v, vb: vb, mod: 'ambos', hoja: EXH10_HOJA, ids: ids }));
  exRecetasNuevoLote();
}

/** Un lote: sigue donde quedó el anterior. Sin guion bajo porque la usa un disparador. */
function exRecetasNuevoLote() {
  const inicio = Date.now(), p = PropertiesService.getScriptProperties();
  examenRecetasNuevoFrenar();
  let st = null; try { st = JSON.parse(p.getProperty('EXRN_ESTADO') || 'null'); } catch (e) {}
  if (!st) { Logger.log('No hay un examen de recetas en curso (examenRecetasNuevo para empezar).'); return; }
  const ss = ss_(), todos = exRnEscenarios_(), esc = st.ids.map(function (id) { return todos.filter(function (e) { return e.id === id; })[0]; }).filter(Boolean);
  const haiku = st.mod === 'haiku' || st.mod === 'ambos', cols = haiku ? EXCH_CABECERA : EXRN_COLS; // 1.9.567: en modo BotHaiku10 las filas van a la hoja de BotHaiku10 con sus mismas columnas
  let sh = ss.getSheetByName(haiku ? EXH10_HOJA : EXRN_HOJA);
  if (!sh) {
    sh = ss.insertSheet(haiku ? EXH10_HOJA : EXRN_HOJA); sh.getRange(1, 1, 1, cols.length).setValues([cols]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, cols.length).setFontWeight('bold');
    try { if (!haiku) { sh.setColumnWidth(3, 300); sh.setColumnWidth(5, 280); sh.setColumnWidth(6, 640); } } catch (e) {}
  }
  const trabajos = [];
  esc.forEach(function (e) {
    if (st.mod === 'ambos') for (let r = 1; r <= (st.vb || 0); r++) trabajos.push({ e: e, r: r, m: 'bot' }); // primero el modelo del bot y después Haiku
    for (let r = 1; r <= st.v; r++) trabajos.push({ e: e, r: r, m: st.mod === 'ambos' ? 'haiku' : st.mod });
  });
  // Todo queda en memoria: nada por WhatsApp, nada por mail, nada en las hojas de solicitudes ni de errores
  const orig = { botText_: botText_, botButtons_: botButtons_, botLista_: botLista_, rcFoto_: rcFoto_, rcLeer_: rcLeer_, cerrarTramite_: cerrarTramite_, derivar_: derivar_, logError_: logError_, notify_: notify_, iaLlamar_: iaLlamar_ };
  let salida = [], fotoTxt = '', usd = 0, mods = {}, prodM = {}, nmsg = 0;
  botText_ = function (ctx, t) { nmsg++; salida.push(String(t)); return true; };
  botButtons_ = function (ctx, t, b) { nmsg++; salida.push(String(t) + ' [' + (b || []).map(function (x) { return x.title; }).join(' | ') + ']'); return true; };
  botLista_ = function (ctx, t, f) { nmsg++; salida.push(String(t) + ' [' + (f || []).map(function (x) { return x.title; }).join(' | ') + ']'); return true; };
  rcLeer_ = function () { return /TIPO:/i.test(fotoTxt) ? rcLeerTexto_(fotoTxt) : { tipo: fotoTxt ? 'caja' : '', medico: '', items: rcFotoTexto_(fotoTxt) }; };
  rcFoto_ = function () { return rcLeer_().items.filter(function (x) { return !x.suspender; }); };
  cerrarTramite_ = function () { salida.push('(cerró la solicitud)'); };
  derivar_ = function (ctx, motivo, texto, destino) { ctx.c.estado = 'humano'; salida.push('(pasó al equipo (' + (destino || '-') + '): ' + motivo + ')'); if (texto) salida.push(String(texto)); };
  logError_ = function () {}; notify_ = function () {};
  iaLlamar_ = function () { // anota el costo y el modelo de cada llamada
    const u0 = typeof IA_USD === 'number' ? IA_USD : 0;
    if (haiku) { const f0 = EX_MODELO_FORZADO; try { EX_MODELO_FORZADO = null; const mp = modeloPara_(arguments[5], arguments[1]), id = String((mp && mp.id) || ''), kp = /sonnet/.test(id) ? 'Sonnet' : /opus/.test(id) ? 'Opus' : /haiku/.test(id) ? 'Haiku' : (id || '?'); prodM[kp] = (prodM[kp] || 0) + 1; } catch (e) {} finally { EX_MODELO_FORZADO = f0; } } // lo que habría usado producción, sin el forzado
    const res = orig.iaLlamar_.apply(this, arguments);
    usd += Math.max(0, (typeof IA_USD === 'number' ? IA_USD : 0) - u0);
    try { const m = String((IA_ULT_MODELO && IA_ULT_MODELO.id) || ''), kk = /opus/.test(m) ? 'Opus' : /sonnet/.test(m) ? 'Sonnet' : /haiku/.test(m) ? 'Haiku' : (m || '?'); mods[kk] = (mods[kk] || 0) + 1; } catch (e) {}
    return res;
  };
  const testAntes = TEST_CHAT, forzadoAntes = EX_MODELO_FORZADO;
  TEST_CHAT = true; EX_SIN_ESCRIBIR = true;
  try {
    while (st.pos < trabajos.length) {
      if (Date.now() - inicio > EXRN_MIN_POR_LOTE * 60000) {
        p.setProperty('EXRN_ESTADO', JSON.stringify(st));
        ScriptApp.newTrigger('exRecetasNuevoLote').timeBased().after(60 * 1000).create();
        if (haiku) examenBotHaiku10Resumen(); else examenRecetasNuevoResumen();
        Logger.log('Pausa: ' + st.pos + ' de ' + trabajos.length + '. Sigue sola en un minuto.');
        return;
      }
      const j = trabajos[st.pos++], e = j.e, t0 = Date.now();
      p.setProperty('EXRN_ESTADO', JSON.stringify(st));
      usd = 0; mods = {}; prodM = {}; nmsg = 0; fotoTxt = '';
      EX_MODELO_FORZADO = (j.m || st.mod) === 'haiku' ? IA_MODELOS.haiku : null; // en las vueltas del bot, el modelo que elige producción
      const ctx = { c: { wa_id: 'examen_rn', estado: 'bot', consentimiento: 'si', tramite: 'receta', sesion_ts: Date.now(), datos: JSON.stringify({ identificacion: { nombre_apellido: 'Examen' }, receta: { primera_consulta: 'Si' }, _receta_ant: e.ant ? { ts: Date.now() - 90 * 86400000, lista: e.ant } : undefined }) } };
      let bien = true; const conv = [], fallasT = [];
      try { salida = []; if (!e.pasos[0].raro) recetaChatInicio_(ctx, RC_INICIO); if (e.inicio && !e.inicio.test(salida.join('\n'))) { bien = false; fallasT.push('al arrancar: faltó ' + e.inicio); } conv.push('(arranca) ' + salida.join(' / ').slice(0, 300)); }
      catch (err) { fallasT.push('al arrancar: ERROR ' + err); bien = false; }
      for (let k = 0; bien && k < e.pasos.length; k++) {
        const pa = e.pasos[k];
        salida = [];
        let err = '', escribe = '';
        try {
          if (pa.foto !== undefined) { escribe = '(foto) ' + pa.foto.split('\n').slice(2).join(' / '); fotoTxt = pa.foto; recetaChatPaso_(ctx, '', 'media_examen'); }
          else if (pa.frus !== undefined) { escribe = pa.frus; if (!frustracionOfrecer_(ctx, [{ role: 'assistant', content: 'pregunta' }, { role: 'user', content: pa.frus }])) salida.push('(no ofreció pasar con una persona)'); }
          else if (pa.frusResp !== undefined) { escribe = pa.frusResp; if (!frustracionRespuesta_(ctx, { tipo: 'text', texto: pa.frusResp, btn: '' })) salida.push('(no tomó la respuesta al ofrecimiento)'); }
          else if (pa.raro !== undefined) { escribe = '(mensaje de tipo ' + pa.raro.type + ')'; const pm = parseMsg_(Object.assign({ from: 'examen_rn' }, pa.raro)); salida.push('[hub] ' + pm.texto); salida.push(txt_('no_soportado')); }
          else { escribe = pa.u; if (!recetaChatPaso_(ctx, pa.u, '')) salida.push('(el paso de recetas no lo tomó: le hubiera contestado la IA general)'); }
        } catch (x) { err = 'ERROR: ' + x; }
        const txt = salida.join('\n---\n');
        const est = rcEstado_(ctx.c) || {};
        const f = [];
        if (err) f.push(err);
        if (pa.ok && !pa.ok.test(txt)) f.push('faltó ' + pa.ok);
        if (pa.no && pa.no.test(txt)) f.push('no debía decir ' + pa.no);
        if (pa.st) { try { const m = pa.st(est); if (m) f.push(m); } catch (x) { f.push('control: ' + x); } }
        conv.push((k + 1) + '. PACIENTE: ' + escribe.replace(/\n/g, ' / ') + '\n   BOT: ' + txt.replace(/\n---\n/g, ' // ').replace(/\n/g, ' ').slice(0, 700) + (f.length ? '\n   FALLA: ' + f.join('; ') : ''));
        if (f.length) { bien = false; fallasT.push('paso ' + (k + 1) + ': ' + f.join('; ')); }
      }
      const modsTxt = Object.keys(mods).map(function (kk) { return kk + ' x' + mods[kk]; }).join(', ') || '(sin llamadas)';
      if (haiku) sh.appendRow([e.id, j.r, j.m || 'haiku', bien ? 'SÍ' : 'NO', fallasT.join(' | '), nmsg, conv.join('\n').slice(0, 9000), '', '', '', '(las redes de recetas no se miden)', Math.round(usd * 10000) / 10000, Math.round((Date.now() - t0) / 100) / 10, modsTxt,
        Object.keys(prodM).map(function (kk) { return kk + ' x' + prodM[kk]; }).join(', ') || '(sin llamadas)']);
      else sh.appendRow([e.id, j.r, e.desc, bien ? 'SÍ' : 'NO', fallasT.join(' | '), conv.join('\n').slice(0, 9000), Math.round(usd * 10000) / 10000, Math.round((Date.now() - t0) / 100) / 10, modsTxt]);
      p.setProperty('EXRN_ESTADO', JSON.stringify(st));
    }
  } finally {
    botText_ = orig.botText_; botButtons_ = orig.botButtons_; botLista_ = orig.botLista_; rcFoto_ = orig.rcFoto_; rcLeer_ = orig.rcLeer_;
    cerrarTramite_ = orig.cerrarTramite_; derivar_ = orig.derivar_; logError_ = orig.logError_; notify_ = orig.notify_; iaLlamar_ = orig.iaLlamar_;
    TEST_CHAT = testAntes; EX_SIN_ESCRIBIR = false; EX_MODELO_FORZADO = forzadoAntes;
  }
  p.deleteProperty('EXRN_ESTADO');
  if (haiku) { examenBotHaiku10Resumen(); Logger.log('BotHaiku10, parte R terminada: hoja ' + EXH10_HOJA + '_resumen.'); return; }
  examenRecetasNuevoResumen();
  Logger.log('Examen de recetas terminado: hoja ' + EXRN_HOJA + '_resumen.');
}

/** Hoja Examen_recetas_nuevo_resumen: una fila por escenario ("aprobó X de N", qué falló más) y el costo. Se puede ejecutar en cualquier momento. */
function examenRecetasNuevoResumen() {
  const ss = ss_(), sh = ss.getSheetByName(EXRN_HOJA);
  if (!sh || sh.getLastRow() < 2) { Logger.log('Todavía no hay resultados.'); return; }
  const desc = {}; exRnEscenarios_().forEach(function (e) { desc[e.id] = e.desc; });
  const M = {}, orden = []; let usdT = 0, segT = 0, bienT = 0, tot = 0;
  sh.getRange(2, 1, sh.getLastRow() - 1, EXRN_COLS.length).getValues().forEach(function (r) {
    const id = String(r[0]);
    if (!M[id]) { M[id] = { tot: 0, ok: 0, fallas: {}, mods: {} }; orden.push(id); }
    const o = M[id]; o.tot++; tot++; usdT += Number(r[6]) || 0; segT += Number(r[7]) || 0;
    if (r[3] === 'SÍ') { o.ok++; bienT++; } else String(r[4] || '').split(' | ').forEach(function (x) { if (x) { const kk = x.slice(0, 160); o.fallas[kk] = (o.fallas[kk] || 0) + 1; } });
    String(r[8] || '').split(', ').forEach(function (x) { const m = /^(\S+) x(\d+)$/.exec(x); if (m) o.mods[m[1]] = (o.mods[m[1]] || 0) + Number(m[2]); });
  });
  const mal = orden.filter(function (id) { return M[id].ok < M[id].tot; }).length;
  const ancho = 6, filas = [
    ['EXAMEN DE RECETAS POR CHAT', 'versión ' + BOT_VERSION, exRnFecha_(), '', '', ''],
    ['Resultado', bienT + ' de ' + tot + ' charlas bien', (orden.length - mal) + ' escenarios sin fallas, ' + mal + ' con fallas', 'costo US$ ' + Math.round(usdT * 100) / 100, Math.round(segT) + ' s', ''],
    [], ['escenario', 'qué prueba', 'aprobó', 'fallas más comunes', 'llamadas por modelo', '']];
  orden.forEach(function (id) {
    const o = M[id];
    filas.push([id, desc[id] || '', o.ok + ' de ' + o.tot, Object.keys(o.fallas).sort(function (a, b) { return o.fallas[b] - o.fallas[a]; }).slice(0, 3).map(function (x) { return x + ' (' + o.fallas[x] + ')'; }).join(' · '),
      Object.keys(o.mods).map(function (kk) { return kk + ' x' + o.mods[kk]; }).join(', ') || '(sin llamadas)', '']);
  });
  const datos = filas.map(function (f) { const x = f.slice(); while (x.length < ancho) x.push(''); return x.slice(0, ancho); });
  let shR = ss.getSheetByName(EXRN_HOJA + '_resumen');
  if (!shR) shR = ss.insertSheet(EXRN_HOJA + '_resumen'); else shR.clear();
  try { shR.getRange(1, 1, datos.length, 3).setNumberFormat('@'); } catch (e) {}
  shR.getRange(1, 1, datos.length, ancho).setValues(datos);
  shR.getRange(1, 1, 2, ancho).setFontWeight('bold'); shR.getRange(4, 1, 1, ancho).setFontWeight('bold'); shR.setFrozenRows(4);
  try { shR.setColumnWidth(2, 380); shR.setColumnWidth(4, 420); shR.getRange(1, 1, datos.length, ancho).setWrap(true).setVerticalAlignment('top'); } catch (e) {}
  Logger.log(bienT + ' de ' + tot + ' charlas bien, US$ ' + Math.round(usdT * 100) / 100 + '. Detalle en la hoja ' + EXRN_HOJA + '_resumen.');
}
function exRnFecha_() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'); }
