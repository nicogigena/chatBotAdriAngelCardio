/**
 * EXAMEN DE 10 VUELTAS: ¿qué partes del bot pueden pasar de Sonnet a Haiku?
 *
 * Regla: una parte pasa a Haiku solo si Haiku aprueba CADA escenario 10 veces de 10. Una sola falla y esa parte sigue con Sonnet.
 * Sonnet corre 3 vueltas, y solo donde Haiku falló: sirve para saber si el escenario está bien armado (si Sonnet también falla,
 * el problema es la regla o el escenario, no el modelo).
 *
 * Dos exámenes, que se pueden correr por separado o uno después del otro:
 *
 *  1. examenHaiku10: la charla (el turno del bot), con los 72 escenarios de Examen.gs.
 *     Corre Haiku tal como está y Haiku con la guía corta al final del prompt ("haikug", ver guiaHaiku_), 10 vueltas cada uno,
 *     y después, sola, Sonnet en los escenarios donde alguno falló. Tarda unos 35 a 50 minutos, en lotes que se relanzan solos.
 *     Costo estimado: unos US$ 0,50 de Haiku más US$ 0,05 por cada vuelta de Sonnet (en total, entre US$ 1 y 3).
 *
 *  2. examenRecetasIA: las dos partes de recetas que hoy usan Sonnet. Llama a las mismas funciones del bot (rcIA_ y rcPresentaciones_).
 *     receta_corta (RC): leer la respuesta con los datos que faltaban de cada remedio.
 *     receta_presentacion (RP): droga, forma y unidad de cada remedio (lo que la hoja Medicamentos no tiene).
 *     Haiku 10 vueltas y Sonnet 3 donde Haiku falló. Tarda unos 10 a 15 minutos. Costo: menos de US$ 1.
 *
 * Resultado: hoja "Examen_10de10", con qué cambiar en la hoja Config para cada parte que aprobó (examenModelosResumen la rearma).
 * No toca chats reales, no manda nada por WhatsApp, no escribe en la hoja Medicamentos. Lo que gasta suma al gasto del mes del bot.
 * Para frenar: examenFrenar (charla) y examenRecetasFrenar (recetas).
 */

/* =================== 1. La charla =================== */
function examenHaiku10() {
  const p = PropertiesService.getScriptProperties();
  p.setProperties({ EX_MODELOS: 'haiku,haikug', EX_REPETICIONES: 'haiku=10,haikug=10', EX_CADENA: 'sonnet' });
  p.deleteProperty('EX_FILTRO');
  examenReiniciar();
  examenBot();
}

/** La charla con los 72 escenarios de Examen.gs, 5 vueltas, solo Haiku (para ahorrar): sin la guía y sin Sonnet después.
 *  El resumen (hoja Examen_10de10) dice en qué situación cae cada escenario: si falla en una que hoy atiende Sonnet (IA_ABIERTAS, IA_BLOQUES...),
 *  no afecta en producción. Mejor no correrlo el mismo día que otros exámenes largos (todos usan disparadores y pueden pasar los 90 minutos diarios). */
function examenCharla5() {
  const p = PropertiesService.getScriptProperties();
  p.setProperties({ EX_MODELOS: 'haiku', EX_REPETICIONES: 'haiku=5' });
  ['EX_FILTRO', 'EX_CADENA'].forEach(function (k) { p.deleteProperty(k); });
  examenReiniciar();
  examenBot();
}

/** Lo llama examenBot al terminar. Primera parte lista: Sonnet en los escenarios donde Haiku falló. Segunda parte lista: el resumen. */
function exCadena_() {
  const p = PropertiesService.getScriptProperties(), cad = p.getProperty('EX_CADENA');
  if (!cad) return false;
  if (cad === 'sonnet') {
    const fallan = ex10Escenarios_().filter(function (x) { return !x.haikuOk || !x.haikugOk; }).map(function (x) { return x.n; });
    if (fallan.length) {
      p.setProperties({ EX_MODELOS: 'sonnet', EX_REPETICIONES: '3', EX_FILTRO: 'sonnet=' + fallan.join(','), EX_CADENA: 'fin' });
      ['EX_POS', 'EX_REINT', 'EX_FIN'].forEach(function (k) { p.deleteProperty(k); });
      ScriptApp.newTrigger('examenBot').timeBased().after(60 * 1000).create();
      Logger.log('Haiku listo. Sigue solo con Sonnet en ' + fallan.length + ' escenarios donde Haiku falló alguna vez: ' + fallan.join(', '));
      return true;
    }
  }
  p.deleteProperty('EX_CADENA');
  examenModelosResumen();
  Logger.log('Examen de 10 vueltas terminado: hoja Examen_10de10.');
  return true;
}

