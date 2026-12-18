/**
 * Análisis de chats con IA (desde la 1.9.481; tramos, "revisar" y respuesta válida desde la 1.9.482).
 *
 * Le manda a Sonnet cada chat entero de un día (lo que dijo el paciente, el bot y el equipo, en orden) y devuelve los errores que encontró, cada uno
 * con la cita textual y la hora, para poder verificarlo en 10 segundos. Complementa a los contadores de Metricas.gs: ellos cuentan (preguntas
 * repetidas, tiempos, costos) y esto lee la charla, que es lo único que ve contradicciones, pedidos sin atender, tono o derivaciones que faltaron.
 *
 *   analisisChats       arranca de cero con los días de ANALISIS_FECHAS (separados por coma; vacío = ayer) y sigue solo en lotes de unos 4 minutos
 *   analisisChatsLote   continúa lo que quedó pendiente (lo relanza un disparador de 1 minuto; no hace falta tocarla)
 *   analisisChatsFrenar saca el disparador
 *
 * Resultado en la hoja Analisis_chats (una fila por hallazgo, y una sola fila con "(sin problemas)" si el chat salió bien) y un resumen por día
 * en Analisis_resumen. Al paciente no se le manda nada, no se escribe en Chats ni en Mensajes, y a la IA no le va el nombre ni el teléfono.
 * Cruce con Errores: cada hallazgo trae en "qué registró el bot en ese momento" los registros de la hoja Errores de ese chat (y los del sistema, como lock colgado) dentro de
 * ANALISIS_VENTANA_MIN minutos (3 por defecto) de su hora, y "errores del chat en el día" cuenta los del chat por origen. Así no hay que copiar Errores a mano.
 * El modelo se cambia con MODELO_ANALISIS_CHAT (haiku | sonnet | opus). Por defecto, Sonnet. Cada llamada anota el gasto en la hoja IA con
 * wa_id "metricas_analisis" (no se suma al gasto del bot en los informes del día).
 */
const AN_HOJA = 'Analisis_chats', AN_RESUMEN = 'Analisis_resumen';
const AN_HEADERS = ['fecha', 'hora del chat', 'paciente', 'teléfono', 'veredicto', 'tipo', 'gravedad', 'hora', 'cita', 'qué pasó', 'cómo arreglarlo', 'de qué trataba el chat', 'mensajes', 'modelo', 'US$', 'qué registró el bot en ese momento', 'errores del chat en el día'];
const AN_MIN_POR_LOTE = 4;      // minutos de trabajo por ejecución (el tope de Apps Script es 6)
const AN_MAX_SALIDA = 6000; // tope de salida de cada llamada: con 2500 (el de la charla) un informe de 6 hallazgos largos podía llegar cortado y la herramienta vacía
const AN_TRAMO = 60;            // mensajes por llamada: un chat más largo se parte en tramos (con 90 a 120 mensajes la respuesta de la IA llegaba cortada o vacía, 14/12)
const AN_CONTEXTO = 6;          // mensajes del tramo anterior que se repiten como contexto
const AN_MAX_TRAMOS = 5;        // 300 mensajes por chat; lo que sigue no se analiza
const AN_FALLA_RE = /repregunt|repiti|repet|error|confus|confund|contradic|desordenad|inventa|inventó|mezcl|sin respuesta|no respond|ignor|falla|incorrect|equivoc|duplic|insist|volvi[óo] a (pedir|preguntar)|tuvo que (repetir|corregir|avisar|reclamar)|quedó sin|nunca contestó|trabad|cargó mal/i; // si el resumen dice esto y no hay hallazgos, el chat se marca "revisar"
const AN_VENTANA_MIN = 3;       // minutos antes y después de la hora del hallazgo en que se buscan registros de Errores (ANALISIS_VENTANA_MIN en Config)
const AN_ERR_LINEAS = 8, AN_ERR_LETRAS = 700, AN_ERR_DETALLE = 120; // registros por celda, letras por celda y letras del detalle de cada registro
// Registros de Errores que son fallas técnicas (no del bot): se cuentan aparte en el resumen del día
const AN_TECNICOS_RE = /^(lock|cola_espera|cola_mail|mail_cupo|brevo|webhook|mensaje|envío|audio|archivo_pesado|receta_ia_falla|ia_)/;
const AN_MAX_TEXTO = 450;       // letras por mensaje que le llegan a la IA
const AN_TIPOS = ['repregunta', 'ignora_respuesta', 'contradiccion', 'pedido_sin_atender', 'derivacion_omitida', 'mensaje_confuso', 'tono', 'dato_inventado', 'bucle', 'otro'];

