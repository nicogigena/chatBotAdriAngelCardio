/**
 * Análisis de chats con IA (desde la 1.9.481).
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
 * El modelo se cambia con MODELO_ANALISIS_CHAT (haiku | sonnet | opus). Por defecto, Sonnet. Cada llamada anota el gasto en la hoja IA con
 * wa_id "metricas_analisis" (no se suma al gasto del bot en los informes del día).
 */
const AN_HOJA = 'Analisis_chats', AN_RESUMEN = 'Analisis_resumen';
const AN_HEADERS = ['fecha', 'hora del chat', 'paciente', 'teléfono', 'veredicto', 'tipo', 'gravedad', 'hora', 'cita', 'qué pasó', 'cómo arreglarlo', 'de qué trataba el chat', 'mensajes', 'modelo', 'US$'];
const AN_MIN_POR_LOTE = 4;      // minutos de trabajo por ejecución (el tope de Apps Script es 6)
const AN_MAX_LINEAS = 220;      // un chat más largo se corta y se avisa a la IA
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
  '8. El chat puede venir cortado al principio (se ve solo el día pedido) o al final (si es muy largo). No marques como error algo que se explique por lo que no ves.\n\n' +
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
        type: 'array',
        items: {
          type: 'object',
          properties: {
            tipo: { type: 'string', enum: AN_TIPOS },
            gravedad: { type: 'string', enum: ['leve', 'media', 'grave'] },
            hora: { type: 'string', description: 'HH:mm del mensaje del bot que falló.' },
            cita: { type: 'string', description: 'Texto copiado tal cual del mensaje del bot (y, si hace falta, de lo que dijo el paciente antes).' },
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
  }).filter(function (c) { return c.pac >= 1 && c.filas.length >= 2; });
}

/** El chat como texto para la IA: una línea por mensaje, "[HH:mm] Paciente|Bot|Equipo (Pablo): texto". Sin nombre ni teléfono. */
function anTexto_(chat) {
  let filas = chat.filas, cortado = 0;
  if (filas.length > AN_MAX_LINEAS) { cortado = filas.length - AN_MAX_LINEAS; filas = filas.slice(0, AN_MAX_LINEAS); }
  const l = filas.map(function (r) {
    const dir = r[2], autor = String(r[3] || '');
    let quien = dir === 'in' ? 'Paciente' : autor === 'bot' ? 'Bot' : 'Equipo' + (autor && autor !== 'equipo' ? ' (' + autor + ')' : '');
    let tx = String(r[5] == null ? '' : r[5]).replace(/\s+/g, ' ').trim();
    if (!tx) tx = '[' + String(r[4] || 'mensaje') + ']';
    if (tx.length > AN_MAX_TEXTO) tx = tx.slice(0, AN_MAX_TEXTO) + '…';
    return '[' + anHora_(r[0]) + '] ' + quien + ': ' + tx;
  });
  if (cortado) l.push('(el chat sigue: faltan ' + cortado + ' mensajes más, no los ves)');
  return l.join('\n');
}

/** Las filas de la hoja para un chat y el informe que devolvió la IA. Lo que la IA mande mal (tipo fuera de lista, sin cita) se normaliza o se descarta:
 *  sin cita textual no se puede verificar, así que el hallazgo no entra. */