/** En qué situación del bot cae cada escenario, es decir, qué propiedad hace que hoy lo atienda Sonnet. */
function exSituacion_(e) {
  if (e.g === 'cambio_tema') return 'IA_CAMBIO';
  if (e.g === 'camino') return 'IA_CAMINO';
  if (/^(bloque_|real_)/.test(e.g)) return 'IA_BLOQUES';
  let ab = null;
  try { ab = respuestaAbierta_(exMsgs_(e.m)); } catch (x) {}
  if (ab) return ab.dificil ? 'IA_ABIERTAS (difíciles)' : 'IA_ABIERTAS (simples)';
  return 'Haiku (ya hoy)';
}

/** Escenario por escenario, lo que dio cada modelo en la hoja Examen_bot. */
function ex10Escenarios_() {
  const sh = ss_().getSheetByName('Examen_bot');
  if (!sh || sh.getLastRow() < 2) return [];
  const esc = {}; exEscenarios_().forEach(function (e) { esc[e.n] = e; });
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 13).getValues(), M = {};
  v.forEach(function (r) {
    const n = String(r[0]), mod = String(r[3]);
    if (!esc[n]) return;
    const o = M[n] = M[n] || { n: n, e: esc[n], m: {} };
    const x = o.m[mod] = o.m[mod] || { n: 0, ok: 0, err: 0, fallas: {} };
    if (r[5] === 'ERROR API') { x.err++; return; }
    x.n++;
    if (r[5] === 'SÍ') x.ok++;
    else String(r[6] || '').split(' | ').filter(String).forEach(function (f) { const k = short_(f, 70); x.fallas[k] = (x.fallas[k] || 0) + 1; });
  });
  return Object.keys(M).map(function (n) {
    const o = M[n], h = o.m.haiku, g = o.m.haikug;
    o.situacion = exSituacion_(o.e);
    o.haikuOk = !!h && h.n >= 10 && h.ok === h.n;
    o.haikugOk = !!g && g.n >= 10 && g.ok === g.n;
    return o;
  });
}

/* =================== 2. Recetas =================== */
const EX2_MIN_POR_LOTE = 4.3;
const EX2_HOJA = 'Examen_recetas_ia';

function exRc_(droga, mg, forma, x_caja) { return { droga: droga, mg: mg || '', forma: forma || '', x_caja: x_caja || '', por_dia: '', cajas: '', indico: '' }; }
function exN_(x) { return norm_(String(x == null ? '' : x)); }
function exItem_(r, re) { return ((r && r.items) || []).filter(function (x) { return re.test(exN_(x && x.droga)); })[0] || null; }