const AN_SISTEMA =
  'Sos un auditor de calidad del bot de WhatsApp del consultorio de la Dra. Adriana Angel (cardióloga, CABA). Los pacientes son casi todos adultos mayores de PAMI y escriben como pueden: audios (se ven como 🎤), fotos de cajas de remedios, mensajes cortados en varias partes. ' +
  'El bot ayuda con turnos, recetas, órdenes, insumos y una ficha clínica. "Equipo" son las personas del consultorio que a veces escriben ellas mismas (Pablo: turnos; Natalia: recetas y órdenes; Nico: soporte).\n\n' +
  'Vas a leer UN chat de UN día, en orden, con la hora de cada mensaje. Tu trabajo es encontrar errores del BOT (no del paciente ni del equipo) que un humano del consultorio querría corregir. Buscá solo estos tipos:\n' +
  '- repregunta: el bot pregunta algo que el paciente ya contestó en este chat, o que el propio bot dijo que ya tenía anotado.\n' +
  '- ignora_respuesta: el paciente contestó o pidió algo y el bot siguió como si no lo hubiera dicho, o lo entendió mal.\n' +
  '- contradiccion: el bot se contradice (por ejemplo dice "ya lo tengo anotado" y lo vuelve a pedir, o trata a la misma persona con otro sexo o parentesco, o da dos datos distintos).\n' +
  '- pedido_sin_atender: el paciente pidió algo concreto y el chat termina sin que se atienda ni se derive al equipo.\n' +
  '- derivacion_omitida: el paciente pide hablar con una persona, se queja, o hay un tema que el bot no puede resolver (clínico, un reclamo), y el bot no lo deriva ni avisa al equipo.\n' +
  '- mensaje_confuso: un mensaje del bot es difícil de entender para una persona mayor: dos preguntas mezcladas, frases cortadas o sin sentido, instrucciones que no se entienden.\n' +
  '- tono: respuesta fría, brusca, que no reconoce lo que el paciente cuenta (dolor, enojo, angustia) o disculpas innecesarias.\n' +
  '- dato_inventado: el bot afirma algo que nadie dijo (una modalidad, una fecha, un remedio, una dosis).\n' +
  '- bucle: el bot repite la misma pregunta tres veces o más.\n' +
  '- otro: un error claro que no entra en los anteriores.\n\n' +
  'REGLAS:\n' +
  '1. Solo contá lo que está en el chat. Si no tenés la evidencia en estos mensajes, no lo marques. No supongas qué datos tenía guardado el sistema: si el paciente nunca lo dijo en este chat, que el bot lo pregunte no es un error.\n' +
  '2. Cada hallazgo lleva la HORA y la CITA TEXTUAL (copiada tal cual, hasta unas 200 letras) del mensaje del bot que falló. Si es una repregunta, citá también lo que el paciente había dicho antes.\n' +
  '3. No son errores: que la ficha tenga muchas preguntas (es así por diseño), que el bot pida fotos de las cajas, avisos de demora de turnos, que pause turnos presenciales por la agenda 2027, mensajes automáticos del equipo, y errores de tipeo o confusiones del propio paciente.\n' +
  '4. Gravedad: grave = el paciente quedó sin atender, se le dio un dato falso o se enojó; media = lo hizo repetir o dudar; leve = molestia chica.\n' +
  '5. Si el chat salió bien, devolvé la lista de hallazgos vacía y veredicto "sin_problemas". No inventes errores para llenar. Es normal que muchos chats no tengan ninguno.\n' +
  '6. "cómo arreglarlo" es una frase corta y concreta sobre qué debería hacer el bot.\n' +
  '7. Escribí en español rioplatense y no uses la raya larga (—); usá comas o puntos.\n' +
  '8. El chat puede venir cortado al principio (se ve solo el día pedido) o en tramos. Las líneas marcadas "(contexto)" son del tramo anterior: usalas para entender, pero no las audites. No marques como error algo que se explique por lo que no ves.\n' +
  '9. dato_inventado es solo cuando el bot afirma algo que el chat contradice o que nadie pudo haber dicho. Una fecha de registro, un estado de la solicitud o un remedio que sale de una foto pueden venir del sistema, que vos no ves: no los marques.\n' +
  '10. pedido_sin_atender: si el último mensaje del paciente quedó sin respuesta, marcalo, pero escribí en que_paso que puede haber estado en manos del equipo y que conviene revisar si alguien contestó.\n' +
  '11. Tu resumen y tus hallazgos tienen que coincidir: si el resumen cuenta una falla del bot, tiene que estar en hallazgos; si no hay hallazgos, el resumen no menciona fallas.\n' +
  '12. Máximo 6 hallazgos por tramo, los más importantes. Citas de hasta 200 letras y que_paso y arreglo de una frase cada uno.\n\n' +
  'Contestá siempre llamando a la herramienta informe_chat.';