function anFilas_(fecha, chat, nombre, inf, modelo, usd) {
  const base = [fecha, anHora_(chat.filas[0][0]), nombre || '', '+' + chat.wa];
  const fin = [chat.filas.length, modelo, Math.round((Number(usd) || 0) * 10000) / 10000];
  const cola = function (inf2) { return [String(inf2.resumen || '')].concat(fin); };
  if (!inf) return [base.concat(['sin respuesta de la IA', '', '', '', '', '', '', '']).concat(fin)];
  const hs = (Array.isArray(inf.hallazgos) ? inf.hallazgos : []).filter(function (h) { return h && String(h.cita || '').trim().length >= 5 && String(h.que_paso || '').trim(); });
  hs.forEach(function (h) { if (AN_TIPOS.indexOf(h.tipo) < 0) h.tipo = 'otro'; if (['leve', 'media', 'grave'].indexOf(h.gravedad) < 0) h.gravedad = 'media'; });
  if (!hs.length) return [base.concat(['sin problemas', '(sin problemas)', '', '', '', '', '']).concat(cola(inf))];
  const ver = hs.some(function (h) { return h.gravedad === 'grave'; }) ? 'grave' : 'con observaciones';
  return hs.map(function (h) { return base.concat([ver, h.tipo, h.gravedad, String(h.hora || ''), short_(String(h.cita), 400), String(h.que_paso), String(h.arreglo || '')]).concat(cola(inf)); });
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
  const mod = modeloPara_('analisis_chat', IA_MODELOS.sonnet);
  while (pos < trabajos.length) {
    if (Date.now() - inicio > AN_MIN_POR_LOTE * 60000) {
      p.setProperty('EX_ANALISIS_POS', String(pos));
      ScriptApp.newTrigger('analisisChatsLote').timeBased().after(60 * 1000).create();
      Logger.log('Pausa: ' + pos + ' de ' + trabajos.length + ' chats. Sigue sola en un minuto.');
      return;
    }
    const j = trabajos[pos++];
    let inf = null; const usd0 = IA_USD;
    for (let intento = 1; intento <= 3 && !inf; intento++) { // si la API no contestó, se reintenta hasta 2 veces
      try { inf = iaLlamar_('metricas_analisis', mod, AN_SISTEMA, [AN_HERRAMIENTA], [{ role: 'user', content: 'Chat del ' + j.fecha + ':\n\n' + anTexto_(j.chat) }], 'analisis_chat'); } catch (e) { console.error('analisisChats: ' + e); }
      if (!inf) Utilities.sleep(2000);
    }
    const filas = anFilas_(j.fecha, j.chat, nombres[j.wa], inf, IA_ULT_MODELO && IA_ULT_MODELO.id || mod.id, IA_USD - usd0);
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
    ['Día', 'chats', 'sin problemas', 'con observaciones', 'graves', 'hallazgos'].concat(AN_TIPOS).concat(['US$ (aprox.)'])];
  const tot = { c: 0, s: 0, o: 0, g: 0, h: 0, t: {}, u: 0 };
  fechas.forEach(function (f) {
    const d = datos.filter(function (r) { return metDia_(r[0]) === f; }), chats = {};
    d.forEach(function (r) { const k = r[3]; if (!chats[k]) chats[k] = { v: r[4], usd: Number(r[14]) || 0 }; });
    const ks = Object.keys(chats), c = ks.length, s = ks.filter(function (k) { return chats[k].v === 'sin problemas'; }).length, g = ks.filter(function (k) { return chats[k].v === 'grave'; }).length, o = c - s - g;
    const hs = d.filter(function (r) { return r[5] && r[5] !== '(sin problemas)'; }), usd = ks.reduce(function (a, k) { return a + chats[k].usd; }, 0);
    const porTipo = AN_TIPOS.map(function (t) { const x = hs.filter(function (r) { return r[5] === t; }).length; tot.t[t] = (tot.t[t] || 0) + x; return x; });
    filas.push([f, c, s, o, g, hs.length].concat(porTipo).concat([Math.round(usd * 100) / 100]));
    tot.c += c; tot.s += s; tot.o += o; tot.g += g; tot.h += hs.length; tot.u += usd;
  });
  filas.push(['Total', tot.c, tot.s, tot.o, tot.g, tot.h].concat(AN_TIPOS.map(function (t) { return tot.t[t] || 0; })).concat([Math.round(tot.u * 100) / 100]));
  filas.push([], ['Los graves y con observaciones están en la hoja ' + AN_HOJA + ', con la hora y la cita textual para verificarlos. Filtrá la columna "veredicto".']);
  metEscribir_(ss, AN_RESUMEN, filas);
}