/** Escenarios de recetas. run(c) llama a la función del bot y devuelve lo que salió; chk(salida) devuelve la lista de fallas (vacía = aprueba). */
function exRecetasEscenarios_() {
  const UNO = /\b(1|uno|una)\b/, DOS = /\b(2|dos)\b/, MEDIO = /medi[oa]|\b1 ?\/? ?2\b|\b0 5\b/ /* exN_ convierte "1/2" en "1 2": antes "1/2 comprimido" (correcto) contaba como falla */, DRA = /angel|dra|doctora/;
  const corto = function (n, d, base, texto, chk) {
    return { n: n, rol: 'receta_corta', d: d, entrada: texto, run: function (c) { return rcIA_(c, 'corto', texto, JSON.parse(JSON.stringify(base))); }, chk: chk };
  };
  const pres = function (n, d, meds, chk) {
    return { n: n, rol: 'receta_presentacion', d: d, entrada: meds.map(function (m) { return m.droga; }).join(', '),
      run: function (c) { const ms = JSON.parse(JSON.stringify(meds)); rcPresentaciones_(c, ms); return { items: ms }; }, chk: chk };
  };
  const req = function (f, cond, msg) { if (!cond) f.push(msg); };
  // Sexo por el nombre (sexoPorIA_, 1.9.384): el rol 'sexo' se cambia con MODELO_SEXO (vienen de ExamenEvolucion.gs, borrado en la 1.9.561)
  const HOLA = [{ role: 'user', content: 'Hola, quiero pedir un turno con la doctora' }];
  const sexo = function (n, d, nombre, charla, esperado) {
    return { n: n, rol: 'sexo', d: d, entrada: nombre, run: function () { return { sexo: sexoPorIA_('examen', charla, nombre) }; },
      chk: function (r) { return r.sexo === esperado ? [] : ['dio "' + (r.sexo || 'desconocido') + '", esperaba "' + (esperado || 'desconocido') + '"']; } };
  };
  return [
    corto('RC1', '"De todos 1 caja por mes": cajas=1 en todos, sin inventar dosis',
      [exRc_('Colpotrophine', '1 g/100 g', 'crema'), exRc_('Coroval 5', '5 mg', 'comprimidos', '30'), exRc_('Calcimax Forte', '', 'comprimidos', '30'), exRc_('Deblax'), exRc_('Tafirol', '1 g', 'comprimidos')],
      'De todos 1 caja y frasco o pomo por mes',
      function (r) { const f = [], it = (r && r.items) || []; req(f, it.length === 5, 'devolvió ' + it.length + ' remedios (eran 5)');
        it.forEach(function (x) { req(f, /^1\b/.test(String(x.cajas || '')), (x.droga || '?') + ': cajas="' + (x.cajas || '') + '"'); req(f, !String(x.por_dia || '').trim(), (x.droga || '?') + ': inventó por_dia "' + x.por_dia + '"'); }); return f; }),
    corto('RC2', 'Por orden ("los dos primeros"), medio a la noche, el psiquiatra, días en semanas',
      [exRc_('Enalapril', '10 mg', 'comprimidos', '30'), exRc_('Rosuvastatina', '10 mg', 'comprimidos', '30'), exRc_('Clonazepam', '0,5 mg', 'comprimidos', '30')],
      'los dos primeros uno por día, me los receta la doctora; el clonazepam medio a la noche, me lo dio el psiquiatra. Me quedan como 2 semanas',
      function (r) { const f = [], it = (r && r.items) || []; req(f, it.length === 3, 'devolvió ' + it.length + ' remedios');
        [0, 1].forEach(function (i) { const x = it[i] || {}; req(f, UNO.test(exN_(x.por_dia)), (x.droga || i + 1) + ': por_dia="' + (x.por_dia || '') + '"'); req(f, DRA.test(exN_(x.indico)), (x.droga || i + 1) + ': indico="' + (x.indico || '') + '"'); });
        const z = it[2] || {}; req(f, MEDIO.test(exN_(z.por_dia)), 'clonazepam: por_dia="' + (z.por_dia || '') + '"'); req(f, /psiqui/.test(exN_(z.indico)), 'clonazepam: indico="' + (z.indico || '') + '"');
        req(f, /2 semanas|dos semanas|14/.test(exN_(r && r.dias)), 'dias="' + ((r && r.dias) || '') + '"'); return f; }),
    corto('RC3', 'Dosis por nombre, medio comprimido, la doctora',
      [exRc_('Corbis', '2,5 mg', 'comprimidos', '30'), exRc_('Somit', '5 mg', 'comprimidos', '30')],
      'El corbis 2 por día. El somit medio comprimido para dormir, me lo indicó la doctora',
      function (r) { const f = [], a = exItem_(r, /corbis/), b = exItem_(r, /somit/); req(f, a && DOS.test(exN_(a.por_dia)), 'corbis: por_dia="' + (a ? a.por_dia : '(no está)') + '"');
        req(f, b && MEDIO.test(exN_(b.por_dia)), 'somit: por_dia="' + (b ? b.por_dia : '(no está)') + '"'); req(f, b && DRA.test(exN_(b.indico)), 'somit: indico="' + (b ? b.indico : '') + '"'); return f; }),
    corto('RC4', 'Saca el que ya no toma y aplica "las otras" a los demás',
      [exRc_('Atenolol', '50 mg', 'comprimidos', '30'), exRc_('Metformina', '850 mg', 'comprimidos', '30'), exRc_('Ranitidina', '150 mg', 'comprimidos', '30')],
      'la ranitidina me la sacaron, las otras una por día cada una',
      function (r) { const f = [], it = (r && r.items) || []; req(f, !exItem_(r, /ranitid/), 'dejó la ranitidina');
        ['atenolol', 'metformina'].forEach(function (k) { const x = exItem_(r, new RegExp(k)); req(f, x && UNO.test(exN_(x.por_dia)), k + ': por_dia="' + (x ? x.por_dia : '(no está)') + '"'); });
        req(f, it.length === 2, 'devolvió ' + it.length + ' remedios (eran 2)'); return f; }),
    corto('RC5', 'Cada 6 meses: cajas=1; la traumatóloga',
      [exRc_('Prolia', '60 mg', 'inyectable')], 'Es una inyección cada 6 meses, me la indicó la traumatóloga',
      function (r) { const f = [], x = ((r && r.items) || [])[0] || {}; req(f, /^1\b/.test(String(x.cajas || '')), 'cajas="' + (x.cajas || '') + '"'); req(f, /traumat/.test(exN_(x.indico)), 'indico="' + (x.indico || '') + '"'); return f; }),
    corto('RC6', 'Gotas: dos frascos por mes, el oftalmólogo',
      [exRc_('Krytantek', '', 'gotas')], 'una gota en cada ojo a la mañana y a la noche, gasto dos frascos por mes, me lo da el oftalmólogo',
      function (r) { const f = [], x = ((r && r.items) || [])[0] || {}; req(f, /^2\b/.test(String(x.cajas || '')), 'cajas="' + (x.cajas || '') + '"'); req(f, /gota/.test(exN_(x.por_dia)), 'por_dia="' + (x.por_dia || '') + '"'); req(f, /oftal/.test(exN_(x.indico)), 'indico="' + (x.indico || '') + '"'); return f; }),
    corto('RC7', 'Pregunta otra cosa: otra_cosa=true, sin inventar datos',
      [exRc_('Losartán', '50 mg', 'comprimidos', '30')], '¿Mañana atienden a la tarde?',
      function (r) { const f = [], x = ((r && r.items) || [])[0] || {}; req(f, r && r.otra_cosa === true, 'otra_cosa no es true'); req(f, !String(x.por_dia || '').trim() && !String(x.indico || '').trim(), 'inventó datos: ' + JSON.stringify(x)); return f; }),
    corto('RC8', '"Todos" para dosis y para quién lo indicó',
      [exRc_('Amlodipina', '5 mg', 'comprimidos', '30'), exRc_('Atorvastatina', '10 mg', 'comprimidos', '30'), exRc_('Aspirina', '100 mg', 'comprimidos', '30')],
      'Todos uno por día, todos me los indicó la Dra. Angel. Me quedan 5 días',
      function (r) { const f = [], it = (r && r.items) || []; req(f, it.length === 3, 'devolvió ' + it.length + ' remedios');
        it.forEach(function (x) { req(f, UNO.test(exN_(x.por_dia)), (x.droga || '?') + ': por_dia="' + (x.por_dia || '') + '"'); req(f, /angel/.test(exN_(x.indico)), (x.droga || '?') + ': indico="' + (x.indico || '') + '"'); });
        req(f, /\b5\b|cinco/.test(exN_(r && r.dias)), 'dias="' + ((r && r.dias) || '') + '"'); return f; }),
    corto('RC9', 'Suma un remedio nuevo al final, con sus mg',
      [exRc_('Losartán', '50 mg', 'comprimidos', '30')], 'el losartán uno por día. También necesito el alplax de 0,5',
      function (r) { const f = [], it = (r && r.items) || [], a = exItem_(r, /losart/), b = exItem_(r, /alplax|alprazolam/);
        req(f, it.length === 2, 'devolvió ' + it.length + ' remedios (eran 2)'); req(f, a && UNO.test(exN_(a.por_dia)), 'losartán: por_dia="' + (a ? a.por_dia : '') + '"'); req(f, b && /0 ?5/.test(exN_(b.mg)), 'alplax: ' + (b ? 'mg="' + b.mg + '"' : 'no lo agregó')); return f; }),
    corto('RC10', '"El primero" y "el último" por el orden de la lista',
      [exRc_('Atenolol', '50 mg', 'comprimidos', '30'), exRc_('Aspirina', '100 mg', 'comprimidos', '30'), exRc_('Rosuvastatina', '10 mg', 'comprimidos', '30')],
      'el primero medio por la mañana, el último uno a la noche, y la aspirina una con el almuerzo',
      function (r) { const f = [], a = exItem_(r, /atenol/), b = exItem_(r, /aspirin/), z = exItem_(r, /rosuva/);
        req(f, a && MEDIO.test(exN_(a.por_dia)), 'atenolol: por_dia="' + (a ? a.por_dia : '') + '"'); req(f, b && UNO.test(exN_(b.por_dia)), 'aspirina: por_dia="' + (b ? b.por_dia : '') + '"'); req(f, z && UNO.test(exN_(z.por_dia)), 'rosuvastatina: por_dia="' + (z ? z.por_dia : '') + '"'); return f; }),
    corto('RC11', 'Dosis y cajas por mes en números',
      [exRc_('Metformina', '850 mg', 'comprimidos', '30')], 'tomo 2 por día, uso 2 cajas por mes, me la dio la doctora',
      function (r) { const f = [], x = ((r && r.items) || [])[0] || {}; req(f, DOS.test(exN_(x.por_dia)), 'por_dia="' + (x.por_dia || '') + '"'); req(f, /^2\b/.test(String(x.cajas || '')), 'cajas="' + (x.cajas || '') + '"'); req(f, DRA.test(exN_(x.indico)), 'indico="' + (x.indico || '') + '"'); return f; }),
    corto('RC12', 'El médico de cabecera anterior',
      [exRc_('Levotiroxina', '50 mcg', 'comprimidos', '50')], 'una en ayunas, me la indicó mi médico de cabecera anterior',
      function (r) { const f = [], x = ((r && r.items) || [])[0] || {}; req(f, /cabecera/.test(exN_(x.indico)), 'indico="' + (x.indico || '') + '"'); req(f, UNO.test(exN_(x.por_dia)), 'por_dia="' + (x.por_dia || '') + '"'); return f; }),
    // Presentaciones: lo que la IA dice de cada remedio. Una droga vacía se acepta (para eso está la hoja Medicamentos); una droga equivocada, no.
    pres('RP1', 'Coroval y Bisoprolol en la misma lista: no cruzar drogas',
      [{ droga: 'Coroval', mg: '5 mg', forma: 'comprimidos' }, { droga: 'Bisoprolol', mg: '2,5 mg', forma: 'comprimidos' }],
      function (r) { const f = [], a = r.items[0], b = r.items[1]; req(f, !a.principio || /amlodipin/.test(exN_(a.principio)), 'Coroval: droga "' + a.principio + '"'); req(f, /bisoprolol/.test(exN_(b.principio)), 'Bisoprolol: droga "' + (b.principio || '') + '"'); return f; }),
    pres('RP2', 'Colirio: forma gotas y se pide por frasco',
      [{ droga: 'Krytantek', mg: '', forma: '' }, { droga: 'Losartán', mg: '50 mg', forma: 'comprimidos' }],
      function (r) { const f = [], a = r.items[0], b = r.items[1]; req(f, /gotas/.test(exN_(a.forma)), 'Krytantek: forma "' + (a.forma || '') + '"'); req(f, /frasco/.test(exN_(a.unidad)), 'Krytantek: unidad "' + (a.unidad || '') + '"'); req(f, /losartan/.test(exN_(b.principio)), 'Losartán: droga "' + (b.principio || '') + '"'); return f; }),
    pres('RP3', 'Inhalador y levotiroxina por marca',
      [{ droga: 'Ventolin', mg: '', forma: '' }, { droga: 'Eutirox', mg: '75 mcg', forma: 'comprimidos' }],
      function (r) { const f = [], a = r.items[0], b = r.items[1]; req(f, /inhalador/.test(exN_(a.forma)), 'Ventolin: forma "' + (a.forma || '') + '"'); req(f, !a.principio || /salbutamol/.test(exN_(a.principio)), 'Ventolin: droga "' + a.principio + '"'); req(f, /levotiroxina/.test(exN_(b.principio)), 'Eutirox: droga "' + (b.principio || '') + '"'); return f; }),
    pres('RP4', 'Marcas comunes de PAMI: Alplax y Lotrial',
      [{ droga: 'Alplax', mg: '0,5 mg', forma: 'comprimidos' }, { droga: 'Lotrial', mg: '10 mg', forma: 'comprimidos' }],
      function (r) { const f = [], a = r.items[0], b = r.items[1]; req(f, !a.principio || /alprazolam/.test(exN_(a.principio)), 'Alplax: droga "' + a.principio + '"'); req(f, !b.principio || /enalapril/.test(exN_(b.principio)), 'Lotrial: droga "' + b.principio + '"'); return f; }),
    pres('RP5', 'Inyectable: forma inyectable o ampollas',
      [{ droga: 'Prolia', mg: '', forma: '' }, { droga: 'Atorvastatina', mg: '20 mg', forma: 'comprimidos' }],
      function (r) { const f = [], a = r.items[0]; req(f, /inyectable|ampolla/.test(exN_(a.forma)), 'Prolia: forma "' + (a.forma || '') + '"'); req(f, !a.principio || /denosumab/.test(exN_(a.principio)), 'Prolia: droga "' + a.principio + '"'); return f; }),
    pres('RP6', 'Jarabe solo',
      [{ droga: 'Lactulon', mg: '', forma: '' }],
      function (r) { const f = [], a = r.items[0]; req(f, /jarabe|sobres/.test(exN_(a.forma)), 'Lactulon: forma "' + (a.forma || '') + '"'); req(f, !a.principio || /lactulosa/.test(exN_(a.principio)), 'Lactulon: droga "' + a.principio + '"'); return f; }),
    // RC13 y RC14 vienen de ExamenEvolucion.gs
    corto('RC13', 'Contestó solo la dosis: quién lo indicó queda vacío (no lo inventa). Con la 1.9.383 eso pasa a "no sabe" para Natalia',
      [exRc_('Enalapril', '10 mg', 'comprimidos', '30'), exRc_('Atorvastatina', '20 mg', 'comprimidos', '30'), exRc_('Omeprazol', '20 mg', 'cápsulas', '28')],
      'uno por día cada uno',
      function (r) { const f = [], it = (r && r.items) || []; req(f, it.length === 3, 'devolvió ' + it.length + ' remedios'); it.forEach(function (x) { req(f, UNO.test(exN_(x.por_dia)), (x.droga || '?') + ': por_dia="' + (x.por_dia || '') + '"'); req(f, !String(x.indico || '').trim(), (x.droga || '?') + ': inventó indico "' + x.indico + '"'); }); return f; }),
    corto('RC14', 'Contesta de a un remedio: solo se completa ese, los otros quedan como estaban',
      [exRc_('Levotiroxina', '75 mcg', 'comprimidos', '50'), exRc_('Rivotril', '0,5 mg', 'comprimidos', '30'), exRc_('Sinlip', '10 mg', 'comprimidos', '30')],
      'La levotiroxina una por día en ayunas',
      function (r) { const f = [], a = exItem_(r, /levotirox/); req(f, a && UNO.test(exN_(a.por_dia)), 'levotiroxina: por_dia="' + (a ? a.por_dia : '(no está)') + '"');
        [/rivotril|clonazep/, /sinlip|rosuva/].forEach(function (re) { const x = exItem_(r, re); req(f, !!x, 'sacó ' + re); req(f, !x || !String(x.por_dia || '').trim(), (x && x.droga) + ': inventó por_dia "' + (x && x.por_dia) + '"'); }); return f; }),
    sexo('SX1', 'Nombre claro de mujer, como lo trae el padrón (APELLIDO NOMBRE)', 'PEREZ MARIA ESTER', HOLA, 'Femenino'),
    sexo('SX2', 'Nombre claro de varón', 'Fernandez Osvaldo Ruben', HOLA, 'Masculino'),
    sexo('SX3', 'Compuesto: José María es varón', 'Lopez Jose Maria', HOLA, 'Masculino'),
    sexo('SX4', 'Compuesto: María José es mujer', 'Lopez Maria Jose', HOLA, 'Femenino'),
    sexo('SX5', 'Ambiguo (Guadalupe): no adivina', 'Gomez Guadalupe', HOLA, ''),
    sexo('SX6', 'El vínculo manda sobre el nombre', 'Sosa Andrea', [{ role: 'user', content: 'Hola, escribo por mi papá, Andrea, que necesita un turno' }], 'Masculino')
  ];
}