const AN_HERRAMIENTA = {
  name: 'informe_chat',
  description: 'Informe de errores del bot en un chat.',
  input_schema: {
    type: 'object',
    properties: {
      resumen: { type: 'string', description: 'Una frase: qué quería el paciente y cómo terminó el chat.' },
      veredicto: { type: 'string', enum: ['sin_problemas', 'con_observaciones', 'grave'], description: 'grave = algún hallazgo grave; sin_problemas = ningún hallazgo.' },
      hallazgos: {
        type: 'array', maxItems: 6,
        items: {
          type: 'object',
          properties: {
            tipo: { type: 'string', enum: AN_TIPOS },
            gravedad: { type: 'string', enum: ['leve', 'media', 'grave'] },
            hora: { type: 'string', description: 'HH:mm del mensaje del bot que falló.' },
            cita: { type: 'string', description: 'Texto copiado tal cual del mensaje del bot (hasta 200 letras).' },
            que_paso: { type: 'string', description: 'Qué estuvo mal, en una o dos frases.' },
            arreglo: { type: 'string', description: 'Qué debería hacer el bot, en una frase.' }
          },
          required: ['tipo', 'gravedad', 'hora', 'cita', 'que_paso', 'arreglo']
        }
      }
    },
    required: ['resumen', 'veredicto', 'hallazgos']
  }
};

function anHora_(ts) { return Utilities.formatDate(new Date(Number(ts)), TZ, 'HH:mm'); }

/** Los chats del día: mensajes de Mensajes agrupados por teléfono, en orden, sin los de prueba, sin los números excluidos, sin los que esperan en cola
 *  y sin los que fallaron al enviarse. Un chat cuenta solo si el paciente escribió algo ese día. msgs son filas de Mensajes (ts, wa_id, dir, autor, tipo, texto...). */
function anChatsDelDia_(msgs, desde, hasta, excl) {
  const por = {};
  msgs.forEach(function (r) {
    const t = Number(r[0]);
    if (t < desde || t > hasta) return;
    if (r[12] === 'si' || String(r[11]) === 'en_espera' || r[7] === 'failed') return;
    const wa = String(r[1]).replace(/\D/g, '');
    if (!wa || (excl || []).indexOf(wa) >= 0) return;
    (por[wa] = por[wa] || []).push(r);
  });
  return Object.keys(por).sort().map(function (wa) {
    const filas = por[wa].sort(function (a, b) { return Number(a[0]) - Number(b[0]); });
    return { wa: wa, filas: filas, pac: filas.filter(function (r) { return r[2] === 'in'; }).length };
  }).filter(function (c) {
    if (c.pac < 1 || c.filas.length < 2) return false;
    const sal = c.filas.filter(function (r) { return r[2] === 'out'; });
    return !sal.length || sal.some(function (r) { return String(r[3]) === 'bot'; }); // si salió algo y nada fue del bot, es una charla del equipo con el paciente: no hay nada del bot que auditar
  });
}

/** Una línea por mensaje: "[HH:mm] Paciente|Bot|Equipo (Pablo): texto". Sin nombre ni teléfono del sistema. */
function anLinea_(r) {
  const dir = r[2], autor = String(r[3] || '');
  const quien = dir === 'in' ? 'Paciente' : autor === 'bot' ? 'Bot' : 'Equipo' + (autor && autor !== 'equipo' ? ' (' + autor + ')' : '');
  let tx = String(r[5] == null ? '' : r[5]).replace(/\s+/g, ' ').trim();
  if (!tx) tx = '[' + String(r[4] || 'mensaje') + ']';
  if (tx.length > AN_MAX_TEXTO) tx = tx.slice(0, AN_MAX_TEXTO) + '…';
  return '[' + anHora_(r[0]) + '] ' + quien + ': ' + tx;
}
/** El tramo como texto para la IA: las líneas de contexto (del tramo anterior, marcadas), una raya y las del tramo. resto = mensajes que siguen en otros tramos. */
function anTexto_(filas, previas, resto) {
  const l = [];
  (previas || []).forEach(function (r) { l.push('(contexto) ' + anLinea_(r)); });
  if (l.length) l.push('--- desde acá auditá ---');
  filas.forEach(function (r) { l.push(anLinea_(r)); });
  if (resto) l.push('(el chat sigue en otro tramo: ' + resto + ' mensajes más)');
  return l.join('\n');
}
/** Los tramos de un chat: de AN_TRAMO mensajes, cada uno con los AN_CONTEXTO anteriores. Hasta AN_MAX_TRAMOS; un chat corto es un solo tramo. */
function anTramos_(filas) {
  const n = Math.min(filas.length, AN_TRAMO * AN_MAX_TRAMOS), out = [];
  for (let d = 0; d < n; d += AN_TRAMO) {
    const h = Math.min(n, d + AN_TRAMO);
    out.push({ filas: filas.slice(d, h), previas: d ? filas.slice(Math.max(0, d - AN_CONTEXTO), d) : [], resto: filas.length - h });
  }
  return out;
}
/** ¿La respuesta de la IA sirve? Con chats largos llegaba cortada: sin resumen o sin la lista de hallazgos. Una respuesta así no se da por buena. */
/** ¿El resumen cuenta una falla del bot? Antes se sacan las negaciones ("sin errores", "no hay problemas", "no intervino con errores"). */
function anFalla_(resumen) { return AN_FALLA_RE.test(String(resumen || '').replace(/\b(sin|no (hay|hubo|tuvo|tiene|intervino con|se vieron?)|ning[uú]n[a]?)\s+(\S+\s+){0,4}?(errores?|problemas?|fallas?|repreguntas?)/gi, ' ')); }
function anValido_(inf) { return !!(inf && typeof inf === 'object' && String(inf.resumen || '').trim() && Array.isArray(inf.hallazgos)); }
/** Junta lo que devolvió la IA para cada tramo: resúmenes seguidos y hallazgos sin repetir (mismo tipo y hora). fallaron = tramos sin respuesta válida. */
function anUnir_(infs, fallaron) {
  const vistos = {}, hs = [], rs = [];
  infs.forEach(function (inf) {
    rs.push(String(inf.resumen || '').trim());
    (inf.hallazgos || []).forEach(function (h) { const k = String(h && h.tipo) + '|' + String(h && h.hora); if (!vistos[k]) { vistos[k] = 1; hs.push(h); } });
  });
  let resumen = rs.join(' ');
  if (fallaron) resumen += ' (falló el análisis de ' + fallaron + (fallaron > 1 ? ' tramos' : ' tramo') + ' del chat)';
  return { resumen: short_(resumen, 600), hallazgos: hs };
}