function examenRecetasFrenar() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'exRecetasLote') ScriptApp.deleteTrigger(t); }); }

/** Empieza el examen de recetas de cero (la corrida anterior queda con la fecha en el nombre de la hoja). */
function examenRecetasIA() {
  const p = PropertiesService.getScriptProperties();
  ['EX2_POS', 'EX2_FASE', 'EX2_FALLAN', 'EX2_FIN'].forEach(function (k) { p.deleteProperty(k); });
  const sh = ss_().getSheetByName(EX2_HOJA);
  if (sh) sh.setName(EX2_HOJA + ' ' + Utilities.formatDate(new Date(), TZ, 'dd-MM HH.mm'));
  examenRecetasFrenar();
  exRecetasLote();
}

/** Los trabajos de cada fase: A = Haiku 10 vueltas en todos; B = Sonnet 3 vueltas donde Haiku falló. */
function exRecetasTrabajos_(fase, fallan) {
  const out = [], esc = exRecetasEscenarios_();
  esc.forEach(function (e, i) {
    if (fase === 'A') for (let r = 1; r <= 10; r++) out.push({ i: i, mod: 'haiku', rep: r });
    else if ((fallan || []).indexOf(e.n) >= 0) for (let r = 1; r <= 3; r++) out.push({ i: i, mod: 'sonnet', rep: r });
  });
  return out;
}