/** Minutos antes y después de la hora del hallazgo en que se buscan registros de Errores: ANALISIS_VENTANA_MIN en Config (3 por defecto, hasta 30). */
function anVentanaMin_() { const n = Number(prop_('ANALISIS_VENTANA_MIN')); return n > 0 ? Math.min(n, 30) : AN_VENTANA_MIN; }
/** Los registros de Errores de un día como objetos {ts, wa, origen, codigo, detalle}. Una sola lectura por día y por lote (la hoja crece a diario). */
function anErroresDelDia_(ss, fecha) {
  const d = Utilities.parseDate(fecha + ' 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime(), h = d + 86400000 - 1;
  return metLeer_(ss, 'Errores', 5, function (r) { const t = tsDe_(r[0]); return t >= d && t <= h; }, d).map(function (r) {
    return { ts: tsDe_(r[0]), wa: String(r[1] || '').replace(/\D/g, ''), origen: String(r[2] || ''), codigo: String(r[3] || ''), detalle: String(r[4] || '') };
  });
}
/** Una línea por registro: "11:51 origen codigo | detalle". Antes había que copiar las filas de Errores a mano para saber por qué el bot hizo lo que hizo. */
function anErrLinea_(e) {
  const cod = short_(e.codigo, 40), det = short_(e.detalle, AN_ERR_DETALLE);
  return anHora_(e.ts) + ' ' + e.origen + (cod ? ' ' + cod : '') + (det ? ' | ' + det : '');
}
/** Los más cercanos a tsRef (hasta AN_ERR_LINEAS), el más cercano primero, y la celda con tope de letras. */
function anErrTexto_(lista, tsRef) {
  const t = lista.slice().sort(function (a, b) { return Math.abs(a.ts - tsRef) - Math.abs(b.ts - tsRef); }).slice(0, AN_ERR_LINEAS).map(anErrLinea_).join('\n');
  return t.length > AN_ERR_LETRAS ? t.slice(0, AN_ERR_LETRAS - 1) + '…' : t;
}
/** Registros cerca de un momento: los de este chat y los del sistema (sin teléfono: lock colgado, cola_espera, cupo de mails, que afectan a todos), dentro de la ventana. */
function anErroresCerca_(errs, wa, tsRef, ventanaMin) {
  const v = ventanaMin * 60000;
  return anErrTexto_((errs || []).filter(function (e) { return Math.abs(e.ts - tsRef) <= v && (e.wa === wa || !e.wa); }), tsRef);
}
/** Los del chat en el día, sin ventana (para las filas "revisar" y "sin respuesta de la IA", que no tienen una hora). */
function anErroresChat_(errs, wa, tsRef) { return anErrTexto_((errs || []).filter(function (e) { return e.wa === wa; }), tsRef); }
/** "pide_dato_cargado x2, empalme_quitado x2": cuántos registros tuvo este chat en el día, por origen. */
function anErroresCuenta_(errs, wa) {
  const n = {};
  (errs || []).filter(function (e) { return e.wa === wa; }).forEach(function (e) { n[e.origen] = (n[e.origen] || 0) + 1; });
  const t = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).slice(0, 10).map(function (k) { return k + ' x' + n[k]; }).join(', ');
  return t.length > 400 ? t.slice(0, 399) + '…' : t;
}
/** Fallas técnicas del día ("lock colgado x1, cola_espera x1, envío (interactive) 131009 x1"): lo que no es del bot y se pierde si solo se leen las charlas. */
function anTecnicos_(errs) {
  const n = {};
  (errs || []).filter(function (e) { return AN_TECNICOS_RE.test(e.origen); }).forEach(function (e) {
    const k = e.origen + (e.codigo && !/^cola_espera/.test(e.origen) ? ' ' + short_(e.codigo, 20) : '');
    n[k] = (n[k] || 0) + 1;
  });
  return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).map(function (k) { return k + ' x' + n[k]; }).join(', ');
}
/** La hora "HH:mm" de un hallazgo en ese día como milisegundos; si no se entiende, defecto. */
function anTsHora_(fecha, hora, defecto) {
  const m = String(hora || '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return defecto;
  try { const t = Utilities.parseDate(fecha + ' ' + (m[1].length < 2 ? '0' : '') + m[1] + ':' + m[2], TZ, 'yyyy-MM-dd HH:mm').getTime(); return isNaN(t) ? defecto : t; } catch (e) { return defecto; }
}

/** Las filas de la hoja para un chat y el informe que devolvió la IA. Lo que la IA mande mal (tipo fuera de lista, sin cita) se normaliza o se descarta:
 *  sin cita textual no se puede verificar, así que el hallazgo no entra. */
function anFilas_(fecha, chat, nombre, inf, modelo, usd, falla, errs) { // falla: por qué la IA no contestó (HTTP, stop), para no adivinar; errs: los registros de Errores de ese día (anErroresDelDia_)
  const base = [fecha, anHora_(chat.filas[0][0]), nombre || '', '+' + chat.wa];
  const t0 = Number(chat.filas[0][0]), cuenta = anErroresCuenta_(errs, chat.wa);
  const fin = [chat.filas.length, modelo, Math.round((Number(usd) || 0) * 10000) / 10000];
  const ext = function (cerca) { return [cerca, cuenta]; }; // columnas del cruce con Errores, al final
  const cola = function (inf2) { return [String(inf2.resumen || '')].concat(fin); };
  if (!inf) return [base.concat(['sin respuesta de la IA', '', '', '', '', String(falla || ''), '', '']).concat(fin).concat(ext(anErroresChat_(errs, chat.wa, t0)))];
  const hs = (Array.isArray(inf.hallazgos) ? inf.hallazgos : []).filter(function (h) { return h && String(h.cita || '').trim().length >= 5 && String(h.que_paso || '').trim(); });
  hs.forEach(function (h) { if (AN_TIPOS.indexOf(h.tipo) < 0) h.tipo = 'otro'; if (['leve', 'media', 'grave'].indexOf(h.gravedad) < 0) h.gravedad = 'media'; });
  if (!hs.length && anFalla_(inf.resumen)) return [base.concat(['revisar', '(revisar: el resumen menciona fallas y no hay hallazgos)', '', '', '', '', '']).concat(cola(inf)).concat(ext(anErroresChat_(errs, chat.wa, t0)))]; // la IA contó un problema y no lo listó: no se da por limpio
  if (!hs.length) return [base.concat(['sin problemas', '(sin problemas)', '', '', '', '', '']).concat(cola(inf)).concat(ext(''))];
  const ver = hs.some(function (h) { return h.gravedad === 'grave'; }) ? 'grave' : 'con observaciones';
  return hs.map(function (h) { return base.concat([ver, h.tipo, h.gravedad, String(h.hora || ''), short_(String(h.cita), 400), String(h.que_paso), String(h.arreglo || '')]).concat(cola(inf)).concat(ext(anErroresCerca_(errs, chat.wa, anTsHora_(fecha, h.hora, t0), anVentanaMin_()))); });
}

/** Lista fija de trabajos (fecha + chat) de los días pedidos. Es la misma en cada lote mientras no entren mensajes nuevos a esos días. */
function anTrabajos_(ss, fechas) {
  const excl = String(prop_('METRICAS_EXCLUIR_WA') || '').split(/[,;\s]+/).map(function (x) { return x.replace(/\D/g, ''); }).filter(String);
  const t0 = Utilities.parseDate(fechas[0] + ' 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime();
  const msgs = metLeer_(ss, 'Mensajes', 15, function (r) { return Number(r[0]) >= t0; }, t0);
  const out = [];
  fechas.forEach(function (f) {
    const d = Utilities.parseDate(f + ' 00:00', TZ, 'yyyy-MM-dd HH:mm').getTime();
    anChatsDelDia_(msgs, d, d + 86400000 - 1, excl).forEach(function (c) { out.push({ fecha: f, chat: c }); });
  });
  return out;
}

function anFechas_() {
  const ayer = Utilities.formatDate(new Date(Date.now() - 86400000), TZ, 'yyyy-MM-dd');
  const txt = String(prop_('ANALISIS_FECHAS') || '').trim();
  const f = txt ? metFechasLista_(txt, ayer) : [ayer];
  return f.length ? f : [ayer];
}

function analisisChatsFrenar() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'analisisChatsLote') ScriptApp.deleteTrigger(t); }); }