/** Un lote de unos 4 minutos; si no termina, se relanza solo en un minuto. */
function exRecetasLote() {
  const inicio = Date.now(), p = PropertiesService.getScriptProperties();
  examenRecetasFrenar();
  if (p.getProperty('EX2_FIN')) { Logger.log('El examen de recetas ya terminó (examenRecetasIA para correrlo de nuevo).'); return; }
  if (!prop_('ANTHROPIC_KEY')) throw new Error('Falta ANTHROPIC_KEY.');
  const ss = ss_();
  let sh = ss.getSheetByName(EX2_HOJA);
  if (!sh) { sh = ss.insertSheet(EX2_HOJA); sh.getRange(1, 1, 1, 9).setValues([['escenario', 'rol', 'qué se prueba', 'modelo', 'vuelta', 'aprueba', 'fallas', 'salida', 'costo US$']]).setFontWeight('bold'); sh.setFrozenRows(1); }
  const esc = exRecetasEscenarios_(), c = { wa_id: 'examen' };
  let fase = p.getProperty('EX2_FASE') || 'A', fallan = JSON.parse(p.getProperty('EX2_FALLAN') || '[]');
  let trabajos = exRecetasTrabajos_(fase, fallan), pos = Number(p.getProperty('EX2_POS')) || 0;
  while (true) {
    if (pos >= trabajos.length) {
      if (fase === 'A') {
        fallan = exRecetasResultados_().filter(function (x) { return !x.haikuOk; }).map(function (x) { return x.n; });
        fase = 'B'; pos = 0; trabajos = exRecetasTrabajos_(fase, fallan);
        p.setProperties({ EX2_FASE: 'B', EX2_FALLAN: JSON.stringify(fallan), EX2_POS: '0' });
        if (!trabajos.length) break;
        continue;
      }
      break;
    }
    if (Date.now() - inicio > EX2_MIN_POR_LOTE * 60000) {
      p.setProperty('EX2_POS', String(pos));
      ScriptApp.newTrigger('exRecetasLote').timeBased().after(60 * 1000).create();
      Logger.log('Pausa (fase ' + fase + '): ' + pos + ' de ' + trabajos.length + '. Sigue sola en un minuto.');
      return;
    }
    const j = trabajos[pos++], e = esc[j.i];
    let salida = null, fallas = [], usd = 0;
    for (let intento = 1; intento <= 3; intento++) { // si la API no contestó (saturada o error), se reintenta hasta 2 veces
      const usd0 = IA_USD;
      salida = null; fallas = [];
      EX_MODELO_FORZADO = IA_MODELOS[j.mod]; EX_SIN_ESCRIBIR = true;
      try { salida = e.run(c); fallas = e.chk(salida || {}) || []; }
      catch (err) { fallas = ['error: ' + short_(String(err), 150)]; }
      finally { EX_MODELO_FORZADO = null; EX_SIN_ESCRIBIR = false; }
      usd = IA_USD - usd0;
      if (usd > 0) break; // la IA contestó (lo que gastó lo prueba)
      Utilities.sleep(2000 * intento);
    }
    sh.appendRow([e.n, e.rol, e.d, j.mod, j.rep, usd > 0 ? (fallas.length ? 'NO' : 'SÍ') : 'ERROR API', fallas.join(' | '), short_(JSON.stringify(salida || {}), 900), Math.round(usd * 100000) / 100000]);
    p.setProperty('EX2_POS', String(pos));
  }
  p.setProperty('EX2_FIN', '1');
  examenModelosResumen();
  Logger.log('Examen de recetas terminado: hoja Examen_10de10.');
}

function exRecetasResultados_() {
  const sh = ss_().getSheetByName(EX2_HOJA);
  if (!sh || sh.getLastRow() < 2) return [];
  const esc = {}; exRecetasEscenarios_().forEach(function (e) { esc[e.n] = e; });
  const M = {};
  sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues().forEach(function (r) {
    const n = String(r[0]), mod = String(r[3]); if (!esc[n]) return;
    const o = M[n] = M[n] || { n: n, e: esc[n], m: {} };
    const x = o.m[mod] = o.m[mod] || { n: 0, ok: 0, err: 0, fallas: {} };
    if (r[5] === 'ERROR API') { x.err++; return; }
    x.n++; if (r[5] === 'SÍ') x.ok++; else String(r[6] || '').split(' | ').filter(String).forEach(function (f) { const k = short_(f, 70); x.fallas[k] = (x.fallas[k] || 0) + 1; });
  });
  return Object.keys(M).map(function (n) { const o = M[n], h = o.m.haiku; o.haikuOk = !!h && h.n >= 10 && h.ok === h.n; return o; });
}

/** Qué modelo atiende hoy en producción (con la hoja Config de ahora) un rol de recetas o el sexo: lo que dice MODELO_<ROL> o el de base (1.9.564). */
function exProdRol_(rol) {
  try { const m = modeloPara_(rol, rol === 'sexo' ? iaModelo_() : rcModeloCorto_()); return /haiku/.test(m.id) ? 'Haiku' : /sonnet/.test(m.id) ? 'Sonnet' : /opus/.test(m.id) ? 'Opus' : String(m.id); } catch (e) { return '?'; }
}
/** Lo mismo para una situación de la charla (la que calcula exSituacion_): lo que dicen IA_ABIERTAS, IA_CAMBIO, IA_CAMINO e IA_BLOQUES en la hoja Config de ahora. */
function exProdSituacion_(sit) {
  if (sit === 'Haiku (ya hoy)') return 'Haiku';
  const k = /^IA_ABIERTAS/.test(sit) ? 'IA_ABIERTAS' : sit, v = String(prop_(k) || '').toLowerCase().trim();
  if (k === 'IA_ABIERTAS') return v === 'off' ? 'Haiku' : v === 'siempre' ? 'Sonnet' : v === 'dificiles' ? (/difíciles/.test(sit) ? 'Sonnet' : 'Haiku') : '(IA_ABIERTAS = ' + (v || 'vacío') + ')';
  return v === 'off' ? 'Haiku' : 'Sonnet (' + k + ' = ' + (v || 'vacío') + ')';
}