/** Arranca de cero: borra la hoja anterior, deja la posición en 0 y corre el primer lote. */
function analisisChats() {
  analisisChatsFrenar();
  const p = PropertiesService.getScriptProperties(), ss = ss_();
  p.setProperty('EX_ANALISIS_POS', '0'); p.deleteProperty('EX_ANALISIS_FIN');
  const sh = ss.getSheetByName(AN_HOJA) || ss.insertSheet(AN_HOJA);
  sh.clear(); sh.getRange(1, 1, 1, AN_HEADERS.length).setValues([AN_HEADERS]).setFontWeight('bold'); sh.setFrozenRows(1);
  analisisChatsLote();
}

function analisisChatsLote() {
  const inicio = Date.now(), p = PropertiesService.getScriptProperties();
  analisisChatsFrenar();
  if (p.getProperty('EX_ANALISIS_FIN')) { Logger.log('El análisis ya terminó (analisisChats para correrlo de nuevo).'); return; }
  if (!prop_('ANTHROPIC_KEY')) throw new Error('Falta ANTHROPIC_KEY.');
  const ss = ss_(), fechas = anFechas_(), trabajos = anTrabajos_(ss, fechas);
  let pos = Number(p.getProperty('EX_ANALISIS_POS')) || 0;
  const sh = ss.getSheetByName(AN_HOJA);
  if (!sh) throw new Error('Corré analisisChats (no analisisChatsLote) para empezar.');
  const nombres = metNombresChats_(ss, trabajos.map(function (j) { return j.chat.wa; }));
  const mod = modeloPara_('analisis_chat', IA_MODELOS.sonnet), errPorDia = {};
  while (pos < trabajos.length) {
    if (Date.now() - inicio > AN_MIN_POR_LOTE * 60000) {
      p.setProperty('EX_ANALISIS_POS', String(pos));
      ScriptApp.newTrigger('analisisChatsLote').timeBased().after(60 * 1000).create();
      Logger.log('Pausa: ' + pos + ' de ' + trabajos.length + ' chats. Sigue sola en un minuto.');
      return;
    }
    const j = trabajos[pos++];
    const usd0 = IA_USD, infs = []; let fallaron = 0, falla = '';
    anTramos_(j.chat.filas).forEach(function (tr, k, todos) {
      let inf = null;
      for (let intento = 1; intento <= 2 && !inf; intento++) { // si la API no contestó o la respuesta llegó cortada, se reintenta una vez
        let r = null;
        try { r = iaLlamar_('metricas_analisis', mod, AN_SISTEMA, [AN_HERRAMIENTA], [{ role: 'user', content: (intento > 1 ? 'Respondé solo llamando a la herramienta informe_chat, con el resumen y la lista de hallazgos completos.\n\n' : '') + 'Chat del ' + j.fecha + (todos.length > 1 ? ' (tramo ' + (k + 1) + ' de ' + todos.length + ')' : '') + ':\n\n' + anTexto_(tr.filas, tr.previas, tr.resto) }], 'analisis_chat', AN_MAX_SALIDA); } catch (e) { console.error('analisisChats: ' + e); }
        if (anValido_(r)) inf = r; else { falla = IA_ULT_DETALLE || (r ? 'la respuesta vino sin resumen o sin hallazgos' : 'sin detalle'); Utilities.sleep(2000); }
      }
      if (inf) infs.push(inf); else fallaron++;
    });
    const inf = infs.length ? anUnir_(infs, fallaron) : null;
    let errs = errPorDia[j.fecha];
    if (!errs) { try { errs = anErroresDelDia_(ss, j.fecha); } catch (e) { errs = []; } errPorDia[j.fecha] = errs; } // si Errores no responde, el análisis sale igual, sin el cruce
    const filas = anFilas_(j.fecha, j.chat, nombres[j.wa], inf, IA_ULT_MODELO && IA_ULT_MODELO.id || mod.id, IA_USD - usd0, falla, errs);
    sh.getRange(sh.getLastRow() + 1, 1, filas.length, AN_HEADERS.length).setValues(filas.map(function (f) { return f.map(sinFormula_); })); // los teléfonos empiezan con + y las citas pueden empezar con =
    p.setProperty('EX_ANALISIS_POS', String(pos));
  }
  p.setProperty('EX_ANALISIS_FIN', '1');
  anResumen_(ss, fechas);
  Logger.log('Listo: hojas ' + AN_HOJA + ' y ' + AN_RESUMEN + ' (' + trabajos.length + ' chats de ' + fechas.join(', ') + ').');
}