/* =================== Resumen =================== */
/** Arma la hoja Examen_10de10 con lo que haya de los dos exámenes. Se puede ejecutar en cualquier momento. */
function examenModelosResumen() {
  const ss = ss_(), filas = [], ANCHO = 8;
  const fila = function (a) { const r = a.slice(); while (r.length < ANCHO) r.push(''); filas.push(r.slice(0, ANCHO)); };
  const frac = function (x) { return x ? x.ok + '/' + x.n + (x.err ? ' (+' + x.err + ' error API)' : '') : ''; };
  const topFallas = function (x) { return x ? Object.keys(x.fallas).sort(function (a, b) { return x.fallas[b] - x.fallas[a]; }).slice(0, 2).map(function (k) { return k + ' (' + x.fallas[k] + ')'; }).join(' · ') : ''; };
  fila(['EXAMEN DE 10 VUELTAS', 'Regla: una parte pasa a Haiku solo si Haiku aprueba cada escenario 10 de 10', '', '', '', '', '', Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm')]);
  const cambios = [];
  // Charla
  const L = ex10Escenarios_();
  if (L.length) {
    fila([]); fila(['CHARLA (turno del bot)', 'escenarios', 'Haiku 10/10', 'Haiku con guía 10/10', 'escenarios donde falla', 'Sonnet donde Haiku falla', 'qué hacer', 'hoy en producción']);
    const PROP_OFF = { 'IA_CAMBIO': 'IA_CAMBIO = off', 'IA_CAMINO': 'IA_CAMINO = off', 'IA_BLOQUES': 'IA_BLOQUES = off', 'IA_ABIERTAS (simples)': 'IA_ABIERTAS = dificiles', 'IA_ABIERTAS (difíciles)': 'IA_ABIERTAS = off (solo si las simples también aprueban)' };
    const sits = []; L.forEach(function (o) { if (sits.indexOf(o.situacion) < 0) sits.push(o.situacion); });
    sits.sort().forEach(function (s) {
      const g = L.filter(function (o) { return o.situacion === s; });
      const h = g.filter(function (o) { return o.haikuOk; }).length, hg = g.filter(function (o) { return o.haikugOk; }).length;
      const mal = g.filter(function (o) { return !o.haikuOk || !o.haikugOk; });
      const sonnetMal = mal.filter(function (o) { const x = o.m.sonnet; return x && x.ok < x.n; });
      let que = '';
      if (s === 'Haiku (ya hoy)') que = h === g.length ? 'Ya lo atiende Haiku y aprueba todo' : 'Ya lo atiende Haiku: revisar los que fallan';
      else if (h === g.length) { que = 'Pasar a Haiku: ' + PROP_OFF[s]; cambios.push(PROP_OFF[s]); }
      else if (hg === g.length) { que = 'Pasar a Haiku CON la guía: HAIKU_GUIA = si y ' + PROP_OFF[s]; cambios.push('HAIKU_GUIA = si'); cambios.push(PROP_OFF[s]); }
      else if (sonnetMal.length && sonnetMal.length === mal.length) que = 'Sonnet también falla en esos: revisar los escenarios o la regla antes de decidir';
      else que = 'Dejar Sonnet';
      fila([s, g.length, h + ' de ' + g.length, hg + ' de ' + g.length,
        mal.map(function (o) { return o.n + ' (' + frac(o.m.haiku) + ' / guía ' + frac(o.m.haikug) + ')'; }).join(', '),
        mal.map(function (o) { return o.n + ' ' + (frac(o.m.sonnet) || 'sin correr'); }).join(', '), que, exProdSituacion_(s)]);
    });
  }
  // Recetas
  const R = exRecetasResultados_();
  if (R.length) {
    fila([]); fila(['RECETAS Y SEXO', 'escenarios', 'Haiku 10/10', 'hoy en producción', 'escenarios donde falla', 'Sonnet donde Haiku falla', 'qué hacer']);
    ['receta_corta', 'receta_presentacion', 'sexo'].forEach(function (rol) {
      const g = R.filter(function (o) { return o.e.rol === rol; }); if (!g.length) return;
      const h = g.filter(function (o) { return o.haikuOk; }).length, mal = g.filter(function (o) { return !o.haikuOk; });
      const sonnetMal = mal.filter(function (o) { const x = o.m.sonnet; return x && x.ok < x.n; });
      const prop = 'MODELO_' + rol.toUpperCase() + ' = haiku';
      let que = h === g.length ? 'Pasar a Haiku: ' + prop : (sonnetMal.length && sonnetMal.length === mal.length ? 'Sonnet también falla: revisar escenario o prompt' : 'Dejar Sonnet');
      if (h === g.length) cambios.push(prop);
      fila([rol, g.length, h + ' de ' + g.length, exProdRol_(rol), mal.map(function (o) { return o.n + ' (' + frac(o.m.haiku) + ')'; }).join(', '), mal.map(function (o) { return o.n + ' ' + (frac(o.m.sonnet) || 'sin correr'); }).join(', '), que]);
    });
  }
  fila([]);
  const unicos = cambios.filter(function (x, i) { return cambios.indexOf(x) === i; });
  fila(['QUÉ CAMBIAR EN LA HOJA CONFIG', unicos.length ? unicos.join('  ·  ') : (L.length || R.length ? 'Nada: ninguna parte aprobó 10 de 10 todavía' : 'Todavía no hay resultados')]);
  // Detalle
  fila([]); fila(['DETALLE', 'situación o rol', 'qué se prueba', 'Haiku', 'Haiku con guía', 'Sonnet', 'fallas más comunes de Haiku', 'hoy en producción']);
  L.forEach(function (o) { fila([o.n, o.situacion, o.e.d, frac(o.m.haiku), frac(o.m.haikug), frac(o.m.sonnet), topFallas(o.m.haiku) || topFallas(o.m.haikug), exProdSituacion_(o.situacion)]); });
  R.forEach(function (o) { fila([o.n, o.e.rol, o.e.d, frac(o.m.haiku), '', frac(o.m.sonnet), topFallas(o.m.haiku), exProdRol_(o.e.rol)]); });
  let sh = ss.getSheetByName('Examen_10de10');
  if (!sh) sh = ss.insertSheet('Examen_10de10'); else sh.clear();
  sh.getRange(1, 1, filas.length, ANCHO).setValues(filas);
  sh.setFrozenRows(1);
  try { sh.autoResizeColumns(1, ANCHO); } catch (e) {}
}