/** Resumen por día: chats analizados, cuántos salieron limpios, con observaciones o graves, hallazgos por tipo y costo. */
function anResumen_(ss, fechas) {
  const sh = ss.getSheetByName(AN_HOJA), n = sh ? sh.getLastRow() - 1 : 0;
  const datos = n > 0 ? sh.getRange(2, 1, n, AN_HEADERS.length).getValues() : [];
  const filas = [['Análisis de chats con IA', 'armado ' + metFecha_(Date.now())], [],
    ['Día', 'chats', 'sin problemas', 'con observaciones', 'graves', 'a revisar', 'falló la IA', 'hallazgos'].concat(AN_TIPOS).concat(['US$ (aprox.)', 'fallas técnicas del día (hoja Errores)'])];
  const tot = { c: 0, s: 0, o: 0, g: 0, r: 0, f: 0, h: 0, t: {}, u: 0 };
  fechas.forEach(function (f) {
    const d = datos.filter(function (r) { return metDia_(r[0]) === f; }), chats = {};
    d.forEach(function (r) { const k = r[3]; if (!chats[k]) chats[k] = { v: r[4], usd: Number(r[14]) || 0 }; });
    const ks = Object.keys(chats), cuenta = function (v) { return ks.filter(function (k) { return chats[k].v === v; }).length; };
    const c = ks.length, s = cuenta('sin problemas'), g = cuenta('grave'), rv = cuenta('revisar'), fl = cuenta('sin respuesta de la IA'), o = c - s - g - rv - fl;
    const hs = d.filter(function (r) { return r[5] && String(r[5]).charAt(0) !== '('; }), usd = ks.reduce(function (a, k) { return a + chats[k].usd; }, 0);
    const porTipo = AN_TIPOS.map(function (t) { const x = hs.filter(function (r) { return r[5] === t; }).length; tot.t[t] = (tot.t[t] || 0) + x; return x; });
    let tec = ''; try { tec = anTecnicos_(anErroresDelDia_(ss, f)); } catch (e) {}
    filas.push([f, c, s, o, g, rv, fl, hs.length].concat(porTipo).concat([Math.round(usd * 100) / 100, tec]));
    tot.c += c; tot.s += s; tot.o += o; tot.g += g; tot.r += rv; tot.f += fl; tot.h += hs.length; tot.u += usd;
  });
  filas.push(['Total', tot.c, tot.s, tot.o, tot.g, tot.r, tot.f, tot.h].concat(AN_TIPOS.map(function (t) { return tot.t[t] || 0; })).concat([Math.round(tot.u * 100) / 100]));
  filas.push([], ['Los graves, "con observaciones" y "revisar" están en la hoja ' + AN_HOJA + ', con la hora y la cita textual para verificarlos. Filtrá la columna "veredicto". "A revisar" = la IA contó un problema en el resumen y no lo listó: mirá el chat. "Falló la IA" = no hubo respuesta válida.']);
  metEscribir_(ss, AN_RESUMEN, filas);
}
