/**
 * Consultorio Dra. Adriana Angel: bot de WhatsApp para pacientes PAMI + Hub de chats
 * Basado en el bot de LubriMóvil (misma infraestructura: webhook, hub, topes de gasto, avisos por mail).
 *
 * Propiedades del script (Configuración del proyecto > Propiedades del script):
 *   WA_TOKEN        token permanente de WhatsApp (usuario del sistema)
 *   PHONE_ID        identificador del número de teléfono
 *   VERIFY_TOKEN    el mismo texto que pusiste en el webhook de Meta
 *   CLAVE_WEBHOOK   (opcional, solo en Propiedades) clave que tiene que venir en la URL del webhook (...exec?k=CLAVE). Primero se cambia la URL en Meta y
 *                   después se crea la propiedad: al revés, se descartan los mensajes. Vacía o sin crear = no se comprueba (como antes)
 *   ANTHROPIC_KEY   clave de la API de Claude. Sin esto el bot agradece y pasa cada chat a Pablo
 * Opcionales:
 *   GEMINI_KEY      clave de Google AI Studio (plan pago): transcribe audios y lee el número de la credencial de PAMI
 *   MAIL_PABLO      mail de Pablo (turnos, recetas, órdenes, derivaciones)
 *   MAIL_NATALIA    mail de Natalia (recetas, órdenes, insumos y padrón de diabéticos). Sin esto le llega a Pablo
 *   MAIL_ADRIANA    mail de la Dra. (traslados e internaciones). Sin esto, el de la cuenta dueña del script
 *   NOTIFY_EMAIL    mail de respaldo para alertas técnicas (por defecto, la cuenta dueña del script)
 *   HUB_URL         link del hub, para ponerlo en los mails
 *   HUB_USERS       mails que pueden abrir el hub además del dueño, separados por coma (ej. el de Pablo)
 *   POLITICA_URL    link de la política de privacidad (por defecto https://adriangelcardio.com.ar/privacidad)
 *   HORARIO_PABLO   franjas de lunes a viernes, por defecto "9-13,16-18"
 *   IA_MODELO       haiku (por defecto), sonnet u opus
 *   IA_RESPALDO     modelo que reintenta si el principal falla: opus (por defecto), sonnet u off
 *   IA_TOPE_USD     gasto mensual máximo de la IA (por defecto 40)
 *   ESPERA_SEG      segundos que espera antes de contestar por si el paciente manda varios mensajes (por defecto 6)
 *   ESPERA_RECETA_SEG  lo mismo, en las recetas (por defecto 30, entre 10 y 30): suelen mandar un remedio por mensaje
 *   PARTIR_MAX      largo máximo (letras) para juntar en un solo mensaje las partes de una respuesta separadas con || (por defecto 400)
 *   REACCION_CORTESIA  emoji con el que el bot reacciona al "gracias" u "ok" final que no contesta (por defecto 👍; no = no reacciona)
 *   PLANTILLA_LISTO plantilla de "ya está hecho" pasadas las 24 h: un solo mensaje, sin esperar respuesta (por defecto gestion_lista)
 *   PLANTILLA_RECETA  plantilla de "recetas emitidas": sale igual con la ventana abierta o cerrada (por defecto receta_emitida). {{1}} = quién firma (sin {{2}}: "sus recetas", sin decir cuáles)
 *   PLANTILLA_RECETA_TXT  el texto aprobado de esa plantilla, con {{1}} (y {{2}} si la plantilla lo tiene; solo para la vista previa y el registro; por defecto AVISO_RECETA_TXT)
 *   PLANTILLA_RECETA3  plantilla de "recetas por 3 meses" (las que Natalia emite diferidas mes a mes; por defecto receta_emitida_3meses). {{1}} = quién firma
 *   PLANTILLA_RECETA3_TXT  el texto aprobado de esa plantilla, con {{1}} (solo para la vista previa y el registro; por defecto AVISO_RECETA3_TXT)
 *   PLANTILLA_ORDEN   lo mismo para "orden emitida" (por defecto orden_emitida). {{1}} = quién firma, {{2}} = de qué es la orden
 *   PLANTILLA_ORDEN_TXT   el texto aprobado de esa plantilla (por defecto AVISO_ORDEN_TXT)
 *   PARTIR_BOTONES  hasta cuántas letras lo de antes de una pregunta con botones va en el mismo mensaje (por defecto 1000)
 *   METRICAS_FERIADOS    feriados para la proyección del mes, en yyyy-MM-dd separados por coma (por defecto vacía). Cuentan como un sábado.
 *                        Diciembre de 2026: 2026-12-08, 2026-12-25
 *   METRICAS_MEDIO_DIA   días que valen medio día hábil en la proyección, igual formato (por defecto vacía). Ej.: 2026-12-24, 2026-12-31
 *   AFILIADO_ESPERA  si (por defecto) = después de mostrar el número de afiliado leído de la foto, espera que el paciente lo confirme antes de la pregunta siguiente; no = sigue sin esperar (como antes de la 1.9.443)
 *   METRICAS_VENTANA_HABILES  cuántos días hábiles medidos (los últimos) se promedian para el ritmo de la proyección del mes (por defecto 3)
 *   ANALISIS_FECHAS           días que analiza analisisChats (AnalisisChats.gs), separados por coma (2026-12-09, 2026-12-10). Vacío = ayer. Manda cada chat a Sonnet y deja los errores en la hoja Analisis_chats
 *   MODELO_ANALISIS_CHAT      modelo de ese análisis (haiku | sonnet | opus). Por defecto sonnet
 *   METRICAS_SIN_CERRAR_MAIL  no (por defecto): metricasSinCerrar solo arma la hoja Metricas_sin_cerrar (turnos a medio pedir del día) | si: además le manda la lista a Pablo por mail (Brevo, nunca por WhatsApp)
 *   METRICAS_IA          vacía o no (por defecto, desde la 1.9.433): la tabla de preguntas repetidas muestra ejemplos reales de lo que dijo el bot | si: suma
 *                        la columna "causa probable (IA)", con una llamada a Haiku por cada una de las 4 más frecuentes (antes estaba encendida salvo "no")
 *   FICHA_OBSERVACIONES  si (por defecto): la ficha termina con "¿Quiere agregar alguna otra observación para su ficha?" | no: no se pregunta cuando
 *                   la ficha se hace por un pedido concreto (receta, orden). Queda en si: casi nadie la llena, pero la Dra. la quiere si alguien agrega algo
 *   HAIKU_GUIA      si: suma la guía corta para Haiku al final del prompt del turno
 *   MODELO_<ROL>    haiku | sonnet | opus: cambia el modelo de un rol (ver modeloPara_)
 *   AUDIO_MAX_KB    tamaño máximo de un audio para transcribirlo, en KB (por defecto 1500, unos 15 minutos)
 *   ESPERA_LARGA_SEG segundos que espera cuando el mensaje anuncia que sigue ("Tomo", "sí" a una pregunta abierta, "un momento", mensaje cortado); 20 por defecto, entre 10 y 30
 *   IA_ABIERTAS     siempre (por defecto) | dificiles | off: modelo mayor (IA_ABIERTAS_MODELO, sonnet) para las respuestas a preguntas sin botones
 *                   El rol lleva el motivo (abierta_varios, abierta_larga, abierta_lista, abierta_tarde, abierta_repregunta, abierta_corta): MODELO_ABIERTA_<MOTIVO> o MODELO_ABIERTA = haiku
 *   RECETA_ANT_DIAS días desde la última receta para ofrecerle repetir la misma lista (20 por defecto; antes, o si era un antibiótico, se juntan de nuevo)
 *   RECETA_DEMORA "no" apaga el aviso de la demora de las recetas al empezar el pedido (texto receta_demora, recetaDemoraTxt_). Por defecto prendido
 *   RECETA_REVISION "no" apaga la revisión de repetidos al juntar la lista de recetas (rcRevisarRepetidos_, Opus; MODELO_RECETA_REVISION cambia el modelo). Por defecto prendida
 *   IA_BLOQUES      sonnet (por defecto, también si se borra) | off: modelo mayor para la respuesta a la pregunta abierta de cada bloque de la ficha, una vez por bloque
 *   IA_CAMINO       sonnet (por defecto, también si se borra) | off: modelo mayor para arrancar lo que pidió antes de identificarse, una vez por charla
 *   ESPERA_CONS_SEG segundos que espera antes de contestar a quien todavía no aceptó el uso de datos; cada mensaje reinicia la espera (por defecto 20, entre 5 y 30)
 *   MAILLOG_DIAS     días que se guarda el mail de cada solicitud para reenviarlo desde el hub (por defecto 60)
 *   CORTESIA_SIN_RESPUESTA "no" para que el bot conteste los "gracias" y "ok" después de un trámite cerrado (por defecto no los contesta: cada respuesta se cobra)
 *   SIN_RESPUESTA_HS horas que espera, en un chat en manos del equipo, un mensaje del paciente sin leer antes de avisar por mail (por defecto 3)
 *   SIN_RESPUESTA_URG_MIN lo mismo, en minutos, si el mensaje dice que se queda sin medicación (por defecto 30)
 *   TEL_DRA                 WhatsApp de la Dra. (con código de país, ej. 5491112345678) para el link "Consultar a la Dra." del mail de cada solicitud
 *   PLANTILLA_EQUIPO        nombre de la plantilla de Meta (categoría Utilidad) para escribirle al paciente desde el hub después de 24 h. Cuerpo con una sola variable {{1}}: el mensaje del equipo
 *   PLANTILLA_RECORDATORIO  nombre de una plantilla aprobada en Meta para retomar datos pendientes después de 24 h (sin esto no se manda)
 *   MODO_PRUEBA     "si" para probar: desactiva límites y agrega el botón Reiniciar
 *   PLANTILLA_PROGRAMADO    plantilla de Meta para los mensajes programados con la ventana de 24 h cerrada ({{1}} = sobre qué es; botón con payload aviso_continuar). Sin ella, usa PLANTILLA_PEDIDO
 *   PLANTILLA_PROGRAMADO_TXT el texto aprobado de esa plantilla, con {{1}} (solo para que se vea igual en el hub)
 *   PUBLICAR_TEST           "si": lo que está en "test" en las hojas (y las recetas por chat) vale para todos los pacientes. "no" o vacío: vuelve atrás
 *   PEDIDO_ENCADENAR        "no": al cerrar un pedido, vuelve a preguntar "¿Seguimos con eso ahora?" con botones. Por defecto sigue directo con el próximo de la cola
 *   TURNOS_PRESENCIALES     "no": no se dan turnos presenciales por ahora (diciembre 2026: la agenda 2027 de la Dra. se está armando). En el turno se ofrece virtual
 *                           o escribir más adelante (textos turnos_pausa_modalidad y turno_presencial_espera, en la hoja Textos). Por defecto "si"
 *   RECETA_DIAS             "si": se vuelve a preguntar para cuántos días le quedan remedios. Por defecto no: las recetas salen en 24 h y la pregunta solo sumaba un mensaje
 *   RECETA_CORTA            "no" para volver a la lista de a un remedio y de a un dato (por defecto, lo que falta de todos va en un solo mensaje y la lista se confirma una vez, al final)
 *   RECETA_FOTO_REPITE      "no": cuando repite un remedio igual que la vez anterior, no se pide la foto de la caja (por defecto se pide siempre)
 *   RECETA_MAIL_DRA         "si": el mail de una receta con remedios nuevos o cambios le llega también a la Dra. (por defecto solo a Natalia, que revisa en el sistema y le consulta lo que no se pueda)
 *   EXAMEN_FALLAS           (la escribe el examen de la charla en la hoja Config) escenarios donde falló Haiku; examenFallasSonnet los corre con Sonnet
 *   EXAMEN_LISTA            (vacía) escenarios que corre examenLista: ids con coma (BA6,BA7), prefijo con asterisco (BA*) o un grupo (real_alimentacion)
 *   EXAMEN_MODELO           bot  con qué corre examenLista: bot (el modelo que usaría producción), haiku, sonnet, o varios con coma
 *   EXAMEN_VUELTAS          5    vueltas por escenario en examenLista (1 a 10)
 *   ENCUESTA                "no": no se manda la encuesta de conformidad (a los 30 minutos de mandarle una solicitud a Natalia; respuestas en la hoja Conformidad)
 *   FRUSTRACION             mientras las recetas están a prueba, si el paciente se frustra en una receta el bot le ofrece pasarlo con una persona. "no" lo apaga, "todo" lo usa en cualquier trámite
 *   RECETA_PRESENTACIONES   "no": al cerrar la lista de recetas no se consulta al modelo mayor cómo se presentan las gotas, jarabes, cremas o ampollas (frasco, pomo...)
 *   IA_DIAS                 días que se guarda el registro de cada llamada a la IA, hoja IA (por defecto 120; el gasto del mes no depende de esta hoja)
 *   CLAVE_REINICIAR         palabra clave que reinicia ese chat como paciente nuevo (borra datos y consentimiento), aunque MODO_PRUEBA esté apagado
 *   CLAVE_REINICIAR_CHARLA  palabra clave que empieza una charla nueva conservando datos y consentimiento (como un paciente que vuelve otro día)
 *   SHEET_ID, ADJ_FOLDER_ID  se completan solos
 *
 * Estados de cada chat:
 *   bot     atiende el asistente
 *   humano  atiende Pablo desde el hub, el bot no contesta (vuelve al bot tras 48 h sin actividad)
 */

const BOT_VERSION = '1.9.516';
const TARDE_MS = 3000; // un mensaje mandado antes o hasta 3 s después de una pregunta del bot se escribió sin leerla
const API_VERSION = 'v27.0';
const TZ = 'America/Argentina/Buenos_Aires';
const VENTANA_MS = 24 * 3600 * 1000;
const VOLVER_A_BOT_MS = 48 * 3600 * 1000;
const NOTIF_MIN_MS = 10 * 60 * 1000;
const MAX_FILAS_LECTURA = 6000;
const RETENCION_MESES = 12;

const H_MSG = ['ts', 'wa_id', 'dir', 'autor', 'tipo', 'texto', 'msg_id', 'estado', 'media_id', 'fecha', 'tramite', 'etapa', 'test', 'origen', 'n_turno']; // tramite/etapa/test: para medir cuántos mensajes lleva cada proceso (Meta cobra cada mensaje después de los 1000 gratis del mes)
const H_CHAT = ['wa_id', 'nombre', 'estado', 'ultimo_ts', 'ultimo_texto', 'no_leidos', 'ultimo_in_ts', 'ultima_notif_ts', 'ultimo_in_id',
  'consentimiento', 'tramite', 'datos', 'pendientes', 'ia_turnos', 'sesion_ts', 'baja', 'recordatorio_ts', 'nota', 'urgencia_ts', 'revisar_dra', 'encuesta'];
const H_PAC = ['wa_id', 'nombre_apellido', 'fecha_nacimiento', 'nro_afiliado', 'par', 'dni', 'cuit', 'en_padron', 'mail', 'quien_escribe', 'actualizado', 'verif_afiliado', 'atendido_dra', 'ficha_clinica'];
const NARANJA = '#fbd5a8'; // filas con el afiliado para revisar: Pablo las limpia a mano
const H_PADRON = ['Nro. de Beneficio', 'Grado de Parentesco', 'Apellido y Nombre', 'Tipo Documento', 'Nro. Documento', 'Fecha de Nacimiento', 'Modulos'];
const H_TRAMITES = ['tramite', 'destino', 'tramo', 'campo', 'pregunta_guia', 'opciones', 'obligatorio', 'activa'];
const H_IA = ['ts', 'wa_id', 'tokens_in', 'tokens_out', 'usd', 'ok', 'detalle', 'modelo_enviado', 'modelo_respuesta', 'cache_leido', 'cache_escrito', 'rol', 'fecha', 'mensaje'];
const H_ERRORES = ['fecha', 'wa_id', 'origen', 'codigo', 'detalle'];
const ID_TRAMITE = 'identificacion';
// Ficha clínica: la Dra. la necesita para cualquier OME o receta. Son los campos de primera_vez sin el tramo del turno.
const FICHA_T = 'ficha_clinica';
const CIERRE_DICHO_RE = /ya (tengo|tenemos) (todo|lo necesario)|ya (est[aá]|qued[oó]) (todo|completa)|ya complet(amos|[eé]) (su |la )?ficha|con esto (ya )?(terminamos|est[aá] todo)|\b(natalia|pablo|la dra\.?|la doctora) (se )?(la |lo |le |los |las )?(va a )?gestion|queda(n)? (anotad|registrad)[ao]s? (su|la|el) (solicitud|pedido)/i;
const DESPEDIDA_RE = /cualquier cosa (me |nos )?(escrib|avis|consult)|\bde nada\b|que (tenga|le vaya) (bien|buen|lindo)|hasta (luego|pronto|la pr[oó]xima)|quedo a (su )?disposici|estamos en contacto/i; // la IA se despide
const PAUSA_RE = /despu[eé]s (sigo|seguimos|contesto|le escribo|completo|termino)|m[aá]s tarde|ahora no (puedo|tengo)|otro d[ií]a|ma[ñn]ana (sigo|seguimos|le escribo|contesto|termino)|no tengo tiempo|estoy (ocupad|trabajando|manejando|en el trabajo)|luego (sigo|le escribo|contesto)/i; // el paciente pide seguir en otro momento
const FICHA_PARA = ['derivacion_especialista', 'estudios', 'otra_orden', 'insumos', 'receta'];
const COLS_FIJAS_SOLICITUD = ['fecha', 'id', 'estado', 'wa_id', 'quien_escribe', 'nombre_apellido', 'fecha_nacimiento', 'nro_afiliado', 'par', 'dni', 'cuit', 'en_padron', 'mail', 'motivo', 'verif_afiliado'];

// Textos fijos. setup() los copia a la hoja "Textos" si no están; después se editan ahí.
const TXT = {
  bienvenida: 'Hola 🙂 Le escribe el asistente virtual del equipo de la Dra. Adriana Angel, médica de cabecera de PAMI. Le ayudo con turnos, recetas, órdenes e insumos, y después Pablo, de la secretaría, sigue con su solicitud. Puede escribirme o mandarme audios.\n\nPara organizar su atención le voy a pedir algunos datos personales y de salud. Se usan solo para eso y los procesan servicios de mensajería e inteligencia artificial, como explica la política de privacidad: {POLITICA}\n\nEste chat no es para urgencias: ante una urgencia comuníquese con PAMI al 138 o vaya a la guardia.\n\n¿Acepta que el equipo use sus datos para organizar su atención?',
  btn_acepto: 'Sí, acepto',
  consentimiento_recordatorio: 'Hola, quedó pendiente su consulta. Para poder ayudarle necesito que acepte que el equipo use sus datos solo para organizar su atención. Toque «Sí, acepto» y seguimos.',
  consentimiento_pendiente: 'Antes de seguir necesito su permiso para usar sus datos personales y de salud, solo para organizar su atención (los detalles están en {POLITICA}). Si está de acuerdo, toque el botón o respóndame "sí".',
  ficha_verif: 'Para buscar su ficha, ¿me confirma el nombre y apellido completos del paciente y el número de afiliado de PAMI, tal como figuran en la credencial?',
  ficha_soporte: 'Gracias. Tengo que revisar un dato de su ficha con el equipo; le escribimos por este chat a la brevedad.',
  ficha_previa: 'Antes de empezar: para poder gestionar {PEDIDO} necesitamos tener su ficha clínica completa, es un requisito del consultorio y se hace por única vez. Primero tomo su solicitud y después le hago unas preguntas sobre su salud y cómo vive.',
  ficha_requisito: 'La ficha es un requisito del consultorio para gestionar {PEDIDO}, así que {QUIEN} recibe la solicitud cuando la terminemos. Lo que ya me contó queda guardado: cuando quiera me escribe y seguimos desde donde quedamos.',
  ficha_previa_parcial: 'Antes de empezar: para poder gestionar {PEDIDO} necesitamos tener su ficha clínica completa. Ya tenemos parte, así que después solo le pregunto lo que falta.',
  receta_pendiente_corta: 'Cuando pueda, contésteme lo que le pregunté arriba sobre los remedios, así le mando la solicitud a Natalia.',
  receta_frustrada: 'Disculpe las vueltas. Le paso todo a Natalia, que le escribe por este chat para terminar su receta.',
  ya_dijo_releido_valor: 'Tiene razón, releí la charla: me había dicho {VALOR}.', // 1.9.473: "ya le dije" y el dato estaba (en el mismo mensaje que la pregunta siguiente)
  ya_dijo_releido: 'Tiene razón, releí la charla y ya lo tengo.',
  ya_dijo_no_encontrado: 'Releí la charla y no lo encuentro, disculpe.', // "ya le dije" y el dato no está: va con la misma pregunta otra vez
  cortesia_respuesta: 'De nada, cualquier cosa me escribe por acá.', // 1.9.472: un agradecimiento que la IA quiso tomar como pedido nuevo
  frustrada_deriva: 'Disculpe las vueltas. Le paso todo a {QUIEN}, que le escribe por este chat.',
  soy_asistente: 'Le escribe el asistente automático del consultorio, y el equipo lee todo lo que usted manda.',
  receta_incompleta: 'Le paso lo que tengo a Natalia. Ella le va a escribir por este chat para completar lo que falta de la receta.',
  receta_no_remedio: 'Disculpe, tiene razón: ya lo saqué de la lista.',
  receta_no_remedio_sigue: 'Mándeme las fotos de las cajas o escríbame los nombres de los remedios que necesita. Cuando termine, toque *Listo*.',
  receta_otra: 'Entendido, entonces no es la misma. ¿Qué remedio necesita? Escríbame el nombre y los miligramos, o mándeme una foto de la caja.', // 1.9.516
  receta_juntar: 'Para armar su solicitud, mándeme todo junto: fotos de las cajas de los remedios que necesita (que se lea el nombre y los miligramos) y, si alguno se lo indicó un especialista (por ejemplo el psiquiatra o el cardiólogo), la foto o el PDF de la indicación. Pueden ser varias fotos. Si prefiere, también puede escribirme los nombres.',
  no_soportado: 'No pude abrir lo que me mandó. ¿Me lo manda como foto común, o me escribe lo que necesita?',
  seguir_pedido: 'También me había pedido {tramite}. ¿Seguimos con eso ahora?',
  seguir_pedido_no: 'Bien, queda anotado. Cuando quiera, me escribe y seguimos.',
  frustracion: 'No se preocupe, veo que estamos teniendo inconvenientes. ¿Quiere que pase su consulta a una persona del equipo? Le va a responder por este chat en horario de atención.',
  frustracion_si: 'Listo, le paso su consulta a una persona del equipo. Le va a escribir por este chat en horario de atención.',
  frustracion_no: 'Bien, sigamos.',
  encuesta: '¿Cómo le resultó la gestión de su solicitud? Agradecemos su colaboración.',
  encuesta_gracias: '¡Muchas gracias por responder!',
  encuesta_facil: '¿Qué tan fácil le resultó hacer su solicitud por este chat? Nos ayuda a mejorar.',
  encuesta_costo: 'Gracias por contarnos. ¿Qué fue lo que le costó? Puede escribirlo o mandar un audio, así lo mejoramos.',
  encuesta_costo_gracias: 'Muchas gracias, lo vamos a tener en cuenta.',
  seguir_ficha: 'Tenemos que seguir con la ficha, es un requisito de la Dra. que sus pacientes la tengan completa. ¿Seguimos?',
  turno_aviso_ficha: 'Gracias por avisar. Para su consulta, la doctora necesita tener su ficha clínica completa: es obligatoria. Le hago unas preguntas sobre su salud y cómo vive.',
  turno_ya_tiene: 'Perfecto, gracias por avisar. Entonces no le pido otro turno: queda el que ya tiene.',
  turno_ya_tiene_otros: 'Lo otro que me pidió ({pedidos}) ya está enviado: le escriben por este chat.',
  turno_aviso_ok: 'Gracias por avisar. Su ficha ya está completa, así que la doctora la va a tener para la consulta. ¿Necesita algo más?',
  ficha_lista_turno: 'Muchas gracias, ya completamos su ficha. La doctora la va a tener para su consulta. Cualquier cosa que necesite, Pablo y Natalia, del equipo, están para ayudarlo por este chat.',
  recordatorio_receta: 'Le recuerdo que todavía no le mandé la solicitud de recetas a Natalia: me faltan los datos que le pregunté arriba. En cuanto me los pase, se la mando.',
  ficha_lista: 'Muchas gracias, ya completamos su ficha. Cualquier cosa que necesite, Pablo y Natalia, del equipo, están para ayudarlo por este chat.',
  ficha_previa_receta: 'Antes de empezar: para pedir recetas necesitamos tener su ficha clínica completa, es un requisito del consultorio y se hace por única vez. Le hago unas preguntas sobre su salud y cómo vive, y al terminar armamos juntos la solicitud de las recetas.',
  ficha_encontrada: 'Encontré su ficha: coincide con su número de afiliado y su nombre. Me faltan algunos datos, se los voy a ir preguntando para completarla.',
  ficha_completa: 'Encontré su ficha: coincide con su número de afiliado y su nombre, y ya está completa. No necesito preguntarle nada más sobre su salud.',
  ficha_completar: 'Gracias, ya tengo su solicitud. Para que la doctora pueda hacerle {PEDIDO} me faltan algunos datos de su ficha clínica. Son varias preguntas, pero se las hago de a una y de a poco.',
  ficha_intro: 'Gracias, ya tengo su solicitud. Para que la doctora pueda hacerle {PEDIDO} necesita su ficha clínica, y todavía no la tenemos. Se hace por única vez y así la doctora conoce su historia antes de atenderlo. Son 4 temas: datos básicos, salud y antecedentes, alimentación y hábitos, y el día a día. Si necesita cortar, seguimos cuando me escriba.',
  junto_insumos: 'Para ir más rápido, puede contarme todo junto en un solo mensaje, escrito o por audio:\n- Tipo y talle (por ejemplo, elastizado grande)\n- Dirección de entrega\n- Peso aproximado\n- Si lo necesita siempre o solo por un tiempo\n- Cuántos usa por día\n- Si tuvo alergia a algún pañal o insumo\n- Si se maneja por su cuenta o necesita ayuda\n- Si vive solo o al cuidado de alguien\n\nLo que falte se lo pregunto después.',
  cierre_natalia: 'Muchas gracias, ya tengo todo. Natalia va a gestionar su solicitud: hoy está tardando hasta 48 horas, y le escribimos por este chat cuando esté lista.', // 1.9.506: la demora (Nico, 16/12)
  cierre_derivacion: 'Listo, ya le pasé la solicitud de derivación a Natalia. Hoy está tardando hasta 48 horas: le escribimos por este chat cuando esté lista.', // 1.9.503: la demora (Nico, 16/12)
  cierre_pablo: 'Muchas gracias, ya tengo todo. Pablo le va a escribir por este chat para darle una respuesta.',
  cierre_adriana: 'Muchas gracias, ya tengo todo. Se lo paso a la Dra. Angel y le escribimos por este chat.',
  // Aviso de la ficha en el turno de primera vez: lo manda el código apenas se sabe que es primera vez (antes la IA lo improvisaba, sin decir
  // que es un requisito ni los temas, y le sumaba "Estos datos son para que Pablo...")
  ficha_intro_turno: 'Como es la primera consulta, la doctora necesita la ficha clínica completa: es un requisito del consultorio y se hace por única vez. Así conoce la historia del paciente antes de atenderlo. Son 4 temas: datos básicos, salud y antecedentes, alimentación y hábitos, y el día a día. Si necesita cortar, seguimos cuando me escriba.',
  ficha_intro_turno_parcial: 'Como es la primera consulta, la doctora necesita la ficha clínica completa: es un requisito del consultorio. Ya tenemos parte de los datos, así que solo le pregunto lo que falta.',
  // Demoras de los turnos: se avisan apenas elige la modalidad (si la IA no lo dijo, lo suma el código), así elige sabiendo y deja la disponibilidad
  demora_presencial: 'Le cuento que hoy los turnos presenciales tienen una demora de más de un mes. Igual Pablo le puede asignar el primero que haya.',
  demora_virtual: 'Los turnos virtuales suelen salir en 1 o 2 semanas.',
  // Con TURNOS_PRESENCIALES = no (diciembre 2026). Se cambian en la hoja Textos sin tocar código: por ejemplo, cuando cambie la fecha para volver a escribir.
  turnos_pausa_modalidad: 'Le cuento que en este momento la agenda de la Dra. está muy cargada y hay demora para dar turnos. Para enero no estamos dando turnos presenciales, porque se está organizando la agenda 2027. En diciembre todavía hay turnos virtuales. ¿Le sirve uno virtual, o prefiere escribirnos la última semana de diciembre, cuando ya esté la agenda 2027?',
  turno_presencial_espera: 'Perfecto. Escríbanos la última semana de diciembre y le damos el turno presencial con la agenda 2027.',
  sin_medicacion: 'Gracias por avisar. Ya le pasé su mensaje a Natalia para que lo vea cuanto antes.',
  compartido_ok: 'Gracias, lo recibí. ¿En qué le puedo ayudar?',
  sintoma_anotado: 'Lo anoto para la Dra.', // 1.9.514
  ficha_avance: 'Listo con {HECHO}. Quedan {N} temas: {TEMAS}.', // 1.9.514
  ficha_avance_mitad: 'Listo con {HECHO}, vamos por la mitad. Quedan {N} temas: {TEMAS}.',
  ficha_avance_ultimo: 'Listo con {HECHO}. Falta un último tema: {TEMA}.',
  afiliado_corregido: 'Anoté el número {NUM}.', // 1.9.514
  pedido_previo_turno: 'Bien, Pablo le va a asignar el turno. ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?', // 1.9.514
  ia_tope_tramite: 'Disculpe, por ahora no puedo seguir con la charla. Lo que me contestó quedó guardado y alguien del equipo sigue con su pedido por este chat, de lunes a viernes de 9 a 13 y de 16 a 18.',
  turnos_pausa_antes: 'Para presencial no hay antes: esos turnos se dan con la agenda 2027, la última semana de diciembre. En diciembre sí hay turnos virtuales, si le sirve.',
  turno_presencial_espera_ficha: 'Su ficha ya quedó guardada, así que no hace falta hacerla de nuevo.',
  // Dirección de la ficha, armada por código: con quién vive y otro teléfono van en la misma pregunta (antes eran tres mensajes: dirección, teléfono y,
  // mucho después, con quién vive). {persona} = el nombre de pila de quien se atiende.
  pregunta_direccion: '¿Cuál es su dirección? Indíqueme calle, número, y piso o departamento, o si es una casa. Cuénteme también con quién vive, o si vive en una residencia. Si tiene otro teléfono de contacto, agréguelo.',
  pregunta_direccion_familiar: '¿Cuál es la dirección donde vive {persona}? Indíqueme calle, número, y piso o departamento, o si es una casa. Cuénteme también con quién vive, o si está en una residencia. Si hay otro teléfono de contacto, agréguelo.',
  orden_recibida: 'Gracias, recibí la orden. Ya se la pasé a Natalia.',
  receta_post_envio: 'Gracias, ya se lo pasé a Natalia junto con su pedido. No hace falta que mande nada más: le escribimos por este chat cuando estén las recetas.',
  fecha_turno: 'Por último, para darle el turno Pablo necesita su fecha de nacimiento. ¿Me la escribe? Por ejemplo: 15/03/1950.',
  fecha_turno_familiar: 'Por último, para darle el turno Pablo necesita la fecha de nacimiento de la persona que se va a atender. ¿Me la escribe? Por ejemplo: 15/03/1950.',
  turno_sin_cerrar: 'Le paso su pedido de turno a Pablo, que le va a escribir por este chat para coordinarlo. Él responde de lunes a viernes de 9 a 13 y de 16 a 18.',
  pablo_toma: 'Listo, ya le aviso a Pablo para que le escriba. Él responde de lunes a viernes de 9 a 13 y de 16 a 18.',
  urgencia: 'Por este chat no podemos atender urgencias ni dar turnos en el día. Si los síntomas son fuertes o empeoran, comuníquese ahora con PAMI al 138 o vaya a la guardia más cercana. Igual sigo con su consulta.',
  escuchando: 'Escuchando su audio... 🎧',
  adjunto_ok: 'Gracias, lo recibí y queda guardado para que lo vea el equipo.',
  afiliado_invalido: 'Ese número no parece el de afiliado. En la credencial es el número de abajo, donde dice N° AFILIADO: tiene 12 números y al final 2 más (00 o 01). El número grande de arriba no sirve. ¿Me lo puede escribir de nuevo o mandar una foto de la credencial?',
  credencial_repetida: 'Ya tengo su credencial, gracias.',
  turnos_pausa_modalidad_corta: '¿Le sirve un turno virtual en diciembre, o prefiere escribirnos la última semana de diciembre?',
  modalidad_corta: '¿Prefiere el turno en el consultorio o virtual?',
  afiliado_foto_ok: 'Le dejo abajo el número de afiliado que leí en la foto. Si es correcto, respóndame "sí" y seguimos. Si no, copie el número, corríjalo y mándemelo.',
  verif_nombre_familiar: 'Para seguir, ¿me escribe el nombre y apellido completos de la persona que se va a atender, tal como figuran en su credencial de PAMI?',
  verif_nombre: 'El nombre que me indicó no parece coincidir con ese número de afiliado. ¿Lo revisa y me lo manda de nuevo? Si está bien así, escríbame "está bien" y seguimos.',
  verif_fuera: 'Ese número de afiliado no figura en nuestro padrón. ¿Es correcto? Si está bien así, escríbame "está bien" y seguimos. Si no, mándemelo de nuevo.',
  afiliado_foto_no2: 'Tampoco llego a leer el número en esta foto, disculpe. ¿Me lo escribe? Es el de abajo, donde dice N° AFILIADO. Si no lo tiene a mano, escríbame su DNI y lo busco.',
  afiliado_foto_no: 'Gracias por la foto. No llego a leer bien el número. ¿Me lo puede escribir, o mandar otra foto más de cerca y con buena luz? Es el de abajo, donde dice N° AFILIADO (no el grande de arriba).',
  falta_dato: 'Antes de terminar me faltan unos datos: {FALTAN}',
  ia_falla: 'Gracias por escribir. Pablo le responde de lunes a viernes de 9 a 13 y de 16 a 18.',
  baja_ok: 'Listo, no le vamos a mandar más recordatorios. Si necesita algo, puede escribir cuando quiera.',
  borrar_ok: 'Recibimos su solicitud para borrar sus datos. Pablo lo gestiona y le confirma por este medio.',
  receta_demora: 'Le aviso que en estos días las recetas están tardando hasta 48 horas en estar listas.',
  consulta_dra: 'Listo, se lo paso a la Dra. Angel para que lo vea. Le escribimos por este chat.',
  receta_pregunta_nota: 'Lo que me preguntó se lo paso a Natalia junto con la solicitud, para que lo vea.',
  receta_primera_lista: 'Como es la primera vez que pide recetas por este chat, necesito que me diga cuáles son: el nombre de cada remedio con los miligramos, o una foto de cada caja. El equipo atiende a muchos pacientes y no puede buscar las recetas anteriores de cada uno, por eso le pido que las mande usted. Desde la próxima vez ya las tengo anotadas y alcanza con decirme si son las mismas.',
  receta_plazo: 'No se preocupe: durante los primeros tres meses le hacemos las recetas aunque todavía no se haya atendido con la doctora, hasta 5 remedios (más, solo si tiene un informe, una epicrisis o una indicación médica que los indique). Pasado ese plazo hace falta el turno de primera vez, así que conviene sacarlo.',
  receta_cinco: 'Como todavía no se atendió con la Dra., por ahora puedo pedir hasta 5 remedios, salvo los que estén indicados en un informe, una epicrisis o una indicación médica: si la tiene, mándeme la foto o el PDF.',
  receta_cinco_revisa: 'Como son más de 5 remedios y todavía no se atendió con la Dra., ella va a revisar la solicitud antes de que Natalia haga las recetas.',
  audio_no: 'No llegué a escuchar bien su audio. ¿Me lo puede mandar de nuevo, o escribirlo si le resulta más cómodo?',
  audio_largo: 'Su audio es muy largo y no lo llego a escuchar entero. ¿Me lo puede mandar en audios más cortos, de pocos minutos cada uno, o escribirlo si le resulta más cómodo?',
  ia_vacia: 'Disculpe, no llegué a entenderle bien. ¿Me lo puede repetir?',
  pausa_ficha_recordatorio: 'Cuando quiera seguimos con su ficha, desde donde quedamos. Lo que ya me contestó quedó guardado.',
  pausa_ficha_recordatorio_vacia: 'Cuando quiera seguimos con su ficha. Puede contestarme cuando le quede cómodo.',
  pausa_ficha: 'Entiendo que sean muchas preguntas, lamentablemente es necesario tener todos estos datos. Pero no se preocupe: puede seguir completando la ficha en cualquier otro momento, solo pídame que retomemos. Ya tomé los datos hasta ahora, y seguimos cuando usted desee.',
  recordatorio: 'Hola 🙂 Le quedaron algunos datos pendientes para completar su solicitud. ¿Seguimos cuando pueda?',
  seguir_antes: '¿Seguimos con lo que estábamos viendo antes?',
  pulir_estilo: 'Pasá el borrador a un mensaje directo al paciente (si dice "decile que...", escribile a él). Tono cálido, formal y con empatía, de usted: que el paciente sienta que lo entienden. Ante una mala noticia podés suavizar con una palabra empática como "lamentablemente", y si hay una alternativa, presentala en positivo como opción para el paciente. Puede quedar un poco más largo que el borrador si gana claridad o calidez, pero nunca agregues datos, plazos ni promesas. Nada de fórmulas de cierre ("disculpe las molestias", "quedo a disposición", "no dude en consultar"). Sin emojis salvo que el borrador tenga uno. Sin firma.',
  pulir_ejemplos: 'BORRADOR: decile que no damos sobreturnos porque la agenda está apretada y que presencial es recién a un mes, virtual a una semana\nMENSAJE: Lamentablemente no damos sobreturnos, la agenda está muy llena. Para un turno presencial habría disponibilidad recién en un mes, pero puede tener una consulta virtual la próxima semana.'
};
const TXT_RESPALDO = 'Gracias por escribir. Pablo le responde en cuanto pueda.';

const URGENCIA_RE = /(dolor|presi[oó]n|opresi[oó]n|puntada)[^.?!\n]{0,20}pecho|pecho[^.?!\n]{0,15}(duele|dolor|doliendo|aprieta)|(duele|doliendo|doli[oó])[^.?!\n]{0,15}pecho|falta de aire|no puedo respirar|me ahogo|me cuesta respirar|desmay|perd[ií] el conocimiento|no siento (el|la|los|las) (brazo|pierna|cara|mano)|cara torcida|no puedo hablar|convulsi|me estoy muriendo|sangr[oóa] mucho|(se (me|le) (est[aá] )?(termin|acab)[a-záéíóú]*|sin|no (tengo|tiene|queda|hay)( m[aá]s)?) (el )?ox[ií]geno|ox[ií]geno[^.?!\n]{0,20}(se (me|le) )?(termin|acab|vac[ií])|(concentrador|respirador|tubo)[^.?!\n]{0,25}no (anda|funciona)|no (anda|funciona)[^.?!\n]{0,20}(concentrador|respirador)/i;
const BAJA_RE = /^\s*baja\s*[.!]*\s*$/i;
const SI_ACEPTO_RE = /^\s*(s[ií]|acepto|s[ií],? (acepto|estoy de acuerdo|de acuerdo)|de acuerdo|estoy de acuerdo|ok|okey|dale|bueno|claro)[\s.!👍🙂]*$/i;
// Pide una persona. Nombrar a Pablo no alcanza: "Hola buenas tardes Pablo, necesito turno" es un saludo (antes lo pasaba al equipo sin el aviso de privacidad y el bot no podía seguir)
/** La paciente está confundida o molesta con el bot (1.9.456, Nico: "lo que más me preocupa es la insistencia y no haberlo derivado"). Caso real: con
 *  la lista de recetas mandada 6 veces, preguntó "¿Estoy hablando con una máquina o con una persona? Porque yo no termino de entender" y el bot
 *  siguió igual. Con un pedido en curso, una de estas frases pasa el chat a una persona en un solo mensaje. "No entiendo" solo no alcanza: en la
 *  ficha suele ser "no entiendo la pregunta", y eso lo contesta la IA. Estas derivan sin preguntar; la queja más suave (FRUSTRA_RE) sigue ofreciendo "Sí, con una persona". */
const MAQUINA_RE = /\b(hablando|hablo|habla) con (una |un )?(m[aá]quina|robot|persona|humano)|\b(es|sos|eres) (una |un )?(m[aá]quina|robot|persona de verdad|persona real)\b|\bme (contesta|responde) (una |un )?(m[aá]quina|robot)/i;
const CONFUSA_RE = new RegExp(MAQUINA_RE.source + '|no (termino|logro|llego) (de |a )?entender|no entiendo nada|(est[aá]|estas|est[aá]s) entendiendo mal|entendi[oó] mal|me entendi[oó] mal|no me (entiende|entend[eé]s|est[aá] entendiendo)|ya (se |te |le )?(lo )?(dije|expliqu[eé])|cu[aá]ntas veces (le |te )?(tengo que|voy a)|no es eso lo que', 'i');
/** Un audio largo que cuenta cosas con un "ya le dije" suelto no es confusión: ahí hacen falta dos señales (salvo la pregunta de la máquina). */
function confusa_(t) { t = String(t || ''); if (!CONFUSA_RE.test(t)) return false; return t.length <= 300 || MAQUINA_RE.test(t) || (t.match(new RegExp(CONFUSA_RE.source, 'gi')) || []).length >= 2; }
const YA_DIJE_RE = /ya (se |te |le )?(lo )?(dije|expliqu[eé])/i;
/** "Ya le dije" solo, sin otra señal de confusión, la primera vez en el pedido: no se deriva, se relee la charla (1.9.473, Nico: casi siempre es
 *  verdad y es culpa nuestra, un dato que no se guardó). La segunda vez en el mismo pedido, o con otra señal ("¿cuántas veces...?", "¿es una
 *  máquina?"), deriva como antes. Marca datos._yaDije con la sesión y el trámite. En el mismo turno contesta igual (lo miran pasoIA_ y la receta). */
function confusaPedido_(c, t) {
  t = String(t || '');
  if (!confusa_(t)) return false;
  const ms = t.match(new RegExp(CONFUSA_RE.source, 'gi')) || [];
  if (!ms.every(function (m) { return YA_DIJE_RE.test(m) && !MAQUINA_RE.test(m); })) return true;
  if (c._yaDijeTurno === t) return false;
  const d = datos_(c), k = String(c.sesion_ts || '') + ':' + String(c.tramite || '');
  if (d._yaDije === k) return true;
  d._yaDije = k; c.datos = JSON.stringify(d); delete c._datos; c._yaDijeTurno = t;
  logError_(c.wa_id, 'ya_dije_relee', String(c.tramite || ''), short_(t, 200));
  return false;
}
const QUIERE_PERSONA_RE = /\b(hablar|comunicarme|comunicarse|p[aá]s[ae]me|contactar|contactarme|que me (llame|atienda|escriba|conteste))\b[^.?!]{0,25}\b(pablo|secretari[oa]|alguien|una persona|un humano|un operador)\b|^\s*(pablo|secretari[oa])\s*[.!?]*\s*$|\b(un humano|alguien de la secretar[ií]a|hablar con alguien|no acepto|no estoy de acuerdo)\b/i;
const BORRAR_RE = /borr(ar|en|e) (mis|todos mis) datos/i;

// --- IA ---
const IA_ELEGIDO = 'haiku';
const IA_MODELOS = {
  haiku:  { id: 'claude-haiku-5-5',  usd_in: 0.10, usd_cw: 0.125, usd_cr: 0.01, usd_out: 0.50 },
  sonnet: { id: 'claude-sonnet-5-5', usd_in: 2,    usd_cw: 2.50,  usd_cr: 0.10, usd_out: 10 },
  opus:   { id: 'claude-opus-5-5',   effort: 'medium', usd_in: 4, usd_cw: 5, usd_cr: 0.20, usd_out: 20 }
};
const IA_TOPE_DEFAULT = 40;          // USD por mes, pensado para ~1000 pacientes con Haiku
const IA_MAX_TOKENS = 2500;
const IA_HISTORIAL = 14;             // últimos mensajes de la charla que ve la IA (los datos ya cargados van aparte)
const IA_MAX_TURNOS = 60;            // por sesión (la primera vez lleva muchos intercambios)
const IA_MAX_TURNOS_FICHA_EXTRA = 40; // 1.9.492: turnos de más con la ficha en curso
const LIMITE_MSG_HORA = 150; // mensajes del paciente por hora, solo contra el spam (las fotos y archivos no cuentan: con recetas mandan muchas)
const LIMITE_BOT_HORA = 60; // respuestas del bot por hora a un mismo chat: lo que de verdad importa (un lazo o el bot contestando de más)
// Topes diarios de IA por número (se pisan en Config). Antes 80 y US$ 0,60: un paciente con la ficha y una receta el mismo día se quedaba sin bot.
const LIMITE_IA_DIA = 150;
const LIMITE_USD_CLIENTE_DIA = 1.5;

function iaModelo_() { return IA_MODELOS[String(prop_('IA_MODELO') || IA_ELEGIDO).toLowerCase().trim()] || IA_MODELOS.haiku; }
/** Modelos de respaldo, en orden, si el principal no responde. Propiedad IA_RESPALDO: "sonnet,opus" (por defecto), "opus" u "off". */
function iaRespaldos_() {
  const k = String(prop_('IA_RESPALDO') || 'sonnet,opus').toLowerCase().trim();
  if (k === 'off' || k === 'no') return [];
  const principal = iaModelo_().id, vistos = {};
  return k.split(',').map(function (x) { return IA_MODELOS[x.trim()]; })
    .filter(function (m) { if (!m || m.id === principal || vistos[m.id]) return false; vistos[m.id] = true; return true; });
}
/** Modelo al que se escala un turno difícil (propiedad IA_CAMBIO: sonnet por defecto, opus u off). null si no corresponde. */
function iaCambioModelo_() {
  const k = String(prop_('IA_CAMBIO') || 'sonnet').toLowerCase().trim();
  const m = IA_MODELOS[k];
  return !m || k === 'off' || k === 'no' || m.id === iaModelo_().id ? null : m;
}
/** Palabras que delatan que el paciente pidió OTRO trámite (para decidir qué modelo atiende ese turno). Solo las claras: "turno" o "control" aparecen en cualquier charla. */
const CAMBIO_PALABRAS = {
  insumos: /pa[ñn]al|insumo|apósito|aposito|\bgasa|sonda\b|colch[oó]n antiescara/i,
  receta: /\brecetas?\b|\brecetar/i,
  derivacion_especialista: /derivaci[oó]n|especialista|cardi[oó]log|traumat[oó]log|oftalm[oó]log|dermat[oó]log|ur[oó]log|neur[oó]log|reumat[oó]log|gastroenter[oó]log|endocrin[oó]log|neum[oó]log|otorrino|fisiatra|ginec[oó]log|nutricionista|flebolog/i,
  estudios: /estudio|an[aá]lisis|laboratorio|electrocardio|ecograf|ecocardio|radiograf|placa|resonancia|tomograf|mamograf|densitometr|holter|ergometr/i,
  otra_orden: /kinesio|kinesi[oó]log|rehabilitaci|silla de ruedas|andador|bast[oó]n|muleta|ox[ií]geno|concentrador|ostom|colostom|ileostom|urostom|cpap|bipap|nebuliz|cama ortop|colch[oó]n antiescara|inodoro port/i,
  traslado: /traslado|ambulancia|remis/i,
  padron_diabeticos: /diab[eé]tic/i
};
/** Modelo de este turno: Haiku casi siempre. Si el paciente, en medio de un trámite, pide otro distinto, ese turno lo atiende IA_CAMBIO (por defecto Sonnet; "opus" o "off" también). En el examen, Haiku falló la mitad de esos turnos y Sonnet y Opus no. */
function iaModeloTurno_(c, cat, msgs) {
  const k = String(prop_('IA_CAMBIO') || 'sonnet').toLowerCase().trim();
  const base = iaModelo_();
  c._rolModelo = '';
  const mayorDe = function (prop) { const x = String(prop_(prop) || 'sonnet').toLowerCase().trim(); return IA_MODELOS[x] && IA_MODELOS[x].id !== base.id ? IA_MODELOS[x] : null; }; // 'off' o 'haiku': sin escalar
  const t = String(c.tramite || '');
  // Pidió algo antes de dar sus datos y ya está identificado: arrancar ese trámite (el camino) lo hace el modelo mayor, una vez. En los exámenes Haiku preguntaba "¿en qué le puedo ayudar?" (IA_CAMINO=off lo apaga)
  try { const mC = mayorDe('IA_CAMINO'); if (mC && !t && pedidoSinCamino_(c, cat, msgs).antes) { c._rolModelo = 'camino'; return mC; } } catch (e) {}
  // (va antes que las abiertas: así figura como 'bloque' en Metricas_rol y un MODELO_ABIERTA_* = haiku no lo manda a Haiku)
  // Las respuestas libres que hay que repartir en varios campos (alimentación, antecedentes familiares, vacunas) las interpreta el modelo mayor: Haiku las anotaba mal (IA_BLOQUES=off lo apaga, aparte de IA_CAMBIO)
  const mB = mayorDe('IA_BLOQUES');
  if (mB && t && cat[t] && (t === 'primera_vez' || t === FICHA_T)) {
    try { const f1 = faltantes_(cat, datos_(c), t)[0]; if (f1 && /^(alim_verdura|fam_cardiovascular|vac_antigripal|puede_dinero|caida_ultimo_anio|convivencia|tabaquismo|direccion|actividades_sociales)$/.test(f1.f.campo)) {
        // Sonnet solo interpreta la respuesta a la pregunta abierta (una vez por bloque y charla); las preguntas puntuales que siguen las atiende Haiku
        const kc = CacheService.getScriptCache(), key = 'ab_' + c.wa_id + '_' + (c.sesion_ts || '') + '_' + f1.f.campo;
        const aQ = (msgs || []).filter(function (x) { return x.role === 'assistant' && typeof x.content === 'string'; }).pop();
        const abierta = !BLOQUE_ITEMS[f1.f.campo] || (aQ && bloqueAbierto_(f1.f.campo, aQ.content)); // solo cuando contesta la pregunta abierta (no en el turno que la hace)
        if (abierta && !kc.get(key)) { kc.put(key, '1', 21600); c._rolModelo = 'bloque'; return mB; }
      }
    } catch (e) {}
  }
  // Contesta una pregunta abierta (sin botones): la interpreta el modelo mayor, que entiende mejor las respuestas libres y evita volver a preguntar.
  // IA_ABIERTAS: siempre (por defecto) | dificiles (solo respuestas largas, listas, tardías o después de un "no entendí") | off.
  // Con el gasto del mes arriba del 75% del tope vuelve a Haiku, así la IA no se apaga antes de fin de mes.
  try {
    const modoA = String(prop_('IA_ABIERTAS') || 'siempre').toLowerCase().trim(), mA = mayorDe('IA_ABIERTAS_MODELO');
    if (mA && modoA !== 'off' && modoA !== 'no' && gastoMes_() < topeMes_() * 0.75) {
      const ab = respuestaAbierta_(msgs);
      if (ab && (modoA !== 'dificiles' || ab.dificil)) { c._rolModelo = 'abierta_' + ab.motivo; return mA; }
    }
  } catch (e) {}
  if (k === 'off' || k === 'no' || !IA_MODELOS[k] || IA_MODELOS[k].id === base.id) return base;
  try { const dj = datos_(c); juntoSesion_(dj, c); if (t && cat[t] && dj._junto && dj._junto[t] === 'pedido') return String(prop_('JUNTO_MODELO') || 'haiku').toLowerCase() === 'sonnet' ? IA_MODELOS[k] : base; } catch (e) {} // contó todo el pedido junto: por defecto lo reparte Haiku (ya lo hacía bien); con JUNTO_MODELO=sonnet, el modelo mayor
  if (!t || !cat[t] || !(Number(c.ia_turnos) > 0)) return base;
  const ult = msgs && msgs.length ? msgs[msgs.length - 1].content : '';
  const texto = typeof ult === 'string' ? ult : '';
  // Contestar con una opción de la pregunta que se acaba de hacer no es un cambio de tema ("Tomo y tengo recetas" es una opción de medicación y mandaba el turno a Sonnet)
  try {
    const ultL = norm_(String(texto).split('\n').pop().replace(/^\[[^\]]*\]\s*/, '').trim());
    const opc = JSON.parse(CacheService.getScriptCache().get('opc_' + c.wa_id) || 'null'); // la última pregunta con botones
    const fq = opc && opc.campo ? cat[t].campos.filter(function (f) { return f.campo === opc.campo; })[0] : null;
    if (ultL && fq && String(fq.opciones || '').split('|').some(function (o) { return norm_(o.trim()) === ultL; })) return base;
  } catch (e) {}
  let espera = ''; try { espera = String(datos_(c)._espera || ''); } catch (e) {}
  const otro = Object.keys(CAMBIO_PALABRAS).some(function (x) { return x !== t && x !== espera && cat[x] && CAMBIO_PALABRAS[x].test(texto); }); // en la ficha que pide un pedido, nombrar ese pedido ("uso pañales") no es otro tema
  return otro ? IA_MODELOS[k] : base;
}
function topeMes_() { return Number(prop_('IA_TOPE_USD')) || IA_TOPE_DEFAULT; }
const RE_CON_BOTONES = /\[[^\[\]]*\|[^\[\]]*\]\s*$/; // en la hoja Mensajes, un mensaje con botones termina en "[Opción | Opción]"
/** Tocó "Tomo" (o "Sí") y, cuando el bot ya pasó a la pregunta siguiente, escribió el detalle ("Noster D, Colmibe 20/10"):
 *  que la IA lo anote en la respuesta anterior y repita la pregunta actual, en vez de "no entendí". Devuelve la indicación o ''. */
function detalleTardio_(msgs) {
  const m = (msgs || []).filter(function (x) { return typeof x.content === 'string'; });
  const n = m.length;
  if (n < 4) return '';
  const u = m[n - 1], aQ = m[n - 2], uPrev = m[n - 3], qPrev = m[n - 4];
  if (u.role !== 'user' || aQ.role !== 'assistant' || uPrev.role !== 'user' || qPrev.role !== 'assistant') return '';
  const prev = String(uPrev.content).replace(/^\[[^\]]*\]\s*/, '').trim();
  if (!/^(s[ií]|tomo|toma|tengo|tuve|necesito)\b/i.test(prev) || prev.split(/\s+/).length > 5 || String(aQ.content).indexOf('?') < 0) return '';
  return '- Ojo: antes contestó "' + short_(prev, 40) + '" a "' + short_(String(qPrev.content).replace(RE_CON_BOTONES, '').trim(), 120) + '" y su último mensaje puede ser el detalle de esa respuesta (por ejemplo, los nombres de los remedios después de decir que toma medicación). Si es así, anotalo en ese dato junto con lo que ya había contestado y volvé a hacer tu última pregunta, sin decir que no entendiste. Si en cambio contesta tu última pregunta, seguí normal.';
}
/** ¿El paciente está contestando una pregunta abierta (la última del bot tiene "?" y no tenía botones)? null si no; si sí, { dificil } para el modo "dificiles". */
function respuestaAbierta_(msgs) {
  const u = (msgs || [])[(msgs || []).length - 1];
  const aQ = (msgs || []).filter(function (x) { return x.role === 'assistant' && typeof x.content === 'string'; }).pop();
  if (!u || u.role !== 'user' || typeof u.content !== 'string' || !aQ) return null;
  const q = String(aQ.content).trim();
  if (q.indexOf('?') < 0 || RE_CON_BOTONES.test(q)) return null;
  const txt = String(u.content).replace(/^\[[^\]]*\]\s*/, '').trim(), pal = txt.split(/\s+/).filter(String).length;
  const separadores = (txt.match(/[,;]/g) || []).length + (txt.match(/\s(y|e)\s/gi) || []).length;
  // El motivo va en el nombre del rol (abierta_tarde, abierta_varios...): Metricas_rol dice cuánto pesa cada uno y MODELO_ABIERTA_<MOTIVO> elige el modelo de cada uno
  const motivo = /^\[escrito antes de leer/.test(String(u.content)) ? 'tarde' // lo escribió antes de leer la pregunta: puede ser la respuesta de la anterior
    : /no entend|no me qued[oó] claro|disculpe/i.test(q) ? 'repregunta'     // el bot ya tuvo que repreguntar
    : /\n/.test(txt) ? 'varios'                                             // mandó varios mensajes seguidos
    : pal >= 8 ? 'larga'                                                    // contó algo largo ("me operaron de la vesícula hace 10 años")
    : (separadores >= 1 && pal >= 4) ? 'lista' : '';                        // una lista ("presión alta y diabetes", "Noster D, Colmibe 20/10")
  return { dificil: !!motivo, motivo: motivo || 'corta' };
}

/* ===================== Configuración inicial ===================== */

/** Ejecutala una vez a mano: autoriza permisos, crea la planilla y las hojas. */
function setup() {
  const ss = ss_();
  initSheets_(ss);
  const faltan = ['WA_TOKEN', 'PHONE_ID', 'VERIFY_TOKEN', 'ANTHROPIC_KEY'].filter(function (k) { return !prop_(k); });
  Logger.log('Planilla: ' + ss.getUrl());
  Logger.log(faltan.length ? 'Faltan propiedades: ' + faltan.join(', ') : 'Propiedades completas.');
  Logger.log('Después corré instalarDisparadores() una vez.');
}

/** Crea los disparadores: la vuelta por los chats cada 10 minutos (pausa de la ficha, sin respuesta y, una vez por hora, los recordatorios),
 *  la cola cada minuto, la limpieza de datos viejos cada día y, con METRICAS=si, el informe de métricas cada mañana. */
function instalarDisparadores() {
  if (mailCuenta_() && !mailCuentaOk_()) { // los disparadores quedan a nombre de quien los instala, y los mails de los avisos salen desde esa cuenta
    Logger.log('No se cambió nada: corré instalarDisparadores() entrando con ' + mailCuenta_() + ' (ahora estás como ' + Session.getEffectiveUser().getEmail() + ').');
    return;
  }
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['recordatorios', 'limpiezaDiaria', 'pausaFicha', 'colaWebhook', 'metricasInforme'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  if (/^s[ií]/i.test(prop_('METRICAS'))) ScriptApp.newTrigger('metricasInforme').timeBased().everyDays(1).atHour(7).create();
  ScriptApp.newTrigger('limpiezaDiaria').timeBased().everyDays(1).atHour(4).create();
  ScriptApp.newTrigger('pausaFicha').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('colaWebhook').timeBased().everyMinutes(1).create();
  Logger.log('Disparadores instalados.');
}

/** Una propiedad: primero las Propiedades del script y, si no está ahí, la hoja Config (columnas propiedad | valor | nota). trim: un espacio pegado de más rompe tokens y claves.
 *  Las propiedades del editor tienen un tope de 50: la configuración va en la hoja Config, y en Propiedades quedan solo las claves secretas y lo que escribe el código. */
function prop_(k, def) {
  const fresca = PROP_FRESCA.test(k), memo = fresca ? null : propsTodas_();
  const v = memo ? memo[k] : PropertiesService.getScriptProperties().getProperty(k);
  if (v != null && String(v).trim() !== '') return String(v).trim();
  if (fresca) return String(def || '').trim(); // lo que escribe el código (gasto, estado de los exámenes) nunca sale de la hoja Config: ahí podría haber quedado un valor viejo
  const c = configHoja_();
  return String((c[k] != null && String(c[k]).trim() !== '' ? c[k] : def) || '').trim();
}
/* Cuenta común de Google: 50.000 lecturas o escrituras de Propiedades por día, y el bot lee la configuración cientos de veces por mensaje.
 * Ahora se leen TODAS juntas una vez por ejecución (cuenta como una sola lectura) y se guardan en memoria.
 * Lo que el código escribe y tiene que estar al día (el gasto del mes, las alertas, marcas internas) se sigue leyendo cada vez. */
let PROPS_MEMO = null;
const PROP_FRESCA = /^(IA_GASTO_|IA_ALERTA_|COLA_VISTA_TS$|PADRON_VER$|VERSION_GUARDADA$|WA_VENTANA_PRUEBA$|FMT_TEXTO$|EX_|EX2_)/; // EX_: los exámenes las escriben y leen en la misma ejecución
function propsTodas_() {
  if (PROPS_MEMO) return PROPS_MEMO;
  try { const sp = PropertiesService.getScriptProperties(); if (typeof sp.getProperties === 'function') PROPS_MEMO = sp.getProperties() || null; } catch (e) {}
  return PROPS_MEMO; // null: se lee una por una (como antes)
}
/** Solo de Propiedades (sin mirar la hoja Config): para lo que hace falta antes de abrir la planilla. */
function prop0_(k) { const m = propsTodas_(); return m ? (m[k] || null) : PropertiesService.getScriptProperties().getProperty(k); }
/** Escribe una propiedad y la deja al día en la memoria. */
function propSet_(k, v) { PropertiesService.getScriptProperties().setProperty(k, String(v)); if (PROPS_MEMO) PROPS_MEMO[k] = String(v); }
let CONFIG_MEMO = null;
/** La hoja Config, leída una vez por ejecución y guardada 2 minutos en la caché (un cambio en la hoja tarda hasta 2 minutos en llegar). */
function configHoja_() {
  if (CONFIG_MEMO) return CONFIG_MEMO;
  let ca = null;
  try { ca = CacheService.getScriptCache(); const h = ca.get('config_hoja'); if (h) { CONFIG_MEMO = JSON.parse(h); return CONFIG_MEMO; } } catch (e) {}
  const o = {};
  try {
    const id = prop0_('SHEET_ID');
    const sh = id ? SpreadsheetApp.openById(id).getSheetByName('Config') : null;
    if (sh && sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { const k = String(r[0] || '').trim(); if (k && !/^#/.test(k)) o[k] = r[1] instanceof Date ? Utilities.formatDate(r[1], TZ, 'yyyy-MM-dd') : String(r[1] == null ? '' : r[1]); });
  } catch (e) { console.error('Config: ' + e); }
  CONFIG_MEMO = o;
  try { if (ca) ca.put('config_hoja', JSON.stringify(o), 120); } catch (e) {}
  return o;
}
/** Lo que se queda en Propiedades: las claves secretas, lo que necesita el bot antes de abrir la planilla y lo que escribe el código solo. */
const PROP_QUEDAN = /^(ANTHROPIC_KEY|GEMINI_KEY|BREVO_KEY|WA_TOKEN|VERIFY_TOKEN|SHEET_ID|HUB_USERS|CLAVE_[A-Z_]+|ADJ_FOLDER_ID|COLA_VISTA_TS|PADRON_VER|VERSION_GUARDADA|FMT_TEXTO|WA_VENTANA_PRUEBA|IA_GASTO_\d{6}|IA_ALERTA_(TOPE|80)_\d{6}|EX_[A-Z_]+|EX2_[A-Z_]+)$/;
/**
 * Ejecutalo una vez: libera Propiedades.
 *  - Borra lo viejo que escribe el código: el gasto y las alertas de meses anteriores (el gasto queda igual en la hoja IA).
 *  - Pasa toda la configuración (MAIL_*, IA_*, LIMITE_*, ESPERA_*, RECETA_*, METRICAS_*...) a la hoja Config y la saca de Propiedades.
 *  - Deja en Propiedades solo las claves secretas, SHEET_ID, HUB_USERS y lo que escribe el código.
 * Desde ahí, la configuración se cambia en la hoja Config. Una propiedad con el mismo nombre en Propiedades le gana a la hoja.
 */
function propiedadesOrdenar() {
  const sp = PropertiesService.getScriptProperties(), todas = sp.getProperties(), mes = Utilities.formatDate(new Date(), TZ, 'yyyyMM');
  const ss = ss_();
  let sh = ss.getSheetByName('Config');
  if (!sh) { sh = ss.insertSheet('Config'); sh.getRange(1, 1, 1, 3).setValues([['propiedad', 'valor', 'nota']]).setFontWeight('bold'); sh.setFrozenRows(1); sh.getRange('A:B').setNumberFormat('@'); }
  const ya = {};
  if (sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().forEach(function (r, i) { ya[String(r[0]).trim()] = i + 2; });
  const usadas = ' ' + LISTA_PROPS_ + ' ';
  let borradas = [], movidas = [], quedan = [];
  Object.keys(todas).sort().forEach(function (k) {
    const v = todas[k], m = k.match(/^(IA_GASTO_|IA_ALERTA_TOPE_|IA_ALERTA_80_)(\d{6})$/);
    if (m) { if (m[2] < mes) { sp.deleteProperty(k); borradas.push(k); } else quedan.push(k); return; }
    if (PROP_QUEDAN.test(k)) { quedan.push(k); return; }
    const nota = usadas.indexOf(' ' + k + ' ') >= 0 || /^MODELO_/.test(k) ? '' : 'el código ya no la usa: se puede borrar';
    if (ya[k]) sh.getRange(ya[k], 2, 1, 2).setValues([[String(v), nota]]); // ya estaba en la hoja: gana lo de Propiedades, que era lo que se usaba
    else sh.appendRow([k, String(v), nota]);
    sp.deleteProperty(k); movidas.push(k);
  });
  CacheService.getScriptCache().remove('config_hoja'); CONFIG_MEMO = null; PROPS_MEMO = null;
  try { sh.autoResizeColumns(1, 3); } catch (e) {}
  Logger.log('Listo. Borradas (meses viejos): ' + (borradas.join(', ') || 'ninguna') + '\nPasadas a la hoja Config: ' + movidas.length + ' (' + movidas.join(', ') + ')\nQuedan en Propiedades: ' + quedan.length + ' (' + quedan.join(', ') + ')');
}
const LISTA_PROPS_ = 'ADJ_FOLDER_ID ANALISIS_FECHAS AFILIADO_ESPERA EXAMEN_FALLAS EXAMEN_LISTA EXAMEN_MODELO EXAMEN_VUELTAS FICHA_OBSERVACIONES IA_BLOQUES IA_CAMINO METRICAS_IA METRICAS_SIN_CERRAR_MAIL METRICAS_FERIADOS METRICAS_MEDIO_DIA METRICAS_VENTANA_HABILES ANTHROPIC_KEY AUDIO_MAX_KB BREVO_KEY BREVO_REMITENTE CLAVE_WEBHOOK CLAVE_REINICIAR CLAVE_REINICIAR_CHARLA CLAVE_TEST CLAVE_TEST_FIN COLA_VISTA_TS CORTESIA_SIN_RESPUESTA ENCUESTA ENCUESTA_DIAS ESPERA_CONS_SEG ESPERA_LARGA_SEG ESPERA_RECETA_SEG ESPERA_SEG ETIQUETAS FMT_TEXTO FRUSTRACION GEMINI_KEY GEMINI_VISION_MODELO HAIKU_GUIA HORARIO_PABLO HUB_URL HUB_USERS IA_ABIERTAS IA_ABIERTAS_MODELO IA_CAMBIO IA_DIAS IA_MODELO IA_RESPALDO IA_TOPE_USD JUNTO_MODELO LIMITE_BOT_HORA LIMITE_IA_DIA LIMITE_MSG_HORA LIMITE_USD_CLIENTE_DIA MAILLOG_DIAS MAIL_ADRIANA MAIL_CUENTA MAIL_NATALIA MAIL_NOMBRE MAIL_PABLO MAIL_RESPONDER MAIL_SOPORTE MAIL_TODO MED_PARECIDOS METRICAS METRICAS_DIAS METRICAS_EXCLUIR_WA METRICAS_FECHA METRICAS_FECHAS METRICAS_MENSAJES_DIAS MODO_PRUEBA MSG_COSTO_ARS MSG_COSTO_USD MSG_GRATIS NOTIFY_EMAIL PADRON_VER PARTIR_BOTONES PARTIR_MAX PEDIDO_ENCADENAR PHONE_ID PLANTILLA_CONTINUAR PLANTILLA_IDIOMA PLANTILLA_LISTO PLANTILLA_ORDEN PLANTILLA_ORDEN_TXT PLANTILLA_PEDIDO PLANTILLA_PROGRAMADO PLANTILLA_PROGRAMADO_TXT PLANTILLA_RECETA PLANTILLA_RECETA_TXT PLANTILLA_RECETA3 PLANTILLA_RECETA3_TXT PLANTILLA_RECORDATORIO POLITICA_URL PUBLICAR_TEST PULIR_MODELO REACCION_CORTESIA RECETA_CORTA RECETA_DIAS RECETA_FOTO_REPITE RECETA_MAIL_DRA RECETA_PRESENTACIONES RECETA_DEMORA RECETA_REVISION SIN_LIMITE SIN_RESPUESTA_HS SIN_RESPUESTA_URG_MIN TEL_DRA TURNOS_PRESENCIALES VERIFY_TOKEN VERSION_GUARDADA WA_PRUEBA WA_TOKEN WA_VENTANA_PRUEBA RECETA_ANT_DIAS';

function ss_() {
  const id = prop0_('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create('Bot Consultorio Dra. Angel (datos de pacientes)');
  propSet_('SHEET_ID', ss.getId());
  initSheets_(ss);
  return ss;
}

function hoja_(ss, nombre, headers, textCols) {
  let sh = ss.getSheetByName(nombre);
  if (!sh) {
    sh = ss.insertSheet(nombre);
    (textCols || []).forEach(function (c) { (c === 'TODO' ? sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()) : sh.getRange(c)).setNumberFormat('@'); });
    sh.setFrozenRows(1);
  }
  if (headers) sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  return sh;
}

function initSheets_(ss) {
  hoja_(ss, 'Mensajes', H_MSG, ['B:B', 'F:F']);
  hoja_(ss, 'Chats', H_CHAT, ['A:A']);
  hoja_(ss, 'Pacientes', H_PAC, ['TODO']);
  if (!ss.getSheetByName('Fichas')) hoja_(ss, 'Fichas', ['nro_afiliado', 'nombre_apellido'], ['A:A']);
  hoja_(ss, 'Padron', null, ['A:F']);
  const pd = ss.getSheetByName('Padron');
  if (pd.getLastRow() < 1) pd.getRange(1, 1, 1, H_PADRON.length).setValues([H_PADRON]).setFontWeight('bold');
  const tr = ss.getSheetByName('Tramites') || hoja_(ss, 'Tramites', H_TRAMITES);
  if (tr.getLastRow() < 1) tr.getRange(1, 1, 1, H_TRAMITES.length).setValues([H_TRAMITES]).setFontWeight('bold');
  const rg = ss.getSheetByName('Reglas') || hoja_(ss, 'Reglas', ['activa', 'regla']);
  if (rg.getLastRow() < 1) rg.getRange(1, 1, 1, 2).setValues([['activa', 'regla']]);
  const co = ss.getSheetByName('Conocimiento') || hoja_(ss, 'Conocimiento', ['tema', 'detalle', 'activa']);
  if (co.getLastRow() < 1) co.getRange(1, 1, 1, 3).setValues([['tema', 'detalle', 'activa']]);
  let r = ss.getSheetByName('Respuestas');
  if (!r) {
    r = hoja_(ss, 'Respuestas', ['titulo', 'texto']);
    r.getRange(2, 1, 4, 2).setValues([
      ['Turno asignado', 'Estimado/a paciente, tenemos disponible el siguiente turno:\nDía:\nHorario:\nDirección: Virrey Olaguer y Feliú 2462, piso 8, depto. A, Belgrano\n\nAguardamos su confirmación. Si no puede asistir, avísenos con la mayor anticipación posible.'],
      ['Receta lista', 'Su receta ya está hecha. Cualquier duda me avisa.'],
      ['Pedir afiliado', '¿Me pasa el número de beneficio de PAMI que figura en la credencial?'],
      ['Gracias', 'Gracias a usted. Cualquier cosa me escribe por acá.']]);
  }
  const tx = ss.getSheetByName('Textos') || hoja_(ss, 'Textos', ['clave', 'texto']);
  const nTx = tx.getLastRow();
  const ya = nTx >= 2 ? tx.getRange(2, 1, nTx - 1, 1).getValues().map(function (x) { return String(x[0]).trim(); }) : [];
  Object.keys(TXT).forEach(function (k) { if (ya.indexOf(k) < 0) tx.appendRow([k, TXT[k]]); });
  hoja_(ss, 'IA', H_IA);
  hoja_(ss, 'Errores', H_ERRORES);
  const extra = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (extra && ss.getSheets().length > 1) ss.deleteSheet(extra);
  return ss;
}

function sheet_(name) {
  const ss = ss_();
  return ss.getSheetByName(name) || initSheets_(ss).getSheetByName(name);
}

/* ===================== Avisos y errores ===================== */

function notifyTo_() { return prop_('NOTIFY_EMAIL') || Session.getEffectiveUser().getEmail(); }
function mailDestino_(destino) {
  if (TEST_CHAT) return notifyTo_(); // modo test: todo va solo al mail de avisos (NOTIFY_EMAIL), nada le llega al equipo
  if (destino === 'Natalia') return prop_('MAIL_NATALIA') || prop_('MAIL_PABLO') || notifyTo_();
  if (destino === 'Adriana') return prop_('MAIL_ADRIANA') || notifyTo_();
  if (destino === 'Soporte') return prop_('MAIL_SOPORTE') || notifyTo_();
  return prop_('MAIL_PABLO') || notifyTo_();
}

/** Propiedad MAIL_TODO (uno o varios mails separados por coma): reciben una copia de cada aviso, con el asunto marcado para quién era ("[Para Natalia]").
 *  Si un mail de MAIL_TODO ya es el destinatario, no se le manda dos veces. Ojo: cada copia cuenta para el límite diario de mails de la cuenta. */
function copiaTodo_(para, quien, asunto, cuerpo, html, adj) { // adj: los mismos adjuntos del original (antes la copia salía sin ellos y parecía que no se habían mandado)
  try {
    if (TEST_CHAT) return;
    const todo = String(prop_('MAIL_TODO') || '').trim();
    if (!todo) return;
    const ya = String(para || '').toLowerCase();
    const dest = mailsTodo_(todo).filter(function (x) { return ya.indexOf(x.toLowerCase()) < 0; });
    if (!dest.length) return;
    const pre = '[Para ' + quien + '] ', post = ''; // a quién le llegó, al principio
    const aviso = 'Copia del aviso que le llegó a ' + quien + '.';
    // Un mail por dirección: si una está mal escrita, MailApp rechaza el envío entero y no le llegaba a nadie (y en la cola, sin aviso a la vista)
    dest.forEach(function (x) {
      try {
        const opt = { to: x, subject: pre + asunto + post, body: aviso + '\n\n' + cuerpo };
        if (html) opt.htmlBody = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#6b7280;margin:0 0 8px">' + aviso + '</div>' + html;
        if (adj && adj.length) opt._adj = adj;
        mail_(opt);
      } catch (e1) { logError_('', 'copia_mail_todo', x, short_(String(e1), 300)); }
    });
  } catch (e) { console.error('copia: ' + e); try { logError_('', 'copia_mail_todo', '', short_(String(e), 300)); } catch (e2) {} } // antes solo a la consola: no se veía si la copia fallaba
}
/** Las direcciones de MAIL_TODO: separadas por coma, punto y coma o espacios, sin repetir. */
function mailsTodo_(v) { return String(v || '').split(/[,;\s]+/).map(function (x) { return x.trim().replace(/^<|>$/g, ''); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
/** Para correr a mano desde el editor (con la cuenta del consultorio): manda un mail de prueba a cada dirección de MAIL_TODO y dice qué pasó con cada una. */
function probarMailTodo() {
  const dest = mailsTodo_(prop_('MAIL_TODO'));
  console.log('Cuenta que manda: ' + Session.getEffectiveUser().getEmail() + ' | cupo de hoy: ' + MailApp.getRemainingDailyQuota() + ' destinatarios');
  if (!dest.length) { console.log('MAIL_TODO está vacía.'); return; }
  dest.forEach(function (x) {
    const ok = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(x);
    if (!ok) { console.log('✗ "' + x + '": no parece un mail válido. Corregilo en MAIL_TODO.'); return; }
    try { MailApp.sendEmail({ to: x, subject: 'Prueba de MAIL_TODO', body: 'Si te llegó este mail, las copias del bot del consultorio te van a llegar.', name: String(prop_('MAIL_NOMBRE') || 'Consultorio Dra. Angel') }); console.log('✓ ' + x + ': enviado. Si no lo ves, buscá en Spam o Promociones.'); }
    catch (e) { console.log('✗ ' + x + ': ' + e); }
  });
}
/** Todos los mails pasan por acá: salen con el nombre del consultorio y, si está MAIL_RESPONDER, las respuestas van a esa dirección.
 *  Propiedades: MAIL_NOMBRE (por defecto "Consultorio Dra. Angel"), MAIL_RESPONDER, MAIL_CUENTA.
 *  Google manda el mail desde la cuenta que ejecuta: el hub corre como la persona que lo usa (Nico, Pablo, Natalia), así que un aviso
 *  que salía de una acción del hub llegaba desde esa cuenta. Con MAIL_CUENTA (la cuenta del consultorio), si quien ejecuta es otra,
 *  el mail queda en la hoja ColaMails y lo manda el disparador colaWebhook (que corre como la cuenta del consultorio) en menos de un minuto. */
function mail_(to, asunto, cuerpo, html) {
  paso_('mandar mail');
  const opt = (typeof to === 'object' && to) ? to : { to: to, subject: asunto, body: cuerpo };
  if (html && typeof to !== 'object') opt.htmlBody = html;
  opt.name = String(prop_('MAIL_NOMBRE') || 'Consultorio Dra. Angel');
  const resp = String(prop_('MAIL_RESPONDER') || '').trim();
  if (resp) opt.replyTo = resp;
  const directo = !!opt._directo; delete opt._directo;
  // Desde otra cuenta (el hub abierto con otra cuenta, el webhook o un disparador ajeno) el mail va SIEMPRE a la cola, para que salga desde MAIL_CUENTA.
  // Antes, si la cola no estaba "viva", salía directo desde esa otra cuenta (pasó: llegó a Natalia desde la cuenta de LubriMóvil).
  // Si MAIL_CUENTA no la vacía, sale igual a los 10 minutos desde la cuenta que corra el disparador, y llega un aviso para arreglarlo.
  if (!directo && !mailCuentaOk_()) {
    try {
      colaMailAgregar_(JSON.stringify(opt));
      if (!colaViva_()) alerta_('cola_muerta', 'Los mails no salen desde la cuenta del consultorio', 'La cola de mails no la vació ' + mailCuenta_() + ' en los últimos 10 minutos, así que los mails van a salir con demora y desde otra cuenta (' + Session.getEffectiveUser().getEmail() + '). El disparador colaWebhook tiene que estar a nombre de ' + mailCuenta_() + ': entrá con esa cuenta y corré instalarDisparadores().', 3600);
      return;
    } catch (e) { console.error('cola mails: ' + e); }
  }
  mailEnviar_(opt);
}
/** Manda ya. Si se terminó el cupo diario de Gmail (100 destinatarios por día en una cuenta gmail.com), el mail no se pierde: queda en ColaMails
 *  con sus adjuntos y sale solo cuando vuelve el cupo. Devuelve false si quedó en espera. */
function mailEnviar_(opt) {
  const copia = JSON.stringify(opt); // antes de bajar los adjuntos: si queda en espera, se guardan los ids
  try { mandarMail_(conAdjuntos_(opt)); }
  catch (e) {
    if (!/too many times|demasiadas veces|quota|cuota|l[ií]mite/i.test(String(e))) throw e;
    colaMailAgregar_(copia);
    try { const ca = CacheService.getScriptCache(); if (!ca.get('cupo_agotado')) { ca.put('cupo_agotado', '1', 3600); logError_('', 'mail_cupo', 'agotado', 'Se terminó el cupo de mails de hoy de ' + Session.getEffectiveUser().getEmail() + '. Los mails quedan en la hoja ColaMails y salen solos cuando vuelva el cupo (a las 24 h del primer envío). Lo urgente, por WhatsApp.'); } } catch (x) {}
    return false;
  }
  try {
    const q = MailApp.getRemainingDailyQuota(), ca = CacheService.getScriptCache();
    if (q <= 20 && !ca.get('cupo_bajo')) { ca.put('cupo_bajo', '1', 6 * 3600); logError_('', 'mail_cupo', 'bajo', 'Quedan ' + q + ' destinatarios de mail por hoy en ' + Session.getEffectiveUser().getEmail() + '.'); }
  } catch (x) {}
  return true;
}
/* ===================== Brevo (mails cuando se termina el cupo de Gmail) =====================
 * Gmail común: 100 destinatarios por día. Con BREVO_KEY (la clave de la API de Brevo, plan gratis: 300 por día), cuando a Gmail le quedan pocos
 * (o se terminaron), los mails salen por Brevo. Si Brevo falla, se prueba Gmail y, si tampoco, quedan en ColaMails como siempre.
 * BREVO_REMITENTE: el mail que se verificó en Brevo como remitente (si no está, se usa MAIL_CUENTA). probarBrevo() manda una prueba.
 */
function brevoOn_() { return !!String(prop_('BREVO_KEY') || '').trim(); }
function destinatarios_(opt) { return ['to', 'cc', 'bcc'].map(function (k) { return String(opt[k] || ''); }).join(',').split(/[,;]/).map(function (x) { return x.trim(); }).filter(function (x) { return /@/.test(x); }); }
/** Manda por la API de Brevo. true si salió. */
function brevoEnviar_(opt) {
  const key = String(prop_('BREVO_KEY') || '').trim();
  if (!key) return false;
  const remit = String(prop_('BREVO_REMITENTE') || mailCuenta_() || '').trim();
  if (!remit) { logError_('', 'brevo', 'sin remitente', 'Falta la propiedad BREVO_REMITENTE: el mail que verificaste en Brevo como remitente.'); return false; }
  const lista = function (x) { return String(x || '').split(/[,;]/).map(function (y) { return y.trim(); }).filter(function (y) { return /@/.test(y); }).map(function (y) { return { email: y }; }); };
  const p = { sender: { name: String(opt.name || prop_('MAIL_NOMBRE') || 'Consultorio Dra. Angel'), email: remit }, to: lista(opt.to), subject: String(opt.subject || '(sin asunto)') };
  if (!p.to.length) return false;
  if (lista(opt.cc).length) p.cc = lista(opt.cc);
  if (lista(opt.bcc).length) p.bcc = lista(opt.bcc);
  p.replyTo = { email: String(opt.replyTo || remit) }; // Brevo pone de remitente "...@...brevosend.com": las respuestas tienen que volver al consultorio
  if (opt.htmlBody) p.htmlContent = String(opt.htmlBody);
  if (opt.body || !opt.htmlBody) p.textContent = String(opt.body || ' ');
  if (opt.attachments && opt.attachments.length) p.attachment = opt.attachments.map(function (b) { return { name: b.getName(), content: Utilities.base64Encode(b.getBytes()) }; });
  let res;
  try { res = UrlFetchApp.fetch('https://api.brevo.com/v3/smtp/email', { method: 'post', contentType: 'application/json', headers: { 'api-key': key, accept: 'application/json' }, payload: JSON.stringify(p), muteHttpExceptions: true }); }
  catch (e) { logError_('', 'brevo', 'error', short_(String(e), 300)); return false; }
  const code = res.getResponseCode();
  if (code >= 200 && code < 300) return true;
  logError_('', 'brevo', String(code), short_(res.getContentText(), 300));
  alerta_('brevo_' + code, 'Brevo no mandó un mail', 'Brevo contestó ' + code + ': ' + short_(res.getContentText(), 300) + '\nEl mail salió por Gmail o quedó en ColaMails.', 6 * 3600);
  return false;
}
/** Manda un mail ya armado (con adjuntos bajados): Gmail mientras le quede cupo; si quedan pocos (o se terminaron) y hay Brevo, por Brevo. Tira error si no salió. */
function mandarMail_(listo) {
  const n = destinatarios_(listo).length;
  let q = 999; try { q = MailApp.getRemainingDailyQuota(); } catch (e) {}
  const porBrevo = brevoOn_() && q < n + 5; // se guardan 5 de Gmail para los avisos técnicos
  if (porBrevo && brevoEnviar_(listo)) return 'brevo';
  try { MailApp.sendEmail(listo); return 'gmail'; }
  catch (e) {
    if (!porBrevo && brevoOn_() && /too many times|demasiadas veces|quota|cuota|l[ií]mite/i.test(String(e)) && brevoEnviar_(listo)) return 'brevo';
    throw e;
  }
}
/** Ejecutar a mano: manda un mail de prueba por Brevo a NOTIFY_EMAIL. */
function probarBrevo() {
  const ok = brevoEnviar_({ to: notifyTo_(), subject: 'Prueba de Brevo (bot del consultorio)', body: 'Si te llegó este mail, los mails del bot pueden salir por Brevo cuando se termina el cupo de Gmail.' });
  console.log(ok ? 'Salió por Brevo. Fijate que haya llegado (y si cayó en Spam, marcalo como "No es spam").' : 'No salió: mirá la hoja Errores (origen brevo).');
}
/** Adjuntos del mail de una solicitud: primero los de la receta (con el nombre del remedio) y después todas las fotos y archivos (PDF) que el paciente
 *  mandó al chat desde que empezó la gestión, o desde el principio del día si empezó antes (lo que sea más temprano), con un tope de 3 días.
 *  Antes solo iban las fotos que la receta tenía anotadas: si la foto llegó antes de que arrancara la receta (o la arrancó el equipo desde el hub),
 *  el mail de Natalia salía sin nada y había que ir a buscarla al chat. */
function adjuntosMail_(c, mr) {
  const out = ((mr && mr.adjuntos) || []).slice(), ya = {};
  out.forEach(function (a) { ya[a.m] = true; });
  try {
    const ahora = Date.now(), hms = String(Utilities.formatDate(new Date(ahora), TZ, 'H:m:s')).split(':').map(Number);
    const hoy = ahora - ((hms[0] || 0) * 3600 + (hms[1] || 0) * 60 + (hms[2] || 0)) * 1000;
    const ses = Number(c.sesion_ts) || hoy;
    const desde = Math.max(ahora - 3 * 86400000, Math.min(hoy, ses));
    const sh = sheet_('Mensajes'), last = sh.getLastRow();
    if (last >= 2) {
      const n = Math.min(last - 1, 1500); // las últimas filas alcanzan: es de los últimos días
      sh.getRange(last - n + 1, 1, n, 9).getValues().forEach(function (r) {
        const ts = typeof r[0] === 'number' ? r[0] : new Date(r[0]).getTime(), tipo = String(r[4] || ''), mid = String(r[8] || '');
        if (String(r[1]) !== String(c.wa_id) || r[2] !== 'in' || !mid || ya[mid] || !(ts >= desde) || !/^(image|document)$/.test(tipo)) return;
        ya[mid] = true;
        const hora = Utilities.formatDate(new Date(ts), TZ, 'dd-MM HH.mm');
        out.push({ m: mid, n: tipo === 'document' ? (String(r[5] || '').replace(/\.[a-z0-9]{2,4}$/i, '').slice(0, 40) || 'Archivo') + ' (' + hora + ')' : 'Foto del chat ' + hora });
      });
    }
  } catch (e) { console.error('adjuntosMail_: ' + e); }
  return out.length ? out.slice(0, 15) : null;
}
/** opt._adj = [{ m: media id de WhatsApp, n: nombre }]: se bajan y van como adjuntos (fotos o PDF), hasta 18 MB en total. */
function conAdjuntos_(opt) {
  const adj = opt._adj; delete opt._adj;
  if (!adj || !adj.length) return opt;
  const out = [], afuera = []; let total = 0;
  adj.forEach(function (a, i) {
    const nom = (i + 1) + ' - ' + String(a.n || 'archivo');
    try {
      const d = bajarMedia_(a.m);
      if (!d.ok) { afuera.push(nom + ' (ya no está en WhatsApp: los archivos vencen a los 30 días)'); return; }
      if (total + d.bytes.length > 18 * 1024 * 1024) { afuera.push(nom + ' (' + Math.round(d.bytes.length / 1048576) + ' MB: no entra en el mail)'); return; }
      total += d.bytes.length;
      const ext = (String(d.mime).split('/')[1] || 'bin').split(';')[0].replace('jpeg', 'jpg');
      out.push(Utilities.newBlob(d.bytes, String(d.mime).split(';')[0], (i + 1) + ' - ' + String(a.n || 'archivo').replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + '.' + ext));
    } catch (e) { console.error('adjunto mail: ' + e); afuera.push(nom + ' (no se pudo bajar)'); }
  });
  if (out.length) opt.attachments = out;
  if (afuera.length) { // que se sepa que falta algo: se ve en el chat del hub
    const t = 'Adjuntos que no van en este mail (se ven en el chat del hub): ' + afuera.join('; ') + '.';
    opt.body = t + '\n\n' + String(opt.body || '');
    if (opt.htmlBody) opt.htmlBody = '<div style="margin:0 0 12px;padding:10px 12px;background:#fff7e0;border-left:4px solid #e0a800;border-radius:4px;color:#5c4400;font-family:Arial,sans-serif;font-size:14px">' + t.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</div>' + opt.htmlBody;
  }
  return opt;
}
function mailCuenta_() { const x = String(prop_('MAIL_CUENTA') || '').trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) ? x : ''; } // solo un mail: un nombre ("Adri Angel Cardio") no sirve y se ignora
function mailCuentaOk_() {
  const cuenta = mailCuenta_();
  if (!cuenta) return true;
  try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase() === cuenta; } catch (e) { return true; }
}
/** Manda los mails que quedaron en cola (corre en colaWebhook, como la cuenta del consultorio). */
function colaMailAgregar_(json) { hoja_(ss_(), 'ColaMails', ['ts', 'mail']).appendRow([Date.now(), json]); try { CacheService.getScriptCache().put('colamail', '1', 21600); } catch (e) {} }
/** ¿Hay que mirar la hoja? Cada minuto abrir la planilla cuesta 1 o 2 segundos (y el disparador tiene 90 min por día en una cuenta gmail.com):
 *  se mira solo si algo avisó por la caché que hay trabajo, y por las dudas (si la caché se borró) una vez cada 15 minutos. */
function hayQueMirar_(clave) {
  const ca = CacheService.getScriptCache();
  if (ca.get(clave)) return true;
  if (ca.get(clave + '_chk')) return false;
  ca.put(clave + '_chk', '1', 900);
  return true;
}
/** ¿La cuenta del consultorio (MAIL_CUENTA) vació la cola en los últimos 10 minutos? Si no (los disparadores son de otra cuenta), no tiene sentido encolar. */
function colaViva_() { return Date.now() - (Number(prop_('COLA_VISTA_TS')) || 0) < 10 * 60000; }
/** Ejecutar a mano: manda ya todo lo que haya en la cola, desde la cuenta que ejecuta. */
function mandarColaMails() { enviarColaMails_(true); console.log('Listo: cola de mails enviada.'); }
function enviarColaMails_(forzar) {
  if (mailCuentaOk_() && mailCuenta_()) { const ult = Number(prop_('COLA_VISTA_TS')) || 0; if (Date.now() - ult > 4 * 60000) PropertiesService.getScriptProperties().setProperty('COLA_VISTA_TS', String(Date.now())); } // la cuenta del consultorio está viva
  if (!forzar && !hayQueMirar_('colamail')) return;
  const sh = ss_().getSheetByName('ColaMails');
  if (!sh || sh.getLastRow() < 2) { try { CacheService.getScriptCache().remove('colamail'); } catch (e) {} return; }
  try { CacheService.getScriptCache().put('colamail', '1', 21600); } catch (e) {}
  if (!mailCuentaOk_() && !forzar && colaViva_()) { // corre con otra cuenta y la del consultorio la está vaciando: que la mande ella (a los 10 minutos sale igual)
    const t0 = Number(sh.getRange(2, 1).getValue()) || 0;
    if (Date.now() - t0 < 10 * 60000) return;
    logError_('', 'cola_mail', 'otra_cuenta', 'Los mails esperaron más de 10 minutos y salieron desde ' + Session.getEffectiveUser().getEmail() + ': el disparador colaWebhook tiene que ser de la cuenta de MAIL_CUENTA.');
  }
  try { if (MailApp.getRemainingDailyQuota() <= 0 && !brevoOn_()) return; } catch (e) {} // sin cupo (y sin Brevo): esperan en la hoja
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const n = sh.getLastRow() - 1, v = sh.getRange(2, 1, n, 2).getValues();
    sh.deleteRows(2, n);
    let sinCupo = false;
    v.forEach(function (r) {
      if (sinCupo) { sh.appendRow(r); try { CacheService.getScriptCache().put('colamail', '1', 21600); } catch (e) {} return; } // se terminó el cupo en el medio: el resto vuelve a la hoja, en orden
      try { if (mailEnviar_(JSON.parse(r[1])) === false) sinCupo = true; } catch (e) { logError_('', 'cola_mail', '', String(e).slice(0, 200)); }
    });
  } finally { lock.releaseLock(); }
}

function mayus_(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
function quienDestino_(destino) { return destino === 'Natalia' ? 'Natalia' : destino === 'Adriana' ? 'la Dra.' : destino === 'Soporte' ? 'Soporte' : 'Pablo'; }

function alerta_(clave, asunto, cuerpo, segundos) {
  try {
    const cache = CacheService.getScriptCache();
    if (cache.get('alerta_' + clave)) return;
    cache.put('alerta_' + clave, '1', Math.min(segundos || 3600, 21600));
    mail_({ to: notifyTo_(), subject: 'Bot consultorio: ' + asunto, body: cuerpo + '\n\nMás detalle en las hojas IA y Errores.', _directo: true }); // los avisos técnicos salen ya, desde la cuenta que sea
    copiaTodo_(notifyTo_(), 'el sistema', 'Bot consultorio: ' + asunto, cuerpo + '\n\nMás detalle en las hojas IA y Errores.');
  } catch (e) { console.error(e); }
}

function logError_(wa, origen, codigo, detalle) {
  if (EX_SIN_ESCRIBIR) return; // en un examen no se ensucia la hoja Errores
  const fila = [new Date(), String(wa || ''), origen, String(codigo || ''), String(detalle || '').slice(0, 500)];
  try { sheet_('Errores').appendRow(fila.map(sinFormula_)); } catch (e) { console.error(e); cajaGuardar_(fila); } // la planilla no respondió: la pasa colaWebhook
}

/** Quién firma en el hub según a quién le llega el mail (el link abre el hub con esa firma elegida). */
function firmaDe_(destino) { return destino === 'Natalia' ? 'Natalia' : destino === 'Adriana' ? 'Dra. Angel' : destino === 'Pablo' ? 'Pablo' : ''; }
/** Link al chat en el hub, con la firma elegida y, si hay, un mensaje armado. */
function linkHub_(hub, wa, firma, texto) {
  return hub + (hub.indexOf('?') >= 0 ? '&' : '?') + 'chat=' + wa + (firma ? '&firma=' + encodeURIComponent(firma) : '') + (texto ? '&texto=' + encodeURIComponent(texto) : '');
}

/** Aviso al equipo. Sin datos clínicos en el mail: solo quién, qué trámite y dónde verlo. */
function notify_(ctx, asunto, destino, extra) {
  const c = ctx.c;
  const id = datos_(c)[ID_TRAMITE] || {};
  const asuntoP = asunto + ' - ' + (id.nombre_apellido || c.nombre || '+' + c.wa_id); // con el paciente: cada chat es su propia conversación en Gmail (antes todos los "Te derivan un chat" se apilaban)
  const hub = prop_('HUB_URL');
  const cuerpo = [
    'Paciente: ' + (id.nombre_apellido || c.nombre || '(sin nombre)') + (id.nro_afiliado ? ' | afiliado ' + id.nro_afiliado : ''),
    'WhatsApp: +' + c.wa_id + (id.quien_escribe && id.quien_escribe !== 'paciente' ? ' (escribe ' + id.quien_escribe + ')' : ''),
    c.tramite ? 'Trámite: ' + c.tramite : '',
    extra || '',
    '',
    hub ? 'Abrir el chat en el hub: ' + linkHub_(hub, c.wa_id, firmaDe_(destino)) : 'Responder: https://wa.me/' + c.wa_id
  ].filter(function (x, i) { return x !== '' || i === 4; }).join('\n');
  let html = '';
  try { // misma presentación que el mail de solicitudes a Natalia; si algo falla, sale solo el texto
    const E = function (x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    const fila = function (k, v) { return String(v || '').trim() ? '<tr><td style="padding:3px 12px 3px 0;color:#6b7280;vertical-align:top;white-space:nowrap">' + E(k) + '</td><td style="padding:3px 0;color:#111827">' + E(v) + '</td></tr>' : ''; };
    const tarjeta = function (titulo, cont) { return '<div style="margin:0 0 14px;padding:14px 16px;border:1px solid #e5e7eb;border-radius:10px;background:#ffffff"><div style="margin:0 0 8px;font-size:11px;letter-spacing:.08em;font-weight:700;color:#0f5c4d;text-transform:uppercase">' + titulo + '</div>' + cont + '</div>'; };
    const urg = /urgencia/i.test(asunto);
    const link = hub ? linkHub_(hub, c.wa_id, firmaDe_(destino)) : 'https://wa.me/' + c.wa_id;
    const alertas = [], filas = [], parrafos = [];
    String(extra || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) {
      const m = x.match(/^([A-Za-zÁÉÍÓÚáéíóúñ ]{2,25}):\s+([\s\S]+)$/);
      if (/^(ojo|extra c[aá]pita)/i.test(x)) alertas.push(x);
      else if (m) filas.push(fila(m[1], m[2]));
      else parrafos.push('<div style="margin:0 0 6px;color:#111827">' + E(x) + '</div>');
    });
    html = '<div style="background:#f3f4f6;padding:16px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.45"><div style="max-width:560px;margin:0 auto">' +
      '<div style="margin:0 0 14px;padding:16px 18px;border-radius:10px;background:' + (urg ? '#9b1c1c' : '#0f5c4d') + ';color:#ffffff"><div style="font-size:19px;font-weight:700">' + E(asunto) + '</div><div style="font-size:14px;margin-top:4px;opacity:.95">' + E(id.nombre_apellido || c.nombre || '(sin nombre)') + (id.nro_afiliado ? ' · afiliado ' + E(id.nro_afiliado) : '') + '</div></div>' +
      '<div style="margin:0 0 12px"><a href="' + E(link) + '" style="display:inline-block;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600;text-decoration:none;background:#0f5c4d;color:#ffffff">Ver el chat</a></div>' +
      alertas.map(function (x) { return '<div style="margin:0 0 10px;padding:8px 12px;background:#fff7e0;border-left:3px solid #e0a800;border-radius:4px;color:#7a5b00;font-size:13px">' + E(x) + '</div>'; }).join('') +
      (filas.length || parrafos.length ? tarjeta('Detalle', parrafos.join('') + (filas.length ? '<table style="border-collapse:collapse;font-size:14px">' + filas.join('') + '</table>' : '')) : '') +
      tarjeta('Paciente', '<table style="border-collapse:collapse;font-size:14px">' + fila('Nombre y apellido', id.nombre_apellido || c.nombre) + fila('Afiliado PAMI', id.nro_afiliado ? id.nro_afiliado + (id.par ? '/' + id.par : '') : '') + fila('WhatsApp', '+' + c.wa_id) + (id.quien_escribe && id.quien_escribe !== 'paciente' ? fila('Escribe', id.quien_escribe) : '') + fila('Trámite', c.tramite ? etiquetaTramite_(c.tramite) : '') + '</table>') +
      '</div></div>';
  } catch (eh) { console.error('notify html: ' + eh); html = ''; }
  try {
    if (TEST_CHAT) asunto = '[TEST] ' + asunto;
    if (html) mail_({ to: mailDestino_(destino), subject: mayus_(asuntoP), body: cuerpo, htmlBody: html });
    else mail_(mailDestino_(destino), mayus_(asuntoP), cuerpo);
  } catch (e) { console.error('Mail: ' + e); try { if (html) mail_(mailDestino_(destino), mayus_(asuntoP), cuerpo); } catch (e2) {} }
  copiaTodo_(mailDestino_(destino), quienDestino_(destino), mayus_(asuntoP), cuerpo, html);
  c.ultima_notif_ts = Date.now();
}

function chequearTope_() {
  try {
    const tope = topeMes_(), g = gastoMes_();
    const mes = Utilities.formatDate(new Date(), TZ, 'yyyyMM');
    const pp = PropertiesService.getScriptProperties();
    [[1, 'IA_ALERTA_TOPE_', 'La IA llegó al tope de gasto del mes y se apagó', 'Hasta el mes que viene cada chat pasa a Pablo. Para seguir, subí IA_TOPE_USD.'],
     [0.8, 'IA_ALERTA_80_', 'La IA va por el 80% del tope de gasto del mes', '']].forEach(function (a) {
      if (g >= tope * a[0] && !pp.getProperty(a[1] + mes)) {
        pp.setProperty(a[1] + mes, '1');
        mail_(notifyTo_(), 'Bot consultorio: ' + a[2], 'Gasto estimado: US$' + g.toFixed(2) + ' de US$' + tope + '. ' + a[3]);
        copiaTodo_(notifyTo_(), 'el sistema', 'Bot consultorio: ' + a[2], 'Gasto estimado: US$' + g.toFixed(2) + ' de US$' + tope + '. ' + a[3]);
      }
    });
  } catch (e) { console.error(e); }
}

/* ===================== Webhook de Meta ===================== */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p['hub.mode'] === 'subscribe') {
    return ContentService.createTextOutput(p['hub.verify_token'] === prop_('VERIFY_TOKEN') ? p['hub.challenge'] : 'forbidden');
  }
  if (!autorizado_()) {
    let quien = '';
    try { quien = Session.getActiveUser().getEmail(); } catch (x) {}
    return ContentService.createTextOutput('adriangelcardio bot v' + BOT_VERSION + '\n' +
      (quien ? 'Te veo como ' + quien + ', que no tiene acceso al hub. Para darlo, agregá ese mail a la propiedad HUB_USERS (Propiedades del script, separados por coma).' : 'Sesión anónima: esta es la implementación pública (webhook) o la del hub quedó en "Ejecutar como: yo". El hub tiene que estar en "Ejecutar como: usuario que accede" y "Cualquier usuario con cuenta de Google".'));
  }
  return HtmlService.createHtmlOutputFromFile('Hub')
    .setTitle('adriangelcardio bot')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1'); // sin ALLOWALL (desde la 1.9.396): otra página no puede meter el hub adentro y hacer tocar botones sin que se note
}

/** Cuánto espera un mensaje el candado antes de pasar a la cola. Si Meta reintenta mientras tanto, el reintento se descarta (marca "en proceso"). */
const LOCK_ESPERA_MS = 25000; // antes 15 s: con ráfagas de fotos muchos mensajes terminaban en cola
const COLA_HOJA = 'Cola';

/* ===================== Candado por paciente =====================
 * Antes, un solo candado para todo el bot: mientras la IA le contestaba a un paciente (20 a 50 s), los demás hacían fila (con 10 a la vez, minutos).
 * Ahora el turno de IA de cada paciente tiene su propio candado (en la caché, tomado y soltado con el candado general por un instante),
 * y el candado general queda para lo corto y compartido: anotar el mensaje que llega, guardar el chat, las solicitudes, Pacientes y Fichas.
 * Guardar el chat mezcla: lo que cambió otro (el hub, un mensaje nuevo) mientras la IA pensaba no se pisa.
 */
let EN_TURNO_CHAT = false, G_HELD = 0;
const CHAT_LOCK_TTL_MS = 300000; // un turno no dura más de 5 min: si quedó tomado (la ejecución murió), se libera solo
function chatLock_(wa, esperaMs) {
  const cache = CacheService.getScriptCache(), k = 'cl_' + wa, tok = (typeof Utilities.getUuid === 'function' ? Utilities.getUuid() : String(Math.random()).slice(2)), fin = Date.now() + (esperaMs || 0);
  while (true) {
    const g = LockService.getScriptLock();
    if (g.tryLock(Math.max(500, Math.min(8000, fin - Date.now())))) {
      let ok = false;
      try {
        const v = String(cache.get(k) || ''), ts = Number(v.split('|')[1]) || 0;
        if (!v || Date.now() - ts > CHAT_LOCK_TTL_MS) { cache.put(k, tok + '|' + Date.now(), 600); ok = true; }
      } finally { try { g.releaseLock(); } catch (x) {} }
      if (ok) return tok;
    }
    if (Date.now() >= fin) return null;
    try { paso_('esperar el candado del paciente'); } catch (x) {} 
    Utilities.sleep(800);
  }
}
function chatUnlock_(wa, tok) {
  if (!tok) return;
  const cache = CacheService.getScriptCache(), k = 'cl_' + wa, g = LockService.getScriptLock();
  try { if (g.tryLock(10000)) { try { if (String(cache.get(k) || '').split('|')[0] === tok) cache.remove(k); } finally { g.releaseLock(); } } } catch (x) {}
}
/** Lo compartido (solicitudes, Pacientes, Fichas, guardar el chat): durante un turno con candado por paciente, se toma el general un momento. */
function conCandado_(fn) {
  if (!EN_TURNO_CHAT || G_HELD) return fn();
  const g = LockService.getScriptLock();
  try { paso_('esperar el candado general'); } catch (x) {} 
  g.waitLock(30000);
  G_HELD++;
  try { return fn(); } finally { G_HELD--; try { g.releaseLock(); } catch (x) {} }
}
/** El turno de IA desde el hub ("Que responda el bot"), con el candado del paciente. */
function turnoHub_(wa) {
  const tok = chatLock_(wa, 20000);
  if (!tok) return false;
  EN_TURNO_CHAT = true;
  try { iaTurno_({ wa: String(wa), hub: true }); }
  finally { EN_TURNO_CHAT = false; try { SpreadsheetApp.flush(); } catch (x) {} chatUnlock_(wa, tok); }
  return true;
}
/** Desde onInbound_ (con el candado general): el turno de IA sale después, con el del paciente. Se llevan las marcas de este mensaje. */
function diferirIA_(ctx) {
  if (!ctx.pendientes || !ctx.mid) { pasoIA_(ctx); previoSuelto_(ctx); return; }
  const fl = {};
  Object.keys(ctx.c).forEach(function (k) { if (/^_/.test(k) && k !== '_datos') fl[k] = ctx.c[k]; });
  ctx.pendientes.push({ wa: String(ctx.c.wa_id), mid: ctx.mid, ya: true, fl: fl });
  try { CacheService.getScriptCache().put('iap_' + ctx.c.wa_id, String(ctx.mid), 3600); } catch (e) {} // el último mensaje con turno de IA propio (turnoViejo_)
}
/** ¿Llegó otro mensaje del paciente, con su propio turno de IA por delante, mientras la IA pensaba esta respuesta? Solo si ese mensaje sigue siendo
 *  el último: si después mandó algo que no pasa por la IA (un "gracias" que se contesta con 👍), nadie más contestaría y esta respuesta sale igual. */
function turnoViejo_(ctx) {
  if (!ctx || !ctx._mid || ctx.c._sigueAuto) return false;
  try { const cache = CacheService.getScriptCache(), w = String(ctx.c.wa_id), p = cache.get('iap_' + w); return !!p && p !== String(ctx._mid) && cache.get('ult_' + w) === p; } catch (e) { return false; }
}

/* Rastro de la ejecución: cada paso con el segundo en que empezó y el paciente. Queda en memoria para los registros de error y de lentitud y,
 * si esta ejecución tiene el candado general, también en la caché: si se cuelga, colaWebhook lo lee y avisa dónde quedó. Antes solo se
 * guardaba el último paso, sin paciente, y lo pisaban ejecuciones sin candado (un turno de IA de otro paciente). */
var RASTRO = [], RASTRO_T0 = Date.now(), RASTRO_WA = '', RASTRO_ULT = 0, CON_CANDADO = false;
function rastroNuevo_() { RASTRO = []; RASTRO_T0 = Date.now(); RASTRO_WA = ''; RASTRO_ULT = 0; }
function paso_(t, wa) {
  if (wa) RASTRO_WA = String(wa);
  const ahora = Date.now(), ult = RASTRO[RASTRO.length - 1];
  if (ult && ult.t === t && ahora - RASTRO_ULT < 3000) return; // el mismo paso muy seguido (leer Chats varias veces): no se repite
  RASTRO.push({ t: t, s: ahora - RASTRO_T0 }); if (RASTRO.length > 40) RASTRO.splice(0, RASTRO.length - 40);
  RASTRO_ULT = ahora;
  if (CON_CANDADO) { try { CacheService.getScriptCache().put('paso', ahora + '|' + t + (RASTRO_WA ? ' (paciente +' + RASTRO_WA + ')' : '') + ' | ' + rastroTxt_(10), 900); } catch (x) {} }
}
/** "leer Chats 0.1s › anotar en Mensajes 0.4s › …": en qué segundo de la ejecución empezó cada paso. */
function rastroTxt_(n) { return RASTRO.slice(-(n || 15)).map(function (p) { return p.t + ' ' + (p.s / 1000).toFixed(1) + 's'; }).join(' › ') + ' | total ' + ((Date.now() - RASTRO_T0) / 1000).toFixed(1) + 's'; }
/** El paso guardado en la caché, legible: "hace 95 s: anotar en Mensajes (paciente +54…) | pasos…". */
function pasoLegible_(v) { const m = String(v || '').match(/^(\d+)\|([\s\S]*)$/); return m ? 'hace ' + Math.round((Date.now() - Number(m[1])) / 1000) + ' s: ' + m[2] : (v || '?'); }

/* Caja negra: un error que no se pudo anotar en la hoja Errores (la planilla colgada, que suele ser justo la causa) queda en la caché y lo pasa
 * colaWebhook al minuto siguiente. Antes, un doPost que fallaba así terminaba en "Failed" sin dejar nada: Meta lo llama sin sesión y Apps
 * Script no muestra los registros de esas ejecuciones en el panel Ejecuciones. */
function cajaGuardar_(fila) {
  try {
    const ca = CacheService.getScriptCache(), l = JSON.parse(ca.get('caja') || '[]');
    l.push([Number(fila[0]) || Date.now()].concat(fila.slice(1).map(function (x) { return String(x == null ? '' : x).slice(0, 900); })));
    ca.put('caja', JSON.stringify(l.slice(-30)), 21600);
  } catch (x) { try { console.error('caja negra: ' + x); } catch (y) {} }
}
/** colaWebhook: pasa a Errores lo que quedó en la caja negra, y avisa por mail si una ejecución murió con un error. */
function cajaVaciar_() {
  if (EX_SIN_ESCRIBIR) return;
  const ca = CacheService.getScriptCache(), v = ca.get('caja'); if (!v) return;
  let l = []; try { l = JSON.parse(v) || []; } catch (x) {}
  ca.remove('caja'); if (!l.length) return;
  try { sheet_('Errores').getRange(sheet_('Errores').getLastRow() + 1, 1, l.length, 5).setValues(l.map(function (r) { return [new Date(r[0]), r[1], r[2], r[3], ('(anotado después: la planilla no respondía) ' + r[4]).slice(0, 500)].map(sinFormula_); })); }
  catch (e) { cajaVolver_(l); return; } // sigue colgada: vuelve a la caja para la próxima vuelta
  const murio = l.filter(function (r) { return r[3] === 'falló'; })[0];
  if (murio) alerta_('caja_fallo', 'El bot tuvo un error y no pudo anotarlo', 'Una ejecución falló' + (murio[1] ? ' con el paciente +' + murio[1] : '') + '. Revisá si le contestó, y si no, respondele desde el hub.\n\n' + String(murio[4]).slice(0, 600), 900);
}
function cajaVolver_(l) { try { const ca = CacheService.getScriptCache(), a = JSON.parse(ca.get('caja') || '[]'); ca.put('caja', JSON.stringify(l.concat(a).slice(-30)), 21600); } catch (x) {} }

/** Llamadas a la IA de esta ejecución (cada ejecución de Apps Script tiene sus propias variables, así que no se mezclan turnos). */
let IA_CALLS = 0, IA_ROLES = [], IA_USD = 0;
/* Exámenes de modelos: EX_MODELO_FORZADO obliga a usar ese modelo en toda llamada a la IA; EX_SIN_ESCRIBIR evita escribir en hojas (catálogo, Errores).
 * IA_ULT_MODELO: el modelo que usó de verdad la última llamada (después de los reemplazos por rol). */
var EX_MODELO_FORZADO = null, EX_SIN_ESCRIBIR = false, IA_ULT_MODELO = null;
/** Métricas de rendimiento (hoja Metricas, ver Metricas.gs). Apagadas salvo que la propiedad METRICAS valga "si". Nunca guardan texto de pacientes. */
function met_(m) { try { if (String(prop_('METRICAS')).toLowerCase() === 'si' && typeof logMetrica_ === 'function') logMetrica_(m); } catch (x) {} }

function mensajesDe_(body) {
  const out = [];
  try { (body.entry || []).forEach(function (en) { (en.changes || []).forEach(function (ch) { ((ch.value || {}).messages || []).forEach(function (m) { out.push(m); }); }); }); } catch (x) {}
  return out;
}

function estadosDe_(body) {
  const out = [];
  try { (body.entry || []).forEach(function (en) { (en.changes || []).forEach(function (ch) { ((ch.value || {}).statuses || []).forEach(function (st) { out.push(st); }); }); }); } catch (x) {}
  return out;
}

/** Entregado, leído o fallido: solo actualiza una celda, no necesita el candado (antes cada aviso hacía fila detrás de los mensajes). */
function procesarEstados_(body) {
  estadosDe_(body).forEach(function (s) {
    try { actualizarEstado_(s); } catch (err) { console.error(err); }
    if (s.status === 'failed') {
      const e0 = (s.errors && s.errors[0]) || {};
      const det = [e0.title, e0.message, e0.error_data && e0.error_data.details].filter(Boolean).join(' | ');
      logError_(s.recipient_id, 'estado de entrega', e0.code, det);
      alerta_('entrega', 'WhatsApp no pudo entregar un mensaje', 'Paciente +' + s.recipient_id + '\nError ' + (e0.code || '') + ': ' + short_(det, 300), 3600);
    }
  });
}

function colaHoja_() {
  const ss = ss_();
  return ss.getSheetByName(COLA_HOJA) || hoja_(ss, COLA_HOJA, ['ts', 'tipo', 'json']);
}

/** Guarda algo para procesarlo cuando el candado esté libre (lo vacía drenarCola_). */
function encolar_(tipo, obj) {
  try {
    colaHoja_().appendRow([Date.now(), tipo, JSON.stringify(obj)]);
    CacheService.getScriptCache().put('cola', '1', 21600);
    return true;
  } catch (err) { console.error('Cola: ' + err); return false; }
}

/** Con el candado tomado: procesa lo que quedó en la cola (hasta 60 s). Devuelve las respuestas de IA pendientes. */
function drenarCola_() {
  const pend = [];
  let sh;
  try { sh = colaHoja_(); } catch (e) { return pend; }
  const n = sh.getLastRow();
  if (n < 2) { try { CacheService.getScriptCache().remove('cola'); } catch (x) {} return pend; }
  const t0 = Date.now();
  const filas = sh.getRange(2, 1, Math.min(n - 1, 20), 3).getValues();
  let hechas = 0;
  const esperas = []; // cuánto esperó cada uno en la cola (1.9.457): el candado ocupado demora la respuesta y no se veía cuánto
  for (let k = 0; k < filas.length; k++) {
    if (Date.now() - t0 > 60000) break;
    const enc = Number(filas[k][0]) || (filas[k][0] instanceof Date ? filas[k][0].getTime() : 0);
    if (enc) esperas.push(Math.max(0, Math.round((Date.now() - enc) / 1000)));
    try {
      const o = JSON.parse(filas[k][2]);
      if (filas[k][1] === 'wh') (procesar_(o) || []).forEach(function (pd) { pend.push(pd); });
      else if (filas[k][1] === 'ia') pend.push(Object.assign({}, o, { ya: true })); // con el candado del paciente, después de soltar el general
    } catch (err) { console.error('Cola: ' + (err && err.stack ? err.stack : err)); logError_('', 'cola', 'error', short_(String(err), 300)); try { alerta_('cola_err', 'Un mensaje en cola no se pudo procesar', 'Algo de la cola (' + filas[k][1] + ') falló y se descartó para no trabar el resto. Revisá la hoja Errores (cola) y respondé desde el hub si un paciente quedó sin respuesta.\nError: ' + short_(String(err), 300), 1800); } catch (x) {} }
    hechas++;
  }
  if (hechas) sh.deleteRows(2, hechas);
  if (esperas.length) { // un registro por vuelta, no por mensaje: el resumen del día (metricasHoy) suma la cantidad, la máxima y el promedio
    const mx = Math.max.apply(null, esperas), pr = Math.round(esperas.reduce(function (a, x) { return a + x; }, 0) / esperas.length);
    logError_('', 'cola_espera', String(esperas.length), short_('max=' + mx + ' s · prom=' + pr + ' s · esperas=' + esperas.join(','), 300));
  }
  try { const cc = CacheService.getScriptCache(); if (sh.getLastRow() < 2) cc.remove('cola'); else cc.put('cola', '1', 21600); } catch (x) {} // según lo que de verdad quedó (otro webhook pudo encolar mientras tanto)
  return pend;
}

/** Todo error que se escape de doPost queda en la caja negra, con los pasos y el paciente, y se vuelve a tirar: como antes, Meta ve el error. */
/** Meta no deja verificar su firma desde Apps Script (no se leen los headers): sin esto, cualquiera con la URL y el id del número podía meter mensajes
 *  falsos (solicitudes y respuestas cobradas). Con CLAVE_WEBHOOK creada, el POST tiene que traer ?k=<clave> en la URL. Solo se lee de Propiedades:
 *  en la hoja Config la vería cualquiera que abra la planilla. Lo descartado queda en Errores, una vez cada 10 minutos (si la URL de Meta quedó sin la clave, se nota). */
function webhookClaveOk_(e) {
  let k = '';
  try { k = String(PropertiesService.getScriptProperties().getProperty('CLAVE_WEBHOOK') || '').trim(); } catch (x) { return true; }
  if (!k) return true;
  const dada = String(((e && e.parameter) || {}).k || '');
  if (dada === k) return true;
  try {
    const ca = CacheService.getScriptCache();
    if (!ca.get('webhook_sin_clave')) { ca.put('webhook_sin_clave', '1', 600); logError_('', 'webhook', 'sin clave', (dada ? 'Llegó un POST con una clave equivocada' : 'Llegó un POST sin la clave en la URL') + ' y se descartó. Si son mensajes de pacientes, la URL del webhook en Meta tiene que terminar en ?k= y la clave de CLAVE_WEBHOOK.'); }
  } catch (x) {}
  return false;
}
function doPost(e) {
  rastroNuevo_(); CON_CANDADO = false;
  try { return doPostAdentro_(e); }
  catch (err) {
    const det = short_(String(err && err.stack || err), 600) + ' | Pasos: ' + rastroTxt_(15);
    try { console.error(det); } catch (x) {}
    cajaGuardar_([Date.now(), RASTRO_WA, 'doPost', 'falló', det]); // no se intenta la hoja: si la planilla está colgada, se colgaría otra vez
    throw err;
  }
  finally { CON_CANDADO = false; }
}
function doPostAdentro_(e) {
  const tDo = Date.now();
  if (!webhookClaveOk_(e)) return ok_();
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return ok_(); }
  try { procesarEstados_(body); } catch (err) { console.error(err); }
  const cache = CacheService.getScriptCache();
  const nuevos = mensajesDe_(body).filter(function (m) { return m && m.id && !cache.get('m' + m.id) && !cache.get('q' + m.id); });
  if (!nuevos.length && !cache.get('cola')) return ok_(); // solo avisos de entrega, o reintentos de Meta de algo que ya se atiende
  nuevos.forEach(function (m) { try { cache.put('q' + m.id, '1', 420); } catch (x) {} }); // "en proceso": dura lo que puede durar una ejecución (6 min). Si la ejecución muere, el reintento de Meta ya no se descarta (antes quedaba 6 h y el mensaje se perdía)
  // Fotos y PDF: se leen ANTES de tomar el candado. Gemini tarda entre 15 y 60 s y no puede bloquear a los demás pacientes.
  nuevos.forEach(function (m) {
    if ((m.type === 'image' || m.type === 'document' || m.type === 'audio') && !consOk_(m.from)) return; // sin el permiso aceptado no se manda nada a Gemini (antes se leía la foto igual)
    try { if ((m.type === 'image' || m.type === 'document') && prop_('GEMINI_KEY')) analizarFoto_(m.from, (m.image || m.document || {}).id); } catch (x) { console.error('Foto: ' + x); }
    try { // en una receta por chat, la lectura de la receta o la caja (15 a 30 s) también antes del candado: después sale de la caché
      if ((m.type === 'image' || m.type === 'document') && prop_('GEMINI_KEY')) {
        const fR = chatRow_(m.from), cR = fR ? readChat_(fR.sh, fR.row) : null;
        if (cR && (cR.tramite === 'receta' || /"_receta"/.test(String(cR.datos || '')))) rcLeer_(m.from, (m.image || m.document || {}).id);
      }
    } catch (x) { console.error('Receta foto: ' + x); }
    try { if (m.type === 'audio' && prop_('GEMINI_KEY')) transcribirAudio_(m.from, (m.audio || {}).id); } catch (x) { console.error('Audio: ' + x); } // los audios también, antes del candado
  });
  const lock = LockService.getScriptLock();
  const t0 = Date.now();
  if (!lock.tryLock(LOCK_ESPERA_MS)) {
    let enc = false;
    if (nuevos.length) {
      enc = encolar_('wh', body);
      logError_(nuevos[0].from, 'lock', enc ? 'en cola' : 'sin procesar', enc ? 'Candado ocupado: el mensaje quedó en cola y se procesa solo. Última actividad: ' + (cache.get('paso') || '?') : 'Candado ocupado y no se pudo encolar: el mensaje no se procesó.');
      if (!enc) alerta_('lock_' + nuevos[0].from, 'Un mensaje no se pudo procesar', 'Paciente +' + nuevos[0].from + ' y el bot no llegó a procesar su mensaje. Respondele desde el hub.', 600);
    }
    met_({ wa_id: nuevos[0] ? nuevos[0].from : '', evento: 'doPost_lock', dur_ms: Date.now() - tDo, lock_ms: Date.now() - t0, encolado: enc, estado: enc ? 'en_cola' : 'sin_lock', detalle: 'nuevos=' + nuevos.length });
    return ok_();
  }
  const lockMs = Date.now() - t0;
  cache.put('lockini', String(Date.now()), 600); CON_CANDADO = true;
  let pendientes = [];
  let estadoDo = 'ok';
  try {
    paso_('doPost procesar_');
    if (nuevos.length) pendientes = procesar_(body) || [];
    if (cache.get('cola')) pendientes = pendientes.concat(drenarCola_());
  }
  catch (err) { // antes solo quedaba en el registro de Apps Script: ahora también en la hoja Errores y con aviso
    estadoDo = 'error';
    console.error(err && err.stack ? err.stack : err);
    logError_(nuevos[0] ? nuevos[0].from : '', 'doPost', 'error', short_(String(err), 300) + ' | Pasos: ' + rastroTxt_(12));
    alerta_('dopost_error', 'El bot tuvo un error al procesar un mensaje', short_(String(err), 300) + (nuevos[0] ? '\nPaciente +' + nuevos[0].from + ': revisá si le contestó, y si no, respondele desde el hub.' : ''), 600);
  }
  finally {
    paso_('guardar la planilla (flush)');
    try { SpreadsheetApp.flush(); } catch (x) {}
    try { cache.remove('lockini'); } catch (x) {}
    try { lock.releaseLock(); } catch (x) {}
    CON_CANDADO = false;
  }
  const dur = Date.now() - t0;
  if (dur > 25000) logError_(nuevos[0] ? nuevos[0].from : '', 'lock', 'lento', 'Tuvo el candado ' + Math.round(dur / 1000) + ' s. Pasos: ' + rastroTxt_(15));
  met_({ wa_id: nuevos[0] ? nuevos[0].from : '', evento: 'doPost', dur_ms: Date.now() - tDo, lock_ms: lockMs, estado: estadoDo, detalle: 'nuevos=' + nuevos.length + ' pend=' + pendientes.length });
  pendientes.forEach(function (pd) { iaDiferida_(pd, lock); });
  return ok_();
}

function ok_() { return ContentService.createTextOutput('ok'); }

/** Cada minuto: procesa la cola y avisa si una ejecución lleva demasiado con el candado. */
function colaWebhook() {
  rastroNuevo_(); CON_CANDADO = false;
  try { cajaVaciar_(); } catch (e) { console.error('caja negra: ' + e); }
  try { marcarVersion_(); } catch (e) {}
  try { enviarColaMails_(); } catch (e) { console.error('cola mails: ' + e); }
  try { enviarProgramados_(); } catch (e) { console.error('programados: ' + e); }
  const cache = CacheService.getScriptCache();
  try {
    const li = Number(cache.get('lockini')) || 0;
    if (li && Date.now() - li > 120000 && !cache.get('cuelgue_avisado')) {
      cache.put('cuelgue_avisado', '1', 900);
      const paso = cache.get('paso') || '?';
      logError_('', 'lock', 'colgado', 'Una ejecución lleva ' + Math.round((Date.now() - li) / 1000) + ' s con el candado. Último paso ' + pasoLegible_(paso));
      alerta_('lock_colgado', 'El bot está trabado', 'Una ejecución tiene el candado hace más de 2 minutos. Último paso ' + pasoLegible_(paso), 900);
    }
  } catch (x) {}
  if (!hayQueMirar_('cola')) return; // encolar_ marca 'cola' en la caché
  let hay = false;
  try { hay = colaHoja_().getLastRow() >= 2; } catch (x) {}
  if (!hay) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  let pendientes = [];
  try { cache.put('lockini', String(Date.now()), 600); CON_CANDADO = true; paso_('colaWebhook: cola'); pendientes = drenarCola_(); }
  finally {
    try { SpreadsheetApp.flush(); } catch (x) {}
    try { cache.remove('lockini'); } catch (x) {}
    try { lock.releaseLock(); } catch (x) {}
    CON_CANDADO = false;
  }
  pendientes.forEach(function (pd) { iaDiferida_(pd, lock); });
}

function esperaMs_() {
  const v = prop_('ESPERA_SEG');
  const n = v === '' ? 6 : Number(v);
  return isNaN(n) || n < 0 ? 6000 : Math.min(n, 20) * 1000;
}

/** El turno de IA propiamente dicho (con el candado tomado). */
function iaTurno_(pd) {
  const cache = CacheService.getScriptCache();
  if (!pd.hub && cache.get('ult_' + pd.wa) !== pd.mid) return;
  const ctx = upsertChat_(pd.wa, '');
  if (!pd.hub) ctx._mid = pd.mid; // para saber si llegó otro mensaje mientras la IA pensaba (turnoViejo_)
  if (pd.fl) Object.keys(pd.fl).forEach(function (k) { ctx.c[k] = pd.fl[k]; }); // marcas de este mensaje (por ejemplo, "Sí, sigamos" ya puso el trámite): vienen de onInbound_
  if (pd.cons) { // todavía no había aceptado: si sigue así (no tocó el botón mientras tanto), una sola respuesta
    if (ctx.c.estado === 'bot' && !ctx.c.consentimiento && ctx.c.baja !== 'si') { consRecordar_(ctx); saveChat_(ctx); bump_(); }
    return;
  }
  if (ctx.c.estado !== 'bot' || !ctx.c.consentimiento) return;
  if (pd.rcFotos) { // dejó de mandar fotos para la receta: una sola respuesta con todo lo que se leyó
    const st = rcEstado_(ctx.c);
    if (st && rcFotosListas_(ctx, st)) { saveChat_(ctx); bump_(); }
    return;
  }
  IA_CALLS = 0; IA_ROLES = []; IA_USD = 0;
  const tIa = Date.now();
  pasoIA_(ctx);
  previoSuelto_(ctx); // el aviso de la ficha que no encontró mensaje al que pegarse sale igual
  saveChat_(ctx);
  bump_();
  met_({ wa_id: pd.wa, evento: 'iaTurno', dur_ms: Date.now() - tIa, ia_calls: IA_CALLS, estado: 'ok', tramite: String(ctx.c.tramite || (/^cerrado:/.test(String(ctx.c.nota || '')) ? 'cerró ' + String(ctx.c.nota).slice(8) : '-')), roles: IA_ROLES.join(' + '), usd: IA_USD, detalle: 'mid=' + pd.mid });
}

/** Espera unos segundos por si el paciente manda más mensajes; contesta el último con todo junto. */
function iaDiferida_(pd, lock) {
  try {
    if (!pd.ya) { try { paso_('esperar más mensajes'); } catch (x) {} }
    if (!pd.ya) Utilities.sleep(pd.cons || pd.rcFotos ? esperaConsMs_() : pd.rc ? esperaRecetaMs_() : pd.larga ? esperaLargaMs_() : esperaMs_());
    const cache = CacheService.getScriptCache();
    if (!pd.hub && cache.get('ult_' + pd.wa) !== pd.mid) return;
    const tLk = Date.now();
    // Candado POR PACIENTE: mientras la IA le contesta a uno (20 a 50 s), los demás pacientes siguen (antes había un solo candado para todos y se hacía fila)
    const tok = chatLock_(pd.wa, LOCK_ESPERA_MS);
    if (!tok) { // el mismo paciente todavía tiene un turno en curso: queda en la cola y lo contesta el disparador de cada minuto
      const encIa = encolar_('ia', { wa: pd.wa, mid: pd.mid, cons: !!pd.cons, rcFotos: !!pd.rcFotos, larga: !!pd.larga, ya: true, fl: pd.fl || null });
      met_({ wa_id: pd.wa, evento: 'iaDiferida', dur_ms: Date.now() - tLk, lock_ms: Date.now() - tLk, encolado: encIa, estado: encIa ? 'en_cola' : 'sin_lock', detalle: 'mid=' + pd.mid });
      if (encIa) logError_(pd.wa, 'lock', 'en cola', 'La respuesta de la IA quedó en cola por candado ocupado.');
      else { logError_(pd.wa, 'lock', 'sin procesar', 'La IA no llegó a contestar: ' + short_(pd.texto, 200)); alerta_('lock_' + pd.wa, 'Un mensaje no se pudo procesar', 'Paciente +' + pd.wa + ' y el bot no llegó a contestar. Respondele desde el hub.', 600); }
      return;
    }
    if (Date.now() - tLk > 2000) met_({ wa_id: pd.wa, evento: 'iaDiferida', dur_ms: Date.now() - tLk, lock_ms: Date.now() - tLk, estado: 'espera_lock', detalle: 'mid=' + pd.mid });
    const tT = Date.now();
    paso_('turno de IA', pd.wa);
    EN_TURNO_CHAT = true;
    try { iaTurno_(pd); }
    finally {
      EN_TURNO_CHAT = false;
      try { SpreadsheetApp.flush(); } catch (x) {}
      chatUnlock_(pd.wa, tok);
    }
    if (Date.now() - tT > 60000) logError_(pd.wa, 'turno', 'lento', 'El turno de este paciente tardó ' + Math.round((Date.now() - tT) / 1000) + ' s (los demás no esperan). Pasos: ' + rastroTxt_(15));
    // lo que quedó en cola mientras tanto sale ahora (con el candado general, un momento), no un minuto después con el disparador
    let pendCola = [];
    if (cache.get('cola') && lock.tryLock(3000)) { try { pendCola = drenarCola_(); } finally { try { SpreadsheetApp.flush(); } catch (x) {} try { lock.releaseLock(); } catch (x) {} } }
    pendCola.forEach(function (x) { iaDiferida_(x, lock); });
  } catch (err) { console.error('IA diferida: ' + (err && err.stack ? err.stack : err)); try { logError_(pd && pd.wa, 'ia_diferida', 'error', short_(String(err), 300) + ' | Pasos: ' + rastroTxt_(12)); alerta_('iadif_' + (pd && pd.wa), 'El bot no pudo contestar un mensaje', 'Paciente +' + (pd && pd.wa) + ': falló la respuesta de la IA y puede haber quedado sin contestar. Respondele desde el hub.\nError: ' + short_(String(err), 300), 1800); } catch (x) {} } // antes solo a la consola
}

/** ¿Este número ya aceptó el uso de sus datos? Caché de 6 h; si no está, se lee el chat (solo lectura, fuera del candado). */
function consOk_(wa) {
  const cache = CacheService.getScriptCache();
  try { if (cache.get('consok_' + wa)) return true; } catch (e) {}
  try { const f = chatRow_(wa); if (f && readChat_(f.sh, f.row).consentimiento) { cache.put('consok_' + wa, '1', 21600); return true; } } catch (e) {}
  return false;
}
function procesar_(body) {
  const cache = CacheService.getScriptCache();
  const pendientes = [];
  (body.entry || []).forEach(function (en) {
    (en.changes || []).forEach(function (ch) {
      const v = ch.value || {};
      const pid = v.metadata && v.metadata.phone_number_id;
      console.log('Webhook: ' + (v.messages || []).length + ' mensaje(s), ' + (v.statuses || []).length + ' estado(s), phone_number_id ' + pid);
      if (!pid || String(pid) !== String(prop_('PHONE_ID'))) { // sin phone_number_id o de otro número: no viene de nuestro WhatsApp (Meta siempre lo manda). Queda a la vista en Errores
        const ej = (v.messages || [])[0];
        logError_(ej ? ej.from : '', 'webhook', 'otro número', 'Llegó un mensaje para el phone_number_id ' + pid + ' pero PHONE_ID es ' + prop_('PHONE_ID') + '. Se descartó.');
        return;
      }
      const nombres = {};
      (v.contacts || []).forEach(function (k) { nombres[k.wa_id] = (k.profile && k.profile.name) || ''; });
      (v.messages || []).forEach(function (m) {
        try {
          if (cache.get('m' + m.id)) return;
          paso_('mensaje ' + (m.type || '?'), m.from);
          const p = parseMsg_(m);
          if (!p) { cache.put('m' + m.id, '1', 21600); return; }
          if (botonViejo_(m.from, p.btn)) { cache.put('m' + m.id, '1', 21600); console.log('Botón de una pregunta anterior, se ignora: ' + p.btn); return; } // doble toque o botón viejo: no cuenta como respuesta
          try { cache.put('ult_' + m.from, m.id, 3600); } catch (x) {}
          const ctx = upsertChat_(m.from, nombres[m.from]);
          ctx.mid = m.id; ctx.pendientes = pendientes;
          paso_('atender el mensaje');
          onInbound_(ctx, m, p);
          saveChat_(ctx);
          cache.put('m' + m.id, '1', 21600); // procesado recién ahora: si la ejecución muere a mitad de camino, el reintento de Meta no se descarta (antes se marcaba al empezar)
        } catch (err) { // antes solo quedaba en el registro interno: el mensaje se perdía sin que nadie se enterara
          try { cache.put('m' + m.id, '1', 21600); } catch (x) {} // con error ya avisado: no se reprocesa en un reintento
          console.error('Error con mensaje ' + (m && m.id) + ': ' + (err && err.stack ? err.stack : err));
          logError_(m && m.from, 'mensaje', 'error', short_(String(err), 300));
          alerta_('msg_' + (m && m.from), 'Un mensaje no se pudo procesar', 'Paciente +' + (m && m.from) + ': el bot tuvo un error con su mensaje y puede no haberle contestado. Respondele desde el hub.\nError: ' + short_(String(err), 200), 600);
        }
      });
    });
  });
  bump_();
  return pendientes;
}

/**
 * true si el botón es de una pregunta anterior a la última que mandó el bot. Pasa cuando el paciente toca dos opciones seguidas
 * (WhatsApp deja tocar de nuevo) o un botón viejo: ese toque llegaba cuando ya se había mandado la pregunta siguiente, se tomaba
 * como respuesta de ESA pregunta y pisaba datos (en un chat real: caídas pasó de No a Sí y bastón quedó en Sí por un solo toque de más).
 * Si no hay registro de la última pregunta (venció la caché), se trata como siempre.
 */
function botonViejo_(wa, btn) {
  const partes = String(btn || '').split(':');
  if (partes[0] !== 'op') return false;
  let g = null;
  try { g = JSON.parse(CacheService.getScriptCache().get('opc_' + wa) || 'null'); } catch (e) {}
  return !!g && g.campo !== partes[1];
}

const TXT_NO_SOPORTADO_HUB = '[WhatsApp no deja ver este mensaje: suele ser una foto o video de "ver una vez", una encuesta o una ubicación en tiempo real]';
function parseMsg_(m) {
  const t = m.type;
  let texto = '', media = '', btn = '';
  if (t === 'text') texto = (m.context && m.context.forwarded ? '[reenviado] ' : '') + m.text.body; // 1.9.495: un texto reenviado (de PAMI, de otro chat) no es un pedido escrito por el paciente
  else if (t === 'interactive') { const r = (m.interactive || {}).button_reply || (m.interactive || {}).list_reply || {}; btn = r.id || ''; texto = r.title || ''; }
  else if (t === 'button') { btn = m.button.payload || ''; texto = m.button.text || ''; }
  else if (t === 'image') { media = m.image.id; texto = m.image.caption || ''; }
  else if (t === 'audio') media = m.audio.id;
  else if (t === 'video') { media = m.video.id; texto = m.video.caption || ''; }
  else if (t === 'document') { media = m.document.id; texto = m.document.filename || m.document.caption || ''; }
  else if (t === 'sticker') media = m.sticker.id;
  else if (t === 'location') { const l = m.location; texto = '[compartió una ubicación] ' + [l.name, l.address].filter(Boolean).join(' | ') + ' https://maps.google.com/?q=' + l.latitude + ',' + l.longitude; }
  else if (t === 'contacts') texto = (m.contacts || []).map(function (k) { return '[compartió un contacto] ' + [((k.name || {}).formatted_name || ''), ((k.phones || [])[0] || {}).phone || ''].filter(String).join(' '); }).join('\n');
  else if (t === 'unsupported') { // WhatsApp no deja leer el contenido (foto o video de "ver una vez", encuesta, ubicación en tiempo real...): antes quedaba sin respuesta
    const er = (m.errors || [])[0] || {};
    texto = TXT_NO_SOPORTADO_HUB;
    try { logError_(m.from, 'no_soportado', String(er.code || ''), short_(String(er.title || '') + ' ' + String(((er.error_data || {}).details) || er.message || ''), 300)); } catch (e) {}
  }
  else if (t === 'reaction') return null;
  return { tipo: t, texto: String(texto || '').trim(), media_id: media, btn: btn };
}

/* ===================== Lógica del bot ===================== */

function onInbound_(ctx, m, p) {
  const c = ctx.c;
  const now = Date.now();
  TEST_CHAT = false;
  try { if (testActivo_(c)) { TEST_CHAT = true; const dT = datos_(c); dT._test = now + TEST_DURA_MS; c.datos = JSON.stringify(dT); delete c._datos; } } catch (e) {} // cada mensaje estira el modo test 6 h
  const limite = c.estado === 'humano' ? VOLVER_A_BOT_MS : VENTANA_MS;
  if (c.ultimo_ts && now - Number(c.ultimo_ts) > limite) { // charla nueva: los datos cargados se conservan, la IA solo ve los mensajes desde acá
    c.estado = 'bot'; c.ia_turnos = 0; c.sesion_ts = Math.min(now, (Number(m.timestamp) * 1000) || now) - 5000; c.nota = 'charla_nueva'; // la hora del mensaje es la de WhatsApp (puede ser anterior a "ahora"): si no, el primer mensaje quedaba afuera del historial y el bot no contestaba
  }
  if (!Number(c.sesion_ts)) c.sesion_ts = Math.min(now, (Number(m.timestamp) * 1000) || now) - 5000;

  const tsIn = (Number(m.timestamp) * 1000) || now;
  if (p.tipo === 'text' && !p.btn) { // "la primera", "el segundo", "1": si lo último que mandó el bot fueron botones, equivale a tocar esa opción
    const mo = /^\s*(?:la |el |opci[oó]n |n[uú]mero )?(primer[oa]?|segund[oa]|tercer[oa]?|1|2|3)\s*[.!]?\s*$/i.exec(p.texto || '');
    if (mo) {
      let g = null;
      try { g = JSON.parse(CacheService.getScriptCache().get('opc_' + c.wa_id) || 'null'); } catch (e) {}
      const k = /^(primer|1)/i.test(mo[1]) ? 0 : /^(segund|2)/i.test(mo[1]) ? 1 : 2;
      if (g && Number(g.uts) === Number(c.ultimo_ts) && k < g.n) p.btn = 'op:' + g.campo + ':' + k;
    }
  }
  if (/^op:/.test(p.btn || '')) { // eligió una opción de un botón o menú: el valor completo sale de la hoja Tramites
    const partes = p.btn.split(':');
    const f = campoCat_(catalogo_(), c, partes[1]);
    const ops = f && f.opciones ? f.opciones.split('|') : [];
    const valor = ops[Number(partes[2])];
    if (valor) {
      p.texto = valor.trim();
      const d = datos_(c), nuevos = {};
      nuevos[partes[1]] = p.texto;
      mergeDatos_(catalogo_(), d, c.tramite, nuevos);
      c.datos = JSON.stringify(d); delete c._datos;
    }
  }
  // El mensaje se guarda primero, así un audio nunca se pierde aunque la transcripción falle o tarde
  logMsg_({ ts: tsIn, wa_id: c.wa_id, dir: 'in', autor: 'paciente', tipo: p.tipo, texto: p.texto, msg_id: m.id, media_id: p.media_id });
  // "Sí, sigamos" de un aviso de "seguir con la ficha" que ya quedó atrás (el paciente siguió escribiendo y la charla siguió): no se contesta,
  // si no el bot repite la pregunta en curso con otras palabras (un mensaje de más y confunde)
  try {
    const dSf = datos_(c);
    if (dSf._sf) {
      if (p.btn === 'sf_si' && dSf._sf === 'retomo' && String(c.ultimo_texto || '').indexOf('Bot: ') === 0) { delete dSf._sf; c.datos = JSON.stringify(dSf); delete c._datos; logError_(c.wa_id, 'boton_viejo', 'sf_si', 'tocó "Sí, sigamos" con la charla ya retomada: no se contesta'); return; }
      if (p.btn === 'sf_si' || p.btn === 'sf_luego') delete dSf._sf; else dSf._sf = 'retomo';
      c.datos = JSON.stringify(dSf); delete c._datos;
    }
    // "Listo, es todo" de un resumen de fotos viejo, con la lista ya armada (se confirma remedio por remedio): no se toma como respuesta
    if (p.btn === 'rc_listo') { const stL = rcEstado_(c); if (stL && stL.paso !== 'juntar' && String(c.ultimo_texto || '').indexOf('Bot: ') === 0) { logError_(c.wa_id, 'boton_viejo', 'rc_listo', 'tocó "Listo, es todo" con la lista ya armada (paso ' + stL.paso + '): no se contesta'); return; } }
  } catch (e) {}
  if (p.tipo === 'audio' && c.estado === 'bot' && c.consentimiento && prop_('GEMINI_KEY')) {
    let ya = false; try { ya = !!CacheService.getScriptCache().get('aud_' + p.media_id); } catch (e) {}
    if (!ya) botText_(ctx, txt_('escuchando')); // si ya se transcribió antes del candado, la respuesta sale enseguida
    let tr = { ok: false };
    try { tr = transcribirAudio_(c.wa_id, p.media_id); } catch (e) { logError_(c.wa_id, 'audio', '', String(e)); }
    if (tr.ok) { p.texto = '🎤 ' + tr.texto; p.transcripto = true; actualizarTextoMsg_(m.id, p.texto); }
    else if (tr.vacio) p.vacio = true;
    else if (tr.largo) p.largo = true;
    else logError_(c.wa_id, 'audio', 'sin transcribir', 'No se pudo transcribir el audio. Detalle en la hoja IA (rol audio).');
  }
  c.ultimo_ts = now;
  ctx._ultBot = ''; // lo último que había dicho el bot, si fue el último en hablar (para saber qué preguntó y si tenía botones)
  if (/^Bot: /.test(String(c.ultimo_texto || ''))) { try { ctx._ultBot = CacheService.getScriptCache().get('ultbot_' + c.wa_id) || String(c.ultimo_texto); } catch (e) { ctx._ultBot = String(c.ultimo_texto); } }
  c.ultimo_texto = (p.tipo === 'text' || p.tipo === 'interactive' || p.transcripto ? '' : '[' + p.tipo + '] ') + short_(p.texto);
  if (p.transcripto) p.tipo = 'text';
  c.ultimo_in_ts = now;
  c.ultimo_in_id = m.id;
  c.no_leidos = (Number(c.no_leidos) || 0) + 1;

  if (c.estado !== 'humano' && excedeMensajes_(ctx, p)) { c.estado = 'humano'; return; }

  if (p.tipo === 'text' && !p.btn && claveTest_(ctx, p.texto)) return;
  const claveR = claveReinicio_(p.texto, p.tipo, p.btn); // las palabras clave de reinicio valen siempre, en cualquier estado del chat

  // Urgencias por palabra clave: siempre, en cualquier estado del bot, antes que todo lo demás
  if (p.texto && URGENCIA_RE.test(p.texto)) avisoUrgencia_(ctx, true); // también si el chat está con el equipo (antes solo con el bot): el aviso de PAMI 138 y el mail al equipo salen igual

  // El equipo había dejado un mensaje en cola (pasaron 24 h y se mandó el aviso con botón): al responder el paciente se abre la ventana y el mensaje sale solo. El chat queda con el equipo.
  try {
    const dq = datos_(c);
    if (dq._cola && String(dq._cola.texto || '').trim() && !/^prueba_/.test(p.btn || '')) {
      const tq = String(dq._cola.texto).trim();
      delete dq._cola; c.datos = JSON.stringify(dq); delete c._datos;
      const rq = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'text', text: { body: tq, preview_url: true } });
      out_(ctx, 'text', tq, rq, 'equipo');
      c.estado = 'humano';
      return;
    }
  } catch (e) { logError_(c.wa_id, 'cola', '', String(e)); }

  // Modo prueba. "Reiniciar todo" (o escribir "reiniciar"): borra datos y consentimiento, como un paciente nuevo.
  // "Reiniciar sin borrar" (o escribir "reiniciar sin borrar"): charla nueva conservando datos y consentimiento, como un paciente que vuelve.
  const sinBorrar = claveR === 'charla' || (pruebaActiva_() && (p.btn === 'prueba_reiniciar_charla' || /^\s*reiniciar\s+sin\s+borrar\s*$/i.test(p.texto || '')));
  const todo = claveR === 'todo' || (pruebaActiva_() && (p.btn === 'prueba_reiniciar' || /^\s*reiniciar(\s+todo)?\s*[.!]?\s*$/i.test(p.texto || '')));
  if (sinBorrar || todo) {
    try { CacheService.getScriptCache().remove('cons_' + c.wa_id); CacheService.getScriptCache().remove('consok_' + c.wa_id); CacheService.getScriptCache().remove('audfail_' + c.wa_id); } catch (e) {}
    c.estado = 'bot'; c.ia_turnos = 0; c.sesion_ts = now; c.urgencia_ts = ''; c.recordatorio_ts = '';
    if (sinBorrar) {
      c.nota = 'charla_nueva';
      botText_(ctx, 'Prueba: charla reiniciada, los datos se mantienen. Escriba como si volviera otro día.');
      return;
    }
    let testR = 0; try { testR = Number(datos_(c)._test) || 0; } catch (e) {} // el modo test sigue prendido después de reiniciar
    c.tramite = ''; c.datos = testR > Date.now() ? JSON.stringify({ _test: testR }) : ''; delete c._datos; c.pendientes = ''; c.consentimiento = ''; c.nota = ''; // sin borrar _datos, al guardar se reescribían los datos viejos
    quitarTelFichas_(c.wa_id); // como paciente nuevo de verdad: este número deja de figurar en las fichas
    pedirConsentimiento_(ctx);
    return;
  }
  try { if (encuestaRespuesta_(ctx, p)) return; } catch (e) { logError_(c.wa_id, 'encuesta', '', String(e)); }
  // Baja y borrado: valen en cualquier estado (antes, con el chat en el equipo, se ignoraban)
  if (p.tipo === 'text' && BAJA_RE.test(p.texto)) { c.baja = 'si'; botText_(ctx, txt_('baja_ok')); if (c.estado === 'humano') notify_(ctx, 'Pidió la baja', destinoActual_(c), 'El paciente pidió no recibir más mensajes automáticos (estaba con el equipo).'); return; }
  if (p.tipo === 'text' && BORRAR_RE.test(p.texto)) {
    c.estado = 'humano';
    botText_(ctx, txt_('borrar_ok'));
    notify_(ctx, 'Pedido de borrado de datos', 'Pablo', 'El paciente pidió borrar sus datos. Plazo legal: 5 días hábiles. Hay que borrar o vaciar lo de este número (+' + c.wa_id + ') en: Chats, Mensajes, Pacientes, Fichas (su fila, o sacar el número de telefonos si la ficha la sigue usando la Dra.), todas las hojas S_, R_datos, IA (columna del último mensaje), Errores y Cola, y sus archivos en la carpeta "Adjuntos pacientes (bot consultorio)" de Drive (el nombre del archivo termina en su número). Antes, consultá con la Dra. qué debe conservarse por ser historia clínica.');
    return;
  }
  try { sinMedicacion_(ctx, p); } catch (e) { logError_(c.wa_id, 'sin_medicacion', '', String(e)); }
  if (c.estado === 'humano') {
    return; // el equipo lo ve en el hub; si pasan 3 h sin que nadie lo lea, avisa por mail sinRespuesta_ (en pausaFicha)
  }
  try { if (frustracionRespuesta_(ctx, p)) return; } catch (e) { logError_(c.wa_id, 'frustracion', '', String(e)); }
  try { if (seguirPedidoRespuesta_(ctx, p)) return; } catch (e) { logError_(c.wa_id, 'seguir_pedido', '', String(e)); }
  try { if (masRespuesta_(ctx, p)) return; } catch (e) { logError_(c.wa_id, 'algo_mas', '', String(e)); }

  // Consentimiento: nada se manda a la IA antes de que el paciente acepte
  if (!c.consentimiento) {
    if (p.tipo === 'text' && QUIERE_PERSONA_RE.test(p.texto)) { derivar_(ctx, 'pidió hablar con una persona antes de aceptar', txt_('pablo_toma')); return; }
    if (p.btn === 'acepto' || (p.tipo === 'text' && c.nota === 'consentimiento_pedido' && consAcepta_(p.texto))) {
      c.consentimiento = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
      try { CacheService.getScriptCache().put('consok_' + c.wa_id, '1', 21600); } catch (e) {}
      try { saveChat_(ctx); } catch (e) { console.error('consentimiento: ' + e); } // se guarda ya: si algo falla en el paso siguiente, no se le vuelve a pedir el permiso
      if (quienHoy_(ctx, { btn: '' })) return;
      diferirIA_(ctx);
      return;
    }
    // Se contesta una sola vez, cuando el paciente deja de escribir: 20 s después de su último mensaje (cada mensaje nuevo reinicia la espera).
    // Así puede mandar "hola", "buenas", sus datos… en partes y recibe una sola respuesta: la bienvenida o, si ya la tiene, el recordatorio del permiso.
    // Lo que escribió no se pierde: cuando acepte, el bot lo toma. Si la bienvenida nunca llegó, se vuelve a mandar completa.
    if (ctx.pendientes && ctx.mid) { ctx.pendientes.push({ wa: String(c.wa_id), mid: ctx.mid, texto: p.texto, cons: true }); return; }
    consRecordar_(ctx);
    return;
  }

  // Teléfono con varias personas: por quién escribe hoy
  if (quienHoy_(ctx, p)) return;

  // Fotos y archivos
  if (['image', 'document', 'video'].indexOf(p.tipo) >= 0) {
    const id = datos_(c)[ID_TRAMITE] || {};
    // Gemini dice solo QUÉ TIPO de imagen es (no lee datos médicos), así la IA del bot no tiene que suponer
    const tipoFoto = (p.tipo === 'image' || p.tipo === 'document') && prop_('GEMINI_KEY') ? clasificarFoto_(c.wa_id, p.media_id) : '';
    // La credencial se lee si todavía no hay un número de afiliado de verdad, o si el que hay quedó en duda (no figura o no coincide
    // con el nombre) y el paciente manda otra foto para corregirlo. Con el número ya verificado, otra credencial no lo pisa.
    const nroReal = /^\d{12}/.test(String(id.nro_afiliado || '').replace(/\D/g, ''));
    const nroDudoso = id.verif_afiliado === 'FUERA_PADRON' || id.verif_afiliado === 'NOMBRE_DISTINTO';
    // La credencial otra vez, con el número ya verificado (1.9.442): no se vuelve a leer ni a verificar. Caso real: pidió turno, el bot le preguntó la
    // modalidad, mandó de nuevo la credencial, y el bot volvió a mostrarle el número y repitió el texto largo de la modalidad palabra por palabra.
    if (p.tipo === 'image' && nroReal && !nroDudoso && tipoFoto === 'credencial' && credencialRepetida_(ctx, m, p)) return;
    if (p.tipo === 'image' && (!nroReal || nroDudoso) && prop_('GEMINI_KEY') && (!tipoFoto || tipoFoto === 'credencial')) { // la credencial: se lee solo el número
      const n = leerAfiliadoFoto_(c.wa_id, p.media_id);
      // El número estaba en duda (no figura en el padrón) y la foto trae el MISMO que ya confirmó: tampoco se repite la verificación
      if (n && nroReal && id.verif_preguntado && n.replace(/\D/g, '') === String(id.nro_afiliado || '').replace(/\D/g, '') && credencialRepetida_(ctx, m, p)) return;
      if (n) {
        p.texto = 'Mi número de beneficio de PAMI es ' + n + (p.texto ? '. ' + p.texto : ''); p.tipo = 'text';
        // Se carga directo, sin depender de que la IA lo copie (y lo cuente) bien
        const dd = datos_(c); dd[ID_TRAMITE] = dd[ID_TRAMITE] || {}; dd[ID_TRAMITE].nro_afiliado = n;
        validarAfiliado_(dd[ID_TRAMITE]);
        // Fuera del padrón (extra cápita) no se vuelve a preguntar "¿es correcto?": el número salió de la credencial y el mensaje de abajo ya le dice
        // que lo corrija si se leyó mal. Antes salían tres mensajes seguidos preguntando lo mismo. Si no coincide el nombre, sí se pregunta.
        const pvf = dd[ID_TRAMITE].verif_afiliado === 'FUERA_PADRON' ? (dd[ID_TRAMITE].verif_preguntado = 'si', '') : preguntaVerif_(dd[ID_TRAMITE]);
        if (dd[ID_TRAMITE].nombre_apellido) guardarPaciente_(c, dd[ID_TRAMITE]);
        c.datos = JSON.stringify(dd); delete c._datos;
        actualizarTextoMsg_(m.id, '[envió una foto de su credencial] ' + p.texto); // la IA lee el historial de la hoja: sin esto veía solo "envió una foto"
        // Se lo muestra en un mensaje aparte, solo el número, para que lo pueda copiar y corregir si se leyó mal
        botText_(ctx, txt_('afiliado_foto_ok'));
        botText_(ctx, n.slice(0, 12) + (n.length > 12 ? '/' + n.slice(12) : ''));
        if (pvf) botText_(ctx, txt_(pvf)); // espera la respuesta del paciente antes de seguir
        // Se espera la confirmación antes de seguir (1.9.443, AFILIADO_ESPERA). Antes, después de "Si es correcto, seguimos" salía enseguida la
        // pregunta siguiente ("¿En qué le puedo ayudar?") y, cuando el paciente contestaba "Es correcto", la IA la repetía: un mensaje de más.
        // 'afilesp_' solo avisa a la IA que el número ya se mostró; 'afilfoto_' además la hace seguir sin esperar (el comportamiento de antes).
        else { try { CacheService.getScriptCache().put((String(prop_('AFILIADO_ESPERA') || 'si').toLowerCase() === 'no' ? 'afilfoto_' : 'afilesp_') + c.wa_id, n, 900); } catch (x) {} }
      }
      else {
        // A21 (1.9.480): a la segunda foto sin número leído no se pide otra foto: que lo escriba o dé el DNI (afiliadoPorDni_ lo busca en el padrón).
        // Antes se pedía otra foto cada vez y había quien mandaba tres o cuatro. Por charla.
        const dN = datos_(c), kN = String(c.sesion_ts || '1'), nN = (dN._credNo && dN._credNo.s === kN ? Number(dN._credNo.n) || 0 : 0) + 1;
        dN._credNo = { s: kN, n: nN }; c.datos = JSON.stringify(dN); delete c._datos;
        if (nN >= 2) logError_(c.wa_id, 'credencial_sin_numero', String(nN), 'segunda foto de la credencial sin número leído: se pide escrito o el DNI');
        botText_(ctx, txt_(nN >= 2 ? 'afiliado_foto_no2' : 'afiliado_foto_no')); return;
      }
    } else {
      // Receta ya mandada hoy y llega otra foto: se le pasa a Natalia y no se arranca otra lista. Una paciente mandó sus fotos de nuevo después
      // de "Listo, le pasé su solicitud a Natalia" y el bot le abrió otra receta, pidiéndole otra vez las cajas
      try {
        if (p.tipo !== 'video' && !rcEstado_(c) && rcRecienEnviada_(c) && (c.tramite === 'receta' || (!c.tramite && c.nota === 'cerrado:receta'))) {
          guardarAdjunto_(c, p);
          actualizarTextoMsg_(m.id, '[envió una foto después de mandar la receta]' + (p.texto ? ' ' + p.texto : ''));
          c.tramite = ''; c.nota = 'cerrado:receta';
          rcDespuesDeEnviada_(ctx, 'Mandó una foto o archivo después de la solicitud de receta. Está en el chat.');
          return;
        }
      } catch (e) { console.error('receta enviada foto: ' + e); }
      // Recetas por chat: la foto la lee el código para la lista (sin mail de "archivo recibido")
      try {
        if (c.tramite === 'receta' && p.tipo !== 'video' && (rcEstado_(c) || recetaChatLista_(c, catalogo_()))) { // recetaChatLista_ mira el interruptor; una lista empezada se termina
          if (!rcEstado_(c)) { const antF = datos_(c)._receta_ant || {}; rcGuardar_(c, { lista: [], cola: [], actual: null, paso: 'juntar', modo: 'junto', adjs: [], dias: '', diasTxt: '', repDias: 0, fotos: [], ant: (antF.lista || []).length ? antF.lista : undefined, antTs: antF.ts || '' }); } // mandó la foto antes del primer mensaje: junta todo (con la lista anterior, para saber qué cambió)
          guardarAdjunto_(c, p);
          actualizarTextoMsg_(m.id, '[envió una foto de un remedio o receta]' + (p.texto ? ' ' + p.texto : ''));
          recetaChatPaso_(ctx, p.texto || '', p.media_id);
          return;
        }
      } catch (e) { console.error('receta foto: ' + e); logError_(c.wa_id, 'receta_chat', 'foto', String(e)); }
      guardarAdjunto_(c, p);
      // Ya mandó la solicitud de una orden y ahora llega la foto (la orden del otro médico): se le avisa a Natalia, que la tiene que transcribir,
      // y se le confirma al paciente sin pasar por la IA (antes la IA le decía que no hacía falta)
      const cerradaO = (String(c.nota || '').match(/^cerrado:(estudios|otra_orden|derivacion_especialista)$/) || [])[1];
      if (cerradaO && !c.tramite && Date.now() - (Number(c.ultima_notif_ts) || 0) < 3 * 86400000) {
        actualizarTextoMsg_(m.id, '[envió la orden o indicación]' + (p.texto ? ' ' + p.texto : ''));
        notify_(ctx, 'Llegó la orden (' + etiquetaTramite_(cerradaO).toLowerCase() + ')', 'Natalia', 'Mandó la foto de la orden o indicación después de la solicitud. Está en el chat.');
        botText_(ctx, txt_('orden_recibida'));
        return;
      }
      // La orden del médico para un estudio: queda anotada antes de que conteste la IA, que así no pregunta qué estudio necesita (estudiosConOrden_)
      try {
        const dO = datos_(c);
        if (tipoFoto === 'orden_medica' && (c.tramite === 'estudios' || (c.tramite === FICHA_T && dO._espera === 'estudios')) && estudiosConOrden_(dO, catalogo_(), true)) { c.datos = JSON.stringify(dO); delete c._datos; logError_(c.wa_id, 'estudio_con_orden', '', 'llegó la orden: no se pregunta qué estudio es'); }
      } catch (e) { console.error('estudio con orden: ' + e); }
      const etiqueta = FOTO_ETIQ[tipoFoto] || (p.tipo === 'image' ? 'una foto' : 'un archivo');
      actualizarTextoMsg_(m.id, '[envió ' + etiqueta + ']' + (p.texto ? ' ' + p.texto : ''));
      // Ya no sale el mail "Archivo recibido": acá el chat lo atiende el bot (si lo tiene el equipo, se cortó antes), así que avisaba algo que el bot
      // ya está manejando y a Natalia no le servía. La foto queda en el chat (y en Drive) y el mail de la solicitud trae el link al chat con las fotos.
      // la IA ve "[envió una foto de un remedio o receta]" (o el tipo que sea) y sigue según las reglas
      if (iaActiva_()) {
        // Varias fotos seguidas (un álbum): se contesta una sola vez, al final, como con los mensajes de texto
        if (ctx.pendientes && ctx.mid && esperaMs_() > 0) ctx.pendientes.push({ wa: String(c.wa_id), mid: ctx.mid, texto: '[foto]' });
        else { pasoIA_(ctx); previoSuelto_(ctx); }
        return;
      }
      botText_(ctx, txt_('adjunto_ok'));
      return;
    }
  }
  if (p.tipo === 'audio') { // audio vacío, sin sonido o que no se pudo transcribir: primero se pide de nuevo, a la segunda se deriva
    const cache = CacheService.getScriptCache();
    if (p.vacio) { botText_(ctx, txt_('audio_no')); return; }
    if (p.largo) { botText_(ctx, txt_('audio_largo')); return; } // no cuenta como falla: no se deriva // audio sin palabras: se pide de nuevo, sin contarlo para derivar (antes dos audios vacíos seguidos lo pasaban a Pablo)
    if (prop_('GEMINI_KEY') && !cache.get('audfail_' + c.wa_id)) {
      cache.put('audfail_' + c.wa_id, '1', 1800);
      botText_(ctx, txt_('audio_no'));
      return;
    }
    cache.remove('audfail_' + c.wa_id);
    derivar_(ctx, 'audio que no se pudo transcribir (dos veces o sin GEMINI_KEY): escuchalo desde el hub', txt_('pablo_toma'));
    return;
  }
  if (p.tipo === 'unsupported') { // que no quede esperando: se le pide que lo mande de otra forma
    // A22 (1.9.480): una sola vez por día y en una frase corta. Antes cada uno (error 131051, varios seguidos de "ver una vez") tenía su respuesta larga.
    const dU = datos_(c), hoyU = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    if (dU._noSop === hoyU) return;
    dU._noSop = hoyU; c.datos = JSON.stringify(dU); delete c._datos;
    botText_(ctx, txt_('no_soportado')); return;
  }
  if (!p.texto) return; // stickers y similares

  const larga = seVieneMas_(p, ctx._ultBot);
  if ((p.tipo === 'text' || larga) && ctx.pendientes && ctx.mid && esperaMs_() > 0) {
    ctx.pendientes.push({ wa: String(c.wa_id), mid: ctx.mid, texto: p.texto, larga: larga, rc: c.tramite === 'receta' || !!rcEstado_(c) });
    return;
  }
  diferirIA_(ctx); // botones y audios: también con el candado del paciente, no con el general
}

/** ¿Lo que mandó anuncia que sigue escribiendo? Entonces se espera más (ESPERA_LARGA_SEG, 20 s) antes de contestar, y si manda el resto
 *  se contesta todo junto. Casos: tocó "Tomo" o "Sí" en una pregunta donde después suele venir el detalle (qué remedios, qué operación);
 *  contesta "sí" o "varias" a una pregunta abierta; el mensaje quedó cortado ("tomo enalapril y"); pide que lo espere ("un momento"). */
function seVieneMas_(p, ultBot) {
  const t = String(p.texto || '').trim();
  if (!t) return false;
  if (p.tipo === 'interactive') {
    const campo = (String(p.btn || '').match(/^op:([^:]+):/) || [])[1] || '';
    return !!campo && !/^(puede_|alim_|tabaquismo|alcohol|actividad_fisica|escolaridad|sexo|modalidad|convivencia|tipo_domicilio|quien_escribe|estado_civil)/.test(campo) && /^(s[ií]|tomo|toma|necesito|tengo)\b/i.test(t);
  }
  if (p.tipo !== 'text') return false;
  if (/^\s*(un (momento|segundo|minuto|toque|ratito)|esp[eé]r(e|eme|ame)|aguard(e|eme)|ya (te |le )?(digo|paso|mando|escribo|busco)|ahora (te |le )?(digo|paso|mando|busco|escribo)|d[eé]j(a|e)me (ver|buscar|fijarme)|(lo )?busco|voy a buscar|me fijo)\b/i.test(t)) return true;
  if (/([,;:\-–…]|\.\.\.)\s*$|\b(y|e|o|con|de|del|que|pero|porque|m[aá]s|tambi[eé]n|el|la|los|las|un|una|al|para|por|como)\s*$/i.test(t)) return true;
  const bot = String(ultBot || '');
  if (bot && bot.indexOf('?') >= 0 && !RE_CON_BOTONES.test(bot) && /^(s[ií]|tomo|tengo|tuve|varias|varios|algunas|algunos|muchas|muchos|s[ií],? (tomo|tengo|tuve|varias|varios|algunas|algunos))\s*[.!]?$/i.test(t)) return true;
  return false;
}
/** Espera cuando se viene el resto de la respuesta (propiedad ESPERA_LARGA_SEG, 20 s si no está; entre 10 y 30). */
/** En las recetas se espera más antes de contestar: el paciente suele mandar un remedio por mensaje ("Levotiroxina 1 por día", "Rivotril 1 por la noche").
 *  ESPERA_RECETA_SEG (por defecto 30, entre 10 y 30). Los botones no esperan. */
function esperaRecetaMs_() { const v = prop_('ESPERA_RECETA_SEG'); const n = v === '' || v == null ? 30 : Number(v); return (isNaN(n) ? 30 : Math.max(10, Math.min(n, 30))) * 1000; }
function esperaLargaMs_() { const n = Number(prop_('ESPERA_LARGA_SEG') || 20); return (isNaN(n) ? 20 : Math.max(10, Math.min(n, 30))) * 1000; }

function botonesConsentimiento_() {
  return [{ id: 'acepto', title: txt_('btn_acepto') }]; // hablar con Pablo solo si el paciente lo pide
}

/** Pide el permiso: la bienvenida completa si todavía no le llegó, o el recordatorio corto con el botón. */
/** ¿Aceptó el permiso con lo que escribió? Antes valía solo si el mensaje entero era "sí" o "acepto": una paciente escribió "Si estoy de acuerdo /
 *  Que te tengo q pasar", "Acepto / Soy … DNI …" y "Okey / Cuando van a estar…" y recibió 8 veces el mismo recordatorio (caso real, 7 de diciembre).
 *  Ahora vale si la primera línea es un sí, o si dice "acepto" o "estoy de acuerdo" en cualquier parte (sin un "no" adelante). */
function consAcepta_(t) {
  const lin = String(t || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(String);
  if (!lin.length) return false;
  if (SI_ACEPTO_RE.test(lin[0])) return true;
  const n = norm_(t);
  if (/\bno (lo )?(acepto|estoy de acuerdo)\b/.test(n)) return false;
  return /\b(acepto|estoy de acuerdo)\b/.test(n);
}
function consRecordar_(ctx) {
  if (ctx.c.nota === 'consentimiento_pedido') botButtons_(ctx, txt_('consentimiento_pendiente'), botonesConsentimiento_());
  else pedirConsentimiento_(ctx);
}
/** Espera antes de contestar a alguien que todavía no aceptó (propiedad ESPERA_CONS_SEG, 20 s si no está; entre 5 y 30). */
function esperaConsMs_() { const n = Number(prop_('ESPERA_CONS_SEG') || 20); return (isNaN(n) ? 20 : Math.max(5, Math.min(n, 30))) * 1000; }
function pedirConsentimiento_(ctx) {
  if (!botButtons_(ctx, txt_('bienvenida'), botonesConsentimiento_())) return; // si no salió, el próximo mensaje la vuelve a mandar completa
  ctx.c.nota = 'consentimiento_pedido';
  try { CacheService.getScriptCache().put('cons_' + ctx.c.wa_id, '1', 120); } catch (e) {}
}

/** Aviso fijo de urgencias. Se manda como mensaje aparte, con un freno de 3 minutos para no repetirlo seguido. */
function avisoUrgencia_(ctx, porCodigo) {
  const c = ctx.c;
  if (Date.now() - (Number(c.urgencia_ts) || 0) < 3 * 60 * 1000) return;
  botText_(ctx, txt_('urgencia'));
  c.urgencia_ts = Date.now();
  if (porCodigo) notify_(ctx, 'Posible urgencia', 'Pablo', 'El paciente mencionó síntomas de alarma. El bot le mandó el aviso de PAMI 138 y guardia.');
}

/** La pregunta de la modalidad del turno en una frase, solo con las opciones (para cuando ya se le explicó todo y hay que repetirla). */
function modalidadCorta_() { return txt_(presencialPausa_() ? 'turnos_pausa_modalidad_corta' : 'modalidad_corta'); }
/** ¿Está pendiente la modalidad del turno y ya se le preguntó en esta charla? */
function modalidadPendiente_(c, cat, msgs) {
  if (!esTurno_(c.tramite) || !cat[c.tramite]) return false;
  const f = faltantes_(cat, datos_(c), c.tramite)[0];
  if (!f || f.f.campo !== 'modalidad') return false;
  const pausa = txt_('turnos_pausa_modalidad'), corta = modalidadCorta_();
  return (msgs || []).some(function (x) { const t = x.role === 'assistant' && typeof x.content === 'string' ? x.content : ''; return !!t && (t.indexOf(pausa) >= 0 || t.indexOf(corta) >= 0 || (/\?/.test(t) && /\b(presencial|virtual|consultorio|en persona)\b/i.test(t))); });
}
/** Cuántas veces se le preguntó la modalidad del turno en esta charla, contando esta (datos._modQ). La primera va completa, la segunda corta y a la
 *  tercera no se insiste: se deriva a Pablo (turnoSinCerrar_). */
function modalidadVez_(c) {
  const d = datos_(c), s = String(c.sesion_ts || '1'), q = d._modQ && d._modQ.s === s ? d._modQ : { s: s, n: 0 };
  q.n++; d._modQ = q; c.datos = JSON.stringify(d); delete c._datos;
  return q.n;
}
/** La modalidad se preguntó dos veces y no la contestó: en vez de la tercera pregunta, el chat pasa a Pablo como "turno sin cerrar", con lo que ya
 *  se sabe (el aviso trae el nombre, el afiliado y el trámite). Un solo mensaje al paciente, en lugar de la pregunta: no suma ninguno. */
function turnoSinCerrar_(ctx) {
  const c = ctx.c, id = datos_(c)[ID_TRAMITE] || {};
  logError_(c.wa_id, 'modalidad_repetida', String(c.tramite || ''), 'tercera vez sin respuesta: no se insiste, pasa a Pablo como turno sin cerrar');
  try { etiquetaBot_(c.wa_id, 'Turno sin cerrar'); } catch (e) { console.error('etiqueta turno sin cerrar: ' + e); }
  derivar_(ctx, 'Turno sin cerrar: quiere un turno (' + etiquetaTramite_(c.tramite).toLowerCase() + '). Se le preguntó dos veces la modalidad y no la contestó' + (presencialPausa_() ? ' (con los presenciales en pausa: virtual en diciembre o escribir la última semana de diciembre)' : '') + '. ' + (id.nombre_apellido ? 'Ya dio el nombre' + (id.nro_afiliado ? ' y el número de afiliado' : '') + '.' : 'Todavía no dio el nombre.'), txt_('turno_sin_cerrar'), 'Pablo');
}
/** Mandó otra vez la foto de la credencial y el número ya está verificado: ni lectura ni verificación de nuevo. Si lo pendiente es la modalidad del turno,
 *  el código repite la pregunta en su versión corta (un mensaje, sin IA). Si es otra cosa, contesta la IA, avisada de que no comente la credencial y
 *  repita la pregunta pendiente en una frase. Devuelve true si ya lo atendió. */
function credencialRepetida_(ctx, m, p) {
  const c = ctx.c;
  try { guardarAdjunto_(c, p); } catch (e) {}
  actualizarTextoMsg_(m.id, '[envió otra vez la foto de su credencial]' + (p.texto ? ' ' + p.texto : ''));
  logError_(c.wa_id, 'credencial_repetida', String(c.tramite || ''), 'el número ya estaba verificado: no se vuelve a leer');
  let msgs = []; try { msgs = iaHistorial_(c.wa_id, Number(c.sesion_ts) || 0); } catch (e) {}
  if (!p.texto && modalidadPendiente_(c, catalogo_(), msgs)) {
    if (modalidadVez_(c) >= 3) { turnoSinCerrar_(ctx); return true; } // ya se le preguntó dos veces: no se insiste
    const t = txt_('credencial_repetida') + ' ' + modalidadCorta_();
    if (!enviarConOpciones_(ctx, 'modalidad', t)) botText_(ctx, t);
    return true;
  }
  if (!iaActiva_()) return false;
  c._credRep = true; // la IA no comenta la credencial y repite corto lo pendiente (ctxCharla_)
  if (ctx.pendientes && ctx.mid && esperaMs_() > 0) ctx.pendientes.push({ wa: String(c.wa_id), mid: ctx.mid, texto: '[foto]' });
  else { pasoIA_(ctx); previoSuelto_(ctx); }
  return true;
}
function derivar_(ctx, motivo, texto, destino) {
  const c = ctx.c;
  c.estado = 'humano';
  if (texto) botText_(ctx, texto);
  const dest = ['Pablo', 'Natalia', 'Adriana', 'Soporte'].indexOf(destino) >= 0 ? destino : destinoActual_(c);
  if (c.tramite) guardarSolicitud_(c, c.tramite, 'derivada', motivo);
  notify_(ctx, 'Te derivan un chat (' + dest + ')', dest, 'Motivo: ' + motivo);
  if (dest === 'Adriana') { try { etiquetaBot_(c.wa_id, 'Revisar Dra.'); } catch (e) { console.error('etiqueta dra: ' + e); } } // 1.9.510: lo que va a la Dra. queda a la vista en el hub (Nico, 16/12)
  pruebaAviso_(ctx);
}

/* ===================== Antecedentes en un solo mensaje, con "¿Algo más?" =====================
 * Enfermedades, operaciones e internaciones se preguntan juntas (hoja Trámites). Las alergias van aparte, en su propia pregunta: son delicadas. Como es largo y el paciente puede no contarlo
 * todo de una, después de cada respuesta que cargue algo de eso el bot pregunta "¿Quiere agregar algo más...?" [Sí, algo más | No, sigamos],
 * hasta que diga que no (o 4 vueltas). Lo que agrega se suma a lo que ya estaba, no lo pisa. Con "No, sigamos", la IA sigue con lo próximo.
 */
const GRUPO_ANT = ['patologicos', 'quirurgicos', 'internaciones'];
const MAS_MAX = 4;
/** Los antecedentes cargados ahora: { t, v: {campo: valor} }, o null si el trámite no los tiene. */
function antGrupo_(cat, d, tramite) {
  const tiene = function (t) { return cat[t] && cat[t].campos.some(function (f) { return f.campo === 'patologicos'; }); };
  const t = tiene(tramite) ? tramite : (Object.keys(cat).filter(tiene).length === 1 ? Object.keys(cat).filter(tiene)[0] : '');
  if (!t || (tramite !== t && tramite !== FICHA_T)) return null; // solo en el turno de primera vez o la ficha
  const v = {};
  GRUPO_ANT.forEach(function (k) { v[k] = String(((d[t] || {})[k]) || '').trim(); });
  return { t: t, v: v };
}
/** En la vuelta del "¿Algo más?", lo nuevo se suma a lo que ya estaba ("tiroides, presión" + "también asma"). */
function masSumar_(d, antes, nuevos) {
  if (!d._mas || !antes || !nuevos) return;
  GRUPO_ANT.forEach(function (k) {
    const viejo = antes.v[k], nuevo = String(nuevos[k] || '').trim();
    if (!viejo || !nuevo || /^(no|niega|ningun[ao]?|nada|no tiene|no tuvo|no refiere)\b/i.test(viejo)) return;
    if (norm_(nuevo).indexOf(norm_(viejo)) >= 0 || norm_(viejo).indexOf(norm_(nuevo)) >= 0) return; // ya lo incluye
    if (/^(no|niega|ningun[ao]?|nada)\b/i.test(nuevo)) { delete nuevos[k]; return; } // "no, nada más": no borra lo que dijo antes
    nuevos[k] = viejo + '; ' + nuevo;
  });
}
/** Después de guardar: si cargó antecedentes en este mensaje, pregunta "¿Algo más?" con botones. true si lo preguntó (la respuesta de la IA no sale). */
function masPreguntar_(ctx, cat, antes) {
  const c = ctx.c, d = datos_(c);
  if (!antes) { if (d._mas) { delete d._mas; c.datos = JSON.stringify(d); delete c._datos; } return false; }
  const ahora = antGrupo_(cat, d, c.tramite);
  const cambio = !!ahora && GRUPO_ANT.some(function (k) { return ahora.v[k] && ahora.v[k] !== antes.v[k]; });
  const n = d._mas && Date.now() - (Number(d._mas.ts) || 0) < 6 * 3600 * 1000 ? Number(d._mas.n) || 0 : 0;
  const vacio = GRUPO_ANT.every(function (k) { return !antes.v[k] || /^no sabe$/i.test(antes.v[k]); }); // la primera respuesta del grupo, o una vuelta del "¿Algo más?" (no cada vez que completa uno suelto)
  if (!cambio || n >= MAS_MAX || (!vacio && !n)) { if (d._mas) { delete d._mas; c.datos = JSON.stringify(d); delete c._datos; } return false; } // no agregó nada (o ya fueron muchas vueltas): sigue la IA
  d._mas = { n: n + 1, ts: Date.now() }; c.datos = JSON.stringify(d); delete c._datos;
  botButtons_(ctx, (n ? 'Anotado.' : 'Gracias, lo anoto.') + ' ¿Quiere agregar algo más sobre enfermedades, operaciones o internaciones?', [{ id: 'mas_si', title: 'Sí, algo más' }, { id: 'mas_no', title: 'No, sigamos' }]);
  return true;
}
/** Botones del "¿Algo más?": "Sí" espera lo que cuente; "No, sigamos" lo lee la IA y sigue con lo próximo. true si ya contestó. */
function masRespuesta_(ctx, p) {
  if (p.btn !== 'mas_si' && p.btn !== 'mas_no') return false;
  const c = ctx.c, d = datos_(c);
  if (p.btn === 'mas_si') { if (!d._mas) { d._mas = { n: 1, ts: Date.now() }; c.datos = JSON.stringify(d); delete c._datos; } botText_(ctx, 'Bien, cuénteme. Puede escribirlo o mandar un audio.'); return true; }
  if (d._mas) { delete d._mas; c.datos = JSON.stringify(d); delete c._datos; }
  c._masNo = true; // la IA sigue con lo próximo, sin dar por "No" lo que no contó
  return false;
}
/** Respuesta a "¿Seguimos con lo siguiente?": "Sí" empieza la siguiente solicitud de la cola; "Ahora no" la deja anotada. true si era eso. */
function seguirPedidoRespuesta_(ctx, p) {
  const c = ctx.c, d = datos_(c);
  let sig = d._sig && Date.now() - (Number(d._sig.ts) || 0) < 6 * 3600 * 1000 ? d._sig : null;
  // Tocó "Sí, sigamos" pero la oferta ya no está (antes contestaba "Bien, queda anotado. Cuando quiera, me escribe", como si hubiera dicho que no):
  // si queda algo en la cola, se sigue con eso igual
  if (!sig && p.btn === 'sig_si' && c.estado === 'bot' && !c.tramite) { const q = pendientesList_(c).filter(function (x) { return x !== FICHA_T; }); if (q.length) sig = { t: q[0], ts: Date.now() }; }
  if (!sig || c.estado !== 'bot') { if (p.btn === 'sig_si' || p.btn === 'sig_no') { botText_(ctx, p.btn === 'sig_si' ? 'Ya no me queda nada pendiente de lo que me pidió. Si necesita algo más, escríbame.' : txt_('seguir_pedido_no')); return true; } return false; }
  if (c.tramite && !p.btn) return false; // ya está con otra gestión: un "sí" escrito es para esa, no para la oferta
  if (c.tramite && c.tramite === sig.t) { delete d._sig; c.datos = JSON.stringify(d); delete c._datos; return false; } // ya arrancó eso mismo
  let si = null;
  if (p.btn === 'sig_si') si = true; else if (p.btn === 'sig_no') si = false;
  else if (p.tipo === 'text' && !p.btn) {
    const t = norm_(String(p.texto || '')).trim();
    if (t.length <= 25 && /^(si|dale|bueno|ok|sigamos|si sigamos|si por favor|por favor|claro)\b/.test(t)) si = true;
    else if (t.length <= 25 && /^(no|ahora no|despues|mas tarde|otro dia)\b/.test(t)) si = false;
  }
  if (si === null) return false; // escribió otra cosa (por ejemplo, un mensaje que mandó justo después del cierre): lo lee la IA y la oferta sigue en pie para cuando toque el botón
  delete d._sig; c.datos = JSON.stringify(d); delete c._datos;
  const cola = pendientesList_(c);
  if (!si) { botText_(ctx, txt_('seguir_pedido_no')); return true; }
  const t = turnoCorrecto_(c, cola[0] === sig.t ? cola.shift() : sig.t);
  c.pendientes = cola.filter(function (x) { return x !== t; }).length ? JSON.stringify(cola.filter(function (x) { return x !== t; })) : '';
  c.tramite = t; c.nota = ''; c.ia_turnos = Math.max(1, Number(c.ia_turnos) || 0);
  c._siguePedido = t; // el "Sí, sigamos" lo lee la IA con el trámite ya puesto: hace la primera pregunta (o, en recetas, arranca la lista como siempre)
  return false;
}

/* ===================== Frustración en recetas (prueba) =====================
 * Mientras las recetas por chat están a prueba: si el paciente se frustra en medio de una receta, el bot le ofrece pasarlo con una persona
 * ("Sí, con una persona" / "No, sigamos"). Una vez por día por chat. FRUSTRACION=no lo apaga; FRUSTRACION=todo lo usa en cualquier trámite.
 */
// 1.9.476: "basta", "ufa" y "uff" como palabras enteras. Caso real (14/12): "estoy con bastantes dolores" contaba como queja y le ofreció una persona
const FRUSTRA_RE = /no (me )?(entend[eé]s|entiende(s|n)?|entendiste|entendi[oó])|no entiendo nada|no te entiendo|ya (te|le|lo) (dije|expliqu[eé]|mand[eé]|puse|escrib[ií])|otra vez (lo mismo|me pregunt|me ped)|cu[aá]ntas veces|me (estoy|est[aá]s) (volviendo loc|cansando|enojando)|me cans[eé]|estoy (cansad|harta|harto|podrid|re ?podrid)|qu[eé] (complicado|dif[ií]cil|lío|lio)|es (muy )?(complicado|dif[ií]cil)|no funciona|no sirve|esto es un desastre|no puedo m[aá]s|ya no s[eé] (qu[eé]|c[oó]mo)|\bbasta\b|\bufa\b|\buff+\b|por favor (ya|basta)|quiero hablar con (una persona|alguien|un humano|natalia|pablo)|hablar con (una persona|un humano|alguien de verdad)|una persona (real|de verdad)|sos (un )?robot|me tiene(s)? (cansad|harta|harto)/i;
function frustracionModo_() { const v = String(prop_('FRUSTRACION') || '').toLowerCase(); return /^no/.test(v) ? 'no' : /^todo/.test(v) ? 'todo' : 'receta'; }
function frustracionAplica_(c) {
  const m = frustracionModo_();
  if (m === 'no' || c.estado !== 'bot') return false;
  if (m === 'todo') return !!c.tramite;
  const d = datos_(c);
  return c.tramite === 'receta' || !!rcEstado_(c) || (c.tramite === FICHA_T && d._espera === 'receta');
}
/** El último mensaje (o la tanda) muestra frustración: se le ofrece pasar con una persona, una vez por día. true si lo ofreció. */
function frustracionOfrecer_(ctx, msgs) {
  const c = ctx.c, u = msgs[msgs.length - 1];
  if (!u || u.role !== 'user' || typeof u.content !== 'string' || !frustracionAplica_(c)) return false;
  if (!FRUSTRA_RE.test(u.content)) return false;
  // Un mensaje largo que cuenta cosas (un audio de 2 minutos con todo el día a día) no es frustración por un "ya le dije" suelto: hacen falta dos señales
  if (u.content.length > 300 && (u.content.match(new RegExp(FRUSTRA_RE.source, 'gi')) || []).length < 2) return false;
  const d = datos_(c);
  if (Date.now() - (Number(d._frus) || 0) < 24 * 3600000) return false; // ya se le ofreció hoy: sigue el bot
  d._frus = Date.now(); d._frusPend = 1;
  c.datos = JSON.stringify(d); delete c._datos;
  logError_(c.wa_id, 'frustracion', String(c.tramite || ''), short_(u.content, 200));
  botButtons_(ctx, txt_('frustracion'), [{ id: 'frus_si', title: 'Sí, con una persona' }, { id: 'frus_no', title: 'No, sigamos' }]);
  return true;
}
/** La respuesta al ofrecimiento: el botón, o "sí"/"no" escrito justo después. true si era eso. */
function frustracionRespuesta_(ctx, p) {
  const c = ctx.c, d = datos_(c);
  let si = null;
  if (p.btn === 'frus_si') si = true; else if (p.btn === 'frus_no') si = false;
  else if (d._frusPend && p.tipo === 'text' && !p.btn) {
    const t = norm_(String(p.texto || '')).trim();
    if (/^(si|sii+|dale|por favor|bueno|ok|si por favor|si gracias|quiero|si quiero)\b/.test(t) && t.length <= 30) si = true;
    else if (/^(no|no gracias|sigamos|seguimos|sigo)\b/.test(t) && t.length <= 30) si = false;
  }
  if (si === null) { if (d._frusPend && p.tipo === 'text') { delete d._frusPend; c.datos = JSON.stringify(d); delete c._datos; } return false; } // escribió otra cosa: sigue el bot
  delete d._frusPend; c.datos = JSON.stringify(d); delete c._datos;
  if (si) { const rc = c.tramite === 'receta' || !!rcEstado_(c) || d._espera === 'receta'; derivar_(ctx, 'se frustró con ' + (rc ? 'las recetas' : 'el trámite') + ' por el bot y pidió una persona', txt_('frustracion_si'), rc ? 'Natalia' : ''); return true; }
  const st = rcEstado_(c);
  if (st && c.estado === 'bot') { rcSeguir_(ctx, st, txt_('frustracion_no'), true, 'después de una queja'); return true; } // repite la pregunta de la receta que quedó pendiente
  c._frusNo = true; // sigue la IA: anota lo que había mandado antes del ofrecimiento (que quedó sin leer) y hace la próxima pregunta. Antes contestaba solo "Bien, sigamos" y lo que contó se perdía
  return false;
}

/* ===================== Trámites (hoja Tramites) ===================== */

/** Lee la hoja Tramites: { tramite: { destino, campos: [{campo, tramo, guia, opciones, obl}] } }. Caché 5 min. */
/* ===================== Modo test por chat =====================
 * Para probar cambios con pacientes reales sin tocar lo publicado. Un chat entra con la clave de CLAVE_TEST (por ejemplo "Recetas1234")
 * y sale con la de CLAVE_TEST_FIN (por ejemplo "Terminar1234"), o solo, 6 h después del último mensaje.
 * En ese chat: las filas de Trámites y Reglas con activa = "test" valen y las que dicen "publico" no (para el resto es al revés),
 * los avisos van solo al mail de avisos (notifyTo_) con [TEST] en el asunto (sin copia a MAIL_TODO) y las solicitudes quedan con estado "test". */
var TEST_CHAT = false;
const BOTONES_SEGUIR_FICHA = [{ id: 'sf_si', title: 'Sí, sigamos' }, { id: 'sf_luego', title: 'Más tarde' }];
/** Se mandó "¿Seguimos con la ficha?": si después escribe otra cosa y la charla sigue, un "Sí, sigamos" tardío ya no se contesta. */
function marcarSeguirFicha_(c) { try { const d = datos_(c); d._sf = 'pend'; c.datos = JSON.stringify(d); delete c._datos; } catch (e) {} }
const TEST_DURA_MS = 6 * 3600 * 1000;
function testActivo_(c) { const t = Number((datos_(c)._test) || 0); return t > Date.now(); }
/** ¿Corre lo nuevo (lo que está en "test")? En un chat en modo test, o para todos si la propiedad PUBLICAR_TEST = si.
 *  PUBLICAR_TEST es el interruptor para pasar a producción lo probado (y volver atrás) sin tocar las hojas. Los mails de prueba y el estado "test"
 *  de las solicitudes siguen siendo solo del modo test (TEST_CHAT). */
var PUBLICAR_TEST_ = null; // se lee una vez por ejecución (filaActiva_ corre por cada fila de las hojas)
function nuevo_() { if (PUBLICAR_TEST_ === null) PUBLICAR_TEST_ = /^s[ií]/i.test(prop_('PUBLICAR_TEST')); return TEST_CHAT || PUBLICAR_TEST_; }
/** Columna activa: "chat" vale siempre y "formulario" nunca (las recetas ya no se piden con el formulario); "test" vale con lo nuevo (modo test o PUBLICAR_TEST) y
 *  "publico" solo sin lo nuevo, salvo en filas de recetas viejas que todavía digan test/publico (ahí vale la versión nueva);
 *  "no" nunca; cualquier otro valor (si, vacío) siempre. */
function filaActiva_(v, deReceta) {
  v = String(v || '').trim().toLowerCase();
  if (v === 'no') return false;
  if (v === 'chat') return true; // filas de las recetas por chat (quedan de cuando había formulario)
  if (v === 'formulario') return false; // las recetas ya no se piden con el formulario
  const nv = deReceta ? true : nuevo_(); // filas de recetas que digan test/publico: vale la versión nueva
  if (v === 'test') return nv;
  if (v === 'publico' || v === 'público') return !nv;
  return true;
}
/** Palabras clave de reinicio (propiedades CLAVE_REINICIAR y CLAVE_REINICIAR_CHARLA): 'todo', 'charla' o ''. Sin la propiedad, no hay clave. */
function claveReinicio_(texto, tipo, btn) {
  if (tipo !== 'text' || btn) return '';
  const t = String(texto || '').trim().toLowerCase().replace(/[.!]+$/, '');
  if (!t) return '';
  const kT = String(prop_('CLAVE_REINICIAR') || '').trim().toLowerCase(), kC = String(prop_('CLAVE_REINICIAR_CHARLA') || '').trim().toLowerCase();
  if (kC && t === kC) return 'charla';
  if (kT && t === kT) return 'todo';
  return '';
}

/** Si el mensaje es una de las claves, prende o apaga el modo test en este chat y responde. Devuelve true si era una clave. */
function claveTest_(ctx, texto) {
  const ini = String(prop_('CLAVE_TEST') || '').trim().toLowerCase(), fin = String(prop_('CLAVE_TEST_FIN') || '').trim().toLowerCase();
  const t = String(texto || '').trim().toLowerCase().replace(/[.!]+$/, '');
  if (!ini || !t || (t !== ini && t !== fin)) return false;
  const c = ctx.c, d = datos_(c);
  if (t === ini) {
    d._test = Date.now() + TEST_DURA_MS; TEST_CHAT = true;
    c.datos = JSON.stringify(d); delete c._datos;
    botText_(ctx, 'Modo test activado en este chat: valen las filas de Trámites y Reglas marcadas "test", y los avisos te llegan solo a vos con [TEST]. Se apaga solo 6 h después del último mensaje' + (fin ? ', o escribiendo la clave de salida.' : '.'));
  } else {
    delete d._test; TEST_CHAT = false;
    c.datos = JSON.stringify(d); delete c._datos;
    botText_(ctx, 'Modo test terminado. Este chat vuelve a funcionar como el publicado.');
  }
  return true;
}

function catalogo_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(claveHoja_('catalogo'));
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  try { paso_('leer Tramites'); } catch (x) {} 
  const cat = {};
  try {
    const sh = sheet_('Tramites');
    const n = sh.getLastRow();
    if (n >= 2) sh.getRange(2, 1, n - 1, H_TRAMITES.length).getValues().forEach(function (r) {
      const t = String(r[0]).trim(), campo = String(r[3]).trim();
      if (!t || !campo || campo.charAt(0) === '[' || !filaActiva_(r[7], t === 'receta')) return;
      if (!cat[t]) cat[t] = { destino: String(r[1]).trim() || 'Pablo', campos: [] };
      cat[t].campos.push({ campo: campo, tramo: String(r[2]).trim(), guia: String(r[4]).trim(), opciones: String(r[5]).trim(), obl: String(r[6]).trim().toLowerCase() !== 'no' });
    });
    // Una fila de un trámite con un campo que ya existe en identificacion (ej. fecha_nacimiento, mail) no crea un campo nuevo:
    // marca ese campo como obligatorio solo cuando se hace ese trámite (el valor se guarda una sola vez, en la ficha)
    const idc = cat[ID_TRAMITE];
    if (idc) Object.keys(cat).forEach(function (t) {
      if (t === ID_TRAMITE) return;
      cat[t].campos = cat[t].campos.filter(function (f) {
        const base = idc.campos.filter(function (x) { return x.campo === f.campo; })[0];
        if (!base) return true;
        if (f.obl) { base.obl_en = base.obl_en || []; base.obl_en.push(t); }
        return false;
      });
    });
    if (cat.primera_vez) cat[FICHA_T] = { destino: 'Natalia', ficha: true, campos: cat.primera_vez.campos.filter(function (f) { return !/turno/i.test(f.tramo); }).map(function (f) {
      // en la ficha de un pedido (no de un turno) la medicación se pregunta sin hablar de consulta, turno ni recetas
      return f.campo === 'medicacion' ? Object.assign({}, f, { guia: 'Preguntar solo si toma medicamentos todos los días, en una pregunta corta, por ejemplo: "¿Toma algún medicamento todos los días?". No hablar de recetas, formulario, turno ni consulta con la doctora. No preguntar nombres, dosis ni horarios. Si escribe un familiar o cuidador, preguntar por la persona atendida según el trato de la ficha, nunca a quien escribe.', opciones: 'No tomo|Tomo' }) : f;
    }) };
  } catch (e) { console.error('Tramites: ' + e); }
  try { cache.put(claveHoja_('catalogo'), JSON.stringify(cat), 300); } catch (e) {}
  return cat;
}

function datos_(c) {
  if (c._datos) return c._datos;
  try { c._datos = c.datos ? JSON.parse(c.datos) : {}; } catch (e) { c._datos = {}; }
  return c._datos;
}
function pendientesList_(c) { try { return c.pendientes ? JSON.parse(c.pendientes) : []; } catch (e) { return []; } }

function destinoActual_(c) {
  const t = catalogo_()[c.tramite];
  return t && t.destino && t.destino !== 'todos' ? t.destino : 'Pablo';
}

/** Campos obligatorios que faltan: primero los de identificación, después los del trámite. */
function faltantes_(cat, d, tramite) {
  const out = [];
  const despues = []; // datos de identificación obligatorios solo para este trámite (ej. fecha de nacimiento y mail en las OME): se piden al final, después de lo del pedido
  [ID_TRAMITE].concat(tramite && tramite !== ID_TRAMITE ? [tramite] : []).forEach(function (t) {
    if (!cat[t]) return;
    const val = d[t] || {};
    const fcl = String((d[ID_TRAMITE] || {}).ficha_clinica || '').trim();
    // Ficha completa (la hizo el bot, o la completó): de primera vez solo falta el turno. "si (planilla)" solo dice que tiene fila en Fichas, que puede estar incompleta:
    // ahí lo que ya está se precarga y lo que falta (peso, altura...) se pregunta.
    const conFicha = t === 'primera_vez' && /^si/i.test(fcl) && !/^si \(planilla\)$/i.test(fcl);
    cat[t].campos.forEach(function (f) {
      if (String(val[f.campo] || '').trim()) return;
      if (conFicha && !/turno/i.test(f.tramo)) return; // la ficha ya la completó: de primera vez solo falta el turno
      if (f.obl || (f.campo === 'actividades_sociales' && restoVive_(d, val)) || (f.campo === 'foto_indicacion' && otroMedico_(val))) out.push({ tramite: t, f: f });
      else if (t === ID_TRAMITE && tramite && f.obl_en && f.obl_en.indexOf(tramite) >= 0) despues.push({ tramite: t, f: f });
    });
  });
  return out.concat(despues);
}

/** Notas para la ficha: lo que el paciente cuenta al pasar ("mi padre vive solo y no puede tomar su medicación") antes de que la ficha llegue a ese
 *  tema. La IA ve solo los últimos mensajes: cuando la ficha llegaba a "Cómo vive", esa frase ya no estaba y se le volvía a preguntar ("ya le dije").
 *  Quedan en datos._notas (hasta 8, sin repetir) hasta que se cierra la ficha. */
function notasFichaGuardar_(d, nota) {
  const n = String(nota || '').replace(/\s+/g, ' ').trim();
  if (n.length < 4 || /^(no|ninguna?|nada|vac[ií]o|-|n\/?a)\.?$/i.test(n)) return;
  const id = d[ID_TRAMITE] || {};
  if (/^si/i.test(String(id.ficha_clinica || '')) && !/planilla/.test(String(id.ficha_clinica))) return; // la ficha ya está completa
  const v = Array.isArray(d._notas) ? d._notas : [];
  if (v.some(function (x) { return norm_(x) === norm_(n); })) return;
  v.push(n.slice(0, 160));
  d._notas = v.slice(-8);
}
/** La indicó otro médico: Natalia necesita la orden para transcribirla, así que la foto se pide antes de cerrar (contesta "No tiene" si no la tiene).
 *  Caso real: se cerró una orden de estudios sin pedirla, el paciente preguntó "¿Te paso la orden?", el bot le dijo que no hacía falta y al otro día
 *  Natalia se la tuvo que pedir con el aviso de 24 h (dos mensajes cobrados). */
function otroMedico_(val) { const q = String((val || {}).indicado_por || '').trim(); return !!q && !/angel|adri|nadie|ninguno|propia|cuenta|no s[eé]|^no$|^yo\b/i.test(q); }
/** Contó con quién vive junto con la dirección: el bloque "Cómo vive" ya no tiene nada obligatorio y se saltaba entero. Lo que queda (actividades,
 *  internación domiciliaria, pañales) se pregunta una vez, en una sola pregunta (preguntaBloque_). */
function restoVive_(d, val) { return !!(d && d._dirQ && !d._b11 && (String(val.convivencia || '').trim() || String(val.tipo_domicilio || '').trim())); }

/** Valores que la IA anota y no son un dato que dijo la persona: no se guardan (también los usa el examen).
 *  "Ya informada en la charla", un motivo de relleno ("no indicado", "pidió derivación al..."), o un afiliado o DNI sin números que solo dice que lo confirmó ("confirmado por el paciente": pisaba el número bueno). */
function datoDescartado_(campo, v) {
  v = String(v || '').trim();
  if (!v) return false;
  if (/^(ya|lo|la) .{0,25}(inform|dij|indic|mencion|conta|brind|dio|di[oó])\w*( en | por | antes|\b)/i.test(v) && v.length < 60 && !/\d{3}/.test(v)) return true;
  if (/^motivo/.test(campo) && /^(no (indicad|especificad|dicho|lo dijo|mencionad)|sin (motivo|especificar|dato)|pidi[oó] (la |una )?derivaci[oó]n|derivaci[oó]n (al|a) )/i.test(v)) return true;
  if ((campo === 'nro_afiliado' || campo === 'dni') && !/\d/.test(v) && /confirm|correct|est[aá] bien|es ese|el mismo|ese mismo|validad|verificad|anotad/i.test(v)) return true; // sin número y diciendo que lo confirmó: no es el número
  return false;
}

/** Guarda cada campo que devolvió la IA en el trámite que corresponde. Devuelve los nombres guardados. */
/** Lo que la IA escribe cuando no tiene el dato ("pendiente", "a definir"): no es un dato (1.9.485). Caso real (15/12): la especialidad quedó "pendiente"
 *  y el bot preguntó "¿Para qué necesita la derivación a pendiente?". "No sabe" sí vale: lo dijo el paciente. */
const VALOR_RELLENO_RE = /^(pendiente|a definir|por definir|a confirmar|sin definir|sin especificar|no especificad[oa]|desconocid[oa]|sin dato|n\/?a|null|undefined|-+|\?+|\.+)$/i;
function mergeDatos_(cat, d, tramite, nuevos) {
  const guardados = [];
  Object.keys(nuevos || {}).forEach(function (campo) {
    let v = String(nuevos[campo] === null || nuevos[campo] === undefined ? '' : nuevos[campo]).trim();
    if (VALOR_RELLENO_RE.test(v)) return;
    if (campo === 'fecha_nacimiento' && v) { // siempre dd/mm/aaaa, aunque la IA la anote en palabras; si no es una fecha ("82 años") no se guarda
      const fn = fechaNorm_(v);
      if (!fn) return;
      v = fn;
    }
    if ((campo === 'peso' || campo === 'altura') && v) v = medidaNorm_(campo, v); // formato único: "70 kg", "1,60 m"
    if (!v || datoDescartado_(campo, v)) return;
    const en = function (t) { return cat[t] && cat[t].campos.some(function (f) { return f.campo === campo; }); };
    let destino = '';
    if (en(ID_TRAMITE)) destino = ID_TRAMITE;
    else if (tramite && en(tramite)) destino = tramite;
    else {
      const posibles = Object.keys(cat).filter(en);
      if (posibles.length === 1) destino = posibles[0];
      // Peso, estado civil, dirección... están en primera_vez y en la ficha (el peso, también en pañales y otras órdenes): si el trámite en curso no lo tiene,
      // va a la ficha. Antes no iba a ningún lado y se perdía (caso real, 14/12: el turno pasó a control porque ya se había atendido, completó la ficha y no
      // quedó anotado ningún dato).
      else if (tramite && posibles.indexOf(FICHA_T) >= 0) destino = FICHA_T; // sin trámite sigue descartado (puede ser de cualquier pedido)
    }
    if (!destino) return;
    d[destino] = d[destino] || {};
    d[destino][campo] = v.slice(0, 1500);
    guardados.push(campo);
  });
  try { // "una orden para un electrocardiograma": la IA anota el detalle pero no el tipo; si el detalle no es una de las opciones, el tipo es "Otro estudio"
    const dE = d.estudios, fT = cat.estudios && cat.estudios.campos.filter(function (f) { return f.campo === 'tipo_estudio'; })[0];
    if (dE && String(dE.estudio_detalle || '').trim() && !String(dE.tipo_estudio || '').trim() && fT) {
      const ops = String(fT.opciones || '').split('|').map(function (o) { return o.trim(); }).filter(String), otro = ops.filter(function (o) { return /^otro/i.test(o); })[0];
      if (otro && !ops.some(function (o) { return norm_(o) === norm_(dE.estudio_detalle); })) { dE.tipo_estudio = otro; guardados.push('tipo_estudio'); }
    }
  } catch (e) {}
  try { if (estudiosConOrden_(d, cat)) guardados.push('tipo_estudio'); } catch (e) {}
  return guardados;
}
/** Estudios con la orden del médico ya recibida (foto o PDF): no se pregunta qué estudio es (1.9.438). Caso real: mandó la orden, el bot le contestó
 *  "Recibimos la orden" y, en el mismo turno, "¿Qué estudio necesita? Puede elegir entre estas opciones". Lo que hay que pedir está en la orden, y Natalia
 *  la ve en el chat: el tipo queda como "Otro estudio" y el detalle dice que es lo de la orden. Si el paciente ya dijo qué estudio es, no se toca.
 *  llego = acaba de llegar la foto de la orden (deja anotada la foto). Devuelve true si completó el tipo. */
const ESTUDIO_SEGUN_ORDEN = 'Lo que dice la orden que mandó (la foto está en el chat)';
function estudiosConOrden_(d, cat, llego) {
  const fT = cat && cat.estudios && cat.estudios.campos.filter(function (f) { return f.campo === 'tipo_estudio'; })[0];
  if (!fT || !d || (!d.estudios && !llego)) return false;
  const dE = d.estudios = d.estudios || {};
  if (llego && !/^s[ií]/i.test(String(dE.foto_indicacion || ''))) dE.foto_indicacion = 'Si';
  if (!/^s[ií]/i.test(String(dE.foto_indicacion || '').trim()) || String(dE.tipo_estudio || '').trim()) return false;
  const otro = String(fT.opciones || '').split('|').map(function (o) { return o.trim(); }).filter(function (o) { return /^otro/i.test(o); })[0];
  if (!otro) return false;
  dE.tipo_estudio = otro;
  if (!String(dE.estudio_detalle || '').trim()) dE.estudio_detalle = ESTUDIO_SEGUN_ORDEN;
  return true;
}

/** Número de beneficio: 12 dígitos + PAR (00 o 01). Devuelve {ok, afiliado, par} o {ok:false}. */
/** Número de afiliado -> { ok, afiliado (12 dígitos), par }. Lo escriben de muchas formas: "178417841784/00", "17841784178400",
 *  "178417841784 0", "140814024904 - 00", "14002632708/00" (beneficio viejo de 11 dígitos: se completa con un 0 adelante, igual que en el padrón),
 *  "5008079550272301"... Se arman las lecturas posibles y, si alguna figura en el padrón, gana esa. Las dudosas (15 dígitos, 9 o 10 dígitos)
 *  solo se aceptan si figuran en el padrón. */
function normAfiliado_(s, sinPadron) { // sinPadron: true para no consultarlo, o el padrón ya leído (el importador lo pasa para no releerlo en cada fila)
  const t = String(s || '').trim(), D = t.replace(/\D/g, '');
  const cands = [];
  const pad12 = function (x) { return ('000' + x).slice(-12); }, pad2 = function (x) { return x ? ('0' + x).slice(-2) : ''; };
  const add = function (a, p, limpio) { if (a && a.length === 12 && !cands.some(function (c) { return c.afiliado === a && c.par === p; })) cands.push({ afiliado: a, par: p || '', limpio: limpio }); };
  if (/^\D*\d{13}\D*$/.test(t) && /00$/.test(D)) add(pad12(D.slice(0, 11)), '00', true); // "1400733550700": beneficio viejo de 11 dígitos + 00
  let m = t.match(/^\D*(\d{12})\s*(?:[\/\-.]\s*)?(\d{1,2})?\D*$/);
  if (m) add(m[1], pad2(m[2]), !(/^\D*\d{13}\D*$/.test(t) && /00$/.test(D)));
  m = t.match(/^\D*(\d{9,11})\s*[\/\-.\s]\s*(\d{1,2})\D*$/);
  if (m) add(pad12(m[1]), pad2(m[2]), m[1].length === 11);
  if (/^\D*\d{9,11}\D*$/.test(t)) add(pad12(D), '', D.length === 11);
  if (D.length === 12) add(D, '', true); // "1400 0760 0208"
  if (D.length === 14) add(D.slice(0, 12), D.slice(12), true); // "15-08624786-05/00"
  if (D.length >= 13) add(D.slice(0, 12), D.length >= 14 ? D.slice(12, 14) : '', false);
  m = t.match(/^\D*(\d{14})\s*[\/\-.\s]\s*(\d{1,2})\D*$/) || (D.length === 16 ? [0, D.slice(0, 14), D.slice(14)] : null); // beneficio de 14 + parentesco
  if (m) add(m[1].slice(0, 12), m[1].slice(12, 14), false);
  if (!cands.length) return { ok: false, digitos: D.length, arriba: /^50/.test(D) || D.length >= 15 };
  if (sinPadron !== true) {
    try {
      const p = sinPadron && typeof sinPadron === 'object' ? sinPadron : padron_();
      const hit = cands.filter(function (c) { return p[c.afiliado]; });
      if (hit.length) {
        const h = hit.filter(function (c) { return !c.par || p[c.afiliado].some(function (f) { return f.par === c.par; }); })[0] || hit[0];
        const lista = p[h.afiliado] || [];
        // Sin parentesco escrito y una sola persona, el del padrón. El que escribió se respeta aunque no esté (1.9.459): titular y pareja comparten los 12
        // números y el padrón puede traer solo a uno. Caso real: escribió el suyo con 00, el padrón tenía solo a su esposa con 01 y el bot lo tomó por ella
        const par = h.par && lista.some(function (f) { return f.par === h.par; }) ? h.par : (!h.par && lista.length === 1 ? lista[0].par : h.par);
        return { ok: true, afiliado: h.afiliado, par: par, padron: true };
      }
    } catch (e) {}
  }
  // El número grande de arriba de la credencial (empieza con 50, o tiene 15 dígitos o más) no es el de afiliado: no se acepta salvo que figure en el padrón
  const arriba = /^50/.test(D) || D.length >= 15;
  const c0 = arriba ? null : cands.filter(function (c) { return c.limpio; })[0];
  return c0 ? { ok: true, afiliado: c0.afiliado, par: c0.par } : { ok: false, digitos: D.length, dudoso: !arriba, arriba: arriba };
}

/** Contestó "¿Cuánto pesa y cuánto mide?" y la IA no lo anotó: lo anota el código (1.9.462). Caso real (11/12): "57 kilos y 1,70 metros", cuatro
 *  veces, y el peso seguía vacío. Solo lo que falta, solo si la pregunta anterior del bot era esa y solo lo que se entiende sin dudas. */
/** 1.9.505: "Lo único que sé es que…" al contestar los antecedentes familiares: lo que no nombró queda "No recuerdo" y no se pregunta otra vez.
 *  Caso real (16/12): contó por audio que los padres murieron del corazón y un hermano tuvo un ACV, "lo único que sé", y la segunda pregunta
 *  volvió a pedir diabetes, cáncer y demencia. Solo si la IA ya anotó alguno de los cuatro (leyó la respuesta) y el bot preguntaba por la familia. */
const FAM_LO_UNICO_RE = /\b(lo [uú]nico (que s[eé]|que recuerdo|que hubo)|s[oó]lo s[eé]|solamente s[eé]|nada m[aá]s|eso es todo|no s[eé] (de )?(otr|nada m[aá]s|m[aá]s))/i;
function famLoUnico_(c, d, cat, msgs) {
  const t = c.tramite, dt = d[t];
  if (!dt || !cat[t]) return;
  const fam = ['fam_cardiovascular', 'fam_diabetes', 'fam_cancer', 'fam_demencia'].filter(function (k) { return cat[t].campos.some(function (f) { return f.campo === k; }); });
  const ll = function (k) { return !!String(dt[k] || '').trim(); }, falta = fam.filter(function (k) { return !ll(k); });
  if (!falta.length || falta.length === fam.length) return;
  const ms = msgs || [], u = ms[ms.length - 1], a = ms.slice(0, -1).filter(function (x) { return x.role === 'assistant'; }).pop();
  if (!u || u.role !== 'user' || typeof u.content !== 'string' || !a || !/familia directa|padres, hermanos|antecedentes familiares/i.test(typeof a.content === 'string' ? a.content : '')) return;
  if (!FAM_LO_UNICO_RE.test(u.content)) return;
  falta.forEach(function (k) { dt[k] = 'No recuerdo'; (c._anotoCodigo = c._anotoCodigo || {})[k] = 1; });
  logError_(c.wa_id, 'fam_lo_unico', falta.join(','), short_(u.content, 120));
}
function pesoAlturaDeTexto_(c, d, cat, msgs) {
  const t = c.tramite, dt = d[t];
  if (!dt || !cat[t] || !cat[t].campos.some(function (f) { return f.campo === 'peso'; })) return;
  const ll = function (k) { return !!String(dt[k] || '').trim(); };
  if (ll('peso') && ll('altura')) return;
  const ms = msgs || [], u = ms[ms.length - 1], a = ms.slice(0, -1).filter(function (x) { return x.role === 'assistant'; }).pop();
  if (!u || u.role !== 'user' || typeof u.content !== 'string' || !a || !/cu[aá]nto (pesa|mide)/i.test(typeof a.content === 'string' ? a.content : JSON.stringify(a.content))) return;
  const tx = u.content.toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  const alt = tx.match(/\b([12])[.](\d{1,2})\s*(m|mts?|metros?)?\b/) || tx.match(/\b([12])\s*(?:m|mts?|metros?)\.?\s*(?:con\s*)?(\d{1,2})\b/) || tx.match(/\b(1\d{2})\s*(cm|cent)/);
  const sinAlt = alt ? tx.replace(alt[0], ' ') : tx;
  const pes = sinAlt.match(/\b(\d{2,3}(?:[.]\d)?)\s*(k|kg|kgs|kilos?)\b/) || sinAlt.match(/^\D*(\d{2,3})\D*$/);
  const o = {};
  if (pes && !ll('peso')) { const v = medidaParse_('peso', pes[1] + ' kg'); if (v.v) o.peso = v.v; }
  if (alt && !ll('altura')) { const v = medidaParse_('altura', /cm|cent/.test(alt[2] || '') ? alt[1] + ' cm' : alt[0]); if (v.v) o.altura = v.v; }
  if (!Object.keys(o).length) return;
  Object.keys(o).forEach(function (k) { dt[k] = o[k]; (c._anotoCodigo = c._anotoCodigo || {})[k] = 1; });
  logError_(c.wa_id, 'peso_codigo', Object.keys(o).map(function (k) { return k + '=' + o[k]; }).join(' '), short_(u.content, 80));
}
/** Contestó para qué necesita la derivación o la orden y la IA no lo anotó (1.9.485). Caso real (15/12): "Fue al podólogo y le dijeron que tiene hongos
 *  y también quiere ir a aquagym y la rebotaron" a "¿Para qué necesita ver al dermatólogo?"; el motivo quedó vacío y se lo preguntó dos veces más.
 *  Solo si el mensaje anterior del bot preguntaba para qué, y la respuesta tiene 5 palabras o más y no es una pregunta. Queda tal cual lo escribió:
 *  Natalia lo lee. Campos: el motivo de la derivación y el "para qué" de otra orden. */
const MOTIVO_CAMPO = { derivacion_especialista: 'motivo', otra_orden: 'para_que' };
/** 1.9.494: cuando la red de "dato ya cargado" corta la pregunta de la IA, ya no se pregunta "¿Me cuenta un poco más de lo que necesita?" (el paciente lo
 *  había contado y se lo volvía a pedir: 3 casos el 15/12 y uno el 14/12). Se pregunta lo próximo que falta del pedido, con una pregunta fija; si lo que
 *  falta es la ficha o algo sin pregunta fija, "¿Seguimos?"; si el motivo no está anotado, la pregunta de siempre. */
const SIGUE_PREG = { especialidad: '¿Para qué especialidad necesita la derivación?', tipo_estudio: '¿Qué estudio necesita?', que_necesita: '¿Qué necesita?',
  indicado_por: '¿Quién se lo indicó: la Dra. Angel u otro médico?', fecha_limite: '¿Ya tiene un turno o una fecha para la que lo necesita?',
  domicilio_entrega: '¿A qué dirección se lo tienen que entregar?', peso: '¿Cuánto pesa, aunque sea aproximado?', disponibilidad: '¿Qué días y en qué horario puede?',
  modalidad: '¿Prefiere la consulta presencial o virtual?' };
function siguePregunta_(c, d, falt) {
  const k = MOTIVO_CAMPO[c.tramite], dt = (d || {})[c.tramite] || {};
  if (k && !String(dt[k] || '').trim()) return '¿Me cuenta un poco más de lo que necesita?';
  const f = (falt || []).filter(function (x) { return x.tramite === c.tramite; })[0];
  return (f && SIGUE_PREG[f.f.campo]) || '¿Seguimos?';
}
function motivoDeTexto_(c, d, cat, msgs) {
  const t = c.tramite, k = MOTIVO_CAMPO[t], dt = d[t];
  if (!k || !dt || !cat[t] || !cat[t].campos.some(function (f) { return f.campo === k; }) || String(dt[k] || '').trim()) return;
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const a = i >= 0 ? ms[i] : null, at = a && (typeof a.content === 'string' ? a.content : JSON.stringify(a.content || ''));
  const u = us.join(' ').replace(/\[[^\]]*\]\s*/g, ' ').replace(/🎤\s*/g, '').replace(/\s+/g, ' ').trim();
  if (!at || !/para qu[eé]|motivo|un poco m[aá]s|cu[eé]nteme|qu[eé] (?:es lo que )?necesita/i.test(at) || !u || /\?\s*$/.test(u) || u.split(' ').length < 5) return; // 1.9.494: también después de "¿Me cuenta un poco más de lo que necesita?"
  dt[k] = short_(u, 250); (c._anotoCodigo = c._anotoCodigo || {})[k] = 1;
  logError_(c.wa_id, 'motivo_codigo', t + '.' + k, short_(u, 120));
}
/** Contestó la disponibilidad y la IA no la anotó (1.9.484). La guía de Tramites dice anotar tal cual lo general ("cuando sea") y no insistir, pero la IA
 *  insistía. Caso real (15/12): "No tengo problemas con la disponibilidad horaria" y el bot: "Entiendo, pero para que Pablo le asigne el turno… ¿Me indica
 *  algunos días…?". Solo si el mensaje anterior del bot pedía días u horario y la respuesta dice que puede cuando sea, o nombra días u horas (lo que no puede
 *  también vale: Pablo lo lee). Una pregunta del paciente no se anota. Queda tal cual lo escribió. */
const DISP_PREG_RE = /qu[eé] d[ií]as|d[ií]as de la semana|en qu[eé] horario|disponibilidad|ma[nñ]ana o (a la )?tarde/i;
const DISP_AMPLIA_RE = /\b(cualquier|todos los|todas las) (dia|dias|horario|horarios|momento|hora|horas)\b|\bcuando (sea|quieran|puedan|ustedes|pablo|le (venga|quede))\b|\bno tengo (problema|drama|inconveniente)|\bsin (problema|drama)|\bme (da|es) (igual|lo mismo)|\bes lo mismo\b|\bindistinto\b|\blo (que|q) (haya|tengan|sea)\b|\blo (antes|mas pronto|mas rapido) posible\b|\bel (mas|primero) (rapido|pronto|cercano)|\b(estoy|tengo) disponib|\bdisponibilidad (total|completa|horaria)\b|\b(a|en) cualquier\b/;
const DISP_DIAS_RE = /\b(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|mananas?|tardes?|mediodia|semana|\d{1,2}\s*(hs|h|horas?|a\s*\d{1,2}))\b/;
function disponibilidadDeTexto_(c, d, cat, msgs) {
  const t = c.tramite, dt = d[t];
  if (!dt || !cat[t] || !cat[t].campos.some(function (f) { return f.campo === 'disponibilidad'; }) || String(dt.disponibilidad || '').trim()) return;
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const a = i >= 0 ? ms[i] : null, at = a && (typeof a.content === 'string' ? a.content : JSON.stringify(a.content || ''));
  const u = us.join(' ').replace(/\[[^\]]*\]\s*/g, ' ').replace(/🎤\s*/g, '').replace(/\s+/g, ' ').trim();
  if (!at || !DISP_PREG_RE.test(at) || !u || /\?\s*$/.test(u)) return;
  const n = norm_(u);
  if (!DISP_AMPLIA_RE.test(n) && !DISP_DIAS_RE.test(n)) return;
  dt.disponibilidad = short_(u, 200); (c._anotoCodigo = c._anotoCodigo || {}).disponibilidad = 1;
  logError_(c.wa_id, 'disponibilidad_codigo', t, short_(u, 120));
}
/** Contestó el estado civil y la IA no lo anotó (1.9.482). Caso real (14/12): la sobrina contestó "Divorciado" a "¿Cuál es el estado civil de su tía?",
 *  no estaba en las opciones que había dado la IA (casada, soltera, viuda o separada) y se lo volvió a preguntar. Solo si el mensaje anterior del bot
 *  preguntaba el estado civil y la respuesta nombra uno solo, claro. Queda con la palabra que usó ("Divorciado", "En pareja"). */
const EC_RE = /\b(casad[oa]s?|solter[oa]s?|viud[oa]s?|divorciad[oa]s?|separad[oa]s?|en pareja|concubin[oa]|juntad[oa]s?|unid[oa] de hecho|union de hecho)\b/g;
function estadoCivilDeTexto_(c, d, cat, msgs) {
  const t = c.tramite, dt = d[t];
  if (!dt || !cat[t] || !cat[t].campos.some(function (f) { return f.campo === 'estado_civil'; }) || String(dt.estado_civil || '').trim()) return;
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const a = i >= 0 ? ms[i] : null, at = a && (typeof a.content === 'string' ? a.content : JSON.stringify(a.content || ''));
  if (!at || !/estado civil|casad[oa].{0,40}(solter|viud|separad|divorciad)/i.test(at) || !us.length) return;
  const n = norm_(us.join(' ')), m = (n.match(EC_RE) || []).map(function (x) { return x.replace(/s$/, '').replace(/^(\w+[oa])$/, '$1'); });
  const raiz = m.map(function (x) { return x.slice(0, 5); }).filter(function (x, j, arr) { return arr.indexOf(x) === j; });
  if (raiz.length !== 1 || /\bno\s+(es|esta|estoy|soy)?\s*(casad|solter|viud|divorciad|separad)/.test(n)) return; // dos estados o una negación: lo lee la IA
  const v = m[0].charAt(0).toUpperCase() + m[0].slice(1);
  dt.estado_civil = v; (c._anotoCodigo = c._anotoCodigo || {}).estado_civil = 1;
  logError_(c.wa_id, 'estado_civil_codigo', v, short_(us.join(' '), 80));
}
/** Dijo quién se lo indicó y la IA no lo anotó: lo anota el código (1.9.469). Caso real (examen de charlas, E15): pidió una cama, contestó en un solo mensaje
 *  "me la indicó mi médico de cabecera" y el bot le preguntó "¿Quién le indicó la cama?" con botones 3 veces seguidas; la cama no se cerró. La red de
 *  "ya anotado" mira las preguntas con botones (pregunta_campo), pero solo frena si el dato está anotado: acá nunca se anotó.
 *  Solo en un trámite con indicado_por vacío, con lo que escribió después del último mensaje del bot, y solo lo claro: la Dra. Angel (por el nombre) u otro
 *  médico (médico, doctor, una especialidad), con lo que dijo entre paréntesis. "La doctora" sola es dudosa: no se anota. Una frase que habla de un remedio
 *  (mg, pastillas, por día) no cuenta: es de la receta. */
const INDICO_RE = /\b(?:me |se |le )?(?:l[oa]s?|esto|eso)\s+(?:indic[oó]|recet[oó]|mand[oó]|pidi[oó])\s+([^.;,\n]{3,50})|\b(?:por )?indicaci[oó]n (?:de|del)\s+([^.;,\n]{3,50})/i;
const INDICO_MED_RE = /m[eé]dic|doctor|\bdr\b|cardi[oó]log|traumat|cabecera|cl[ií]nic|neur[oó]log|cirujan|especialista|ortoped|reumat|neum|ur[oó]log|fisiatr|geriatr|kinesi[oó]log/i;
function indicadoPorDeTexto_(c, d, cat, msgs) {
  const t = c.tramite, dt = d[t];
  if (!dt || !cat[t] || !cat[t].campos.some(function (f) { return f.campo === 'indicado_por'; }) || String(dt.indicado_por || '').trim()) return;
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  if (!us.length) return;
  const frase = us.join('. ').replace(/\b(dra?|dr)\.\s*/gi, '$1 ').split(/(?<=[.;!?\n])\s*/).filter(function (x) { return INDICO_RE.test(x) && !/\b\d+\s*(mg|mcg|ml)\b|pastill|comprimid|por d[ií]a|al d[ií]a|\breceta/i.test(x); })[0];
  if (!frase) return;
  const m = frase.match(INDICO_RE), quien = String(m[1] || m[2] || '').replace(/\s+(y|que|porque|para|hace|despu[eé]s|cuando|en|por)\b.*$/i, '').trim();
  let v = '';
  if (/\bangel\b|\badriana\b/i.test(quien)) v = 'La Dra. Angel';
  else if (/^(?:la|mi|su)?\s*(?:doctora|dra)$/i.test(quien)) return; // "la doctora" sola puede ser la Dra. Angel o otra: dudoso
  else if (INDICO_MED_RE.test(quien)) v = 'Otro médico (' + quien.replace(/^(mi|el|la|un|una|su)\s+/i, '') + ')';
  if (!v) return;
  dt.indicado_por = v; (c._anotoCodigo = c._anotoCodigo || {}).indicado_por = 1; // la red de "ya anotado" lo cuenta como anotado en este turno
  logError_(c.wa_id, 'indicado_codigo', v, short_(frase, 80));
}
/** Peso y altura en un formato único ("70 kg", "1,60 m"). Si no se entiende un número razonable, queda como lo dijo. */
function medidaNorm_(campo, v) {
  const r = medidaParse_(campo, v);
  return r.v || String(v === undefined || v === null ? '' : v).trim();
}

/** Peso o altura como los escriben ("67k 500", "1m63", "1 metro 77cm", "157 cm", "65/70kg", "1,50 aprox", "No sé") -> { v, nota }.
 *  v: "67,5 kg" / "1,63 m" ('' si no se entiende o no lo sabe). nota: lo que hay que mirar (rango, aproximado, fuera de lo normal, texto extra).
 *  La planilla convierte "1.6" en la fecha 1 de junio: una fecha del día 1 en la altura es 1,60 m. */
function medidaParse_(campo, v) {
  const out = { v: '', nota: '' };
  const fmt = function (n) { return campo === 'peso' ? String(Math.round(n * 10) / 10).replace('.', ',') + ' kg' : n.toFixed(2).replace('.', ',') + ' m'; };
  let dM = null;
  if (v instanceof Date && !isNaN(v)) dM = [v.getDate(), v.getMonth() + 1];
  const t0 = dM ? ('0' + dM[0]).slice(-2) + '/' + ('0' + dM[1]).slice(-2) + '/' + v.getFullYear() : String(v === undefined || v === null ? '' : v).trim();
  if (!dM) { const f = t0.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-]\d{2,4}$/); if (f) dM = [Number(f[1]), Number(f[2])]; }
  if (dM) { // "1.6" que la planilla guardó como fecha
    const x = dM[0] === 1 && dM[1] >= 2 ? dM[1] : dM[1] === 1 && dM[0] >= 2 ? dM[0] : 0;
    if (campo === 'altura' && x >= 2 && x <= 9) { out.v = fmt(1 + x / 10); out.nota = 'altura: estaba como fecha (' + t0 + '), se tomó ' + out.v; return out; }
    out.nota = campo + ': "' + t0 + '" no se entiende'; return out;
  }
  if (!t0) return out;
  const t = t0.toLowerCase().replace(/(\d)\s*[.,]\s+(\d)/g, '$1.$2').replace(/(\d),(\d)/g, '$1.$2');
  if (/no s[eé]|ni idea|no lo s|no me acuerdo|no recuerdo|desconoc/.test(t) && !/\d/.test(t)) { out.nota = campo + ': no lo sabe ("' + t0 + '")'; return out; }
  const notas = [];
  const extra = t0.match(/\(([^)]{3,})\)/); if (extra && !/^aprox/i.test(extra[1].trim())) notas.push('dice: ' + extra[1].trim());
  const aprox = /aprox|m[aá]s o menos|creo|calculo|\?/.test(t);
  let n = NaN;
  const rango = t.match(/(\d+(?:\.\d+)?)\s*(?:k\w*\.?\s*)?(?:\/|-|\ba\b|\bo\b)\s*(\d+(?:\.\d+)?)/); // "65/70kg", "1,59/1,62", "74 o 76"
  if (campo === 'peso') {
    const kg = t.match(/(\d+)\s*k\w*\.?\s*(\d{3})\b/); // "67k 500"
    if (kg) n = Number(kg[1]) + Number(kg[2]) / 1000;
    else if (rango && Number(rango[2]) > Number(rango[1]) && Number(rango[2]) - Number(rango[1]) <= 15) { n = (Number(rango[1]) + Number(rango[2])) / 2; notas.push('dio un rango (' + t0 + ')'); }
    else { const m = t.match(/(\d+(?:\.\d+)?)/); if (m) n = Number(m[1]); }
    if (!isNaN(n) && /gram/.test(t) && n > 1000) n = n / 1000;
    if (isNaN(n) || n < 20 || n > 300) { out.nota = 'peso: "' + t0 + '" no se entiende'; return out; }
    if (n < 35 || n > 200) notas.push('peso fuera de lo habitual');
  } else {
    const mm = t.match(/(\d)\s*(?:m|mts?|metros?)\.?\s*(?:con\s*)?(\d{1,2})(?!\d)/); // "1m63", "1 metro 77cm", "1m 51cm"
    if (mm) n = Number(mm[1]) + Number(mm[2].length === 1 ? mm[2] + '0' : mm[2]) / 100;
    else if (rango && Math.abs(Number(rango[2]) - Number(rango[1])) <= (Number(rango[1]) < 3 ? 0.15 : 15)) { n = (Number(rango[1]) + Number(rango[2])) / 2; notas.push('dio un rango (' + t0 + ')'); }
    else { const m = t.match(/(\d+(?:\.\d+)?)/); if (m) n = Number(m[1]); }
    if (!isNaN(n) && n >= 100 && n <= 230) n = n / 100; // centímetros: "157 cm", "188", "178mt"
    if (isNaN(n) || n < 1.1 || n > 2.3) { out.nota = 'altura: "' + t0 + '" no se entiende'; return out; }
    n = Math.round(n * 100) / 100;
    if (n < 1.35 || n > 2.05) notas.push('altura fuera de lo habitual');
  }
  out.v = fmt(n) + (aprox ? ' (aprox.)' : '');
  if (notas.length) out.nota = campo + ': ' + notas.join(', ') + ' (se tomó ' + fmt(n) + ')';
  return out;
}

function norm_(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Fecha a dd/MM/yyyy. Acepta Date, "20/01/1930", "20-1-30", "1930-01-20". '' si no se entiende. */
function fechaNorm_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, 'dd/MM/yyyy');
  // Limpieza de lo que escriben a mano: "O5/08/1965" (letra O), "16 /09/1947", "28 - 02 - '56", "26 05 01955", "18s septiembre 1945"
  const t = String(v || '').trim()
    .replace(/[oO](?=\d)|(?<=\d)[oO]/g, '0')
    .replace(/'/g, '')
    .replace(/\s*([\/\-.])\s*/g, '$1')
    .replace(/\s+/g, ' ');
  const anioHoy = new Date().getFullYear();
  const armar = function (d, mes, y) {
    y = String(y);
    if (y.length === 5 && y.charAt(0) === '0') y = y.slice(1); // "01955"
    if (y.length === 2) y = (Number(y) > anioHoy % 100 ? '19' : '20') + y;
    if (y.length !== 4) return '';
    const dn = Number(d), mn = Number(mes), yn = Number(y);
    if (!(dn >= 1 && dn <= 31 && mn >= 1 && mn <= 12 && yn >= 1900 && yn <= anioHoy)) return ''; // "22/05/2948" no es una fecha
    return ('0' + dn).slice(-2) + '/' + ('0' + mn).slice(-2) + '/' + y;
  };
  let m = t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
  if (m) return armar(m[3], m[2], m[1]);
  m = t.match(/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{2}|\d{4}|0\d{4})$/);
  if (m) return Number(m[2]) > 12 && Number(m[1]) <= 12 ? armar(m[2], m[1], m[3]) : armar(m[1], m[2], m[3]); // "08/15/1947" (mes primero): el 15 no puede ser el mes
  const dig = t.replace(/[\/\-. ]/g, '');
  if (/^\d{8}$/.test(dig) && /^[\d\/\-. ]+$/.test(t)) return armar(dig.slice(0, 2), dig.slice(2, 4), dig.slice(4)); // "09041955", "15/021/960"
  // "3 de mayo de 1955", "4 de julio del 47", "18s septiembre 1945"
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const w = norm_(t).replace('setiembre', 'septiembre').match(/^(\d{1,2})[a-z]?\s*(?:de|del|dr)?\s*([a-z]+)\s*(?:de|del)?\s*(\d{2,4})$/);
  const mi = w ? meses.indexOf(w[2]) : -1;
  return mi < 0 ? '' : armar(w[1], mi + 1, w[3]);
}

/** Busca la columna del padrón por el nombre del encabezado (no importa el orden). */
function colPadron_(heads, claves) {
  const hs = heads.map(norm_);
  for (let k = 0; k < claves.length; k++) { // las claves van en orden de prioridad
    for (let i = 0; i < hs.length; i++) if (hs[i].indexOf(claves[k]) >= 0) return i;
  }
  return -1;
}

/** Cuántas palabras del nombre dicho aparecen en el del padrón (para desempatar titular y familiar con el mismo apellido). */
function coincidenNombre_(a, b) {
  const y = norm_(b).split(' ');
  return norm_(a).split(' ').filter(function (w) { return w.length > 2 && y.indexOf(w) >= 0; }).length;
}

/**
 * Padrón de cápita (hoja Padron), tal como lo baja PAMI:
 * Nro. de Beneficio | Grado de Parentesco | Apellido y Nombre | Tipo Documento | Nro. Documento | Fecha de Nacimiento | Modulos
 * Mapa afiliado12 -> [{par, tipo, dni, cuit, nombre, nac}]. Caché 6 h.
 */
var PADRON_MEM_ = null;
function padron_() {
  const cache = CacheService.getScriptCache();
  let sh, n = 0, nc = 0;
  try { paso_('leer Padron'); } catch (x) {} // A24 (1.9.480): las partes que pueden tardar dejan su paso en el rastro (un "atender el mensaje" de 131 s no decía qué se esperó)
  try { sh = sheet_('Padron'); n = sh.getLastRow(); nc = sh.getLastColumn(); } catch (e) { console.error('Padron: ' + e); return {}; }
  const key = 'padron_' + n + '_' + nc + '_' + (prop_('PADRON_VER') || '0'); // si se pega un padrón nuevo cambia la cantidad de filas y se relee solo
  if (PADRON_MEM_ && PADRON_MEM_.key === key) return PADRON_MEM_.map; // misma ejecución: no se vuelve a armar (el importador lo consulta cientos de veces)
  try { // el padrón entero pasa los 100 KB que acepta cada entrada de la caché: se guarda en partes
    const np = Number(cache.get(key + '_n'));
    if (np > 0) {
      const ks = []; for (let i = 0; i < np; i++) ks.push(key + '_' + i);
      const got = cache.getAll(ks);
      if (ks.every(function (k) { return got[k] != null; })) { const mp = JSON.parse(ks.map(function (k) { return got[k]; }).join('')); PADRON_MEM_ = { key: key, map: mp }; return mp; }
    }
  } catch (e) {}
  const map = {};
  try {
    if (n >= 2 && nc >= 1) {
      const vals = sh.getRange(1, 1, n, nc).getValues();
      const heads = vals[0];
      const cBen = colPadron_(heads, ['beneficio', 'afiliado']);
      const cPar = colPadron_(heads, ['parentesco', 'par']);
      const cNom = colPadron_(heads, ['apellido', 'nombre']);
      const cTipo = colPadron_(heads, ['tipo']);
      const cDoc = colPadron_(heads, ['nro documento', 'nro doc', 'dni', 'documento']);
      const cNac = colPadron_(heads, ['nacimiento']);
      const cCuit = colPadron_(heads, ['cuit', 'cuil']);
      const celda = function (r, c) { return c < 0 ? '' : r[c]; };
      vals.slice(1).forEach(function (r) {
        let raw = String(celda(r, cBen)).replace(/\D/g, '');
        const parCol = String(celda(r, cPar)).replace(/\D/g, '');
        let afil = '', par = '';
        if (raw.length === 14) { afil = raw.slice(0, 12); par = raw.slice(12); }
        else if (raw.length >= 9 && raw.length <= 12) { afil = ('000' + raw).slice(-12); par = parCol ? ('0' + parCol).slice(-2) : ''; } // Sheets a veces come el 0 inicial
        else return;
        (map[afil] = map[afil] || []).push({
          par: par,
          tipo: String(celda(r, cTipo)).trim(),
          dni: String(celda(r, cDoc)).replace(/\D/g, '').replace(/^0+/, ''),
          cuit: String(celda(r, cCuit)).replace(/\D/g, ''),
          nombre: String(celda(r, cNom)).replace(/\s+/g, ' ').trim(),
          nac: fechaNorm_(celda(r, cNac))
        });
      });
    }
  } catch (e) { console.error('Padron: ' + e); }
  try {
    const js = JSON.stringify(map), partes = {}, T = 90000;
    let np = 0;
    for (let i = 0; i < js.length; i += T) partes[key + '_' + (np++)] = js.slice(i, i + T);
    partes[key + '_n'] = String(np);
    cache.putAll(partes, 21600);
  } catch (e) { console.error('Padrón: no entró en la caché, se lee de la hoja cada vez (' + e + ')'); }
  PADRON_MEM_ = { key: key, map: map };
  return map;
}

/** Ejecutar a mano desde el editor cuando el bot no contesta: muestra en el registro las causas más comunes, en orden.
 *  Mira el último chat que escribió (o el número que se le pase, ej. diagnostico('549...')). No cambia nada. */
function diagnostico(wa) {
  const L = []; const log = function (x) { L.push(x); };
  log('Versión: ' + BOT_VERSION + ' | MODO_PRUEBA: ' + (prop_('MODO_PRUEBA') || 'no'));
  try { const yo = Session.getEffectiveUser().getEmail(), mc0 = prop_('MAIL_CUENTA'), mc = mailCuenta_(); log('Corre como: ' + yo + ' | MAIL_CUENTA: ' + (mc0 && !mc ? mc0 + '  <-- NO ES UN MAIL: se ignora. Poné el mail de la cuenta, ej. ' + yo : mc || '(vacía: los mails salen de quien ejecute)') + (mc && yo.toLowerCase() !== mc ? '  <-- esta ejecución no es la cuenta del consultorio' : '')); } catch (e) {}
  try { const cm = ss_().getSheetByName('ColaMails'); const nm = cm ? cm.getLastRow() - 1 : 0; const t0 = nm > 0 ? Number(cm.getRange(2, 1).getValue()) : 0; log('Mails en cola: ' + nm + (nm > 0 && Date.now() - t0 > 5 * 60000 ? '  <-- HACE MÁS DE 5 MIN: el disparador colaWebhook no es de la cuenta del consultorio' : '')); } catch (e) {}
  try { log('Cupo de mails que le queda hoy a ' + Session.getEffectiveUser().getEmail() + ': ' + MailApp.getRemainingDailyQuota() + ' destinatarios (Gmail: 100 por día; cada destinatario de cada mail cuenta uno)'); } catch (e) {}
  try { if (mailCuenta_()) log('Cola: ' + (colaViva_() ? 'la cuenta del consultorio la vació hace menos de 10 min, los mails de otras cuentas esperan en la cola' : 'la cuenta del consultorio no la está vaciando (sus disparadores no corren), así que los mails salen directo desde la cuenta que ejecuta')); } catch (e) {}
  try { log('Dueños de los disparadores: ver Activadores (el reloj) en el editor: tienen que ser de la cuenta del consultorio.'); } catch (e) {}
  try { log('IA: ' + (prop_('ANTHROPIC_KEY') ? 'con clave' : 'SIN ANTHROPIC_KEY') + ' | gasto del mes US$' + gastoMes_().toFixed(2) + ' de US$' + topeMes_() + (gastoMes_() >= topeMes_() ? '  <-- TOPE ALCANZADO: la IA está apagada (subí IA_TOPE_USD)' : '')); } catch (e) { log('IA: error ' + e); }
  [false, true].forEach(function (t) {
    try {
      TEST_CHAT = t;
      const cat = catalogo_(), r = reglas_(), k = conocimiento_();
      log((t ? 'Modo test' : 'Publicado') + ': trámites ' + Object.keys(cat).length + (cat[ID_TRAMITE] ? '' : '  <-- FALTA identificacion en Trámites') + ' | reglas ' + (r ? r.split('\n').filter(String).length : 0) + (r ? '' : '  <-- SIN REGLAS') + ' | conocimiento ' + (k ? 'ok' : 'VACÍO'));
    } catch (e) { log((t ? 'Modo test' : 'Publicado') + ': error al leer las hojas: ' + e); }
  });
  TEST_CHAT = false;
  try {
    const ds = ScriptApp.getProjectTriggers().map(function (x) { return x.getHandlerFunction(); });
    log('Disparadores: ' + (ds.join(', ') || 'NINGUNO'));
  } catch (e) { log('Disparadores: error ' + e); }
  try {
    const sh = sheet_('Chats'), v = sh.getDataRange().getValues(), hd = v[0].map(String), iw = hd.indexOf('wa_id'), it = hd.indexOf('ultimo_in_ts');
    let fila = -1;
    for (let i = 1; i < v.length; i++) if (wa ? String(v[i][iw]) === String(wa) : (fila < 0 || Number(v[i][it]) > Number(v[fila][it]))) fila = i;
    if (fila > 0) {
      const o = {}; hd.forEach(function (h, j) { o[h] = v[fila][j]; });
      const w = String(o.wa_id);
      log('Chat ' + w.slice(0, 5) + '…' + w.slice(-3) + ': estado ' + o.estado + (o.estado === 'humano' ? '  <-- EN HUMANO: el bot no contesta (Devolver al bot desde el hub)' : '') + ' | trámite ' + (o.tramite || '-') + ' | nota ' + (o.nota || '-') + ' | turnos IA ' + (o.ia_turnos || 0) + '/' + IA_MAX_TURNOS + (Number(o.ia_turnos) >= IA_MAX_TURNOS ? '  <-- MÁXIMO DE TURNOS' : '') + ' | consentimiento ' + (o.consentimiento ? 'sí' : 'NO') + (o.baja === 'si' ? ' | DADO DE BAJA' : ''));
      try {
        const tin = tasa_('tasa_' + w, false), tbot = tasa_('tasab_' + w, false);
        const tIn = Number(prop_('LIMITE_MSG_HORA')) || LIMITE_MSG_HORA, tBot = Number(prop_('LIMITE_BOT_HORA')) || LIMITE_BOT_HORA;
        log('Última hora (freno): bot ' + tbot.n + ' de ' + tBot + ' | paciente ' + tin.n + ' de ' + tIn + ' (sin fotos)' + ((tbot.n >= tBot || tin.n > tIn) && !pruebaActiva_() ? '  <-- LÍMITE POR HORA (el chat pasa al equipo)' : ''));
        const shM = sheet_('Mensajes'), lM = shM.getLastRow(), hora = Date.now() - 3600000, dia = Date.now() - 86400000, cu = { h: { i: 0, f: 0, o: 0 }, d: { i: 0, f: 0, o: 0 } };
        if (lM >= 2) shM.getRange(Math.max(2, lM - MAX_FILAS_LECTURA + 1), 1, Math.min(lM - 1, MAX_FILAS_LECTURA), 5).getValues().forEach(function (r) {
          if (String(r[1]) !== w) return;
          const ts = Number(r[0]) || 0, k = r[2] === 'out' ? (String(r[3]) === 'bot' ? 'o' : '') : (['image', 'document', 'video', 'sticker'].indexOf(String(r[4])) >= 0 ? 'f' : 'i');
          if (!k) return;
          if (ts >= dia) cu.d[k]++; if (ts >= hora) cu.h[k]++;
        });
        log('Mensajes (hoja Mensajes): última hora, el bot mandó ' + cu.h.o + ' y el paciente ' + cu.h.i + ' más ' + cu.h.f + ' fotos o archivos | últimas 24 h: bot ' + cu.d.o + ', paciente ' + cu.d.i + ' más ' + cu.d.f + ' fotos o archivos');
      } catch (e) { log('Mensajes por hora: error ' + e); }
      try { log('Límite diario de IA para este número: ' + (iaLimiteDia_(w) ? 'ALCANZADO (subí LIMITE_IA_DIA)' : 'ok')); } catch (e) {}
      try { const d = JSON.parse(o.datos || '{}'); log('Modo test en este chat: ' + (Number(d._test) > Date.now() ? 'sí' : 'no')); } catch (e) {}
    } else log('No encontré el chat.');
  } catch (e) { log('Chats: error ' + e); }
  try {
    const sh = sheet_('Errores'), n = sh.getLastRow();
    if (n >= 2) { log('Últimos errores:'); sh.getRange(Math.max(2, n - 7), 1, Math.min(8, n - 1), Math.min(5, sh.getLastColumn())).getDisplayValues().forEach(function (r) { log('  ' + r.join(' | ').slice(0, 220)); }); }
  } catch (e) { log('Errores: no se pudo leer (' + e + ')'); }
  console.log(L.join('\n'));
  return L.join('\n');
}

/** Ejecutar a mano: vuelve a cruzar con el padrón el afiliado de un chat (ej. revalidar('549...')) y muestra cómo quedó. */
function revalidar(wa) {
  const f = chatRow_(String(wa || '').replace(/\D/g, ''));
  if (!f) { console.log('No encontré ese chat.'); return; }
  const c = readChat_(f.sh, f.row), d = datos_(c), id = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
  delete id.verif_preguntado;
  validarAfiliado_(id);
  try { fichaVincular_(c, id); } catch (e) {}
  c.datos = JSON.stringify(d); delete c._datos;
  writeChat_(f.sh, f.row, c);
  const msg = 'Afiliado ' + id.nro_afiliado + '/' + (id.par || '') + ': ' + (id.en_padron === 'si' ? 'DENTRO de cápita' : 'fuera de cápita') + (id.control ? ' | ' + id.control : '') + (id.verif_afiliado ? ' | ' + id.verif_afiliado : '');
  console.log(msg); return msg;
}

/** Ejecutar a mano: busca a una persona en el padrón de cápita por DNI, número de afiliado o apellido (ej. buscarPadron('23494486')).
 *  Sirve para ver si alguien "fuera de cápita" está en el padrón con otro número. Muestra el resultado en el registro. */
function buscarPadron(q) {
  q = String(q || '').trim();
  const pad = padron_(), dig = q.replace(/\D/g, ''), pal = norm_(q).split(/[^a-z]+/).filter(function (w) { return w.length >= 3; });
  const out = [];
  Object.keys(pad).forEach(function (afil) {
    (pad[afil] || []).forEach(function (x) {
      const porNum = dig.length >= 7 && (String(x.dni || '') === dig.replace(/^0+/, '') || afil.indexOf(dig.slice(0, 12)) >= 0 || dig.indexOf(afil) >= 0);
      const porNom = pal.length && pal.every(function (w) { return norm_(x.nombre || '').indexOf(w) >= 0; });
      if (porNum || porNom) out.push(afil + '/' + (x.par || '??') + ' | ' + x.nombre + ' | DNI ' + x.dni + ' | nac. ' + (x.nac || '-'));
    });
  });
  const msg = out.length ? 'En el padrón (' + out.length + '):\n' + out.slice(0, 30).join('\n') : 'No está en el padrón de cápita: "' + q + '". Si es paciente de la Dra., tiene que elegirla como médica de cabecera en PAMI y aparece en el próximo padrón.';
  console.log(msg);
  return msg;
}

/** Ejecutar a mano después de corregir el padrón sin cambiar la cantidad de filas. Muestra cuántos afiliados leyó. */
function refrescarPadron() {
  PropertiesService.getScriptProperties().setProperty('PADRON_VER', String(Date.now()));
  const m = padron_();
  const personas = Object.keys(m).reduce(function (t, k) { return t + m[k].length; }, 0);
  console.log('Padrón: ' + personas + ' personas, ' + Object.keys(m).length + ' números de beneficio.');
  return personas;
}

function nombresParecidos_(a, b) {
  const x = norm_(a).split(' ').filter(function (w) { return w.length > 2; });
  const y = norm_(b).split(' ');
  return x.some(function (w) { return y.indexOf(w) >= 0; });
}

/** Valida el afiliado y completa DNI y fecha de nacimiento desde el padrón. Devuelve 'ok' | 'invalido'. Nunca le muestra al paciente datos del padrón. */
/** 1.9.500: el parentesco (00, 01) que anota la IA y el paciente no escribió no cuenta como escrito. Caso real (16/12): la hija escribió los 12 números de
 *  la mamá, sin parentesco, y quedó 00: validarAfiliado_ toma el parentesco del número anotado como "lo que escribió" (_parDicho, 1.9.469) y le gana
 *  al padrón. Si ninguno de sus mensajes trae esos 12 números seguidos de ese parentesco, se deja solo el número y decide el padrón. Registro par_inventado. */
function parInventado_(c, id, msgs) {
  const D = String(id.nro_afiliado || '').replace(/\D/g, '');
  if (D.length !== 14) return false;
  const a = D.slice(0, 12), p = D.slice(12);
  const dicho = (msgs || []).some(function (x) { return x.role === 'user' && typeof x.content === 'string' && x.content.replace(/\D/g, '').indexOf(a + p) >= 0; });
  if (dicho) return false;
  id.nro_afiliado = a;
  if (id._parDicho && id._parDicho.a === a && id._parDicho.p === p) delete id._parDicho;
  if (id.par === p && !(padron_()[a] || []).some(function (f) { return f.par === p; })) delete id.par;
  logError_(c.wa_id, 'par_inventado', a, 'la IA anotó ' + p + ' y no lo escribió');
  return true;
}
function validarAfiliado_(id) {
  const a = normAfiliado_(id.nro_afiliado);
  if (!a.ok) { delete id.nro_afiliado; return 'invalido'; }
  // El parentesco que ESCRIBIÓ se guarda aparte (1.9.469): después de esta vuelta, nro_afiliado queda con 12 dígitos y el par puede ser el del padrón.
  // Caso real (examen de charlas, 5 de 8): escribió su número con 00, el padrón tenía solo a la esposa con 01 y el número llegó antes que el nombre:
  // sin nombre no se podía saber que era otra persona, el par quedó en 01 y, al llegar el nombre, el 00 escrito ya no estaba en ningún lado.
  let esc = null; try { esc = normAfiliado_(id.nro_afiliado, true); } catch (e) {}
  if (esc && esc.ok && esc.par && esc.afiliado === a.afiliado) id._parDicho = { a: a.afiliado, p: esc.par };
  id.nro_afiliado = a.afiliado;
  if (a.par) id.par = a.par;
  if (id._parDicho && id._parDicho.a === a.afiliado) id.par = id._parDicho.p; else delete id._parDicho;
  const filas = padron_()[a.afiliado] || [];
  const nacDicha = fechaNorm_(id.fecha_nacimiento);
  let fila = null, parDistinto = '';
  if (id.par) fila = filas.filter(function (f) { return f.par === id.par; })[0] || null;
  if (!fila && filas.length === 1) { // una sola persona con ese número: es esa aunque el PAR no coincida (el padrón puede no traerlo, o el paciente puso 00 y es 01)
    fila = filas[0];
    if (id.par && fila.par && fila.par !== id.par) parDistinto = id.par;
    // Otro parentesco Y otro nombre: es otra persona del mismo beneficio (el titular y su pareja), no un error de tipeo. Queda como fuera del padrón,
    // con su parentesco, y el equipo ve a quién tiene el padrón con ese número (1.9.459). Con el nombre parecido sigue valiendo el del padrón.
    if (parDistinto && id.nombre_apellido && fila.nombre && !nombresParecidos_(id.nombre_apellido, fila.nombre)) {
      id.control = 'mismo número de beneficio que ' + fila.nombre + ' (parentesco ' + fila.par + '): es otra persona, con parentesco ' + parDistinto;
      logError_('', 'par_otra_persona', a.afiliado, 'dijo ' + parDistinto + ' y otro nombre; el padrón tiene solo el ' + fila.par);
      // Si el número llegó antes que el nombre, ya se habían copiado los datos de la otra persona del padrón: no son de este paciente (1.9.469)
      if (fila.dni && String(id.dni || '').replace(/\D/g, '') === String(fila.dni).replace(/\D/g, '')) delete id.dni;
      if (fila.cuit && id.cuit === fila.cuit) delete id.cuit;
      if (fila.nac && fechaNorm_(id.fecha_nacimiento) === fila.nac && id._nacPadron) delete id.fecha_nacimiento;
      delete id._nacPadron;
      fila = null; parDistinto = '';
    }
  }
  else if (!fila && filas.length > 1) { // titular y familiar con el mismo número: desempata por fecha o por nombre
    const porNac = nacDicha ? filas.filter(function (f) { return f.nac === nacDicha; }) : [];
    let porNom = [];
    if (id.nombre_apellido) {
      const pts = filas.map(function (f) { return coincidenNombre_(id.nombre_apellido, f.nombre); });
      const max = Math.max.apply(null, pts);
      if (max > 0) porNom = filas.filter(function (f, i) { return pts[i] === max; });
    }
    if (porNac.length === 1) fila = porNac[0];
    else if (porNom.length === 1) fila = porNom[0];
  }
  const padronCargado = Object.keys(padron_()).length > 0; // sin padrón no se marca nada: si no, todos saldrían "fuera de padrón"
  if (!fila && filas.length > 1) { id.en_padron = 'si'; id.verif_afiliado = id.nombre_apellido ? 'NOMBRE_DISTINTO' : ''; id.control = 'hay más de una persona con ese número (titular y familiar): falta el nombre o la fecha de nacimiento para saber cuál es'; return 'ok'; }
  if (!fila) { id.en_padron = 'no'; id.verif_afiliado = padronCargado ? 'FUERA_PADRON' : ''; return 'ok'; } // PAMI fuera de cápita: se atiende igual
  id.en_padron = 'si';
  id.par = parDistinto ? fila.par : (id.par || fila.par); // vale el PAR del padrón
  if (parDistinto) logError_('', 'par_distinto', a.afiliado, 'dijo ' + parDistinto + ', el padrón tiene ' + fila.par);
  id.dni = fila.dni;
  if (fila.tipo && !/^dni$/i.test(fila.tipo)) id.dni = fila.tipo + ' ' + fila.dni; // LC o LE
  if (fila.cuit) id.cuit = fila.cuit;
  const ctrl = [];
  if (id.nombre_apellido && fila.nombre && !nombresParecidos_(id.nombre_apellido, fila.nombre)) ctrl.push('el nombre no coincide con el padrón (' + fila.nombre + ')');
  if (fila.nac) {
    if (!nacDicha) { id.fecha_nacimiento = fila.nac; id._nacPadron = 1; } // no hace falta preguntarla (la marca: la sacó el padrón, no la dijo)
    else if (nacDicha !== fila.nac) ctrl.push('la fecha de nacimiento no coincide con el padrón (' + fila.nac + ')');
  }
  if (ctrl.length) id.control = ctrl.join('; ');
  else if (id.control && /padr[oó]n|titular/.test(id.control)) delete id.control;
  // Solo se compara el nombre (la fecha queda como nota de control). Sin nombre todavía, se decide cuando llegue.
  id.verif_afiliado = !id.nombre_apellido ? '' : (fila.nombre && !nombresParecidos_(id.nombre_apellido, fila.nombre) ? 'NOMBRE_DISTINTO' : 'OK');
  return 'ok';
}

/**
 * Si el afiliado no coincide con el nombre o no figura en el padrón, se le pregunta UNA sola vez (sin loop).
 * Nunca se le dice al paciente de quién es el número ni qué dice el padrón. Devuelve la clave del texto o ''.
 */
function preguntaVerif_(id) {
  const v = String(id.verif_afiliado || '');
  if ((v !== 'NOMBRE_DISTINTO' && v !== 'FUERA_PADRON') || id.verif_preguntado) return '';
  id.verif_preguntado = 'si';
  // Si escribe un familiar, lo más probable es que el nombre anotado sea el suyo y no el del paciente: se le pide el del paciente, sin "está bien".
  // Antes: "El nombre que me indicó no parece coincidir... si está bien, escríbame 'está bien'", el familiar confirmó y quedó su nombre como paciente.
  const qe = String(id.quien_escribe || '');
  return v === 'NOMBRE_DISTINTO' ? (qe && !/^paciente/i.test(qe) ? 'verif_nombre_familiar' : 'verif_nombre') : 'verif_fuera';
}
/** El nombre de quien escribe no es el del paciente. La guía de quién escribe pregunta "¿Cómo se llama usted?": si la IA anota esa respuesta en
 *  nombre_apellido, va a quien_escribe ("familiar: Nombre"). Caso real: un yerno dijo su nombre, quedó como paciente, se creó la ficha a su nombre
 *  con el afiliado de la suegra y, cuando dio el nombre de ella, el bot lo tomó como conflicto y lo derivó. */
/** Quién escribe, para mostrar: "familiar: Mariana, sobrina" pasa a "Mariana (sobrina)"; sin nombre, "un familiar (sin nombre)". Vacío si escribe el paciente. */
function escribeTxt_(qe) {
  qe = String(qe || '').trim(); if (!qe || /^paciente/i.test(qe)) return '';
  const m = qe.match(/^([^:]*):\s*(.*)$/), rol = (m ? m[1] : qe).trim().toLowerCase(), resto = m ? m[2].trim() : '';
  if (!resto) return (!rol || rol === 'familiar' ? 'un familiar' : 'su ' + rol) + ' (sin nombre)';
  const pp = resto.split(',').map(function (x) { return x.trim(); }).filter(String);
  return pp[0] + (pp.length > 1 ? ' (' + pp.slice(1).join(', ') + ')' : rol && rol !== 'familiar' ? ' (' + rol + ')' : '');
}
/** Escribe un familiar o cuidador y no se sabe cómo se llama. Pablo le escribió a la hija como si fuera la paciente: el hub decía solo "escribe familiar". */
function qeSinNombre_(qe) { return /\(sin nombre\)$/.test(escribeTxt_(qe)); }
/** El referente anotado como "quien escribe" (sin nombre): se completa con el nombre de quien escribe, y al revés, si el referente trae el nombre de quien escribe, va a quien_escribe. */
function referenteQuienEscribe_(d) {
  const id = d[ID_TRAMITE] || {}, qe = String(id.quien_escribe || '');
  if (!qe || /^paciente/i.test(qe)) return;
  Object.keys(d).forEach(function (k) {
    const o = d[k]; if (!o || typeof o !== 'object' || !String(o.referente || '').trim()) return;
    const ref = String(o.referente), esQE = /quien (le )?escribe|\bsoy yo\b|^\s*(yo|usted|el mismo|la misma)\b/i.test(ref);
    if (!esQE) return;
    const resto = ref.replace(/\([^)]*\)/g, ' ').replace(/quien (le )?escribe|soy yo|\byo\b|\busted\b|el mismo|la misma|\bes\b|familiar|cuidador[a]?|[,.:;-]/gi, ' ').trim();
    if (!resto) { if (!qeSinNombre_(qe)) o.referente = escribeTxt_(qe) + ' (quien escribe)'; return; }
    if (qeSinNombre_(qe)) id.quien_escribe = (qe.split(':')[0].trim() || 'familiar') + ': ' + ref.replace(/\s*\(?\s*(es )?quien (le )?escribe\s*\)?/i, '').trim();
  });
}
function nombreDeQuienEscribe_(d, r, msgs) {
  const rd = r && r.datos; if (!rd || !String(rd.nombre_apellido || '').trim()) return;
  const id = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
  const qe = String(rd.quien_escribe || id.quien_escribe || '');
  if (!qe || /^paciente/i.test(qe)) return;
  const nom = String(rd.nombre_apellido).trim(), escritor = qe.replace(/^[^:]*:\s*/, '').split(',')[0].trim();
  const igual = function (a, b) { const m = nombreFicha_(a, b); return m.n > 0 && m.n >= Math.min(2, m.total); };
  const aB = (msgs || []).filter(function (x) { return x.role === 'assistant' && typeof x.content === 'string'; }).pop();
  const lePreguntoASuNombre = !!aB && /c[oó]mo se llama usted/i.test(aB.content) && !/c[oó]mo se llama (su|la|el) /i.test(aB.content);
  if (escritor && escritor !== qe && igual(nom, escritor)) { delete rd.nombre_apellido; return; } // es el de quien escribe, ya anotado
  if (lePreguntoASuNombre && (!escritor || escritor === qe)) { // contestó su propio nombre: va a quien escribe
    rd.quien_escribe = qe.split(':')[0].trim() + ': ' + nom;
    delete rd.nombre_apellido;
    logError_('', 'nombre_de_quien_escribe', '', 'La IA anotó el nombre de quien escribe como el del paciente: se pasó a quien_escribe.');
  }
}

/* ===================== IA ===================== */

function gastoKey_() { return 'IA_GASTO_' + Utilities.formatDate(new Date(), TZ, 'yyyyMM'); }
function gastoMes_() { return Number(prop_(gastoKey_(), '0')) || 0; }
function iaActiva_() { return !!prop_('ANTHROPIC_KEY') && gastoMes_() < topeMes_(); }

function filasHoja_(nombre, cols, cacheKey, fmt) {
  const cache = CacheService.getScriptCache();
  let t = cache.get(cacheKey);
  if (t) return t;
  let out = [];
  try {
    const sh = sheet_(nombre);
    const n = sh.getLastRow();
    if (n >= 2) out = sh.getRange(2, 1, n - 1, cols).getValues().map(fmt).filter(Boolean);
  } catch (e) {}
  t = out.join('\n');
  if (t) { try { cache.put(cacheKey, t, 300); } catch (e) {} }
  return t;
}
const REGLA_RECETA_RE = /^\s*(RECETAS?\b|FORMULARIO YA ENVIADO|CAMINO A LA SOLUCI)/i; // reglas que tenían versión de formulario y de chat: vale la de chat. Las elige RECETA_CHAT
function reglas_() { return filasHoja_('Reglas', 2, claveHoja_('reglas'), function (r) { const t = String(r[1]).trim(); return t && filaActiva_(r[0], REGLA_RECETA_RE.test(t)) ? t : ''; }); }
/** Clave de caché de una hoja según lo que esté prendido (modo test y recetas por chat). */
function claveHoja_(base) { return base + (nuevo_() ? '_test' : ''); }
function conocimiento_() { return filasHoja_('Conocimiento', 3, 'conocimiento', function (r) { return String(r[1]).trim() && String(r[2]).trim().toLowerCase() !== 'no' ? '- ' + String(r[0]).trim() + ': ' + String(r[1]).trim() : ''; }); }

function catalogoTexto_(cat, lista) {
  return (lista || Object.keys(cat)).filter(function (t) { return cat[t]; }).map(function (t) {
    if (cat[t].ficha && !lista) return '## ' + FICHA_T + ' (ficha clínica, la necesita la Dra. para cualquier orden o receta)\n  Los mismos campos de primera_vez, salvo el tramo del turno. No se elige como trámite: lo activa el sistema.';
    let tramo = '';
    const lineas = cat[t].campos.map(function (f) {
      const cab = f.tramo !== tramo ? '  [' + (tramo = f.tramo) + ']\n' : '';
      return cab + '  - ' + f.campo + (f.obl ? '' : (f.obl_en && f.obl_en.length ? ' (opcional, salvo en ' + f.obl_en.join(', ') + ', donde es obligatorio)' : ' (opcional)')) + ': ' + f.guia + (f.opciones ? ' Opciones: ' + f.opciones.split('|').join(', ') + '.' : '');
    });
    return '## ' + t + (cat[t].ficha ? ' (ficha clínica, la necesita la Dra. para cualquier orden o receta; la activa el sistema)' : ' (lo recibe ' + cat[t].destino + ')') + '\n' + lineas.join('\n');
  }).join('\n\n');
}

/** Catálogo corto: cada trámite con quién lo recibe y los nombres de sus campos. El detalle (guías y opciones) va aparte, solo del trámite activo. */
function catalogoResumen_(cat) {
  return Object.keys(cat).filter(function (t) { return t !== ID_TRAMITE; }).map(function (t) {
    if (cat[t].ficha) return '- ' + FICHA_T + ': ficha clínica (los campos de primera_vez sin el tramo del turno). No se elige como trámite: lo activa el sistema.';
    return '- ' + t + ' (lo recibe ' + cat[t].destino + '): ' + cat[t].campos.map(function (f) { return f.campo; }).join(', ');
  }).join('\n');
}

/** Trámites con detalle completo en el prompt: identificación, el activo y el pedido que espera la ficha. */
function tramitesDetalle_(c, cat) {
  let d = {};
  try { d = datos_(c); } catch (e) {}
  const l = [ID_TRAMITE, String(c.tramite || ''), String(d._espera || '')];
  return l.filter(function (t, i) { return t && cat[t] && l.indexOf(t) === i; });
}

/** Horario de Pablo (propiedad HORARIO_PABLO, ej. "9-13,16-18", lunes a viernes). */
function pabloEnHorario_(fecha) {
  const d = fecha || new Date();
  const dia = Number(Utilities.formatDate(d, TZ, 'u')); // 1 = lunes
  if (dia > 5) return false;
  const min = Number(Utilities.formatDate(d, TZ, 'H')) * 60 + Number(Utilities.formatDate(d, TZ, 'm'));
  return String(prop_('HORARIO_PABLO') || '9-13,16-18').split(',').some(function (fr) {
    const p = fr.split('-').map(Number);
    return p.length === 2 && min >= p[0] * 60 && min < p[1] * 60;
  });
}

/** Bloque chico que cambia en cada mensaje (va después de la parte cacheada). */
function contexto_(c, cat) {
  const d = datos_(c);
  const id = d[ID_TRAMITE] || {};
  const ahora = new Date();
  const dias = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const out = ['CONTEXTO ACTUAL',
    '- Ahora: ' + dias[Number(Utilities.formatDate(ahora, TZ, 'u'))] + ' ' + Utilities.formatDate(ahora, TZ, 'dd/MM/yyyy HH:mm') + '. Pablo ' + (pabloEnHorario_(ahora) ? 'está en su horario.' : 'está fuera de su horario.')];
  try { // ofrece mandar la orden después de cerrar la solicitud: sí (antes le decía que no hacía falta)
    const cO = (String(c.nota || '').match(/^cerrado:(estudios|otra_orden|derivacion_especialista)$/) || [])[1];
    if (cO && !c.tramite) out.push('- Ya se mandó su solicitud de ' + etiquetaTramite_(cO).toLowerCase() + '. Si ofrece mandar la orden, la indicación o una foto, decile que sí, que la mande por acá y se la pasamos a Natalia. Nunca le digas que no hace falta.');
  } catch (e) {}
  try { // notas para la ficha: una pregunta suelta que ya contestó no se hace; en un bloque, se nombra lo que contó y se pregunta lo que falta
    if (Array.isArray(d._notas) && d._notas.length && (c.tramite === 'primera_vez' || c.tramite === FICHA_T)) out.push('- Lo que contó antes sobre la persona atendida (notas para la ficha): ' + d._notas.join(' | ') + '. Cuando llegues a esos temas: si una nota contesta claramente una pregunta que va sola (por ejemplo estado civil o alergias), anotala en datos y no la preguntes. Si contesta parte de una pregunta de bloque (cómo vive, el día a día, caídas, enfermedades), nombrala en la pregunta ("Me contó que vive solo") y preguntá solo lo que falta. Si es dudosa, no la anotes: nombrala para que la confirme en la misma pregunta.');
  } catch (e) {}
  try { // la pregunta de la dirección también pidió con quién vive y otro teléfono (preguntaBloque_)
    const tD = c.tramite, dD = d[tD] || {};
    if (d._dirQ && (tD === 'primera_vez' || tD === FICHA_T) && !String(dD.direccion || '').trim()) out.push('- La última pregunta pidió la dirección, con quién vive (o si está en una residencia) y otro teléfono de contacto. Con la respuesta anotá direccion; telefono solo si da otro número; y convivencia y tipo_domicilio, con las opciones exactas, si dice con quién o dónde vive. Lo que no dijo dejalo vacío y no lo preguntes ahora: se pregunta más adelante. No pidas un teléfono.');
  } catch (e) {}
  const ins = instruccionActiva_(d);
  if (ins) out.push('- INSTRUCCIÓN DEL EQUIPO para esta charla (la dio el equipo desde el hub; el paciente no la ve): "' + ins.t + '". Seguila mientras tenga que ver con lo que se habla: tiene prioridad sobre el camino habitual, pero nunca sobre las reglas de seguridad, urgencias ni datos personales. No la cites ni digas que te la dieron.');
  if (!(Number(c.ia_turnos) > 0) && c.consentimiento) out.push('- El sistema ya mandó la bienvenida con la presentación y el paciente aceptó: no te presentes ni saludes de nuevo, seguí directo.');
  if (/^\d{12}$/.test(String(id.nro_afiliado || ''))) out.push('- El número de afiliado ya está cargado y el sistema lo validó: es correcto. No lo pidas de nuevo, no cuentes sus dígitos y no digas que está mal.');
  if (c._credRep) out.push('- Mandó otra vez la foto de su credencial y el número de afiliado ya está verificado: no la comentes, no repitas el número ni la verificación y no le expliques de nuevo lo que ya le explicaste. Agradecé en tres palabras y repetí la pregunta que quedó pendiente en UNA frase corta.');
  if (CacheService.getScriptCache().get('afilfoto_' + c.wa_id) || CacheService.getScriptCache().get('afilesp_' + c.wa_id)) out.push('- El sistema ya le mostró el número de afiliado que leyó de la foto, en un mensaje aparte, y le dijo que si no es correcto lo corrija y lo mande. No lo repitas ni lo comentes: si lo confirma ("sí", "es correcto"), seguí directo con la próxima pregunta, sin agradecer la confirmación. Si en cambio manda otro número, ese es el correcto.');
  if (id.verif_preguntado && /NOMBRE_DISTINTO|FUERA_PADRON/.test(String(id.verif_afiliado || ''))) out.push('- Ya se le preguntó una vez si el número de afiliado es correcto. Si lo confirma, seguí con la próxima pregunta sin volver a mencionarlo. Si manda otro número, cargalo sin comentarlo. No vuelvas a decir que no coincide ni que no figura, ni le pidas que revise la credencial o que la mande de nuevo, aunque el número nuevo tampoco figure: tomá el que dio y seguí con la próxima pregunta (Pablo lo revisa). Nunca digas de quién es el número ni qué figura en nuestros datos.');
  if (Number(c.ia_turnos) >= 4) out.push('- Ya van ' + c.ia_turnos + ' mensajes: andá al grano. Solo la pregunta o el dato que hace falta, sin "Gracias" al principio y sin repetir el nombre de la persona.');
  const qe = String(id.quien_escribe || '');
  if (/^paciente/i.test(qe)) out.push('- Escribe el propio paciente: hablale directo y de usted ("su fecha de nacimiento", "¿cómo se llama?"). Nunca digas "el paciente" ni hables de él en tercera persona.');
  else if (qe) out.push('- Escribe ' + qe + ', NO el paciente: tratalo de usted. ' +
    (id.nombre_apellido ? id.nombre_apellido + ' es el nombre del PACIENTE, no de quien escribe: nunca llames así a quien escribe. ' : '') +
    'A quien escribe llamalo por su nombre solo si lo dijo; si no, sin nombre. Cómo nombrar a la persona atendida: ver más abajo.');
  else out.push('- Todavía no sabés quién escribe: averiguá con naturalidad si es el paciente o un familiar o cuidador. Mientras tanto hablale directo, de usted, sin decir "el paciente".');
  if (id.nombre_apellido) out.push('- Paciente identificado en este número: ' + id.nombre_apellido + (id.quien_escribe && id.quien_escribe !== 'paciente' ? ' (escribe ' + id.quien_escribe + ')' : '') + '.');
  if (/^cerrado:/.test(String(c.nota || ''))) out.push('- En esta charla ya se cerró el trámite ' + String(c.nota).slice(8) + ' y la solicitud ya le llegó al equipo. No lo vuelvas a empezar ni pidas más datos para eso: si solo agradece o se despide, contestá corto. Solo si pide algo nuevo, tomá ese trámite.');
  out.push('- Nunca prometas retomar otro pedido después ("lo de su turno lo retomamos luego", "seguimos con lo de antes"): atendé solo lo que está pidiendo ahora. Si más tarde pide otra cosa, se la atiende en ese momento.');
  if (c.tramite) out.push('- Antes de preguntar cualquier dato del trámite, releé TODO lo que la persona escribió en esta charla, incluido el mensaje con que pidió el trámite. Si ya lo contestó, aunque sea con pocas palabras ("una derivación con un cardiólogo para control" ya dice especialidad y motivo), anotalo y no lo preguntes. Si dice "ya te lo dije", fijate primero en "Datos ya cargados": si está, decile que ya lo tenés anotado nombrándolo ("Sí, ya lo tengo: dolor de oído") y seguí con el próximo dato pendiente, sin volver a pedirlo ni decir que no lo tenías. Si no está, buscalo arriba, anotalo y pedí disculpas en media frase.');
  if (c.nota === 'charla_nueva' && c.tramite && cat[c.tramite] && faltantes_(cat, d, c.tramite).length) out.push('- La persona vuelve a una ficha que dejó a medias: saludala, decile en una frase que retoman donde quedaron y seguí con el próximo dato pendiente.');
  if (c.nota === 'charla_nueva' && id.nombre_apellido) out.push('- Es una charla nueva: confirmá con naturalidad si la consulta es para ' + id.nombre_apellido + ' o para otra persona. Poné nuevo_paciente=true SOLO si la persona dice claramente que es para otra persona distinta; si solo saluda o contesta otra cosa, no lo pongas y no borres nada.');
  if (qe && !/^paciente/i.test(qe) && !((d[c.tramite] || {}).sexo)) out.push('- Sexo de la persona atendida: si en algún mensaje de esta charla escribió el vínculo (mamá, tía, abuela, hija, esposa: Femenino; papá, tío, abuelo, hijo, esposo, marido: Masculino), ya se sabe: anotá sexo en datos sin preguntarlo y sin mostrar botones. Solo si el vínculo es neutro o no lo dijo, preguntalo.');
  // Lo que ya se contestó en un trámite vale para los otros: si en la receta dijo si ya tuvo su primera consulta, o si el turno ya está en marcha, no se vuelve a preguntar
  const pc = String(((d.receta || {}).primera_consulta) || '').trim();
  const enT = (c.tramite === 'primera_vez' || c.tramite === 'control') ? c.tramite : ''; // si ya está armando el turno, ya se sabe si se atendió antes
  const at = String(id.atendido_dra || '') || (/^s[ií]/i.test(pc) ? 'si' : /^no/i.test(pc) ? 'no' : '') || (enT === 'control' ? 'si' : enT === 'primera_vez' ? 'no' : '');
  if (id.quien_escribe && qeSinNombre_(id.quien_escribe) && !id._qeNomPedido) out.push('- QUIEN ESCRIBE SIN NOMBRE: escribe un familiar o cuidador y no sabemos cómo se llama (el equipo le tiene que poder escribir por su nombre). Al final de tu próxima pregunta, en el mismo mensaje y no en uno aparte, sumá: «¿Y cómo se llama usted?». Si en este mensaje no vas a preguntar nada, no lo agregues. Anotá la respuesta en quien_escribe como «familiar: Nombre, vínculo». Se pregunta una sola vez.');
  try { if (!rcEstado_(c) && rcRecienEnviada_(c)) { const ra = d._receta_ant || {}; out.push('- RECETA YA ENVIADA hace menos de 24 h (' + (ra.lista || []).map(rcNom_).join(', ') + '): Natalia ya la tiene. No arranques otra receta, no repitas la lista y no le pidas fotos. Si manda algo más (fotos, un remedio que faltó, una corrección), decile en una línea que se lo pasás a Natalia junto con su pedido: el código ya le avisa.' + (ra.primera ? ' Fue su primera receta por este chat: por eso todos los remedios se revisan en el sistema como nuevos, aunque los tome hace años. Si dice que no hay nada nuevo, decile que está bien, que es solo porque es la primera vez por este medio y no tiene que hacer nada.' : '')); } } catch (e) {}
  if (presencialPausa_() && enT && !String(((d[enT] || {}).modalidad) || '').trim()) out.push('- TURNOS PRESENCIALES EN PAUSA (esto manda sobre lo que diga CONOCIMIENTO o la guía de la modalidad): por ahora no se dan turnos presenciales. Cuando toque preguntar la modalidad, usá este texto tal cual, en un solo mensaje: «' + txt_('turnos_pausa_modalidad') + '». No cuentes otras demoras. Si elige virtual, modalidad = Virtual y seguí como siempre. Si prefiere presencial o esperar, modalidad = Presencial (el sistema le contesta y cierra el pedido). Domicilio sigue como siempre.');
  if (/^si/.test(at)) out.push('- Ya se atendió con la Dra. Angel por PAMI (dato guardado): cualquier turno es de control y en la receta primera_consulta es Si. No vuelvas a preguntar si se atendió antes con la doctora.');
  else if (/^no/.test(at)) out.push('- Ya contestó que todavía no se había atendido con la Dra. Angel por PAMI' + (at.length > 3 ? ' (lo dijo el ' + at.slice(4, -1) + ')' : '') + ': el turno es de primera vez y en la receta primera_consulta es No. No lo vuelvas a preguntar, salvo que pida un turno nuevo y ya haya pasado tiempo: ahí preguntale solo si ya tuvo esa primera consulta.');
  const turnoEnMarcha = (c.tramite === 'primera_vez' || c.tramite === 'control') ? c.tramite : (d.control && Object.keys(d.control).length ? 'control' : (d.primera_vez && Object.keys(d.primera_vez).length ? 'primera_vez' : ''));
  if (turnoEnMarcha) out.push('- El turno de ' + (turnoEnMarcha === 'control' ? 'control' : 'primera vez') + ' ya está en marcha. Si el paciente pide turno otra vez, no repitas el aviso del camino ni la pregunta de si se atendió antes: decile en una frase que ya están con eso y seguí con la próxima pregunta pendiente.');
  // Pedidos ya enviados al equipo desde este número (últimos 60 días): no se vuelven a empezar; si reclama, se le avisa a quien lo recibe
  const ped = (Array.isArray(d._pedidos) ? d._pedidos : []).filter(function (x) { return Number(x.ts) > Date.now() - 60 * 86400000; });
  if (ped.length) out.push('- Pedidos que este número ya hizo y le llegaron al equipo: ' + ped.map(function (x) { return x.t + ' el ' + Utilities.formatDate(new Date(Number(x.ts)), TZ, 'dd/MM') + ', hace ' + Math.max(0, Math.round((Date.now() - Number(x.ts)) / 3600000)) + ' horas (lo recibió ' + x.a + (x.r ? '; ' + x.r : '') + ')'; }).join(' | ') +
    '. Si pregunta por uno de ellos o dice que no le escribieron, no lo vuelvas a empezar ni le preguntes de nuevo para qué es ni si se atendió antes. ' +
    // 1.9.511: como lo contesta el equipo (Nico, 16/12: una paciente reclamó la derivación a dermatología en varios mensajes, "estoy toda brotada", "me da vergüenza
    // molestar"; el equipo le dijo la demora, que no era molestia, y se la pasó a la Dra. para ver si podía gestionarla antes)
    'Si lo pidió hace menos de 48 horas: en un solo mensaje cálido, decile que no es ninguna molestia, que su solicitud ya está y que hoy se está demorando hasta 48 horas; no derives. ' +
    'Si además cuenta que está sufriendo, que empeoró o que lo necesita con urgencia, o si ya reclamó antes en esta charla: decile lo mismo y que se lo pasás a la Dra. para ver si puede gestionarlo antes, y derivá a la Dra. (derivar=true, derivar_a=Adriana, motivo "reclama el pedido de <trámite> del <fecha>" con lo que contó), sin preguntar nada. ' +
    'Si ya pasaron más de 48 horas: decile que su solicitud quedó registrada ese día y derivá a quien lo recibió (derivar=true, derivar_a esa persona, motivo "reclama el pedido de <trámite> del <fecha>"). Si dice que ya fue a la guardia o que no puede ir, no le repitas lo de la guardia ni el 138. Si pide algo nuevo, tomalo normal.');
  const t = c.tramite && cat[c.tramite] ? c.tramite : '';
  out.push('- Trámite activo: ' + (t ? t + ' (lo recibe ' + cat[t].destino + ')' : 'ninguno todavía. Cuando corresponda preguntar qué necesita, hacelo con calidez y con ejemplos, por ejemplo "¿En qué le puedo ayudar con su mamá? Puede ser un turno con la Dra. Angel, recetas, pañales u otro trámite." (con el vínculo o el nombre que corresponda; si escribe el propio paciente, "¿En qué le puedo ayudar?" con los mismos ejemplos). Sin "Perfecto" adelante y sin preguntar "si quiere otra cosa".'));
  // Lo ya cargado, de este trámite y de los otros (también los que quedaron a medias o de otra charla): no se vuelve a pedir
  const ya = [];
  [ID_TRAMITE, t].forEach(function (k) { if (k && d[k]) Object.keys(d[k]).forEach(function (f) { if (cat[k] && cat[k].campos.some(function (x) { return x.campo === f; }) && String(d[k][f] || '').trim()) ya.push(k === t && k !== ID_TRAMITE ? f + ' ("' + short_(String(d[k][f]).replace(/\s+/g, ' '), 50) + '")' : f); }); }); // los del trámite con su valor: si dice "ya te dije", la IA ve qué tiene anotado
  const otros = Object.keys(d).filter(function (k) { return k !== ID_TRAMITE && k !== t && cat[k] && d[k] && Object.keys(d[k]).length; })
    .map(function (k) { return k + ': ' + Object.keys(d[k]).filter(function (f) { return String(d[k][f] || '').trim(); }).join(', '); });
  if (ya.length || otros.length) out.push('- Datos ya cargados, no los vuelvas a pedir: ' + (ya.length ? ya.join(', ') : 'ninguno de este trámite') + (otros.length ? '. De otros trámites: ' + otros.join(' | ') : '') + '.');
  const falt = faltantes_(cat, d, t).slice(0, 3);
  // Cómo nombrar a la persona atendida cuando escribe un familiar o cuidador: una sola instrucción según la pregunta que toca.
  // Salud y hábitos: "la paciente" / "el paciente" según el sexo cargado, o "la o el paciente" si no se sabe. El resto: por el nombre o el vínculo.
  if (qe && !/^paciente/i.test(qe)) {
    if (falt.length && /^(3|5|6|7|8|9|10|11)\s/.test(String(falt[0].f.tramo || ''))) {
      const sxP = String(((d.primera_vez || {}).sexo) || ((d[c.tramite] || {}).sexo) || '');
      const pac = /^fem/i.test(sxP) ? 'la paciente' : (/^masc/i.test(sxP) ? 'el paciente' : 'la o el paciente');
      out.push('- Ahora tocan preguntas de salud, antecedentes, vacunas, hábitos, alimentación, autonomía, caídas o vivienda: en ellas decí siempre "' + pac + '"' + (pac !== 'la o el paciente' ? ' (aunque la guía del campo diga "la o el paciente")' : '') + ', por ejemplo "¿' + pac.charAt(0).toUpperCase() + pac.slice(1) + ' fuma o fumó alguna vez?", sin su nombre ni el vínculo ("su tía") y sin preguntarle a quien escribe si lo hace él o ella. Antecedentes familiares: "en la familia de ' + pac + '".');
    }
    out.push('- No preguntes lo que ya se deduce de lo que dijo: el sexo si nombró el vínculo ("mi tía": Femenino), el estado civil si es su esposo, esposa o marido (Casado o Casada; si dijo "ex", "separados" o "viudo", ahí sí preguntalo), el vínculo si ya lo dijo. Anotalo en datos y seguí con lo que falta.');
    if (!(falt.length && /^(3|5|6|7|8|9|10|11)\s/.test(String(falt[0].f.tramo || '')))) out.push('- Escribe un familiar o cuidador: toda pregunta sobre la persona atendida nombrala por el vínculo o el nombre ("¿Cuánto pesa su esposo?", "la fecha de nacimiento de su mamá"). Nunca "su peso", "su estado civil" ni "su" a secas, porque quien lee cree que le preguntás a él o a ella; y nunca "el paciente".');
  }
  if (id.ficha_preg && !id.ficha_chk) out.push('- Le pediste que confirme el nombre y apellido completos y el número de afiliado para buscar su ficha. Anotá en datos lo que conteste (nombre_apellido y nro_afiliado), aunque repita lo mismo. No le digas qué figura en la ficha ni a nombre de quién está.');
  if (t === FICHA_T) out.push('- Estás completando la ficha clínica porque la doctora la necesita para hacer ' + (d._espera === 'receta' ? 'la receta' : 'la orden de ' + etiquetaTramite_(d._espera)) + ' que ya pidió. Poné tramite=' + FICHA_T + '. No hables de turnos, de Pablo, de la consulta con la doctora ni del formulario de recetas: estos datos son para el pedido que ya hizo. Al terminar, listo=true y el sistema manda el pedido a Natalia.');
  if (t === 'receta' && cat[FICHA_T]) { try { if (fichaPendiente_(c, cat)) out.push('- A esta persona todavía le falta la ficha clínica completa: no digas que ya puede pedir la receta. En la receta lo único que se pregunta acá es si ya tuvo su primera consulta con la Dra. Angel: NO preguntes qué remedios o recetas necesita ni pidas fotos. Apenas lo contesta, marcá listo=true: el sistema sigue con la ficha y, cuando la completa, arma con él la solicitud de las recetas. Si pregunta cuándo pide las recetas, decile con amabilidad que primero hace falta su ficha y que después las armamos por este chat.'); } catch (e) { console.error('ficha receta: ' + e); } }
  if ((t === 'control' || t === 'primera_vez') && !String(((d[t] || {}).modalidad) || '').trim()) {
    const mp = modalidadPrimera_(String((d[ID_TRAMITE] || {}).nro_afiliado || ''));
    // (Se sacó el empujón a presencial después de una primera consulta virtual: eso lo habla la Dra. en la consulta, no el bot)
  }
  if (t === 'primera_vez' && /^si/i.test(String((d[ID_TRAMITE] || {}).ficha_clinica || '')) && !/^si \(planilla\)$/i.test(String((d[ID_TRAMITE] || {}).ficha_clinica || '').trim()))
    out.push('- Su ficha clínica ya está completa: no digas que hay que completarla ni preguntes datos de la ficha (sexo, peso, enfermedades...). Del turno de primera vez faltan solo los datos del turno, empezando por la modalidad. No mandes el aviso de completar la ficha ("esto es solo para organizar su atención"), no preguntes el motivo de la consulta ni en qué le podés ayudar, y no cierres el turno sin la modalidad y la disponibilidad.');
  if (t === 'derivacion_especialista' || (cat[t] && cat[t].destino && cat[t].destino !== 'Pablo')) out.push('- Este pedido lo gestiona ' + (cat[t].destino === 'Adriana' ? 'la Dra. Angel' : cat[t].destino) + ', no Pablo: no digas que Pablo asigna un turno.');
  if (t === 'derivacion_especialista') out.push('- Si pide más de una especialidad (por ejemplo cardiólogo y traumatólogo) sigue siendo UN solo trámite, pero preguntá de a una especialidad y en orden: primero para qué necesita la primera (nombrándola en la pregunta), esperá su respuesta, y recién después preguntá lo mismo de la segunda. Nunca las dos en la misma pregunta ni "para qué necesita ver a cada uno". Si ya dio un turno o una fecha, preguntá a cuál especialidad corresponde. En especialidad anotá todas ("Cardiología y Traumatología") y en motivo cada una con su razón ("Cardiología: control; Traumatología: control").');
  out.push('- No hagas preguntas médicas (desde cuándo, otros síntomas, cómo es el dolor, si tomó algo): no sos médico. Con lo que cuente del motivo alcanza; la doctora o el especialista lo evalúan.');
  if (t) out.push('- Preguntá solo los datos de las listas del trámite; no agregues preguntas que no estén (por ejemplo, hace cuánto no se controla, desde cuándo tiene un problema o si se lo indicó un médico). Si pide varias cosas del mismo trámite (por ejemplo dos especialistas), es un solo trámite: no lo dividas ni pidas confirmar cada una.');
  if (c._frusNo) out.push('- Eligió seguir con el bot. El mensaje que mandó justo antes del ofrecimiento de pasarlo con una persona quedó SIN LEER: anotá en datos todo lo que contaba ahí y seguí con la próxima pregunta, en un solo mensaje que empiece con "Bien, sigamos."');
  if (c._masNo) out.push('- Acaba de decir que no tiene nada más para agregar de enfermedades, operaciones o internaciones. De esos tres, los que todavía no estén anotados NO los anotes como "No" por tu cuenta: preguntá los que falten en UNA sola pregunta (por ejemplo "¿Y alguna vez lo operaron? Si no, dígame que no."). Si ya están todos, seguí con lo próximo (las alergias se preguntan aparte, con su propia pregunta).');
  out.push('- Antecedentes familiares, vacunas, actividades que puede hacer por su cuenta (dinero, teléfono, compras...), caídas/mareos/vista y cómo vive (con quién, dónde, actividades) se preguntan siempre con la pregunta de lista de la guía (todas juntas en un mensaje), nunca con una pregunta suelta de una sola vacuna o enfermedad, y sin decir "cuál es su vacuna". Si ya contestó algo de esa lista, preguntá solo por lo que falte, como indica la guía.');
  out.push('- En las preguntas de la ficha (antecedentes, enfermedades propias o de familiares) no expreses lástima ni digas "lamento" ni "lo siento" ni comentes lo que cuenta: agradecé en pocas palabras o pasá directo a la siguiente pregunta.');
  juntoSesion_(d, c);
  if (t && d._junto && d._junto[t] === 'pedido') out.push('- Se le pidió que contara todo el pedido en un solo mensaje (escrito o audio, ya transcripto). Leé lo que mandó y anotá en datos TODOS los campos que mencione, aunque sean varios (pendientes: ' + faltantes_(cat, d, t).map(function (x) { return x.f.campo; }).join(', ') + '). Después hacé solo la pregunta del próximo dato que siga faltando, de a uno. No vuelvas a pedir todo junto ni repitas lo que ya dijo.');
  if (falt.length) out.push('- Próximos datos OBLIGATORIOS a pedir (sin ellos no se puede cerrar), en este orden (pedí el primero antes de preguntar en qué le puede ayudar). Antes de preguntar uno, mirá la charla: si ya lo contestó aunque no figure cargado, no lo preguntes ni pidas que lo confirme, anotalo en datos y pasá al siguiente: ' + falt.map(function (x) { return x.f.campo + ' [' + x.f.tramo + ']'; }).join(', ') + '.' +
    (t ? ' En total faltan ' + faltantes_(cat, d, t).length + ' datos obligatorios: mientras falte alguno no digas que ya tenés todo ni te despidas, y si agradece en el medio, seguí con la próxima pregunta.' : '') +
    (t ? ' Esta lista vale mientras siga con el mismo pedido. Si en este mensaje pide otra cosa para la MISMA persona, no vale: cambiá el trámite y pedí el primer dato del trámite nuevo, sin retomar esta lista. Si lo nuevo es para OTRA persona, seguí con esta lista.' : ''));
  else if (t) {
    const opc = cat[t].campos.filter(function (f) { return !f.obl && !String((d[t] || {})[f.campo] || '').trim(); }).map(function (f) { return f.campo; });
    out.push('- Ya están todos los datos obligatorios.' + (opc.length ? ' Opcionales sin cargar: ' + opc.join(', ') + '. Podés preguntarlos en un solo mensaje o cerrar.' : ' Cerrá con listo=true.'));
  }
  if (!t && !falt.length) { // sin trámite todavía: el orden de los datos de cada trámite, para que la primera pregunta sea la del primer dato que falte y no la que se le ocurra
    const ord = Object.keys(cat).filter(function (k) { return k !== ID_TRAMITE && k !== FICHA_T && k !== 'primera_vez' && k !== 'control' && !cat[k].ficha; })
      .map(function (k) { const o = cat[k].campos.filter(function (f) { return f.obl; }).slice(0, 3).map(function (f) { return f.campo; }); return o.length ? k + ': ' + o.join(', ') : ''; }).filter(String);
    if (ord.length) out.push('- Cuando empiece uno de estos trámites, después del aviso del camino preguntá el primer dato de su lista que todavía no haya dicho, en este orden: ' + ord.join(' | ') + '.');
  }
  if (!qe && d._qeQ === String(c.sesion_ts || '1')) out.push('- En esta charla ya le preguntaste si la consulta es para quien escribe o para otra persona: no lo vuelvas a preguntar con otras palabras. Si su respuesta lo dice ("para mí", "es para mi mamá"), anotá quien_escribe y seguí con el próximo dato.');
  if (qe && c.nota !== 'charla_nueva') out.push('- Quién escribe ya está cargado (' + (/^paciente/i.test(qe) ? 'el propio paciente' : qe) + '): nunca preguntes si la consulta es para usted o para otra persona.' + (t && !faltantes_(cat, d, '').length ? ' La identificación también está completa: no pidas nombre, afiliado, DNI ni correo.' : ''));
  if (!t && !falt.length && qe) out.push('- La identificación ya está completa: ya sabés quién escribe (' + (/^paciente/i.test(qe) ? 'el propio paciente' : qe) + ') y quién es el paciente. Si en esta charla ya dijo qué necesita (en este mensaje o antes, también si lo pidió antes de dar sus datos), no preguntes en qué le podés ayudar: empezá ahora ese trámite con el aviso del camino (CAMINO A LA SOLUCIÓN) y preguntá el primer dato de ESE trámite que todavía no dijo. Lo que ya dijo en su mensaje (por ejemplo la especialidad y el motivo en "una derivación al otorrino por dolor de oído") anotalo en datos sin preguntarlo ni pedir que lo confirme, y pasá al siguiente dato de la lista de ese trámite, en orden. Si no dijo para qué lo necesita, esa es la pregunta (si nombró más de un especialista, para qué necesita el primero). Nunca preguntes si la consulta es para usted o para otra persona, ni nombre, afiliado, DNI o correo.');
  if (falt.length && falt[0].tramite === ID_TRAMITE) out.push('- Todavía faltan datos de identificación: pedí SOLO el primero de la lista (' + falt[0].f.campo + ')' + (falt[1] ? '; si lo contesta en este mensaje, anotalo y pedí el siguiente (' + falt[1].f.campo + ')' : '') + ', no otro de más abajo, y no preguntes en qué le podés ayudar ni empieces el trámite hasta tenerlos todos. El nombre va siempre antes que el número de afiliado.');
  const pend = pendientesList_(c).filter(function (x) { return x !== t && x !== String(d._espera || ''); });
  if (pend.length) out.push('- Solicitudes por gestionar después de la actual (en orden de prioridad): ' + pend.map(function (x) { return x + ' (' + etiquetaTramite_(x) + ')'; }).join(', ') + '. No las empieces ahora ni las mezcles con la actual: cuando se cierre la actual, el sistema le ofrece seguir con la siguiente. Si pregunta por ellas, decile que quedaron anotadas y siguen después.');
  if (c._ctxExtra && c._ctxExtra.length) out.push.apply(out, c._ctxExtra); // avisos de este turno armados en pasoIA_ ("ya te dije", aviso de Pablo ya dado)
  return out.join('\n');
}

function toolFicha_(cat) {
  return {
    name: 'ficha',
    description: 'Datos que dio el paciente en este mensaje, el trámite que pide y la respuesta para él.',
    input_schema: {
      type: 'object',
      properties: {
        escalar: { type: 'boolean', description: 'Varios mensajes seguidos del paciente se leen juntos como uno solo: eso no es motivo para escalar. true si en este mensaje el paciente pide algo distinto de lo que se está tramitando (otro trámite, o algo para otra persona), si cambia de tema, o si es ambiguo y no estás seguro de cómo manejarlo: un modelo más capaz va a rehacer la respuesta. false si solo contesta o da un dato del trámite activo' },
        tramite: { type: 'string', enum: [''].concat(Object.keys(cat).filter(function (t) { return t !== ID_TRAMITE; })), description: 'trámite que el paciente pide ahora. Si cambió de tema, el nuevo. Vacío si todavía no lo dijo. Si pidió varias cosas, el primero de pedidos' },
        pedidos: { type: 'array', items: { type: 'string', enum: Object.keys(cat).filter(function (t) { return t !== ID_TRAMITE && !(cat[t] || {}).ficha; }) }, description: 'TODAS las cosas que pidió en la charla (también antes de dar sus datos) y que todavía no se gestionaron, incluida la actual, ordenadas por la prioridad que mostró (si no dijo, en el orden en que las pidió), con la receta SIEMPRE al final aunque diga que es lo más importante: es lo más largo y el sistema la deja para el último. Vacío si pidió una sola o ninguna' },
        datos: { type: 'object', additionalProperties: { type: 'string' }, description: 'solo los campos nuevos o corregidos en este mensaje, con el nombre exacto del campo del catálogo. Si el paciente ya contestó antes en la charla un campo que no figura cargado, incluilo también' },
        nuevo_paciente: { type: 'boolean', description: 'true si la consulta es para otra persona distinta del paciente ya identificado en este número' },
        aviso_urgencia: { type: 'boolean', description: 'true si menciona síntomas con preocupación o insistencia. El sistema agrega por su cuenta el aviso fijo con PAMI 138 y la guardia: en la respuesta NO mencionar guardia, PAMI 138 ni urgencias, solo una frase corta de empatía y seguir con lo que sigue' },
        listo: { type: 'boolean', description: 'true si ya están todos los datos obligatorios del trámite activo y tu respuesta cierra el trámite' },
        derivar: { type: 'boolean', description: 'true SOLO si el paciente pide explícitamente hablar con una persona (Pablo, la doctora, la secretaría), está enojado, o no colabora después de dos intentos. Querer ver o hablar con la Dra. en la consulta, o que la Dra. decida algo ("espero hablar con la doctora"), NO es derivar: seguí con lo que falta. Si derivás, no hagas ninguna pregunta en la respuesta. NO derives por síntomas (para eso está aviso_urgencia), ni por recetas (las arma el sistema por este chat), ni porque falte un dato: seguí juntando datos' },
        derivar_a: { type: 'string', enum: ['', 'Pablo', 'Natalia', 'Adriana'], description: 'a quién derivás: Pablo (turnos, otra obra social, cardiología particular, consultas generales), Natalia (recetas, órdenes, estudios, insumos, padrón de diabéticos) o Adriana (traslados e internaciones). Vacío: a quien recibe el trámite' },
        motivo: { type: 'string', description: 'solo para el equipo: por qué derivás, en pocas palabras' },
        pregunta_campo: { type: 'string', description: 'si en este mensaje preguntás un campo que tiene opciones, su nombre exacto (uno solo por mensaje). El sistema agrega las opciones como botones: no las escribas en el texto. Vacío si no' },
        respuesta: { type: 'string', description: 'mensaje para el paciente, de usted, corto, cálido y con empatía. Si tiene que ser más de un mensaje, separarlos con ||' },
        notas_ficha: { type: 'string', description: 'Si en este mensaje contó algo de la persona atendida que sirve para la ficha clínica y NO lo anotaste en datos (con quién vive, si se maneja sola, la medicación, caídas, pañales, enfermedades, internaciones, alergias, estado civil), escribilo en pocas palabras, tal como lo dijo ("vive solo; no puede tomar la medicación solo"). Nada de lo que no dijo, ni de quién escribe. Vacío si no contó nada de eso' }
      },
      required: ['respuesta', 'listo', 'derivar', 'notas_ficha']
    }
  };
}

/** Primera fila de Mensajes a leer desde una hora (la hoja va en orden de llegada). Mira solo la columna de la hora, de atrás para adelante
 *  en tandas de 400, hasta la tanda donde empieza la charla. Sin 'desde', las últimas MAX_FILAS_LECTURA filas, como antes. */
function filaDesde_(sh, last, desde) {
  const tope = Math.max(2, last - MAX_FILAS_LECTURA + 1);
  if (!desde) return tope;
  let hasta = last;
  while (hasta >= tope) {
    const ini = Math.max(tope, hasta - 399);
    const ts = sh.getRange(ini, 1, hasta - ini + 1, 1).getValues();
    if (ini > tope && ts.slice(0, 5).some(function (r) { return (Number(r[0]) || 0) >= desde; })) { hasta = ini - 1; continue; } // la charla empezó antes de esta tanda
    for (let i = 0; i < ts.length; i++) if ((Number(ts[i][0]) || 0) >= desde) return ini + i;
    return hasta + 1; // nada desde esa hora
  }
  return tope;
}
function iaHistorial_(wa, desde, max) {
  paso_('leer el historial (Mensajes)');
  const sh = sheet_('Mensajes');
  const last = sh.getLastRow();
  const out = [];
  const escuchando = txt_('escuchando').trim();
  let tsBot = 0, ultBot = ''; // hora y texto del último mensaje del bot, para ver si el paciente escribió antes de leerlo
  const from = last >= 2 ? filaDesde_(sh, last, desde) : last + 1; // con la hora de inicio de la charla se lee solo desde ahí (antes, 6000 filas en cada turno)
  if (from <= last) {
    sh.getRange(from, 1, last - from + 1, 6).getValues().forEach(function (r) {
      if (String(r[1]) !== String(wa) || (desde && Number(r[0]) < desde)) return;
      let t = textoCelda_(r[5]).trim();
      if (!t && r[2] === 'in' && ['image', 'document', 'video'].indexOf(String(r[4])) >= 0) t = '[envió una foto o archivo]';
      if (!t || t === escuchando) return;
      if (r[2] === 'in') {
        // La hora de un mensaje entrante es la de WhatsApp (cuando lo mandó). Si es anterior o casi igual a la de nuestra
        // última pregunta, lo escribió sin haberla leído: sigue contestando lo anterior.
        if (tsBot && Number(r[0]) < tsBot + TARDE_MS && ['interactive', 'button'].indexOf(String(r[4])) < 0 && !/asistente virtual|puedo ayudar|bienvenid|encontr[ée] su ficha/i.test(ultBot)) t = '[escrito antes de leer tu último mensaje: probablemente sigue respondiendo lo que preguntaste antes] ' + t;
      } else { tsBot = Number(r[0]) || tsBot; ultBot = t; }
      out.push({ role: r[2] === 'in' ? 'user' : 'assistant', content: t });
    });
  }
  const m = [];
  out.slice(-(max || IA_HISTORIAL)).forEach(function (x) {
    if (m.length && m[m.length - 1].role === x.role) m[m.length - 1].content += '\n' + x.content;
    else m.push({ role: x.role, content: x.content });
  });
  while (m.length && m[0].role !== 'user') m.shift();
  return m;
}

function fechaIA_() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss'); }

/** Una llamada a la API de Anthropic con registro de gasto. Devuelve el input de la herramienta o null. */
/**
 * Obliga a contestar con la herramienta. Con "auto", Haiku a veces contestaba texto suelto ante mensajes emocionales
 * (examen: 4 de 15 en "preocupación") y eso terminaba en una llamada extra al modelo de respaldo.
 * Opus va con "auto" porque usa razonamiento, que no admite herramienta obligatoria.
 */
function iaToolChoice_(mod, tools) {
  return /haiku/.test(String(mod.id)) && tools && tools.length === 1 ? { type: 'tool', name: tools[0].name } : { type: 'auto' }; // los modelos 5.5 grandes (Sonnet, Opus) rechazan tool_choice forzado con HTTP 400
}

/**
 * El modelo de cada llamada se puede cambiar por rol, sin tocar el código: propiedad (o fila de la hoja Config) MODELO_<ROL> = haiku | sonnet | opus.
 * El rol es el que figura en la hoja IA y en Metricas_rol, en mayúsculas y con _ en vez de espacios: MODELO_ABIERTA, MODELO_RECETA_CORTA,
 * MODELO_RECETA_PRESENTACION, MODELO_TRAMITE_NUEVO, MODELO_BLOQUE, MODELO_CAMBIO_DE_TEMA, MODELO_PULIR, MODELO_INSTRUCCION...
 * Pensado para pasar a Haiku los roles que aprueban el examen de 10 vueltas (ExamenModelos.gs) sin esperar una versión nueva.
 */
function modeloPara_(rol, mod) {
  if (EX_MODELO_FORZADO) return EX_MODELO_FORZADO;
  const k = 'MODELO_' + norm_(String(rol || '')).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (k === 'MODELO_') return mod;
  let v = String(prop_(k) || '').toLowerCase().trim();
  if (!v && /^MODELO_ABIERTA_/.test(k)) v = String(prop_('MODELO_ABIERTA') || '').toLowerCase().trim(); // MODELO_ABIERTA vale para todos los motivos (abierta_varios, abierta_larga...)
  return IA_MODELOS[v] || mod;
}
function iaLlamar_(wa, mod, system, tools, msgs, rol) {
  IA_CALLS++;
  mod = modeloPara_(rol, mod);
  IA_ULT_MODELO = mod;
  let res, body;
  const pl = { model: mod.id, max_tokens: IA_MAX_TOKENS, system: system, tools: tools, tool_choice: iaToolChoice_(mod, tools), messages: msgs };
  if (mod.effort) pl.output_config = { effort: mod.effort };
  const ultimo = msgs.length ? short_(String(msgs[msgs.length - 1].content).split('\n').pop(), 120) : '';
  paso_('Anthropic ' + mod.id + ' ' + rol);
  try {
    res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': prop_('ANTHROPIC_KEY'), 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify(pl)
    });
    body = JSON.parse(res.getContentText());
  } catch (err) {
    try { sheet_('IA').appendRow([Date.now(), String(wa), 0, 0, 0, 'error', short_(String(err), 300), mod.id, '', '', '', rol, fechaIA_(), ultimo].map(sinFormula_)); } catch (e) {}
    alerta_('ia_error', 'La IA falló', 'Error: ' + short_(String(err), 300), 3600);
    return null;
  }
  const u = (body && body.usage) || {};
  const tin = Number(u.input_tokens) || 0, tout = Number(u.output_tokens) || 0;
  const tcr = Number(u.cache_read_input_tokens) || 0, tcw = Number(u.cache_creation_input_tokens) || 0;
  const usd = (tin * mod.usd_in + tcw * mod.usd_cw + tcr * mod.usd_cr + tout * mod.usd_out) / 1e6;
  IA_USD += usd; IA_ROLES.push(String(rol || '?') + '/' + (/sonnet/.test(mod.id) ? 'S' : /opus/.test(mod.id) ? 'O' : 'H'));
  const tool = body && body.content ? body.content.filter(function (b) { return b.type === 'tool_use'; })[0] : null;
  let detalle = '';
  if (!tool) detalle = short_('HTTP ' + res.getResponseCode() + ' stop=' + (body && body.stop_reason) + ' ' + (body && body.error ? JSON.stringify(body.error) : ''), 300);
  try {
    PropertiesService.getScriptProperties().setProperty(gastoKey_(), String(gastoMes_() + usd));
    chequearTope_();
    sheet_('IA').appendRow([Date.now(), String(wa), tin, tout, usd, tool ? 'ok' : 'error', detalle, mod.id, (body && body.model) || '', tcr, tcw, rol, fechaIA_(), ultimo].map(sinFormula_));
  } catch (e) {}
  if (!tool || !tool.input) {
    alerta_('ia_error', 'La IA no devolvió la ficha', detalle + '\nSi dice "credit balance", no queda crédito en la Console de Anthropic.', 3600);
    return null;
  }
  return tool.input;
}

/**
 * Guía corta para Haiku, al final del prompt (lo último que lee). Junta las fallas que tuvo en los exámenes: no anotar todo lo que dijo una respuesta
 * libre, volver a preguntar lo que ya contestó, preguntar "¿en qué le puedo ayudar?" cuando ya lo dijo y no tomar el cambio de trámite.
 * Se usa con HAIKU_GUIA = si. El examen de 10 vueltas la prueba aparte (modelo "haikug") para decidir con datos.
 */
function guiaHaiku_() {
  return 'GUÍA RÁPIDA, leela antes de responder:\n' +
    '1. Leé completo el último mensaje de la persona (pueden ser varios mensajes juntos). Anotá en datos CADA cosa que dijo, en su campo exacto del DETALLE, aunque conteste varias preguntas juntas, en otro orden o con otras palabras. Usá las opciones del campo tal cual están escritas. Si dice que no sabe o no se acuerda, usá la opción "No recuerda" si el campo la tiene.\n' +
    '2. Si en un mismo mensaje cuenta varias cosas de un bloque (alimentación, vacunas, antecedentes de la familia, hábitos, autonomía), repartilas: un campo por cada cosa que nombró. Lo que no nombró no lo inventes.\n' +
    '3. Antes de preguntar, mirá "Datos ya cargados" y lo que acaba de decir: nunca vuelvas a preguntar algo que ya contestó. La próxima pregunta es la del primer dato que falta.\n' +
    '4. Si en esta charla ya dijo qué necesita, no le preguntes en qué lo podés ayudar: seguí con ese trámite.\n' +
    '5. Si pide algo distinto de lo que se está tramitando (otro trámite u otra persona), poné ese trámite en tramite y escalar=true.\n' +
    '6. Una sola pregunta por mensaje, corta y de usted.';
}

/** Suma un aviso al final del prompt de sistema (que es una lista de bloques: sumarle texto con + lo rompía y la IA se quedaba sin reglas ni contexto). */
function sysMas_(system, extra) {
  return (Array.isArray(system) ? system.slice() : [{ type: 'text', text: String(system || '') }]).concat([{ type: 'text', text: extra }]);
}

/** Prompt de sistema del bot: la parte fija va en caché; el contexto del chat va aparte. Lo usa también el examen. */
/** Avisos para la IA que salen de leer la charla (los usa pasoIA_ y también el examen, para medir lo mismo).
 *  - Respuesta corta a "¿Ya se atendió con la Dra. Angel...?": "no" es primera vez, "sí" es control.
 *  - Ya pidió algo antes de dar sus datos y la identificación está completa: no se pregunta "¿en qué le puedo ayudar?", se empieza eso. */
const MSG_AJENO_RE = /^\s*(?:no|s[ií]|ok|dale|bueno|ya|esper[aá])?[,.]?\s*(?:mi\s+)?(?:amor|gord[oa]|gordit[oa]|mami|papi|cielo|coraz[oó]n|hij[oa]|negr[oa])\b[,.!]?\s+\S/i;
function ctxCharla_(c, cat, msgs) {
  const out = [];
  const txt = function (x) { return x && typeof x.content === 'string' ? x.content : ''; };
  const uA = (msgs || []).filter(function (x) { return x.role === 'assistant' && txt(x); }).pop();
  const uU0 = (msgs || [])[(msgs || []).length - 1];
  // 1.9.495: un texto reenviado (de PAMI, de otro chat) o un mensaje para otra persona ("No mi amor, …") no es un pedido para el bot (caso real, 15/12)
  { const uT = uU0 && uU0.role === 'user' ? txt(uU0) : '';
    if (/\[reenviado\]/.test(uT)) out.push('- Su último mensaje es un texto REENVIADO (de PAMI o de otro chat), no lo escribió para vos: no lo contestes como si fuera un pedido ni abras un trámite por lo que dice. Si no queda claro qué quiere, preguntale en una frase qué necesita con eso.');
    if (MSG_AJENO_RE.test(uT.replace(/^\[[^\]]*\]\s*/, ''))) out.push('- Su último mensaje parece dirigido a OTRA PERSONA (empieza llamando a alguien "mi amor", "gordo", "hijo"...). No lo contestes como si fuera para vos: si no hay nada para vos, seguí con lo que estaba pendiente en una frase, sin comentar ese mensaje.'); }
  if (uA && /ya se atendi[oó]/i.test(txt(uA)) && uU0 && uU0.role === 'user') {
    const rr = norm_(txt(uU0));
    if (/^(no|nunca|no nunca|no todavia|todavia no|no aun|es la primera( vez)?|primera( vez| consulta)?|seria la primera( vez)?)$/.test(rr)) out.push('- Acaba de contestar que todavía no se atendió con la Dra. Angel por PAMI: es primera vez (tramite=primera_vez). No vuelvas a preguntarlo ni repitas el aviso del turno: seguí con el próximo dato.');
    else if (/^(si|si si|si me atendi|si ya|ya me atendi|si con ella|si con la doctora)$/.test(rr)) out.push('- Acaba de contestar que sí, que ya se atendió con la Dra. Angel por PAMI: es control (tramite=control). No vuelvas a preguntarlo ni repitas el aviso del turno: seguí con el próximo dato.');
  }
  if (uU0 && uU0.role === 'user' && /\b(particular(mente)?|la pago yo|lo pago yo|pagando|sin pami|por fuera de pami)\b/i.test(txt(uU0)) && !/\ben particular\b|algo particular/i.test(txt(uU0))) out.push('- Pide atención particular, fuera de PAMI (la paga la persona): eso no lo toma el asistente. No empieces un turno ni la ficha: derivá a Pablo (derivar=true, derivar_a=Pablo, motivo "consulta particular").');
  // Ya dijo en su mensaje si es primera vez o control ("tengo un turno con la doctora, es 1 vez"): no se le vuelve a preguntar
  if (esTurno_(c.tramite) && uU0 && uU0.role === 'user' && RE_AVISO_TURNO.test(norm_(txt(uU0))) && turnoDeOtro_(norm_(txt(uU0)))) out.push('- Lo que cuenta de un turno ("' + short_(txt(uU0), 80) + '") es con otra entidad, un especialista o un estudio, NO con la Dra. Angel: no es que ya tenga turno con ella. El pedido de turno sigue: tomalo como un día u horario en que no puede y sumalo a la disponibilidad, sin preguntar por ese otro turno.');
  try { // "OME por un medicamento" (1.9.483): es una receta
    if ((!c.tramite || ['otra_orden', 'estudios', 'derivacion_especialista', 'insumos'].indexOf(c.tramite) >= 0) && uU0 && uU0.role === 'user' && omeEsRemedio_(txt(uU0))) out.push('- Pide una "orden" u "OME" para un medicamento: lo que necesita es la RECETA de ese remedio. Es el trámite receta (no otra_orden ni estudios).');
  } catch (e) {}
  try { // Recetas que no pidió (1.9.482): en la ficha de otro pedido (estudios, derivación) no se pregunta si necesita recetas, y "no necesito recetas" no se insiste
    const dR = datos_(c) || {};
    if (c.tramite === FICHA_T && dR._espera && dR._espera !== 'receta' && !esTurno_(dR._espera)) out.push('- El pedido es de ' + etiquetaTramite_(dR._espera) + ', no de recetas: en la medicación de la ficha preguntá solo si toma medicamentos todos los días. No preguntes si necesita recetas ni ofrezcas pedirlas.');
    if ((msgs || []).some(function (x) { return x.role === 'user' && /\bno\s+(?:\w+\s+)?(?:necesit|quier|precis|pid)\w*\s+(?:\w+\s+)?recetas?/i.test(txt(x)); })) out.push('- Ya dijo que no necesita recetas: no se lo vuelvas a preguntar ni le ofrezcas pedirlas.');
  } catch (e) {}
  if (c.tramite === FICHA_T && (datos_(c) || {})._turno_dado) out.push('- Avisó que ya tiene turno con la Dra. Angel y por eso está completando la ficha clínica, que es obligatoria para la consulta. No es un pedido de turno: no preguntes si ya se atendió, no hables de pedir turno ni preguntes en qué lo podés ayudar. Seguí con la próxima pregunta de la ficha.');
  if (uU0 && uU0.role === 'user' && !/^(primera_vez|control)$/.test(String(c.tramite || '')) && c.tramite !== FICHA_T) {
    const tu = norm_(txt(uU0));
    if (RE_PRIMERA_VEZ.test(tu)) out.push('- En su mensaje ya dijo que es su primera consulta con la Dra. Angel: es primera vez (tramite=primera_vez). No le preguntes si ya se atendió: seguí con lo siguiente.');
    else if (RE_CONTROL.test(tu)) out.push('- En su mensaje ya dijo que ya se atiende con la Dra. Angel: es control (tramite=control). No le preguntes si ya se atendió: seguí con lo siguiente.');
  }
  const pp = pedidoSinCamino_(c, cat, msgs);
  if (pp.textos.length) out.push('- En esta charla ya dijo qué necesita: "' + pp.textos.join('" / "') + '". NO preguntes en qué le podés ayudar: empezá ahora ese trámite, con el aviso del camino de CAMINO A LA SOLUCIÓN y su primera pregunta (si es un turno con la Dra. Angel, la de si ya se atendió con ella por PAMI).');
  return out;
}

/** Sin trámite en curso y con la identificación completa: lo que la persona ya pidió en la charla y todavía no tuvo su camino.
 *  { textos: mensajes donde lo pidió, antes: true si lo pidió en un mensaje anterior al último (pidió antes de dar sus datos) }. */
function pedidoSinCamino_(c, cat, msgs) {
  const vacio = { textos: [], antes: false };
  const txt = function (x) { return x && typeof x.content === 'string' ? x.content : ''; };
  // 1.9.514: solo el número de afiliado frena el camino (regla IDENTIFICACIÓN: con el número, si ya dijo qué necesita, va el camino). Antes cualquier
  // dato de identificación faltante (el nombre, por ejemplo) lo frenaba: con el afiliado confirmado la IA preguntaba "¿En qué le puedo ayudar?"
  // aunque ya había pedido el turno, y la paciente tenía que repetir "Un turno" (casos reales 15/12 y 16/12).
  const idP = datos_(c)[ID_TRAMITE] || {};
  const faltI = faltantes_(cat, datos_(c), '').filter(function (x) { return x && x.f && x.f.campo === 'nro_afiliado'; });
  if (/NOMBRE_DISTINTO|FUERA_PADRON/.test(String(idP.verif_afiliado || '')) && !idP.verif_preguntado) return vacio; // el número está en duda: primero eso
  if (c.tramite || /^cerrado:/.test(String(c.nota || '')) || pendientesList_(c).length || faltI.length) return vacio;
  const reP = /\b(turno|receta|derivaci|especialista|cardi[oó]log|traumat|pa[ñn]al|estudio|an[aá]lisis|orden|traslado|ambulancia|insumo)/i;
  const m = msgs || [];
  let iP = -1; m.forEach(function (x, k) { if (x.role === 'user' && reP.test(txt(x))) iP = k; });
  if (iP < 0) return vacio;
  if (m.slice(iP + 1).some(function (x) { return x.role === 'assistant' && /le va a (asignar|gestionar)|ya se atendi|siempre puede pedirlas/i.test(txt(x)); })) return vacio; // el camino ya se dio
  return { textos: m.filter(function (x) { return x.role === 'user' && reP.test(txt(x)); }).map(function (x) { return short_(txt(x).replace(/\s+/g, ' '), 200); }), antes: iP < m.length - 1 };
}

/** El número de afiliado que escribe, sin depender de la IA (a veces no cargaba el número nuevo y quedaba el anterior).
 *  Solo mira el mensaje si el bot le acaba de pedir o preguntar por el afiliado, o si él nombra el afiliado.
 *  - Número nuevo y válido: se carga y se cruza con el padrón.
 *  - 11 números (le falta uno) y no está en el padrón: no se carga y se le pide de nuevo, una vez; si manda el mismo, se toma.
 *  - Dice que el número estaba mal ("es incorrecto, lo vuelvo a enviar") sin mandar otro: se borra el anterior para que se lo pida.
 *  true si ya le contestó. */
function afiliadoEscrito_(ctx, c, msgs) {
  const u = (msgs || [])[(msgs || []).length - 1];
  if (!u || u.role !== 'user' || typeof u.content !== 'string') return false;
  const aB = (msgs || []).filter(function (x) { return x.role === 'assistant' && typeof x.content === 'string'; }).pop();
  const tU = String(u.content), ultB = aB ? String(aB.content) : '';
  // 1.9.514: con el número de la foto mostrado (afilesp_) el último mensaje del bot es solo el número: un número escrito ahí es la corrección.
  let afEsp = false; try { const cc = CacheService.getScriptCache(); afEsp = !!(cc.get('afilesp_' + c.wa_id) || cc.get('afilfoto_' + c.wa_id)); } catch (e) {}
  const soloNum = /^\s*\d[\d\s./-]{9,}\s*$/.test(ultB);
  if (!/afiliad|n[uú]mero de abajo|figura en nuestro padr/i.test(ultB) && !/afilia/i.test(tU) && !afEsp && !soloNum) return false;
  const d = datos_(c), id = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
  const guardar = function () { c.datos = JSON.stringify(d); };
  const n = normAfiliado_(tU);
  if (n.ok) {
    const nuevo = n.afiliado + (n.par ? '/' + n.par : '');
    const viejo = normAfiliado_(String(id.nro_afiliado || ''), true);
    const once = /(?<!\d)\d{11}(?!\d)/.test(tU.replace(/\s+/g, '')) || /^\D*\d{11}\D*$/.test(tU);
    // Los afiliados que empiezan con 0 (02 a 09…): el paciente escribe 11 números porque el 0 de adelante "no cuenta". Si empieza con 2 a 9, es eso:
    // se carga con el 0 adelante sin preguntar de nuevo (antes salía "Ese número no parece el de afiliado", un mensaje de más). Si empieza con 1, le falta un número de verdad.
    const ceroAdelante = once && /^0[2-9]/.test(n.afiliado);
    if (once && !n.padron && !ceroAdelante && id._af_11 !== n.afiliado) { // le falta un número: se le pide de nuevo antes de cargarlo
      id._af_11 = n.afiliado; delete id.nro_afiliado; guardar();
      logError_(c.wa_id, 'afiliado_11', '', tU.slice(0, 60));
      botText_(ctx, txt_('afiliado_invalido'));
      return true;
    }
    if (viejo.ok && viejo.afiliado === n.afiliado && (!n.par || viejo.par === n.par)) return false; // el mismo que ya estaba
    id.nro_afiliado = nuevo; delete id.par; delete id._parDicho; delete id.verif_afiliado; delete id.en_padron;
    if (viejo.ok) { logError_(c.wa_id, 'afiliado_reemplazado', viejo.afiliado, nuevo); try { if (moverFicha_(viejo.afiliado, n.afiliado)) { delete d._frow; delete d._ftel; } } catch (e) {} }
    validarAfiliado_(id); guardar(); c._afEscrito = true;
    if ((afEsp || soloNum) && viejo.ok) { // corrigió el número que se leyó de la foto: se repite el nuevo, en el mismo mensaje que la pregunta siguiente, sin volver a explicar dónde está
      ctx._previo = (ctx._previo ? ctx._previo + '\n\n' : '') + txt_('afiliado_corregido').replace('{NUM}', nuevo);
      c._ctxExtra.push('- Corrigió el número de afiliado que se leyó de la foto y ya quedó cargado el nuevo (el sistema se lo repite). No le expliques dónde está el número, no lo pidas de nuevo ni lo comentes: seguí con la próxima pregunta.');
      logError_(c.wa_id, 'afiliado_corregido', viejo.afiliado, nuevo);
    }
    return false;
  }
  if (/figura en nuestro padr|no coincid/i.test(ultB) && /\b(in ?correct|no es (ese|el|correcto)|est[aá] mal|me equivoqu|equivocad|lo (vuelvo|mando|paso) (a|de nuevo)|se lo (mando|paso) de nuevo|err[oó]ne)/i.test(tU)) {
    delete id.nro_afiliado; delete id.par; delete id._parDicho; delete id.verif_afiliado; delete id.en_padron; guardar(); // va a mandar otro: que se lo pida
    c._ctxExtra.push('- Dijo que el número de afiliado que había mandado estaba mal. Pedile que lo escriba de nuevo (el número de abajo de la credencial, donde dice N° AFILIADO), en una frase corta, sin pedir disculpas.');
  }
  return false;
}

/** Pasó su DNI y todavía no hay número de afiliado: se busca en el padrón. Vale si ese DNI es de una sola persona y su nombre aparece en lo que escribió
 *  (o coincide la fecha de nacimiento). Así no se le pide el afiliado. Nunca se le dice qué dice el padrón. true si lo encontró. */
var PADRON_DNI_ = null;
function afiliadoPorDni_(c, msgs) {
  const d = datos_(c), id = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
  if (String(id.nro_afiliado || '').replace(/\D/g, '').length >= 12) return false;
  const txt = (msgs || []).filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).slice(-8).map(function (x) { return x.content; }).join('\n');
  const dnis = [];
  String(txt).replace(/(?<![\d.])(\d{1,2}\.\d{3}\.\d{3}|\d{7,8})(?![\d.]*\d)/g, function (m, n) { const x = n.replace(/\D/g, '').replace(/^0+/, ''); if (dnis.indexOf(x) < 0) dnis.push(x); return m; });
  if (!dnis.length) return false;
  const pad = padron_();
  if (!PADRON_DNI_ || PADRON_DNI_.src !== pad) {
    const idx = {};
    Object.keys(pad).forEach(function (afil) { (pad[afil] || []).forEach(function (x) { if (x.dni) (idx[x.dni] = idx[x.dni] || []).push({ afil: afil, par: x.par, nombre: x.nombre, nac: x.nac }); }); });
    PADRON_DNI_ = { src: pad, idx: idx };
  }
  const escrito = norm_(txt + ' ' + String(id.nombre_apellido || '')).split(/[^a-z]+/), nac = fechaNorm_(String(id.fecha_nacimiento || ''));
  for (let i = 0; i < dnis.length; i++) {
    const cands = PADRON_DNI_.idx[dnis[i]] || [];
    const buenos = cands.filter(function (p) { return norm_(p.nombre).split(/[^a-z]+/).some(function (w) { return w.length >= 3 && escrito.indexOf(w) >= 0; }) || (nac && p.nac && nac === p.nac); });
    if (buenos.length === 1) {
      id.nro_afiliado = buenos[0].afil; if (buenos[0].par) id.par = buenos[0].par;
      id.afiliado_por_dni = dnis[i];
      validarAfiliado_(id);
      c.datos = JSON.stringify(d); // el mismo objeto queda en c._datos: quien lo tenga en la mano ve el cambio
      logError_(c.wa_id, 'afiliado_por_dni', dnis[i], 'encontrado en el padrón');
      return true;
    }
  }
  // No está en el padrón (fuera de cápita, o padrón viejo): se busca el DNI en la hoja Fichas, con el nombre que coincida
  let fx = []; try { fx = fichasIndice_(); } catch (e) {}
  for (let i = 0; i < dnis.length; i++) {
    const buenos = fx.filter(function (f) { return f[0] && f[2] === dnis[i] && String(f[1]).split(' ').some(function (w) { return w.length >= 3 && escrito.indexOf(w) >= 0; }); });
    if (buenos.length === 1) {
      id.nro_afiliado = buenos[0][0]; if (buenos[0][3]) id.par = ('0' + buenos[0][3]).slice(-2);
      id.afiliado_por_dni = dnis[i];
      validarAfiliado_(id);
      c.datos = JSON.stringify(d);
      logError_(c.wa_id, 'afiliado_por_dni', dnis[i], 'encontrado en la hoja Fichas');
      return true;
    }
  }
  return false;
}

/** Respuesta que vale para todo el bloque abierto de la ficha, sin depender de la IA: "me manejo por mi cuenta" es Sí a toda la autonomía,
 *  "no, nada" es No a caídas, mareos, vista y bastón, "tengo todas" es Sí a todas las vacunas, "ninguna" es No a todos los antecedentes.
 *  Si nombra una excepción ("menos la cocina", "pero uso anteojos") no se toca: lo reparte la IA. Devuelve los campos que completó. */
const BLOQUES_FICHA = {
  puede_dinero: ['puede_dinero', 'puede_telefono_uso', 'puede_compras', 'puede_medicacion_sola', 'puede_transporte', 'puede_cocina'],
  caida_ultimo_anio: ['caida_ultimo_anio', 'baston_andador', 'mareos', 'alteraciones_visuales'],
  vac_antigripal: ['vac_antigripal', 'vac_neumococo', 'vac_covid', 'vac_herpes', 'vac_doble_adulto'],
  fam_cardiovascular: ['fam_cardiovascular', 'fam_diabetes', 'fam_cancer', 'fam_demencia']
};
function bloqueGlobal_(c, cat, msgs) {
  const t = c.tramite;
  if ((t !== 'primera_vez' && t !== FICHA_T) || !cat[t]) return [];
  const u = (msgs || [])[(msgs || []).length - 1];
  const aB = (msgs || []).filter(function (x) { return x.role === 'assistant' && typeof x.content === 'string'; }).pop();
  if (!u || u.role !== 'user' || typeof u.content !== 'string' || !aB) return [];
  const tu = norm_(u.content).replace(/[.!¡,;]+/g, ' ').replace(/\s+/g, ' ').trim();
  try {
    const lis = bloqueLista_(c, cat, t, aB.content, norm_(u.content), String(u.content).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    if (lis === null) return []; // nombró ítems pero no quedó claro cuáles sí y cuáles no: nada de lo de abajo (todoNo, "todas") la anota por otro camino, la lee la IA
    if (lis.length) return lis;
  } catch (e) { console.error('bloque lista: ' + e); }
  if (!tu || tu.split(' ').length > 14) return []; // una respuesta larga la reparte la IA
  const excepcion = /\b(menos|excepto|salvo|pero|aunque|solo que|me cuesta|le cuesta|me ayuda|le ayuda|me ayudan|le ayudan|con ayuda)\b/.test(tu);
  if (excepcion) return [];
  const todoNo = /^(no|nada|ninguna|ninguno|ningun|nunca)( (no|nada|ninguna|ninguno|nunca|de eso|de esas|esas cosas|cosas|eso|todo bien|gracias|tuve|tiene|tengo|hubo|uso|usa))*$/.test(tu);
  const d = datos_(c), dt = d[t] = d[t] || {};
  const tiene = function (k) { return cat[t].campos.some(function (f) { return f.campo === k; }); };
  let val = '', bloque = '';
  Object.keys(BLOQUES_FICHA).forEach(function (k) {
    if (bloque || !bloqueAbierto_(k, aB.content) || !tiene(k)) return;
    if (k === 'puede_dinero') {
      if (/\b(por (mi|su) cuenta|sol[oa]s?|solit[oa]|sin ayuda|independiente|me manejo (bien|perfecto|sol[oa])|se maneja (bien|sol[oa])|puedo (con )?todo|puede (con )?todo|hago todo|hace todo|todo (bien|sol[oa]|normal|s[ií])|si a todo|si todo)\b|^si$/.test(tu) && !/\bno (puedo|puede|me manejo|se maneja)\b/.test(tu)) val = 'Si';
      else if (/\b(no (me|se) manej|necesit[ao] ayuda (para|con|en) todo|no (puedo|puede) (hacer )?nada|depende (totalmente )?de|todo (se lo|me lo|le) hacen)/.test(tu)) val = 'No';
    } else if (k === 'vac_antigripal') {
      if (/\b(tengo|tiene|me puse|se puso|me di|se dio) todas\b|^todas( las vacunas)?( si)?$|^si,? todas$/.test(tu)) val = 'Si';
      else if (todoNo) val = 'No';
    } else if (todoNo) val = 'No';
    if (val) bloque = k;
  });
  if (!val) return [];
  const hechos = BLOQUES_FICHA[bloque].filter(function (k) { return tiene(k) && !String(dt[k] || '').trim(); });
  if (hechos.length < 2) return []; // ya se estaba completando de a uno: lo ve la IA
  hechos.forEach(function (k) { dt[k] = val; });
  c.datos = JSON.stringify(d);
  logError_(c.wa_id, 'bloque_global', bloque + '=' + val, String(u.content).slice(0, 100));
  return hechos;
}

/** Cómo se nombra cada vacuna o antecedente cuando el paciente contesta con una lista (texto ya normalizado: sin tildes, minúsculas). */
const ITEM_BLOQUE_RE = {
  vac_antigripal: /antigripal|gripe|gripal/, vac_neumococo: /neumoco|neumon|neumo\b|prevenar|pneumovax|neumovax/, vac_covid: /covid|corona|cobid|comida|sputnik|pfizer|moderna|astrazeneca|sinopharm|cansino/,
  vac_herpes: /herpes|zoster|culebrilla|shingrix/, vac_doble_adulto: /doble|tetan|difteria/,
  fam_cardiovascular: /corazon|cardi|infart|presion|\bacv\b|arritmia|marcapaso/, fam_diabetes: /diabet|azucar/, fam_cancer: /cancer|tumor|leucemia|linfoma|oncolog/, fam_demencia: /demencia|alzheimer|memoria|senil/
};
/** Qué dijo de cada una, por partes ("antigripal y covid, pero no la de herpes"): en cada parte, lo nombrado después de un "no" queda en No
 *  ("me di la antigripal no la de covid"); si el "no" va al final, vale para lo de antes ("covid no"). Lo mismo con "no me acuerdo" (No recuerdo).
 *  "solo la antigripal" es Sí aunque antes diga "no, ninguna". Una parte sin nombres dice qué pasa con el resto ("las otras no me acuerdo"). */
/** Ante la duda, duda = true y no se anota nada: lo interpreta la IA (un dato equivocado en la historia clínica es peor que un turno más de IA).
 *  Casos reales que quedaron mal anotados (1.9.424): "corazon si diabetes si cancer no demencia no" (sin comas: quedaban casi todas en Sí),
 *  "No, nada. Corazón, diabetes, cáncer, demencia no" (la negación general no llegaba a cada parte), y en antecedentes familiares lo que tuvo
 *  el propio paciente ("yo tuve 2 infartos", "tengo tiroides y presión") quedaba como enfermedad de la familia. fam: es el bloque fam_*. */
const BLOQUE_YO_RE = /\b(yo|tuve|tengo|soy|estoy|sufri|padezco|me (operaron|pusieron|dio|dieron|hicieron|diagnosticaron|detectaron|encontraron|sacaron))\b/;
const BLOQUE_FAMILIAR_RE = /\b(papa|mama|padres?|madres?|herman[oa]s?|abuel[oa]s?|ti[oa]s?|hij[oa]s?|prim[oa]s?|niet[oa]s?|famili\w*)\b/;
const BLOQUE_NEG_GENERAL_RE = /^(no|nada|ningun[oa]?|nadie|nunca)\b|\bno hubo\b|\bnada de eso\b|\bfamilia\b.*\b(no|nada|nadie|ningun[oa]?)\b/;
function bloqueValores_(pedidos, tuP, fam) {
  const val = {}, nombra = [];
  let resto = 'No', duda = false, negGeneral = false, negAntes = false;
  // Antecedentes familiares: habla de sí mismo y no nombra a ningún familiar. No es de la familia: que lo lea la IA
  if (fam && BLOQUE_YO_RE.test(String(tuP || '')) && !BLOQUE_FAMILIAR_RE.test(String(tuP || ''))) duda = true;
  const REC = /\b(no (se|lo se|recuerdo|me acuerdo|sabe|recuerda|se acuerda)|ni idea)\b/, NEG = /\b(no|nunca|sin|ni|tampoco)\b/, SOLO = /\b(solo|solamente|unicamente)\b/;
  String(tuP || '').split(/[,.;:\n]+|\s+(?:y|e|pero|tambien|ademas|aunque)\s+/).map(function (x) { return x.trim(); }).filter(String).forEach(function (cl) {
    const its = pedidos.map(function (k) { const m = ITEM_BLOQUE_RE[k].exec(cl); return m ? { k: k, i: m.index } : null; }).filter(Boolean);
    const mr = REC.exec(cl), clSinRec = mr ? cl.slice(0, mr.index) + ' '.repeat(mr[0].length) + cl.slice(mr.index + mr[0].length) : cl;
    const mn = NEG.exec(clSinRec), ms = SOLO.exec(cl);
    if (!its.length) {
      if (!mr && BLOQUE_NEG_GENERAL_RE.test(cl)) negGeneral = true; // "No", "nada de eso", "en mi familia no": vale para lo que nombre después
      if (mr) resto = 'No recuerdo';
      else if (/\b(las otras|las demas|el resto|los demas|todas las demas)\b/.test(cl) && /\b(si|tambien)\b/.test(cl) && !mn) resto = 'Si';
      return;
    }
    const despues = function (m, it) { return m && it.i > m.index; }, alguno = function (m) { return m && its.some(function (it) { return it.i > m.index; }); };
    // "corazon si diabetes si cancer no demencia no": varios ítems seguidos, cada uno con su sí o su no después y nada antes del primero. Vale el de cada uno
    if (its.length >= 2 && !mr && !ms) {
      const ord = its.slice().sort(function (a, b) { return a.i - b.i; });
      const marcas = ord.map(function (it, j) { return cl.slice(it.i, j + 1 < ord.length ? ord[j + 1].i : cl.length).match(/\b(si|tambien|no|tampoco|nunca)\b/g) || []; });
      if (!NEG.test(cl.slice(0, ord[0].i)) && marcas.every(function (m) { return m.length === 1; })) {
        ord.forEach(function (it, j) { nombra.push(it.k); val[it.k] = /^(si|tambien)$/.test(marcas[j][0]) ? 'Si' : 'No'; });
        return;
      }
    }
    const nNeg = (clSinRec.match(/\b(no|nunca|sin|ni|tampoco)\b/g) || []).length;
    its.forEach(function (it) {
      nombra.push(it.k);
      let v = 'Si';
      if (ms && it.i > ms.index) v = 'Si';
      else if (mr && (despues(mr, it) || !alguno(mr))) v = 'No recuerdo';
      else if (mn && (despues(mn, it) || !alguno(mn))) v = 'No';
      val[it.k] = v;
      if (v !== 'Si' || (ms && it.i > ms.index)) return;
      // Quedaría en Sí. Ante cualquiera de estas dudas no se anota nada:
      if (mn && !(nNeg === 1 && it.i < mn.index && alguno(mn))) duda = true; // hay una negación en su misma parte que no es la forma conocida ("me di la antigripal no la de covid")
      if ((negGeneral || negAntes) && !/\bsi\b/.test(cl)) duda = true; // venía de "No, nada" (o de "no me di la antigripal, la de covid") y lo nombra sin un "sí": nunca Sí por descarte
      if (fam && BLOQUE_YO_RE.test(cl) && !BLOQUE_FAMILIAR_RE.test(cl)) duda = true; // "mi papá diabetes y yo tengo presión": lo suyo no es de la familia
    });
    negAntes = !!mn && its.every(function (it) { return it.i > mn.index; }); // la parte arrancó negando: puede seguir valiendo para la que sigue
  });
  return { val: val, nombra: nombra, resto: resto, duda: duda };
}
/** Contesta la pregunta de la lista (vacunas o antecedentes familiares) nombrando solo algunas: las que nombra quedan en Sí y las que no nombra en No,
 *  sin volver a preguntar ("para la gripe, covid, neumococo" -> herpes y doble adulto: No). "Todas menos X" -> X en No. "Las otras no me acuerdo" -> No recuerdo.
 *  Solo con los datos todavía vacíos que la última pregunta nombraba. Devuelve los campos que completó. */
function bloqueLista_(c, cat, t, pregunta, tu, tuP) {
  tuP = tuP || tu; // con la puntuación: para ver qué dice de cada una ("covid, las otras no me acuerdo")
  const d = datos_(c), dt = d[t] = d[t] || {};
  const tiene = function (k) { return cat[t].campos.some(function (f) { return f.campo === k; }); };
  let out = [], duda = false;
  ['vac_antigripal', 'fam_cardiovascular'].forEach(function (k0) {
    if (out.length || !bloqueAbierto_(k0, pregunta) || !tiene(k0)) return;
    const pq = norm_(pregunta);
    const pedidos = BLOQUES_FICHA[k0].filter(function (k) { return tiene(k) && !String(dt[k] || '').trim() && ITEM_BLOQUE_RE[k].test(pq); });
    if (pedidos.length < 2) return;
    const bv = bloqueValores_(pedidos, tuP, k0 === 'fam_cardiovascular');
    if (bv.duda) { duda = true; logError_(c.wa_id, 'bloque_lista_duda', k0, String(tu).slice(0, 300)); return; } // no quedó claro: no se anota nada y la lee la IA
    if (!bv.nombra.length) return; // "no", "todas", "ninguna": lo ve bloqueGlobal_ o la IA
    const salvo = /\b(todas?|todos?)( las vacunas| esas)? (menos|salvo|excepto)\b/.test(tu);
    const val = {};
    pedidos.forEach(function (k) {
      const n = bv.nombra.indexOf(k) >= 0;
      if (salvo) { val[k] = n ? 'No' : 'Si'; return; }
      val[k] = n ? bv.val[k] : bv.resto;
    });
    Object.keys(val).forEach(function (k) { dt[k] = val[k]; });
    out = Object.keys(val);
    c.datos = JSON.stringify(d); delete c._datos;
    logError_(c.wa_id, 'bloque_lista', out.map(function (k) { return k + '=' + val[k]; }).join(', '), String(tu).slice(0, 300)); // 300 letras (antes 100): para poder revisar después qué contestó
  });
  return duda ? null : out; // null: había ítems nombrados pero con dudas (bloqueGlobal_ tampoco anota nada)
}

/** Lo que dice del turno en su mensaje, se anota sin depender de la IA:
 *  "es 1 vez" / "nunca me atendí" -> no se atendió con la Dra.; "ya soy paciente" -> sí; "tengo un turno" (aviso, no pedido) -> queda marcado en esta charla. */
const RE_PRIMERA_VEZ = /\b(es (la |mi )?(1|1ra|1era|primera)( vez| consulta)?|(1|1ra|1era|primera) vez|primera consulta|nunca me (atendi|atendio|vio)|nunca fui|no me atendi nunca|todavia no me atendi)\b/;
const RE_CONTROL = /\b(ya me atendi|soy paciente|ya soy paciente|me atiendo con (ella|la doctora|la dra)|es (un )?control|para control|me controla)\b/;
const RE_AVISO_TURNO = /\b(tengo|ya tengo|me dieron|me asignaron|me sacaron|me dio|tengo dado)( un| el| mi)? turno\b|\btengo (consulta|cita) (con|el|para)\b|\bmi turno (es|con|para)\b/;
const RE_PIDE_TURNO = /\b(quiero|quisiera|necesito|pedir|pido|sacar|solicitar|darme|conseguir|cambiar|cancelar|suspender|reprogramar|no puedo ir)\b/;
/** "El martes 15 tengo turno en la agencia de PAMI": un turno con otra entidad, un especialista o un estudio no es un turno con la Dra. (1.9.482).
 *  Caso real: con el control en curso, eso se tomó como "ya tiene turno" y el pedido se dejó de gestionar. Es un día en que no puede.
 *  true si todo lo que dice de turnos es de otro lado; si nombra a la Dra. o no dice con quién, sigue como antes. t: texto normalizado. */
const RE_TURNO_DRA = /\b(dra|doctora|angel|adriana|ustedes|ella|consultorio|de cabecera|clinica medica)\b/;
const RE_TURNO_OTRO = /\b(agencia|pami|anses|banco|registro|renaper|dni|laboratorio|analisis|estudios?|ecograf\w*|eco|radiograf\w*|placas?|resonancia|tomograf\w*|mamograf\w*|densitometr\w*|holter|electro\w*|ergometr\w*|ecocardio\w*|doppler|hospital|clinica|sanatorio|centro|instituto|cardiolog\w*|traumatolog\w*|oculista|oftalmolog\w*|dentista|odontolog\w*|dermatolog\w*|otorrino\w*|neurolog\w*|urolog\w*|ginecolog\w*|kinesiolog\w*|kine|especialista|psiquiatr\w*|psicolog\w*|nutricionista|gastroenterolog\w*|reumatolog\w*|endocrinolog\w*|neumonolog\w*|cirujan\w*|podolog\w*|fonoaudiolog\w*|vacuna\w*|odontologo|mutual|obra social|abogad\w*|escribani\w*)\b/;
function turnoDeOtro_(t) {
  const partes = String(t || '').split(/[.;!?\n]+|,\s*(?=y\s)/).filter(function (x) { return RE_AVISO_TURNO.test(x); });
  if (!partes.length) return false;
  return partes.every(function (x) { return !RE_TURNO_DRA.test(x) && RE_TURNO_OTRO.test(x); });
}
const SINTOMA_RE = /dol[oi]|duel|mare|v[oó]mit|aire|respir|fiebre|golpe|sangr|presi[oó]n|empeor|desmay|pecho|hinch|palpit|n[aá]use|d[eé]bil|guardia|urgen|ca[ií]d|me ca[ií]|\bcaigo|mal\b|asust|preocup/i;
/** Cuenta síntomas mientras pide un turno ("estoy con mareos y la presión alta"): quedan en el mail a Pablo (1.9.482). Antes dependía de que la IA los
 *  pusiera en el motivo, y no siempre pasaba. Solo lo que escribió después del último mensaje del bot, fuera de las preguntas de salud de la ficha
 *  (fAntes: el primer dato que faltaba antes de este turno). Las frases que nombran un síntoma, sin repetir, hasta 300 letras. */
function sintomasTurno_(c, d, msgs, fAntes) {
  const t = c.tramite;
  if (!esTurno_(t) || !d[t]) return;
  if (fAntes && fAntes.f && !/turno/i.test(String(fAntes.f.tramo || ''))) return; // contesta una pregunta de la ficha (antecedentes, caídas): eso va a la ficha
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const fr = us.join('\n').replace(/\[[^\]]*\]\s*/g, ' ').replace(/^🎤\s*/gm, '').split(/(?<=[.;!?])\s+|\n+/).map(function (x) { return x.trim(); })
    .filter(function (x) { x = x.replace(/buenos aires/ig, ' '); return x.split(/\s+/).length >= 3 && SINTOMA_RE.test(x) && !/\b(presi[oó]n arterial|tomar(me|le)? la presi[oó]n)\b/i.test(x) || x.split(/\s+/).length >= 3 && /\b(me duele|tengo dolor|me siento|estoy con)\b/i.test(x); });
  if (!fr.length) return;
  const ant = String(d[t]._sintomas || ''), nuevo = fr.filter(function (x) { return norm_(ant).indexOf(norm_(x)) < 0; });
  if (!nuevo.length) return;
  d[t]._sintomas = short_((ant ? ant + ' / ' : '') + nuevo.join(' / '), 300);
  logError_(c.wa_id, 'sintomas_turno', t, short_(nuevo.join(' / '), 150));
}
/** 1.9.514: lo mismo en los demás pedidos (receta, derivación, estudios, otra orden, insumos): un síntoma o una preocupación por un remedio que cuenta
 *  mientras pide ("tiene mucho dolor lumbar", "me preocupa el tramadol") queda en datos[t]._sintomas y va al mail como "contó: …", y el bot dice en
 *  una frase "Lo anoto para la Dra." (sin consejo médico ni derivar). Más estricto que en el turno: "la de la presión" o "para el dolor" nombran un
 *  remedio y no cuentan; tiene que hablar de lo que le pasa. Devuelve true si hay algo nuevo. Caso real (16/12): el dolor lumbar y el tramadol. */
const SINTOMA_PEDIDO_RE = /\b(me duele|le duele|tengo (mucho |un )?dolor|tiene (mucho |un )?dolor|(muy |toda )?dolorid[oa]|est(oy|[aá]) (con (mucho|dolor|mareo|fiebre|n[aá]usea)|muy (mal|dolorid|cansad|d[eé]bil)|brotad)|me siento (mal|muy)|se siente (mal|muy)|me preocupa|le preocupa|nos preocupa|me cae mal|me hace mal|le hace mal|le cae mal|me da miedo|empeor[oóa]|no me hace (nada|efecto)|no le hace (nada|efecto)|efectos? (secundario|adverso)|me mare|se marea|mareos|no (puedo|puede) dormir)/i;
function sintomasPedido_(c, d, msgs) {
  const t = c.tramite;
  if (FICHA_PARA.indexOf(t) < 0) return false;
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const fr = us.join('\n').replace(/\[[^\]]*\]\s*/g, ' ').replace(/^🎤\s*/gm, '').split(/(?<=[.;!?])\s+|\n+/).map(function (x) { return x.trim(); })
    .filter(function (x) { return x.split(/\s+/).length >= 3 && SINTOMA_PEDIDO_RE.test(x); });
  if (!fr.length) return false;
  d[t] = d[t] || {};
  const ant = String(d[t]._sintomas || ''), nuevo = fr.filter(function (x) { return norm_(ant).indexOf(norm_(x)) < 0; });
  if (!nuevo.length) return false;
  d[t]._sintomas = short_((ant ? ant + ' / ' : '') + nuevo.join(' / '), 400);
  logError_(c.wa_id, 'sintomas_pedido', t, short_(nuevo.join(' / '), 150));
  return true;
}
function turnoDicho_(c, msgs) {
  const u = (msgs || [])[(msgs || []).length - 1];
  if (!u || u.role !== 'user' || typeof u.content !== 'string') return;
  const t = norm_(u.content), d = datos_(c), id = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
  let cambio = false;
  const hoy = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy');
  const deLaDra = /\b(turno|consulta|doctora|dra|angel|atend)/.test(t); // "es la primera vez que uso esto" no habla de la doctora
  if (deLaDra && !String(id.atendido_dra || '').trim() && RE_PRIMERA_VEZ.test(t)) { id.atendido_dra = 'no (' + hoy + ')'; cambio = true; }
  else if (deLaDra && !String(id.atendido_dra || '').trim() && RE_CONTROL.test(t)) { id.atendido_dra = 'si (' + hoy + ')'; cambio = true; }
  if (RE_AVISO_TURNO.test(t) && !RE_PIDE_TURNO.test(t) && !turnoDeOtro_(t)) { d._turno_dado = short_(String(u.content).replace(/\s+/g, ' '), 200); d._turno_dado_ses = String(c.sesion_ts || '1'); cambio = true; }
  if (cambio) { c.datos = JSON.stringify(d); delete c._datos; }
}

/** Avisa que YA tiene turno ("tengo un turno con la doctora", "me dieron turno para el martes"), no lo pide. Con la identificación completa:
 *  si le falta la ficha, se le dice que es obligatoria para la consulta y arranca la ficha; si la tiene, se agradece el aviso. true si lo manejó. */
/** Deja el chat listo para completar la ficha clínica: lo que ya está en la hoja Fichas no se pregunta. espera = el pedido que sigue al terminarla ('' si ninguno). */
function prepararFicha_(c, cat, fp, espera) {
  const d = datos_(c);
  const prevF = d[FICHA_T] || {};
  d[FICHA_T] = Object.assign({}, (fp && fp.pre) || {});
  Object.keys(prevF).forEach(function (k) { if (String(prevF[k] == null ? '' : prevF[k]).trim()) d[FICHA_T][k] = prevF[k]; });
  if (fp && fp.planilla) d._ficha_planilla = 'si';
  if (espera) d._espera = espera; else delete d._espera;
  fichaDePedido_(d, cat);
  c.tramite = FICHA_T;
  c.datos = JSON.stringify(d); delete c._datos;
}

function avisoTurno_(ctx, cat, msgs) {
  const c = ctx.c, d = datos_(c);
  if (esTurno_(c.tramite)) return avisoTurnoEnCurso_(ctx, cat, msgs);
  if (c.tramite || !cat[FICHA_T] || faltantes_(cat, d, '').length) return false;
  const ses = String(c.sesion_ts || '1');
  if (d._aviso_turno === ses) return false;
  const txt = function (x) { return x && typeof x.content === 'string' ? x.content : ''; };
  const u = (msgs || []).filter(function (x) { return x.role === 'user'; }).slice(-4).map(txt).join(' \n ');
  const t = norm_(u);
  const marcado = d._turno_dado_ses === ses; // avisó antes de terminar de identificarse
  const aviso = marcado || (RE_AVISO_TURNO.test(t) && !turnoDeOtro_(t));
  const pide = !marcado && RE_PIDE_TURNO.test(t);
  if (!aviso || pide) return false;
  d._aviso_turno = ses;
  if (!marcado) d._turno_dado = short_(u.replace(/\s+/g, ' '), 200); // lo que dijo del turno (día, hora), para el equipo
  let fp = null;
  try { fp = fichaPendiente_(c, cat); } catch (e) {}
  if (!fp) { c.datos = JSON.stringify(d); delete c._datos; botText_(ctx, txt_('turno_aviso_ok')); return true; }
  c.datos = JSON.stringify(d); delete c._datos;
  prepararFicha_(c, cat, fp, '');
  botText_(ctx, txt_('turno_aviso_ficha'));
  c._ctxExtra = ['- Avisó que ya tiene turno con la Dra. Angel y el sistema ya le dijo que para la consulta la ficha clínica es obligatoria. No lo repitas, no hables de pedir turno ni preguntes si ya se atendió: hacé solo la primera pregunta de la ficha.'];
  return 'ficha';
}

/** Con el pedido de turno en curso (y la ficha ya completa) avisa que YA tiene turno: no se le pide otro. Caso real: al cerrar la receta el bot siguió con
 *  el turno de primera vez que estaba en cola, la paciente contestó "Ya tengo turno" y "El 18 de diciembre", y el bot le repitió la pregunta de la
 *  modalidad. Solo lo que escribió después del último mensaje del bot, y si no pide cambiarlo ni cancelarlo (eso sigue con la IA). */
function avisoTurnoEnCurso_(ctx, cat, msgs) {
  const c = ctx.c, d = datos_(c), t = c.tramite, ses = String(c.sesion_ts || '1');
  if (d._aviso_turno === ses) return false;
  const fx = faltantes_(cat, d, t)[0];
  if (fx && fx.tramite === t && !/turno/i.test(String(fx.f.tramo || ''))) return false; // todavía está en la ficha: eso lo maneja la charla
  const ms = msgs || [];
  let i = ms.length - 1; while (i >= 0 && ms[i].role === 'user') i--;
  const u = ms.slice(i + 1).map(function (x) { return typeof x.content === 'string' ? x.content : ''; }).join(' \n ');
  const n = norm_(u);
  // "Ya tengo turno con la Dra. el 17. Quiero turno para los otros médicos": el pedido es de otros médicos, no de este turno. Antes eso frenaba
  // el aviso y la IA preguntaba "¿qué especialidad necesita?" con las derivaciones ya mandadas (caso real, 7 de diciembre)
  const pide = u.split(/[\n.!?;]+/).some(function (x) { const y = norm_(x); return RE_PIDE_TURNO.test(y) && !/\b(otr[oa]s?|demas|resto|especialistas?)\b/.test(y); });
  if (!RE_AVISO_TURNO.test(n) || pide) return false;
  if (turnoDeOtro_(n)) { logError_(c.wa_id, 'turno_de_otro', t, short_(u, 200)); return false; } // un turno en otro lado: el pedido sigue (la charla lo toma como un día que no puede)
  d._aviso_turno = ses; d._turno_dado = short_(u.replace(/\s+/g, ' '), 200);
  delete d[t];
  c.tramite = '';
  try { c.pendientes = JSON.stringify(pendientesList_(c).filter(function (x) { return !esTurno_(x); })); if (c.pendientes === '[]') c.pendientes = ''; } catch (e) {}
  c.nota = 'turno_ya_tiene';
  c.datos = JSON.stringify(d); delete c._datos;
  logError_(c.wa_id, 'turno_ya_tiene', t, short_(u, 200));
  // Lo que ya pidió y se mandó en esta charla (las derivaciones): se le dice en el mismo mensaje, para que no crea que falta pedirlo
  const hace12 = Date.now() - 12 * 3600000, hechos = (Array.isArray(d._pedidos) ? d._pedidos : []).filter(function (x) { return Number(x.ts) > hace12 && !esTurno_(x.t); })
    .map(function (x) { return etiquetaTramite_(x.t); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  botText_(ctx, txt_('turno_ya_tiene') + (hechos.length ? ' ' + txt_('turno_ya_tiene_otros').replace('{pedidos}', hechos.join(', ')) : ''));
  return true;
}

function systemIA_(c, cat) {
  const fijo = reglas_() + '\n\nCONOCIMIENTO DEL CONSULTORIO:\n' + conocimiento_() + '\n\nTRÁMITES (nombre exacto de cada campo para la herramienta ficha). Acá va solo la lista; las guías y opciones de cada campo están en DETALLE, solo para el trámite activo. Si el paciente pide otro trámite, poné ese trámite en tramite: el sistema te muestra su detalle.\n' + catalogoResumen_(cat);
  const det = 'DETALLE DE LOS TRÁMITES EN CURSO:\n' + catalogoTexto_(cat, tramitesDetalle_(c, cat));
  return [{ type: 'text', text: fijo, cache_control: { type: 'ephemeral' } }, { type: 'text', text: det, cache_control: { type: 'ephemeral' } }, { type: 'text', text: contexto_(c, cat) }];
}

/** "Es mi esposo", "para mi marido", "su esposa" (el bot le habla al cónyuge): la persona atendida está casada. Devuelve Casado, Casada o ''. */
function estadoCivilPorVinculo_(textosPaciente, textosBot) {
  const fin = '(?![a-záéíóúñ])';
  const rePac = new RegExp('\\b(?:para|es|de|mi)\\s+(?:mi\\s+)?(esposo|marido|esposa)' + fin, 'i');
  const reBot = new RegExp('\\bsu\\s+(esposo|marido|esposa)' + fin, 'i');
  const todos = (textosPaciente || []).concat(textosBot || []).join(' ');
  if (/\bex[\s-]?(esposo|esposa|marido|mujer|pareja)|divorci|separad[oa]|viud[oa]/i.test(todos)) return ''; // ex esposo, separados o viudos: el estado civil se pregunta
  let m = null;
  (textosPaciente || []).some(function (t) { return (m = rePac.exec(String(t || ''))); });
  if (!m) (textosBot || []).some(function (t) { return (m = reBot.exec(String(t || ''))); });
  return m ? (/esposa/i.test(m[1]) ? 'Casada' : 'Casado') : '';
}

/** Sexo de la persona atendida cuando se dijo el vínculo. Del paciente: "es para mi tía", "es mi tía". Del bot: "su tía" (le habla al familiar de la persona atendida). Solo si todos los vínculos coinciden. */
function sexoPorVinculo_(textosPaciente, textosBot) {
  const F = 'mam[aá]|madre|t[ií]a|abuela|hija|esposa|mujer|hermana|suegra|sobrina|madrina';
  const M = 'pap[aá]|padre|t[ií]o|abuelo|hijo|esposo|marido|hermano|suegro|sobrino|padrino';
  const fin = '(?![a-záéíóúñ])';
  const rePac = new RegExp('\\b(?:para|es|de)\\s+(?:mi|el|la|su)\\s+(' + F + '|' + M + ')' + fin, 'gi');
  const reBot = new RegExp('\\b(?:de|para|que|sobre|con|por|a)\\s+su\\s+(' + F + '|' + M + ')' + fin, 'gi');
  const fem = new RegExp('^(?:' + F + ')$', 'i');
  const vistos = {};
  const buscar = function (re, textos) {
    (textos || []).forEach(function (t) {
      let m;
      re.lastIndex = 0;
      while ((m = re.exec(String(t || '')))) vistos[fem.test(m[1]) ? 'Femenino' : 'Masculino'] = true;
    });
  };
  buscar(rePac, textosPaciente);
  buscar(reBot, textosBot);
  const k = Object.keys(vistos);
  return k.length === 1 ? k[0] : '';
}

/** Consulta corta a la IA: sexo de la persona atendida, solo si se deduce de lo hablado (vínculo o lo que dijo). Devuelve Femenino, Masculino, Otro o '' si no se sabe. */
function sexoPorIA_(wa, msgs, nombre) {
  const herr = { name: 'sexo', description: 'Sexo de la persona atendida, o desconocido si no se puede saber.', input_schema: { type: 'object', properties: { sexo: { type: 'string', enum: ['Femenino', 'Masculino', 'Otro', 'desconocido'] } }, required: ['sexo'] } };
  let charla = msgs.slice(-14).map(function (m) { return (m.role === 'user' ? 'Paciente o familiar: ' : 'Asistente: ') + (typeof m.content === 'string' ? m.content : ''); }).join('\n');
  // Por el nombre también (Nico, 4 de diciembre: son casi todos adultos mayores y preguntarles el sexo sabiendo que se llama María es ridículo). Solo si es ambiguo se pregunta.
  const sistema = 'Leé la charla de un consultorio médico y decí el sexo de la PERSONA ATENDIDA (a quien se le pide el turno, que puede ser distinta de quien escribe). ' +
    'Respondé Femenino o Masculino si se deduce con claridad: por el vínculo (tía, mamá, esposa, hija: Femenino; tío, papá, esposo, hijo: Masculino), si la propia persona lo dice, ' +
    'o por el NOMBRE de la persona atendida cuando es claramente de mujer o de varón en Argentina (María, Graciela, Norma: Femenino; Juan, Carlos, Osvaldo: Masculino). El nombre puede venir como APELLIDO NOMBRE; ' +
    'en los compuestos manda el primer nombre (María José: Femenino; José María: Masculino). Si el nombre es ambiguo o no sabés si es nombre o apellido (Guadalupe, Trinidad, Cruz, Rosario, Noel, Alex, Ariel), si no hay nombre, ' +
    'o si hay dudas, respondé desconocido. Lo que dice la charla manda sobre el nombre.';
  if (String(nombre || '').trim()) charla = 'Nombre de la persona atendida: ' + String(nombre).trim() + '\n\n' + charla;
  const r = iaLlamar_(wa, iaModelo_(), sistema, [herr], [{ role: 'user', content: charla }], 'sexo');
  const v = r && String(r.sexo || '');
  return v === 'Femenino' || v === 'Masculino' || v === 'Otro' ? v : '';
}

/** Solo agradece, saluda o confirma ("Gracias", "Ok", "Dale, muchas gracias doctora", "Dios la bendiga", "Les agradezco mucho", "A sus órdenes", "👍🙏"): sin preguntas, números ni pedidos.
 *  "Sí, gracias" cuenta solo si el último mensaje del bot no preguntaba nada (sinPregunta); si preguntaba, puede ser que quiere algo más. "No, gracias" sí. */
const CORTESIA_CLAVE = /^(gracias+|grs|grax|ok+|oka|okey|okay|oki|dale|perfecto|perfecta|genial|excelente|barbaro|barbara|joya|listo|lista|entendido|entendida|entendi|entiendo|comprendo|comprendido|comprendida|recibido|recibida|igualmente|saludos|bendiciones|bendiga|amen|chau|chao|adios|besos|abrazo|abrazos|agradezco|agradecemos|agradecida|agradecido|agradecidisima|agradecidisimo|ordenes|acuerdo|vale|claro|anotado|anotada)$/;
const CORTESIA_PAL = ('muchas muchisimas mil muy mucho un una el la lo los las le les a al de del y e que no tenga tengas tengan buen buena buenas buenos bueno buenisimo buenisima bien dia dias tarde tardes noche noches ' +
  'fin semana finde usted ustedes vos todo todos todas tan amable amables atenta atento atentos atentas querida querido doctora doctor dra dr doc adri adriana angel pablo natalia nati chicos chicas equipo senora sra ' +
  'por su sus ayuda atencion paciencia siempre nuevamente dios gran me nos quedo quedamos espero esperamos aguardo aguardamos hasta luego pronto vemos hablamos nada placer carinos beso perfectamente ya mas ' +
  // 1.9.472: lo que se agradece y los saludos de fin de año ("Gracias por el envío", "Y muy felices fiestas": se contestaban con IA y abrieron una receta)
  'envio envios aviso mensaje informacion info respuesta receta recetas tambien igual para con felices feliz fiestas navidad año ano nuevo prospero prospera pascuas familia salud ' +
  // 1.9.479: "Ok hablamos ahí entonces, gracias" y "Lo más pronto posible. Gracias" después de cerrar (casos reales, 14/12: la IA contestó con un mensaje cobrado y el segundo fue por mail a Pablo como "mandó algo más")
  'ahi alli entonces asi posible').split(' ');
const CORTESIA_EMOJI = /^[\s.,!¡👍🙏😊🙂😀😃😁☺❤♥💕💖💗👌👏🤗😘🥰😍💐🌹🌸✨🙌✌🤝🏻🏼🏽🏾🏿\ufe0f\u200d]+$/u;
/** ¿Se deja sin contestar? El último mensaje (o los últimos, juntos) solo agradece o saluda, no hay nada a medias y:
 *  el trámite ya se cerró, o el último mensaje del bot (o del equipo) no preguntaba nada (contestó una consulta suelta o ya se despidió).
 *  Así el paciente cierra la charla y el bot no agrega un "De nada, cualquier cosa escríbame" detrás de cada "ok". */
function cortesiaSinRespuesta_(c, msgs) {
  const u = (msgs || [])[(msgs || []).length - 1];
  if (!u || u.role !== 'user' || typeof u.content !== 'string' || /^no$/i.test(prop_('CORTESIA_SIN_RESPUESTA'))) return false;
  if (c.tramite) return false;
  // Con solicitudes pendientes también se reacciona, pero solo si el bot no preguntaba nada: el "De acuerdo" de un familiar después de
  // "Pablo le asigna el turno" se contestaba con texto (cobrado) porque quedaba una receta en la cola. Si el bot ofreció seguir, "ok" es un sí.
  const pend = pendientesList_(c).length > 0;
  const aB = (msgs || []).filter(function (x) { return x.role === 'assistant' && typeof x.content === 'string'; }).pop();
  const sinPregunta = !!aB && String(aB.content).indexOf('?') < 0 && !RE_CON_BOTONES.test(String(aB.content));
  if (!soloCortesia_(u.content, sinPregunta)) return false;
  if (!pend && /^cerrado:/.test(String(c.nota || ''))) return true;
  return sinPregunta && !/^(charla_nueva|consentimiento_pedido)$/.test(String(c.nota || ''));
}
/** El "gracias" u "ok" final no se contesta con texto, pero se reacciona con un emoji (REACCION_CORTESIA, 👍 por defecto; no = nada):
 *  el paciente ve que se leyó y la reacción no se cobra como un mensaje. */
function reaccionCortesia_(c) {
  if (EX_SIN_ESCRIBIR || !c || !c.ultimo_in_id) return;
  const e = String(prop_('REACCION_CORTESIA') || '👍').trim();
  if (!e || /^no$/i.test(e)) return;
  try { reaccionar_(c.wa_id, c.ultimo_in_id, e.slice(0, 8)); } catch (er) { console.error('reacción: ' + er); }
}
/** Pide un dato sin signo de pregunta ("Si puede indíqueme en qué horario...", "Dígame qué días puede"). */
const PIDE_DATO_RE = /\b(ind[ií]queme|d[ií]game|cu[eé]nteme|av[ií]seme|escr[ií]bame|conf[ií]rmeme|me (dice|indica|cuenta|confirma|avisa|escribe|pasa)\b|necesito (saber|que me)|falta(r[ií]a)? saber)/i;
/** Una respuesta con una sola pregunta: lo de antes de la primera pregunta y esa pregunta. Lo que venía después (otra pregunta empalmada) se saca.
 *  Con yaPoco, también "vamos de a poco" / "por partes" (ya se dijo en la charla). Respeta los "||" (cada parte va en su mensaje). */
function sinEmpalme_(txt, yaPoco) {
  const partes = String(txt || '').split(/\s*\|\|\s*/), out = [];
  let hay = false;
  partes.forEach(function (pt) {
    if (hay) return;
    const fr = pt.split(/(?<=[.?!])\s+/).filter(function (x) { return x.trim() && !(yaPoco && /de a poco|por partes/i.test(x)); }), keep = [];
    for (let i = 0; i < fr.length && !hay; i++) { keep.push(fr[i]); if (/\?\s*$/.test(fr[i])) hay = true; }
    if (keep.length) out.push(keep.join(' '));
  });
  return out.join(' || ').trim();
}
function soloCortesia_(t, sinPregunta) {
  const s = String(t || '').trim();
  if (!s || s.length > 120 || /[?¿\d]/.test(s)) return false;
  const pal = norm_(s).split(' ').filter(Boolean);
  if (!pal.length) return CORTESIA_EMOJI.test(s);
  const vale = function (p) { return CORTESIA_CLAVE.test(p) || CORTESIA_PAL.indexOf(p) >= 0 || (sinPregunta && p === 'si'); };
  return pal.length <= 14 && pal.some(function (p) { return CORTESIA_CLAVE.test(p); }) && pal.every(vale);
}

/** "Ya te dije", "ya lo puse", "ya le contesté": la persona dice que el dato que se le pide ya lo dio. */
function yaDijo_(t) {
  return /\bya\s+(?:se\s+)?(?:te|le|lo|la|les|los)?\s*(?:lo\s+|la\s+)?(?:dije|dij[eé]|contest[eé]|respond[ií]|puse|escrib[ií]|mand[eé]|aclar[eé]|expliqu[eé]|cont[eé])(?![a-záéíóúñ])|\bte\s+lo\s+dije\b|\bya\s+est[aá]\s+dicho\b|\bya\s+lo\s+sab[eé]s\b/i.test(String(t || ''));
}

/** Busca en toda la charla con este número (también la de días anteriores) si la persona ya dio un dato. Devuelve el valor o ''. */
function recuperarDicho_(wa, f) {
  const msgs = iaHistorial_(wa, 0, 80);
  if (!msgs.length) return '';
  const charla = msgs.map(function (m) { return (m.role === 'user' ? 'Paciente o familiar: ' : 'Asistente: ') + (typeof m.content === 'string' ? m.content : ''); }).join('\n');
  const herr = { name: 'dato', description: 'Si en la charla ya se contestó el dato pedido, y qué se contestó.', input_schema: { type: 'object', properties: { encontrado: { type: 'boolean' }, valor: { type: 'string' } }, required: ['encontrado'] } };
  const ops = String(f.opciones || '').split('|').map(function (o) { return o.trim(); }).filter(Boolean);
  const sistema = 'Leé la charla de WhatsApp de un consultorio médico (puede incluir charlas de días anteriores). Buscá si la persona ya contestó este dato: ' + f.campo + (f.guia ? ' (' + f.guia.slice(0, 300) + ')' : '') + '. ' +
    (ops.length ? 'Si lo contestó, devolvé en valor una de estas opciones, escrita igual: ' + ops.join(', ') + '. ' : '') +
    'Poné encontrado=true solo si lo dijo claramente en algún mensaje. No lo deduzcas ni lo adivines' + (f.campo === 'sexo' ? ', y no lo saques del nombre' : '') + '. Si no está, encontrado=false.';
  const r = iaLlamar_(wa, iaModelo_(), sistema, [herr], [{ role: 'user', content: charla }], 'ya dijo');
  return r && r.encontrado && String(r.valor || '').trim() ? String(r.valor).trim() : '';
}

/** Un turno de conversación: llama a la IA, guarda los datos, cambia de trámite si hace falta, cierra o deriva. */
function pasoIA_(ctx) {
  ctx._enPaso = true; // cerrarTramite_ sigue solo con el próximo pedido únicamente desde la charla del bot
  try { TEST_CHAT = testActivo_(ctx.c); } catch (e) { TEST_CHAT = false; } // también cuando la IA corre después (cola, espera)
  const c = ctx.c;
  const cat = fichaSinObservaciones_(c, catalogo_());
  const reglas = reglas_(), conoc = conocimiento_();
  const turnos = Number(c.ia_turnos) || 0;
  // 1.9.492: con la ficha en curso el tope de turnos es más alto (una ficha con respuestas cortas pasa los 60 turnos y cortaba a mitad de la ficha).
  const maxTurnos = IA_MAX_TURNOS + (c.tramite === FICHA_T ? IA_MAX_TURNOS_FICHA_EXTRA : 0);
  if (!iaActiva_() || iaLimiteDia_(c.wa_id) || (turnos >= maxTurnos && !sinLimite_(c.wa_id)) || !reglas || !conoc || !cat[ID_TRAMITE]) {
    const motivo = !prop_('ANTHROPIC_KEY') ? 'falta ANTHROPIC_KEY' : !reglas || !conoc || !cat[ID_TRAMITE] ? 'faltan las hojas Reglas, Conocimiento o Tramites' : turnos >= maxTurnos ? 'máximo de turnos de IA' : !iaActiva_() ? 'IA apagada (límite de gasto general)' : 'límite diario de este número (LIMITE_IA_DIA / LIMITE_USD_CLIENTE_DIA; los del equipo van en SIN_LIMITE)';
    if (!reglas || !conoc || !cat[ID_TRAMITE]) alerta_('sin_config', 'La IA está apagada: falta configuración', motivo, 21600);
    // Es una falla técnica (topes, IA apagada, configuración), no algo del trámite: el aviso va a Soporte (MAIL_SOPORTE o NOTIFY_EMAIL), no a Natalia o Pablo
    // 1.9.492: a mitad de un pedido, "Pablo le responde de lunes a viernes..." no explicaba nada y el paciente seguía contestando ("¿Terminamos?" sin respuesta).
    // Con un pedido en curso se le dice que lo contestado queda guardado y que el equipo sigue.
    derivar_(ctx, motivo, c.tramite ? txt_('ia_tope_tramite') : txt_('ia_falla'), 'Soporte');
    return;
  }
  const msgs = iaHistorial_(c.wa_id, Number(c.sesion_ts) || 0);
  if (!msgs.length) return;
  if (c._sigueAuto) msgs.push({ role: 'user', content: '[El sistema: la solicitud anterior ya se mandó y el paciente ya lo sabe. Seguí ahora con ' + (PEDIDO_CORTO[c._sigueAuto] || etiquetaPedido_(c._sigueAuto)) + ', que también había pedido: hacé solo la primera pregunta, sin saludar, sin agradecer y sin repetir lo anterior.]' });
  else if (msgs[msgs.length - 1].role !== 'user') {
    // Después de leer la credencial, el sistema ya mandó el número: el último mensaje es nuestro y hay que seguir igual
    if (!CacheService.getScriptCache().get('afilfoto_' + c.wa_id)) return;
    msgs.push({ role: 'user', content: '[El sistema ya le mostró el número de afiliado leído de la foto. Seguí con la próxima pregunta.]' });
  }
  // Trámite ya cerrado y solo agradece o saluda ("Gracias", "Ok 👍", "Muchas gracias doctora"): no se contesta. La respuesta no agrega nada
  // y cada mensaje se cobra. CORTESIA_SIN_RESPUESTA=no vuelve a contestarlos.
  try { if (cortesiaSinRespuesta_(c, msgs)) { reaccionCortesia_(c); return; } } catch (e) { console.error('cortesía: ' + e); }
  c._ctxExtra = [];
  try { c._ctxExtra.push.apply(c._ctxExtra, ctxCharla_(c, cat, msgs)); } catch (e) { console.error('ctxCharla: ' + e); }
  try { // "Más tarde" al botón de seguir con la ficha: queda en pausa, sin insistir
    const uM = msgs[msgs.length - 1], aM = msgs.filter(function (x) { return x.role === 'assistant' && typeof x.content === 'string'; }).pop();
    if (aM && /seguir con la ficha/i.test(aM.content) && typeof uM.content === 'string' && /^\s*(m[aá]s tarde|despu[eé]s|ahora no|otro d[ií]a)\s*[.!]?\s*$/i.test(uM.content)) { botText_(ctx, txt_('pausa_ficha')); return; }
  } catch (e) {}
  try { // "Completo la ficha en otro momento y mándenme las órdenes" (1.9.488): la ficha es requisito, se dice en un mensaje y sin IA
    const uPo = msgs[msgs.length - 1], dPo = datos_(c);
    if (c.estado === 'bot' && uPo && typeof uPo.content === 'string' && fichaPostergaPide_(uPo.content)) {
      const tPo = fichaRequisitoTxt_(c, cat, dPo);
      if (tPo) { logError_(c.wa_id, 'ficha_postergada', String(dPo._espera || ''), short_(uPo.content, 200)); botText_(ctx, tPo); return; }
    }
  } catch (e) { console.error('ficha postergada: ' + e); }
  // Confundida o molesta con el bot, con un pedido en curso (con la lista de la receta empezada, va a Natalia con lo que haya). Va antes que el ofrecimiento de frustracionOfrecer_: pasa a una persona en un solo mensaje.
  try {
    const uFr = msgs[msgs.length - 1], tFr = uFr && typeof uFr.content === 'string' ? uFr.content : '';
    const stFr = c.tramite === 'receta' ? rcEstado_(c) : null, confusa = !!tFr && frustracionModo_() !== 'no' && c.estado === 'bot' && !!(c.tramite || stFr) && confusaPedido_(c, tFr);
    if (confusa && stFr) { rcFrustrada_(ctx, stFr, tFr); return; }
    if (confusa && c.tramite) {
      const dFr = destinoActual_(c), quien = dFr === 'Soporte' || dFr === 'Adriana' ? 'el equipo' : dFr;
      logError_(c.wa_id, 'frustracion_derivada', c.tramite, short_(tFr, 200));
      try { etiquetaBot_(c.wa_id, 'Revisar: paciente confundida'); } catch (e) {}
      derivar_(ctx, 'paciente confundida o molesta: "' + short_(tFr, 150) + '"', [MAQUINA_RE.test(tFr) ? txt_('soy_asistente') : '', txt_('frustrada_deriva').replace('{QUIEN}', quien)].filter(String).join(' '), dFr);
      return;
    }
    if (tFr && MAQUINA_RE.test(tFr)) c._ctxExtra.push('- Preguntó si habla con una máquina o con una persona: contestale la verdad en una frase (es el asistente automático del consultorio y el equipo lee todo lo que manda) y seguí.');
  } catch (e) { console.error('frustración: ' + e); }
  try { if (frustracionOfrecer_(ctx, msgs)) return; } catch (e) { console.error('frustración: ' + e); }
  try { turnoDicho_(c, msgs); } catch (e) { console.error('turno dicho: ' + e); }
  try { if (afiliadoEscrito_(ctx, c, msgs)) return; } catch (e) { console.error('afiliado escrito: ' + e); }
  try { const dt = detalleTardio_(msgs); if (dt) c._ctxExtra.push(dt); } catch (e) { console.error('detalle tardío: ' + e); }
  try { const bg = bloqueGlobal_(c, cat, msgs); c._bloqueFijo = bg; if (bg.length) c._ctxExtra.push('- Su última respuesta ya quedó anotada para todo el bloque (' + bg.join(', ') + '). No preguntes ninguno de esos datos: seguí con la próxima pregunta de la ficha.'); } catch (e) { console.error('bloque global: ' + e); }
  try { afiliadoPorDni_(c, msgs); } catch (e) { console.error('afiliado por dni: ' + e); }
  try { // avisó que tiene turno pero todavía se está identificando: que no le ofrezca un turno
    const dT = datos_(c);
    if (dT._turno_dado_ses === String(c.sesion_ts || '1') && dT._aviso_turno !== String(c.sesion_ts || '1') && faltantes_(cat, dT, '').length) c._ctxExtra.push('- Avisó que YA tiene turno con la Dra. Angel (no lo está pidiendo). Agradecé el aviso en pocas palabras y seguí con la identificación. No le digas que Pablo le va a asignar un turno, no le expliques el camino de un turno ni preguntes si ya se atendió.');
  } catch (e) {}
  // Avisa que ya tiene turno (no lo pide): sin ficha completa, la ficha es obligatoria y arranca; con la ficha, se agradece el aviso
  try { const at = avisoTurno_(ctx, cat, msgs); if (at === true) return; } catch (e) { console.error('aviso turno: ' + e); logError_(c.wa_id, 'aviso_turno', '', String(e)); }
  // Modo test, recetas por chat: con la lista empezada, cada mensaje lo maneja el código. Si no es para la lista (una pregunta, otra cosa), contesta la IA y después se repite la pregunta pendiente
  c._rcRepreguntar = false;
  try {
    if (c.tramite === 'receta' && rcEstado_(c) && rcFueraDePaso_(c)) { const dF = datos_(c); rcRevivida_(c, dF); } // 1.9.514
    if (c.tramite === 'receta' && rcEstado_(c)) { // con la lista empezada, cada mensaje lo maneja el código
      const uR = msgs[msgs.length - 1];
      try { const dS = datos_(c); if (sintomasPedido_(c, dS, msgs)) { c.datos = JSON.stringify(dS); delete c._datos; ctx._previo = (ctx._previo ? ctx._previo + '\n\n' : '') + txt_('sintoma_anotado'); } } catch (e) { console.error('sintomas receta: ' + e); } // 1.9.514
      if (recetaChatPaso_(ctx, typeof uR.content === 'string' ? uR.content : '', '')) return;
      { const stP = rcEstado_(c); if (stP && stP.paso === 'juntar' && !(stP.adjs || []).length && rcPrimeraVez_(c, stP)) c._ctxExtra.push('- Es la primera receta por este chat y todavía no mandó ningún remedio: sin los nombres o las fotos de las cajas no se puede pedir nada. No digas que no hacen falta, ni que Natalia le escribe o le prepara las recetas: la solicitud todavía no existe.'); }
      c._ctxExtra.push('- Se está armando la lista de recetas y eso lo maneja el sistema. Contestá en una o dos oraciones lo que dijo o preguntó, sin cerrar el pedido (listo=false), sin mandar el link del formulario y sin preguntar por los remedios: el sistema repite después la pregunta que quedó pendiente.');
      c._rcRepreguntar = true;
    }
  } catch (e) { console.error('receta chat: ' + e); logError_(c.wa_id, 'receta_chat', '', String(e)); }
  // Ficha clínica: antes de que la IA pregunte, se lee la fila de la hoja Fichas (lo que ya está no se pregunta). Si ya no falta nada obligatorio, se cierra sin preguntar más.
  try {
    if (c.tramite === FICHA_T && cat[FICHA_T]) {
      const dP = datos_(c), idP = dP[ID_TRAMITE] || {};
      fichaSync_(c, cat, dP, idP);
      c.datos = JSON.stringify(dP); delete c._datos;
      const ultP = String((msgs[msgs.length - 1] || {}).content || '');
      const pideOtra = Object.keys(CAMBIO_PALABRAS).some(function (x) { return x !== dP._espera && cat[x] && CAMBIO_PALABRAS[x].test(ultP); }) || /\?/.test(ultP); // si pide otra cosa o pregunta algo, contesta la IA
      if (!pideOtra && !faltantes_(cat, datos_(c), FICHA_T).length) { cerrarFicha_(ctx, ''); return; }
    }
  } catch (e) { console.error('ficha previa: ' + e); }
  let fAntes = null; const trIni = String(c.tramite || ''); // trIni (1.9.509): el trámite con el que empezó el turno
  try { if (c.tramite && cat[c.tramite]) fAntes = faltantes_(cat, datos_(c), c.tramite)[0] || null; } catch (e) {}
  // Sexo: antes de que la IA de la conversación lo pregunte, se intenta cargar solo. Primero por el vínculo dicho ("es para mi tía"); si no alcanza,
  // una consulta corta a la IA. Solo si de verdad no se puede saber, queda en los datos a pedir y se pregunta.
  try {
    const dS = datos_(c);
    const tieneSexo = c.tramite && cat[c.tramite] && cat[c.tramite].campos.some(function (f) { return f.campo === 'sexo'; });
    if (tieneSexo && !String((dS[c.tramite] || {}).sexo || '').trim()) {
      const txt = function (rol) { return msgs.filter(function (x) { return x.role === rol; }).map(function (x) { return typeof x.content === 'string' ? x.content : ''; }); };
      const qeS = String((dS[ID_TRAMITE] || {}).quien_escribe || '');
      let sx = qeS && !/^paciente/i.test(qeS) ? sexoPorVinculo_(txt('user'), txt('assistant')) : '';
      const primero = faltantes_(cat, dS, c.tramite)[0];
      if (!sx && primero && primero.f.campo === 'sexo') sx = sexoPorIA_(c.wa_id, msgs, String((dS[ID_TRAMITE] || {}).nombre_apellido || ''));
      if (sx) { mergeDatos_(cat, dS, c.tramite, { sexo: sx }); c.datos = JSON.stringify(dS); delete c._datos; }
    }
  } catch (e) { console.error('sexo: ' + e); }
  // Bastón o andador: si hace actividad física (moderada o intensa, gimnasio, pilates, caminatas), no usa (Nico, 4 de diciembre: preguntárselo no tiene sentido). Queda "No (hace actividad física)".
  try {
    const dB = datos_(c), tB = c.tramite;
    if (tB && cat[tB] && cat[tB].campos.some(function (f) { return f.campo === 'baston_andador'; }) && !String((dB[tB] || {}).baston_andador || '').trim() && haceActividad_((dB[tB] || {}).actividad_fisica)) {
      mergeDatos_(cat, dB, tB, { baston_andador: 'No (hace actividad física)' }); c.datos = JSON.stringify(dB); delete c._datos;
    }
  } catch (e) { console.error('andador: ' + e); }
  // Estado civil: si quien escribe es la esposa o el marido de la persona atendida, ya se sabe que está casada o casado (no se pregunta).
  try {
    const dC = datos_(c), tC = c.tramite;
    const tieneEC = tC && cat[tC] && cat[tC].campos.some(function (f) { return f.campo === 'estado_civil'; });
    const qeC = String((dC[ID_TRAMITE] || {}).quien_escribe || '');
    if (tieneEC && qeC && !/^paciente/i.test(qeC) && !String((dC[tC] || {}).estado_civil || '').trim()) {
      const txC = function (rol) { return msgs.filter(function (x) { return x.role === rol; }).map(function (x) { return typeof x.content === 'string' ? x.content : ''; }); };
      const ec = estadoCivilPorVinculo_(txC('user').concat([qeC]), txC('assistant'));
      if (ec) { mergeDatos_(cat, dC, tC, { estado_civil: ec }); c.datos = JSON.stringify(dC); delete c._datos; }
    }
  } catch (e) { console.error('estado civil: ' + e); }
  // "Ya te dije": el dato que se le estaba pidiendo puede haber quedado en una charla de otro día (la IA solo ve la de hoy) o haberse perdido.
  // Se busca en toda la charla con este número; si aparece se carga y se sigue, si no se le vuelve a hacer la MISMA pregunta sin excusas.
  // El dato es el que se le estaba preguntando (botones recordados, o el primero que faltaba ANTES del chequeo del sexo): antes el chequeo cargaba el sexo,
  // el bot creía que el "ya te dije" era por el dato siguiente y decía "no me quedó registrado" saltando a otra pregunta.
  try {
    const ultU = msgs.filter(function (x) { return x.role === 'user'; }).pop();
    const tU = ultU && typeof ultU.content === 'string' ? ultU.content : '';
    c._yaPre = 0;
    if (c.tramite && cat[c.tramite] && yaDijo_(tU)) {
      const dY = datos_(c);
      let g = null;
      try { g = JSON.parse(CacheService.getScriptCache().get('opc_' + c.wa_id) || 'null'); } catch (x) {}
      const fCache = g && g.campo ? campoCat_(cat, c, g.campo) : null;
      const fY = fCache ? { tramite: cat[ID_TRAMITE].campos.indexOf(fCache) >= 0 ? ID_TRAMITE : c.tramite, f: fCache } : fAntes;
      if (fY) {
        const yaEsta = String((dY[fY.tramite] || {})[fY.f.campo] || '').trim();
        const vY = yaEsta || recuperarDicho_(c.wa_id, fY.f);
        if (vY) {
          if (!yaEsta) { const o = {}; o[fY.f.campo] = vY; mergeDatos_(cat, dY, fY.tramite, o); c.datos = JSON.stringify(dY); delete c._datos; }
          // 1.9.473 (Nico): el preámbulo dice lo que pasó ("releí la charla") y va en el MISMO mensaje que la pregunta siguiente (antes eran dos, con ||)
          const vC = short_(String(vY), 80);
          ctx._previo = /^(si|no)$/i.test(vC) ? txt_('ya_dijo_releido') : txt_('ya_dijo_releido_valor').replace('{VALOR}', vC); c._yaPre = 1;
          c._ctxExtra.push('- La persona dice que ya contestó ' + fY.f.campo + ' y tiene razón: ya está cargado (' + vY + '). El sistema ya le avisa que releíste la charla: no te disculpes, no digas "tiene razón" ni que ya lo tenías. Escribí directo la próxima pregunta pendiente. No le pidas que lo repita y no repitas avisos que ya le diste.');
        } else {
          ctx._previo = txt_('ya_dijo_no_encontrado'); c._yaPre = 1;
          c._ctxExtra.push('- La persona dice que ya contestó ' + fY.f.campo + ', pero no está en la charla. El sistema ya le avisa que releíste la charla y no lo encontrás: no te disculpes de nuevo. Volvé a hacerle la MISMA pregunta de ' + fY.f.campo + ' (pregunta_campo=' + fY.f.campo + ' si tiene opciones), no pases a otra. No digas que el sistema se trabó, falló o tuvo un error, y no repitas avisos que ya le diste.');
        }
      }
    }
  } catch (e) { console.error('ya dijo: ' + e); }
  // Después de cerrar una derivación se ofrece pedir estudios: un "sí" es el trámite estudios
  try {
    const ultA2 = msgs.filter(function (x) { return x.role === 'assistant'; }).pop();
    if (ultA2 && /orden de estudios\?/i.test(String(ultA2.content || '')) && !c.tramite) c._ctxExtra.push('- Le acabás de preguntar si necesita también una orden de estudios, después de pedir la derivación. Si dice que sí, poné tramite=estudios y pedí el primer dato (qué estudio), sin volver a pedir los datos que ya tenés. Si dice que no, despedite en una frase.');
  } catch (e) {}
  // Zanahoria: mientras junta datos de un trámite, cada 3 mensajes del bot se recuerda para qué son (Pablo le da el turno, Natalia gestiona la orden...). Entre medio, no se repite.
  try { const z = zanahoria_(c, cat, msgs); if (z) c._ctxExtra.push(z); } catch (e) { console.error('zanahoria: ' + e); }
  // Si ya se sabe si se atendió con la Dra. (dato guardado), primera_consulta de la receta se completa sola: si no, la regla RECETAS ("primero preguntar primera_consulta") le ganaba al aviso del contexto y lo volvía a preguntar
  try {
    const dPc = datos_(c), atPc = String((dPc[ID_TRAMITE] || {}).atendido_dra || '');
    if (cat.receta && /^(si|no)/.test(atPc) && !String((dPc.receta || {}).primera_consulta || '').trim()) {
      dPc.receta = dPc.receta || {}; dPc.receta.primera_consulta = /^si/.test(atPc) ? 'Si' : 'No';
      c.datos = JSON.stringify(dPc); delete c._datos;
    }
  } catch (e) { console.error('primera_consulta: ' + e); }
  try { if (c.tramite === 'primera_vez' && cat.control && turnoCorrecto_(c, 'primera_vez') === 'control') pasarAControl_(c, cat); } catch (e) { console.error('a control: ' + e); }
  let system = systemIA_(c, cat);
  const tools = [toolFicha_(cat)];
  const tIni = Date.now(), TOPE_TURNO_MS = 45000; // con el candado tomado: si ya pasó este tiempo no se prueban más modelos
  const tramIni_ = String(c.tramite || ''); // el trámite antes de este turno: el aviso de la ficha va solo cuando recién empieza la primera vez
  let datos0Turno_ = {}; try { datos0Turno_ = JSON.parse(JSON.stringify((datos_(c)[c.tramite]) || {})); } catch (e) {}
  const modTurno = iaModeloTurno_(c, cat, msgs);
  const rolTurno = modTurno === iaModelo_() ? 'conversación' : (c._rolModelo || 'cambio de tema');
  if (/^si/i.test(prop_('HAIKU_GUIA')) && /haiku/.test(modeloPara_(rolTurno, modTurno).id)) system = sysMas_(system, guiaHaiku_()); // la guía corta para Haiku (la prueba el examen de 10 vueltas como "haikug")
  let r = iaLlamar_(c.wa_id, modTurno, system, tools, msgs, rolTurno);
  iaRespaldos_().forEach(function (m) { if (!r && Date.now() - tIni < TOPE_TURNO_MS) r = iaLlamar_(c.wa_id, m, system, tools, msgs, 'respaldo ' + m.id.split('-')[1]); }); // Haiku, después Sonnet, después Opus
  const mayor = iaCambioModelo_(); // Haiku avisó (escalar) que este turno es un cambio de tema o es dudoso: lo rehace el modelo mayor
  // Solo se rehace con el modelo mayor si de verdad cambió algo: otro trámite distinto del que ya estaba en curso, u otra persona. Varios mensajes seguidos o una duda de Haiku no alcanzan (escalaba por nada y cada escalada cuesta 20 veces más)
  const escalaVale = r && r.escalar && (r.nuevo_paciente || (c.tramite && String(r.tramite || '').trim() && String(r.tramite).trim() !== c.tramite));
  if (r && r.escalar && !escalaVale) console.log('escalar ignorado en ' + c.wa_id + ': sin cambio de trámite ni de persona');
  if (escalaVale && mayor && modTurno.id === iaModelo_().id && Date.now() - tIni < TOPE_TURNO_MS) { const r2 = iaLlamar_(c.wa_id, mayor, system, tools, msgs, 'escalado'); if (r2) r = r2; }
  if (!r) { derivar_(ctx, 'la IA no respondió', txt_('ia_falla')); return; }
  // El paciente siguió escribiendo mientras la IA pensaba (la IA o Meta lentas): esta respuesta no tiene en cuenta lo nuevo. No se manda ni se anota nada de este turno:
  // el del mensaje nuevo, que espera este candado, contesta todo junto con el historial completo. Cuesta una llamada de IA, no un mensaje de más ni una respuesta vieja.
  if (turnoViejo_(ctx)) { logError_(c.wa_id, 'turno', 'rehecho', 'Siguió escribiendo mientras la IA respondía: contesta el turno siguiente, con todo junto.'); return; }
  // Derivar y preguntar se contradicen: si la IA marca derivar y su mensaje pregunta algo, quiere seguir la charla. Antes el chat pasaba a humano con la pregunta
  // y el bot no contestaba más (caso real, 14/12: "No, espero hablar con la doctora" en la ficha del turno; derivó con "Le aviso a la Dra. ... Mientras tanto, ¿toma alguna
  // otra medicación?" y la paciente contestó tres veces sin respuesta). Ahora el aviso le llega igual al equipo por mail y el bot sigue. Soporte (fallas técnicas) no entra.
  try {
    // 1.9.510: la segunda vez en la charla que la IA quiere pasarlo a la Dra. (insiste con lo mismo para ella), se deriva entero: el chat pasa al equipo,
    // con la etiqueta "Revisar Dra." y un mensaje sin pregunta (Nico, 16/12). La primera vez sigue como antes: mail a la Dra. y el bot sigue.
    if (r.derivar && r.derivar_a === 'Adriana' && /\?/.test(String(r.respuesta || ''))) {
      const dDra = datos_(c), sesDra = String(c.sesion_ts || '1');
      if (dDra._draPide === sesDra) { r.respuesta = txt_('consulta_dra'); logError_(c.wa_id, 'consulta_dra', 'segunda vez: se deriva', short_(String(r.motivo || ''), 200)); }
      else { dDra._draPide = sesDra; c.datos = JSON.stringify(dDra); delete c._datos; }
    }
    if (r.derivar && r.derivar_a !== 'Soporte' && /\?/.test(String(r.respuesta || ''))) {
      const destP = ['Pablo', 'Natalia', 'Adriana'].indexOf(r.derivar_a) >= 0 ? r.derivar_a : destinoActual_(c);
      notify_(ctx, 'Pide hablar con alguien del equipo (' + destP + ')', destP, 'Motivo: ' + (r.motivo || 'la IA lo quería derivar') + '. El bot sigue con la charla: no se pasó el chat al equipo.');
      logError_(c.wa_id, 'derivar_con_pregunta', destP, short_(String(r.motivo || '') + ' | ' + String(r.respuesta || ''), 200));
      r.derivar = false;
    }
  } catch (e) { console.error('derivar con pregunta: ' + e); }
  // Aviso de urgencia fuera de lugar (Nico, 4 de diciembre): una paciente contestó "Universitario" y salió el aviso por una caída que había contado mucho antes, con
  // "Lamento que se haya caído". Y al contestar la pregunta de caídas de la ficha ("me caí dos veces, en septiembre y el mes pasado") salió otra vez. Lo que contesta a una
  // pregunta de la ficha es historia, no urgencia (salvo los síntomas de alarma de URGENCIA_RE, que tienen su propio aviso), y si lo que escribió ahora no nombra ningún síntoma, tampoco.
  try {
    if (r.aviso_urgencia) {
      const uU0 = msgs.filter(function (x) { return x.role === 'user'; }).pop(), tU0 = uU0 && typeof uU0.content === 'string' ? uU0.content : '';
      const cF0 = cat[FICHA_T] || (cat.primera_vez ? { campos: cat.primera_vez.campos.filter(function (f) { return !/turno/i.test(f.tramo); }) } : null);
      const deFicha = !!(fAntes && cF0 && cF0.campos.some(function (f) { return f.campo === fAntes.f.campo; }));
      const sinSintoma = !SINTOMA_RE.test(tU0);
      if ((deFicha && !URGENCIA_RE.test(tU0)) || sinSintoma) {
        r.aviso_urgencia = false;
        logError_(c.wa_id, 'urgencia_ignorada', deFicha ? 'respuesta de la ficha (' + fAntes.f.campo + ')' : 'sin síntomas en lo que escribió', short_(tU0, 150));
        const pr0 = String(r.respuesta || '').split('||'), sinE = pr0[0].replace(/^\s*(lamento|siento|lo siento|qu[eé] pena|cu[aá]nto lo siento)[^.!?]*[.!]\s*/i, '');
        if (sinE.trim() && sinE !== pr0[0]) { pr0[0] = sinE; r.respuesta = pr0.join('||'); } // sin el "Lamento que se haya caído" de algo viejo
      }
    }
  } catch (e) { console.error('urgencia: ' + e); }
  try { if (String(r.tramite || '') === 'primera_vez' && cat.control && turnoCorrecto_(c, 'primera_vez') === 'control') r.tramite = 'control'; } catch (e) {}
  // Turno sin saber si ya se atendió con la Dra. por PAMI: la IA a veces elegía primera_vez o control por su cuenta (y salía "Encontré su ficha" y la pregunta del motivo, sin el camino ni la pregunta clave). Se rehace una vez.
  try {
    const nTt = String(r.tramite || '').trim(), idTt = datos_(c)[ID_TRAMITE] || {};
    const txtT = function (rol) { return msgs.filter(function (x) { return x.role === rol; }).map(function (x) { return typeof x.content === 'string' ? x.content : ''; }).join('\n'); };
    const qTt = turnoSinSaber_(r, c.tramite, idTt, txtT('assistant'), txtT('user'));
    if (qTt === 'vaciar') { logError_(c.wa_id, 'turno_sin_saber', nTt, short_(String(r.respuesta || ''), 200)); r.tramite = ''; } // ya se lo preguntó (antes o en esta respuesta): sin otra llamada
    if (qTt === 'rehacer') {
      const rTt = iaLlamar_(c.wa_id, modTurno, sysMas_(system, 'IMPORTANTE: todavía no se sabe si ya se atendió con la Dra. Angel por PAMI. No pongas tramite primera_vez ni control (dejalo vacío) y no preguntes el motivo todavía: mandá el mensaje del turno de CAMINO A LA SOLUCIÓN y después, separado con ||, la pregunta de si ya se atendió con la Dra. Angel por PAMI o sería su primera consulta (si escribe otra persona, preguntalo por la persona atendida).'), tools, msgs, 'turno sin saber');
      if (rTt && String(rTt.respuesta || '').trim()) { rTt.datos = Object.assign({}, r.datos || {}, rTt.datos || {}); rTt.tramite = ''; r = rTt; }
      else r.tramite = '';
    }
  } catch (e) { console.error('turno sin saber: ' + e); }
  // Pidió la receta junto con otras cosas (orden, pañales, derivación): la receta va al final. Se rehace una vez empezando por lo otro,
  // así a Natalia le van llegando las otras solicitudes y, si la receta se traba, es lo último.
  try {
    const dRa = datos_(c), otro = otroAntesDeReceta_(c, dRa, cat, r);
    if (otro && !r.derivar && !r.aviso_urgencia && Date.now() - tIni < TOPE_TURNO_MS) {
      const dO = JSON.parse(JSON.stringify(dRa));
      mergeDatos_(cat, dO, 'receta', r.datos || {}); // lo que ya dijo de la receta queda guardado para después
      const cO = Object.assign({}, c, { tramite: otro, datos: JSON.stringify(dO) });
      delete cO._datos;
      const rO = iaLlamar_(c.wa_id, modTurno, sysMas_(systemIA_(cO, cat), 'IMPORTANTE: pidió varias cosas juntas. La receta va SIEMPRE al final, porque es lo más largo. Empezá por ' + otro + ' (' + etiquetaTramite_(otro) + '): poné tramite=' + otro + ', decile en una frase corta que primero vemos ' + etiquetaPedido_(otro) + ' y que la receta queda para el final, y hacé la primera pregunta pendiente según su DETALLE. No preguntes nada de la receta todavía.'), tools, msgs, 'receta al final');
      if (rO && String(rO.respuesta || '').trim()) {
        rO.datos = Object.assign({}, r.datos || {}, rO.datos || {});
        rO.tramite = otro;
        rO.pedidos = recetaAlFinal_((Array.isArray(rO.pedidos) && rO.pedidos.length ? rO.pedidos : r.pedidos || []).concat(['receta']).filter(function (x, i, a) { return a.indexOf(x) === i; }));
        r = rO;
        logError_(c.wa_id, 'receta_al_final', otro, String(rO.respuesta || '').slice(0, 200));
      }
    }
  } catch (e) { console.error('receta al final: ' + e); }
  // Eligió un trámite nuevo en este mensaje: el prompt no tenía su detalle (guías, opciones), así que si va a preguntar algo se rehace una vez con el detalle
  try {
    const nTd = String(r.tramite || '').trim();
    if (nTd && cat[nTd] && !(c.tramite === FICHA_T && FICHA_PARA.indexOf(nTd) >= 0) && tramitesDetalle_(c, cat).indexOf(nTd) < 0 && !r.listo && !r.derivar && /\?/.test(String(r.respuesta || ''))) {
      const dTd = JSON.parse(JSON.stringify(datos_(c)));
      mergeDatos_(cat, dTd, nTd, r.datos || {});
      const cTd = Object.assign({}, c, { tramite: nTd, datos: JSON.stringify(dTd) });
      delete cTd._datos;
      const modTd = escalaVale && mayor && modTurno.id === iaModelo_().id ? mayor : modTurno;
      const rTd = iaLlamar_(c.wa_id, modTd, sysMas_(systemIA_(cTd, cat), 'IMPORTANTE: el trámite ' + nTd + ' ya quedó elegido y los datos que dio en este mensaje ya están cargados. Respondé como corresponde y hacé la primera pregunta pendiente según su DETALLE.'), tools, msgs, 'trámite nuevo');
      if (rTd && String(rTd.respuesta || '').trim()) { rTd.datos = Object.assign({}, r.datos || {}, rTd.datos || {}); if (!String(rTd.tramite || '').trim()) rTd.tramite = nTd; r = rTd; }
    }
  } catch (e) { console.error('trámite nuevo: ' + e); }
  // Respuesta vacía (la IA dejó el mensaje en blanco sin cerrar ni derivar): antes el paciente se quedaba sin contestación. Se pide una vez más con aviso, y si sigue vacía se avisa.
  if (!String(r.respuesta || '').trim() && !r.listo && !r.derivar) {
    console.error('respuesta vacía de la IA en ' + c.wa_id + ' (tramite ' + c.tramite + ')');
    const sysR = sysMas_(system, 'IMPORTANTE: tu respuesta anterior salió vacía. Escribí SIEMPRE un mensaje para el paciente en "respuesta": si ya está en marcha lo que pide, decilo en una frase y hacé la próxima pregunta pendiente.');
    const rR = iaLlamar_(c.wa_id, modTurno, sysR, tools, msgs, 'respuesta vacía');
    if (rR && String(rR.respuesta || '').trim()) r = rR;
    else r.respuesta = txt_('ia_vacia');
  }
  // Mensaje que termina sin pregunta aunque la ficha sigue incompleta ("Antes necesito que me responda algunas preguntas..." y nada más): se rehace una vez pidiendo la próxima pregunta
  // En la ficha la IA suele poner el trámite del pedido que espera (receta): se miraban los datos de la receta, no faltaba nada y pasaba un "De nada, cualquier cosa me escribe por acá"
  // con la ficha a medias (el paciente había contestado "Nada más. Muchas gracias"). Ahora se mira la ficha. Si el paciente pidió seguir después, no se le fuerza la pregunta.
  try {
    const rT0 = String(r.tramite || '').trim(), dG0 = datos_(c);
    const tF = c.tramite === FICHA_T && (!rT0 || rT0 === FICHA_T || rT0 === dG0._espera || rT0 === 'primera_vez') ? FICHA_T : (rT0 || c.tramite);
    const resp0 = String(r.respuesta || '').trim();
    const uG0 = msgs.filter(function (x) { return x.role === 'user'; }).pop(), ultG0 = uG0 && typeof uG0.content === 'string' ? uG0.content : '';
    if (resp0 && !/\?/.test(resp0) && !r.listo && !r.derivar && !r.aviso_urgencia && tF && cat[tF] && !/^cerrado:/.test(String(c.nota || '')) && !PAUSA_RE.test(ultG0)) {
      const dF = JSON.parse(JSON.stringify(datos_(c)));
      mergeDatos_(cat, dF, tF, r.datos || {});
      const fF = faltantes_(cat, dF, tF)[0];
      if (fF) {
        const sysF = sysMas_(system, DESPEDIDA_RE.test(resp0) || CIERRE_DICHO_RE.test(resp0)
          ? 'IMPORTANTE: te despediste o dijiste que ya estaba todo, pero todavía faltan datos obligatorios' + (tF === FICHA_T ? ' de la ficha clínica' : '') + '. No te despidas, no digas que ya tenés todo ni "cualquier cosa me escribe". Si lo que dijo contesta lo último que le preguntaste, anotalo. Decí en pocas palabras que seguimos con unas preguntas más y hacé la del próximo dato (' + fF.f.campo + '), con palabras simples y siguiendo su guía.'
          : 'IMPORTANTE: tu mensaje anterior terminó sin hacerle ninguna pregunta y la ficha sigue incompleta. Reescribilo: mantené lo que ya le decías (corto) y terminá con la pregunta del próximo dato pendiente (' + fF.f.campo + '), en el mismo mensaje.');
        const rF = iaLlamar_(c.wa_id, modTurno, sysF, tools, msgs, 'sin pregunta');
        if (rF && /\?/.test(String(rF.respuesta || ''))) { rF.datos = Object.assign({}, r.datos || {}, rF.datos || {}); if (!String(rF.tramite || '').trim()) rF.tramite = r.tramite; r = rF; }
      }
    }
  } catch (e) { console.error('sin pregunta: ' + e); }
  c.ia_turnos = turnos + 1;
  // Si el paciente pidió seguir más tarde y la IA ya le contestó eso, el aviso de pausa a los 30 minutos sobra: se marca como ya enviado
  try {
    const ultU = msgs.filter(function (x) { return x.role === 'user'; }).pop();
    const tu = ultU && typeof ultU.content === 'string' ? ultU.content : '';
    if (/\b(m[aá]s tarde|otro momento|otro d[ií]a|despu[eé]s (lo )?(sigo|seguimos|continuo|continúo)|ahora no (puedo|puedo seguir)|sigamos (luego|despu[eé]s)|seguimos (luego|despu[eé]s))\b/i.test(tu) && c.tramite === 'primera_vez') c.recordatorio_ts = Date.now();
  } catch (e) {}

  // Sexo cuando el trámite se acaba de elegir en este mismo mensaje (el chequeo de antes de llamar a la IA no lo ve, porque todavía no había trámite):
  // si la IA lo está por preguntar y ya se sabe por el vínculo, se carga y se le pide de nuevo la respuesta con ese dato.
  try {
    const nT0 = String(r.tramite || '').trim();
    const dT0 = JSON.parse(JSON.stringify(datos_(c)));
    const pregSexo = String(r.pregunta_campo || '') === 'sexo' || /\bsexo\b/i.test(String(r.respuesta || ''));
    if (pregSexo && nT0 && cat[nT0] && cat[nT0].campos.some(function (f) { return f.campo === 'sexo'; }) && !String((dT0[nT0] || {}).sexo || '').trim() && !(r.datos && r.datos.sexo)) {
      const txt0 = function (rol) { return msgs.filter(function (x) { return x.role === rol; }).map(function (x) { return typeof x.content === 'string' ? x.content : ''; }); };
      const qe0 = String((dT0[ID_TRAMITE] || {}).quien_escribe || '') || String((r.datos && r.datos.quien_escribe) || '');
      let sx0 = qe0 && !/^paciente/i.test(qe0) ? sexoPorVinculo_(txt0('user'), txt0('assistant')) : '';
      if (!sx0) sx0 = sexoPorIA_(c.wa_id, msgs);
      if (sx0) {
        mergeDatos_(cat, dT0, nT0, { sexo: sx0 });
        const cT0 = Object.assign({}, c, { tramite: nT0, datos: JSON.stringify(dT0) });
        delete cT0._datos;
        const r2 = iaLlamar_(c.wa_id, modTurno, systemIA_(cT0, cat), tools, msgs, 'sexo cargado');
        if (r2) { r = r2; r.datos = r.datos || {}; r.datos.sexo = sx0; if (!String(r.tramite || '').trim()) r.tramite = nT0; }
        else { r.datos = r.datos || {}; r.datos.sexo = sx0; }
      }
    }
  } catch (e) { console.error('sexo post: ' + e); }
  // Recién acá: la consulta extra del sexo arma el contexto de nuevo y tiene que ver lo mismo que la primera (charla nueva, foto del afiliado)
  try { CacheService.getScriptCache().remove('afilfoto_' + c.wa_id); CacheService.getScriptCache().remove('afilesp_' + c.wa_id); } catch (x) {}
  if (c.nota === 'charla_nueva' || c.nota === 'consentimiento_pedido') c.nota = '';

  const d = datos_(c);
  // La IA cambió el nombre del paciente identificado por el de otra persona que nombró ("ahora le escribo por mi marido, Jorge") sin marcar otro paciente:
  // se marca (examen del 4 de diciembre: Haiku 4 de 5 pisaba el nombre de la paciente con el del marido y seguía con el turno en su ficha)
  try { const uN = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop(); if (otroPacientePorNombre_(r, d[ID_TRAMITE], uN ? uN.content : '')) { r.nuevo_paciente = true; logError_(c.wa_id, 'otro_paciente_nombre', String((r.datos || {}).nombre_apellido || ''), short_(uN.content, 200)); } } 
  catch (e) {}
  try { // la IA no lo marcó, pero el mensaje dice que es para otra persona (1.9.461)
    if (!r.nuevo_paciente) {
      const uS = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop(), aS = msgs.filter(function (x) { return x.role === 'assistant'; }).pop();
      if (uS && otroPacienteSinMarcar_(d[ID_TRAMITE], uS.content, aS ? (typeof aS.content === 'string' ? aS.content : JSON.stringify(aS.content)) : '')) { const kO = otroPacienteSinMarcar_(d[ID_TRAMITE], uS.content, aS ? (typeof aS.content === 'string' ? aS.content : JSON.stringify(aS.content)) : ''); r.nuevo_paciente = true; r._otroSinMarcar = kO; logError_(c.wa_id, 'otro_paciente_sin_marcar', kO, short_(uS.content, 200)); }
    }
  } catch (e) {}
  try { if (r.nuevo_paciente && r._otroSinMarcar !== 'pregunta' && c.tramite && cat[c.tramite] && nuevoDiferido_(r, c.tramite, faltantes_(cat, d, c.tramite).length)) logError_(c.wa_id, 'nuevo_paciente_diferido', c.tramite, short_(String(r.respuesta || ''), 200)); } catch (e) {}
  // Otro paciente en el mismo número: lo anterior ya está en la hoja Pacientes, se arranca de cero
  // Solo se acepta si en el mensaje dice claramente que es para otra persona: un "Hola" o un "Ya te dije" no borra la ficha (antes la borraba y el bot volvía a preguntar todo)
  if (r.nuevo_paciente) {
    const ultU = msgs.filter(function (x) { return x.role === 'user'; }).pop();
    const tU = ultU && typeof ultU.content === 'string' ? ultU.content : '';
    const dijoOtro = /\botr[ao]s?\b|\bno es para m[ií]\b|\bpara (?:mi|mis|un|una|el|la|su)\s+\w+|\b(?:mi|su)\s+(?:mam[aá]|pap[aá]|madre|padre|esposo|esposa|marido|mujer|hij[oa]|abuel[oa]|t[ií][oa]|herman[oa]|suegr[oa]|pareja|vecin[oa]|amig[oa]|cu[ñn]ad[oa]|prim[oa]|sobrin[oa])\b/i.test(tU);
    // También vale si acepta la oferta del bot de seguir con lo de la otra persona ("¿Seguimos ahora con los pañales de su mamá?" -> "Sí")
    const ultA = msgs.filter(function (x) { return x.role === 'assistant'; }).pop();
    const ofrecioOtro = !!ultA && /\bseguimos\b[^?]*\b(?:de|para)\s+(?:su|la otra|otra)\b/i.test(String(ultA.content || ''));
    if (dijoOtro || ofrecioOtro || r._otroSinMarcar) {
      try { // copia de lo que había, por si fue un error: queda en la hoja R_datos
        const shR = hoja_(ss_(), 'R_datos', null, ['TODO']);
        if (shR.getLastRow() < 1) shR.getRange(1, 1, 1, 4).setValues([['fecha', 'wa_id', 'trámite', 'datos']]).setFontWeight('bold');
        shR.appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), String(c.wa_id), String(c.tramite || ''), JSON.stringify(d)]);
      } catch (e) { console.error('respaldo datos: ' + e); }
      Object.keys(d).forEach(function (k) { delete d[k]; }); c.tramite = ''; c.pendientes = '';
    }
    else { console.error('nuevo_paciente ignorado en ' + c.wa_id + ': el mensaje no dice que sea para otra persona'); r.nuevo_paciente = false; }
  }

  try { // Sin trámite en curso, un mensaje que solo agradece o saluda no abre un pedido (1.9.472). Caso real (13/12): Natalia mandó "Ya se emitieron
    // sus recetas por 3 meses", la paciente contestó "Gracias por el envío" y "Felices fiestas", y la IA abrió una receta nueva con la lista de la vez anterior.
    const uC = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop();
    if (!c.tramite && String(r.tramite || '').trim() && !r.derivar && uC && soloCortesia_(uC.content)) {
      logError_(c.wa_id, 'tramite_sin_pedido', String(r.tramite), short_(uC.content, 200));
      r.tramite = ''; r.listo = false; r.respuesta = txt_('cortesia_respuesta');
    }
  } catch (e) { console.error('trámite sin pedido: ' + e); }
  try { omeRemedio_(c, d, cat, r, msgs); } catch (e) { console.error('OME de un remedio: ' + e); }
  try { compartidoSinPedido_(c, r, msgs); } catch (e) { console.error('compartido sin pedido: ' + e); }
  try { especialidadSinPedir_(c, r, msgs); } catch (e) { console.error('especialidad sin pedir: ' + e); }
  try { recetaSinPedido_(c, d, r, msgs); } catch (e) { console.error('receta sin pedido: ' + e); }
  try { turnoSinCola_(c, d, cat, r, msgs); } catch (e) { console.error('turno sin cola: ' + e); }
  try { colaPedidos_(c, d, cat, r); } catch (e) { console.error('cola de pedidos: ' + e); }
  // Cambio de trámite: el anterior queda guardado como pendiente si quedó a medias
  const nuevoT = String(r.tramite || '').trim();
  if (c.tramite === FICHA_T && (nuevoT === d._espera || nuevoT === 'primera_vez' || nuevoT === FICHA_T)) { /* sigue la ficha */ }
  else if (c.tramite === FICHA_T && FICHA_PARA.indexOf(nuevoT) >= 0 && cat[nuevoT]) {
    // Pide una receta u orden en medio de la ficha: sin la ficha completa no sale, así que la ficha sigue y el pedido queda para el final (antes pasaba a la receta y la ficha arrancaba de nuevo)
    if (!d._espera) d._espera = nuevoT;
    else if (d._espera === 'receta' && nuevoT !== 'receta') { const pF = pendientesList_(c).filter(function (x) { return x !== nuevoT; }); pF.push('receta'); d._espera = nuevoT; c.pendientes = JSON.stringify(recetaAlFinal_(pF)); } // la receta, al final
    else { const pF = pendientesList_(c); if (pF.indexOf(nuevoT) < 0) { pF.push(nuevoT); c.pendientes = JSON.stringify(recetaAlFinal_(pF)); } }
    c._fichaSigue = nuevoT;
    if (nuevoT === 'receta') recetaPedidaEnFicha_(c, d, msgs); // los remedios que nombró al pedirla quedan guardados para cuando arranque la lista
    logError_(c.wa_id, 'pedido_en_ficha', nuevoT, String(r.respuesta || '').slice(0, 200));
  }
  else if (c.tramite === 'primera_vez' && nuevoT === 'receta' && cat.receta && faltantes_(cat, d, 'primera_vez').some(function (x) { return x.tramite === 'primera_vez'; })) {
    // La receta en la ficha del turno de primera vez: "también necesito recetas" en el medio no la corta (la receta va siempre al final; otro pedido,
    // como pañales, sí cambia de trámite enseguida, por la regla CAMBIO DE TEMA). Antes pasaba a la receta, la receta pedía
    // la ficha y el turno quedaba colgado. Sigue el turno y el pedido queda en la cola (la receta, al final).
    const pP = pendientesList_(c); if (pP.indexOf(nuevoT) < 0) { pP.push(nuevoT); c.pendientes = JSON.stringify(recetaAlFinal_(pP)); }
    recetaPedidaEnFicha_(c, d, msgs);
    logError_(c.wa_id, 'pedido_en_ficha', nuevoT, String(r.respuesta || '').slice(0, 200));
  }
  else if (nuevoT && cat[nuevoT] && nuevoT !== c.tramite && !(cat[nuevoT] || {}).ficha) {
    const pend = pendientesList_(c).filter(function (x) { return x !== nuevoT; });
    if (c.tramite && cat[c.tramite] && d[c.tramite] && Object.keys(d[c.tramite]).length && faltantes_(cat, d, c.tramite).some(function (x) { return x.tramite === c.tramite; }) && pend.indexOf(c.tramite) < 0) pend.push(c.tramite);
    c.pendientes = pend.length ? JSON.stringify(recetaAlFinal_(pend)) : '';
    c.tramite = nuevoT;
  }

  // Modalidad inventada: si la IA la anota sin que se haya hablado de eso en la charla, no se guarda y se pregunta con la guía (el freno de modalidad de más abajo)
  try {
    if (r.datos && String(r.datos.modalidad || '').trim() && (c.tramite === 'primera_vez' || c.tramite === 'control') && !String(((d[c.tramite] || {}).modalidad) || '').trim()) {
      const txM = function (rol) { return msgs.filter(function (x) { return x.role === rol; }).map(function (x) { return typeof x.content === 'string' ? x.content : ''; }); };
      const ultBot = txM('assistant').pop() || '';
      const hablo = /consultorio|presencial|en persona|virtual|video|llamad|zoom|meet|remot|online|on line|a distancia|domicilio|movili|puedo ir|puede ir|voy a ir|no puedo ir|caminar|venir/i.test(txM('user').join(' '));
      if (!hablo && !/consultorio|presencial|virtual|modalidad|en persona/i.test(ultBot)) { logError_(c.wa_id, 'modalidad_inventada', '', String(r.datos.modalidad)); delete r.datos.modalidad; }
    }
  } catch (e) { console.error('modalidad inventada: ' + e); }
  if (c._afEscrito && r.datos) delete r.datos.nro_afiliado; // ya se cargó el número que escribió
  if (c._bloqueFijo && c._bloqueFijo.length && r.datos) c._bloqueFijo.forEach(function (k) { delete r.datos[k]; }); // el bloque ya lo anotó el código ("comida" = covid): la IA no lo pisa
  const afAntes = String((d[ID_TRAMITE] || {}).nro_afiliado || '');
  let antAntes = null;
  try {
    antAntes = antGrupo_(cat, d, c.tramite); masSumar_(d, antAntes, r.datos);
    if (c._masNo && antAntes && r.datos) GRUPO_ANT.forEach(function (k) { if (!antAntes.v[k] && /^(no|niega|ningun|nada)/i.test(String(r.datos[k] || '').trim())) delete r.datos[k]; }); // "No, sigamos" no es "no tiene alergias"
  } catch (e) { console.error('antecedentes: ' + e); }
  try { nombreDeQuienEscribe_(d, r, msgs); } catch (e) { console.error('nombre de quien escribe: ' + e); }
  const nomPrev_ = String((d[ID_TRAMITE] || {}).nombre_apellido || '').trim();
  try { if (alimVegetariano_(cat, d, c.tramite, r, msgs)) logError_(c.wa_id, 'alim_vegetariano', '', ''); } catch (e) { console.error('vegetariano: ' + e); }
  mergeDatos_(cat, d, c.tramite, r.datos || {});
  try { pesoAlturaDeTexto_(c, d, cat, msgs); } catch (e) { console.error('peso y altura: ' + e); }
  try { famLoUnico_(c, d, cat, msgs); } catch (e) { console.error('antecedentes lo unico: ' + e); }
  try { sintomasTurno_(c, d, msgs, fAntes); } catch (e) { console.error('sintomas del turno: ' + e); }
  try { if (!r.derivar && sintomasPedido_(c, d, msgs)) c._sintAviso = true; } catch (e) { console.error('sintomas del pedido: ' + e); }
  try { estadoCivilDeTexto_(c, d, cat, msgs); } catch (e) { console.error('estado civil: ' + e); }
  try { disponibilidadDeTexto_(c, d, cat, msgs); } catch (e) { console.error('disponibilidad: ' + e); }
  try { motivoDeTexto_(c, d, cat, msgs); } catch (e) { console.error('motivo: ' + e); }
  try { indicadoPorDeTexto_(c, d, cat, msgs); } catch (e) { console.error('indicado por: ' + e); }
  try { recetaDeMedicacion_(c, d, cat, msgs); } catch (e) { console.error('receta de la medicacion: ' + e); }
  // Turnos presenciales en pausa: eligió presencial (o esperar). Si ya no queda nada antes del turno (en primera vez, la ficha), se cierra sin mail
  // a Pablo, con la etiqueta "Presencial 2027", y se le pide que escriba más adelante. Si la ficha sigue a medias, sigue la ficha y se cierra al terminarla.
  if (presencialPausa_() && esTurno_(c.tramite) && !r.derivar && /presencial|consultorio|en persona/i.test(String((d[c.tramite] || {}).modalidad || '')) &&
      !faltantes_(cat, d, c.tramite).some(function (x) { return x.tramite === c.tramite && !/turno/i.test(x.f.tramo || ''); })) {
    // 1.9.491: si lo último que escribió es una pregunta ("¿Antes no hay?"), se contesta en una frase y no se cierra todavía (una vez por charla).
    // Antes salía "Perfecto. Escríbanos la última semana..." como si hubiera confirmado algo.
    const uP = (msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop() || {}).content || '';
    if (presencialPreguntaAntes_(uP) && d._antesQ !== String(c.sesion_ts || 1)) {
      d._antesQ = String(c.sesion_ts || 1); c.datos = JSON.stringify(d); delete c._datos;
      logError_(c.wa_id, 'presencial_pregunta', c.tramite, short_(uP, 150));
      r.respuesta = txt_('turnos_pausa_antes');
    } else {
      turnoPresencialEspera_(ctx, c.tramite);
      return;
    }
  }
  notasFichaGuardar_(d, r.notas_ficha);
  try { const nomNuevo = String((d[ID_TRAMITE] || {}).nombre_apellido || '').trim(); if (nomPrev_ && nomNuevo && nomNuevo !== nomPrev_) d._nomPrevio = nomPrev_; } catch (e) {} // para corregir la ficha que el bot creó con el nombre anterior
  try { if (datos_(c) === d) afiliadoPorDni_(c, msgs); } catch (e) { console.error('afiliado por dni: ' + e); } // con el nombre o la fecha que llegó recién
  juntoSesion_(d, c);
  if (d._junto && c.tramite && d._junto[c.tramite] === 'pedido') d._junto[c.tramite] = 'hecho'; // un solo intento de completar todo junto: lo que falte sigue de a uno
  // Un número de afiliado ya cargado y completo no se pisa con una frase ("ya te dije", "no lo tengo"): si hay que cambiarlo, es con un número o desde el hub
  if (r.datos && r.datos.nro_afiliado && afAntes.replace(/\D/g, '').length >= 12 && String((d[ID_TRAMITE] || {}).nro_afiliado || '').replace(/\D/g, '').length === 0) {
    d[ID_TRAMITE].nro_afiliado = afAntes; delete r.datos.nro_afiliado;
  }
  // "Este mismo número": se anota el número real del chat, no la frase
  Object.keys(d).forEach(function (k) { const o = d[k]; if (o && typeof o === 'object' && /\beste\b.*\bn[uú]mero\b|^\s*el mismo\b|\bmismo n[uú]mero\b/i.test(String(o.referente_tel || ''))) o.referente_tel = telChat_(c.wa_id) + ' (WhatsApp de este chat)'; });
  // Referente = quien escribe: con su nombre, no "quien escribe" (Pablo no sabía cómo se llamaba la hija)
  try { referenteQuienEscribe_(d); } catch (e) { console.error('referente: ' + e); }
  let respuesta = String(r.respuesta || '').trim().replace(c._yaPre ? /^(?:\s*(?:tiene raz[oó]n|disculpe(?: las molestias)?|perd[oó]n(?:e)?|sigamos con lo que ven[ií]amos viendo)[^.!?|]*[.!]\s*(?:\|\|\s*)?)+/i : /$^/, '')
    .replace(/\b([Ll])[ao] (ayudo|puedo ayudar|ayudamos)\b/g, '$1e $2')
    .replace(/\s*\[[^\[\]]*\|[^\[\]]*\]\s*$/, ''); // saca "[Sí | No | No recuerdo]" si la IA lo copia del historial (los botones los agrega el sistema)
  try { const iQ = d[ID_TRAMITE]; if (iQ && qeSinNombre_(iQ.quien_escribe) && /c[oó]mo se llama usted/i.test(respuesta)) iQ._qeNomPedido = 'si'; } catch (e) {} // se pregunta una sola vez
  if (r.pregunta_campo) respuesta = respuesta.replace(/\s*(?:Puede\s+(?:responder|contestar)(?:me|nos)?\s+[^.?!]*?no\s+recuerd[oa][^.?!]*[.?!]?|S[ií],?\s+No,?\s+o\s+No\s+recuerd[oa][.?!]?)\s*$/i, ''); // los botones ya traen las opciones: no se repiten en el texto
  // trato neutro: "le ayudo" (examen: los dos modelos decían "la ayudo")
  // Si ya se atendió con la Dra.: dato fijo de la ficha. Antes solo quedaba en el trámite elegido (primera vez o control) y se perdía al cerrarlo.
  // "si" no cambia más; "no" lleva la fecha, porque después de esa primera consulta pasa a ser control.
  try {
    const idA = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
    const pcR = String(((d.receta || {}).primera_consulta) || '').trim();
    if (c.tramite === 'control' || /^s[ií]/i.test(pcR)) idA.atendido_dra = 'si';
    else if ((c.tramite === 'primera_vez' || /^no/i.test(pcR)) && !/^(si|no)/.test(String(idA.atendido_dra || ''))) idA.atendido_dra = 'no (' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy') + ')';
  } catch (e) { console.error('atendido: ' + e); }
  const id = d[ID_TRAMITE] || {};
  try { parInventado_(c, id, msgs); } catch (e) { console.error('par inventado: ' + e); }
  if (r.datos && r.datos.nro_afiliado) {
    if (String(id.nro_afiliado).replace(/\D/g, '').length === 0) {
      const uAf = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop();
      delete id.nro_afiliado;
      let porDni = false; try { porDni = datos_(c) === d && afiliadoPorDni_(c, msgs); } catch (e) {}
      if (porDni) { /* estaba en el padrón por el DNI */ }
      else if ((uAf && /\bno (lo )?(tengo|s[eé]|encuentro|recuerdo|me acuerdo)|\bno lo tengo|a mano|despu[eé]s (se |te |le )?(lo )?(paso|mando)|no s[eé] cu[aá]l/i.test(String(uAf.content))) || /\bno (lo )?(tengo|tiene|sabe|recuerda|encuentra)\b|a mano/i.test(String(r.datos.nro_afiliado))) id.nro_afiliado = 'no lo tiene a mano (pendiente)'; // dijo que no lo tiene: se sigue sin insistir
      else logError_(c.wa_id, 'afiliado_sin_numero', '', String(r.datos.nro_afiliado).slice(0, 100)); // la IA anotó una frase sin que él dijera que no lo tiene: queda sin cargar y se pregunta
    }
    else if (validarAfiliado_(id) === 'invalido') { respuesta = txt_('afiliado_invalido'); r.listo = false; r.derivar = false; }
  } else if (r.datos && (r.datos.nombre_apellido || r.datos.fecha_nacimiento) && /^\d{12}$/.test(String(id.nro_afiliado || ''))) {
    validarAfiliado_(id); // llegó el nombre o la fecha después del número: vuelve a cruzar con el padrón
  }
  const pv = respuesta === txt_('afiliado_invalido') ? '' : preguntaVerif_(id);
  if (pv) { respuesta = txt_(pv); r.listo = false; r.derivar = false; r.pregunta_campo = ''; }
  let fichaSoporte = false;
  if (!pv) {
    const fv = fichaVincular_(c, id);
    if (fv === 'preguntar') { respuesta = txt_('ficha_verif'); r.listo = false; r.derivar = false; r.pregunta_campo = ''; }
    else if (fv === 'soporte') fichaSoporte = true;
  }
  // La ficha vive en la hoja Fichas: se precargan los datos que ya tiene y lo que contesta se guarda ahí
  let fichaSinc = null;
  if (!pv && !fichaSoporte && respuesta !== txt_('ficha_verif')) { try { fichaSinc = fichaSync_(c, cat, d, id); } catch (e) { console.error('fichaSync: ' + e); } }
  if (d._turnoFalta) { try { turnoFaltaCompletar_(ctx, d, id, !!r.listo); } catch (e) { console.error('turno completar: ' + e); } }
  try { if (c.tramite === 'receta' && respuesta) respuesta = recetaPreguntaAtendido_(respuesta); } catch (e) { console.error('receta atendido: ' + e); }
  let avisoFicha = '';
  if (!pv && !fichaSoporte && !r.listo && !r.derivar && respuesta !== txt_('ficha_verif')) { try { avisoFicha = fichaAvisoPrevio_(c, cat, d, id); } catch (e) { console.error('avisoFicha: ' + e); } }
  if (id.nombre_apellido) guardarPaciente_(c, id);
  c.datos = JSON.stringify(d);
  delete c._datos;
  // Antecedentes (enfermedades, operaciones, internaciones, alergias) en un mensaje: después de lo que contó, "¿Algo más?" hasta que diga que no
  try { if (!fichaSoporte && !pv && !r.listo && !r.derivar && !r.aviso_urgencia && !avisoFicha && !(fichaSinc && fichaSinc.aviso) && respuesta !== txt_('ficha_verif') && masPreguntar_(ctx, cat, antAntes)) return; } catch (e) { console.error('algo más: ' + e); }

  if (fichaSoporte) { derivar_(ctx, 'ficha clínica: no coinciden nombre y afiliado después de preguntar (' + id.ficha_conflicto + '). Lo que dijo: ' + id.nombre_apellido + ', afiliado ' + id.nro_afiliado, txt_('ficha_soporte'), 'Soporte'); return; }
  if (r.aviso_urgencia) avisoUrgencia_(ctx, false); // el aviso sale primero y la respuesta sigue su camino normal, así la pregunta queda última y conserva sus botones
  // El aviso de la ficha va en el MISMO mensaje que la primera pregunta (antes eran dos seguidos: "Antes de empezar: para pedir recetas necesitamos su
  // ficha…" y "Bien, Natalia le va a preparar las recetas. ¿Ya se atendió…?"). Queda en ctx._previo y se pega adelante del próximo mensaje que salga
  if (avisoFicha && !r.derivar && respuesta) { const sF = sinFichaIA_(respuesta); if (sF !== respuesta) { logError_(c.wa_id, 'aviso_ficha_doble', 'ia', short_(respuesta, 200)); respuesta = sF; } } // 1.9.514
  if (avisoFicha && !r.derivar) ctx._previo = ctx._previo ? ctx._previo + '\n\n' + avisoFicha : avisoFicha; // 1.9.509: si deriva (CONSULTAS PARA LA DRA.), sin el aviso de la ficha ni la demora // con el "releí la charla" de un "ya le dije", los dos
  if (fichaSinc && !r.derivar && (fichaSinc.aviso || (fichaSinc.nuevos.length && fichaSinc.nuevos.indexOf(String(r.pregunta_campo || '')) >= 0))) { // se encontró su ficha: se le avisa (primera vez) y la próxima pregunta es la primera que falte (la que armó la IA puede ser un dato que ya estaba)
    if (fichaSinc.aviso && !avisoFicha) botText_(ctx, fichaSinc.aviso); // 1.9.514: con el aviso de la ficha ya en el mensaje, el de "encontré su ficha" no va (eran dos avisos de ficha juntos)
    else if (fichaSinc.aviso) logError_(c.wa_id, 'aviso_ficha_doble', 'ficha encontrada', short_(fichaSinc.aviso, 120));
    const faltF = faltantes_(cat, datos_(c), c.tramite);
    const sysF = sysMas_(systemIA_(c, cat), 'IMPORTANTE: se cargaron sus datos anteriores de la ficha (si ya se le avisó, no lo repitas): no preguntes nada de lo ya cargado. ' + (faltF.length ? 'Hacé solo la pregunta del próximo dato que falte (' + faltF[0].f.campo + '), con palabras simples, siguiendo su guía del catálogo.' : 'No falta ningún dato: cerrá con listo=true.'));
    let rF = null;
    [modTurno].concat(iaRespaldos_()).forEach(function (m) { if (!rF && Date.now() - tIni < TOPE_TURNO_MS + 20000) rF = iaLlamar_(c.wa_id, m, sysF + ' Si el paciente dice que ya lo había dicho, tiene razón: no se lo vuelvas a preguntar, sin pedir disculpas largas, y seguí con lo que falte.', tools, msgs, 'ficha encontrada'); });
    // Si igual preguntó un dato que ya está cargado, se reescribe una vez nombrándolo
    try {
      const yaCargado = function (campo) { const dd = datos_(c); return String(((dd[c.tramite] || {})[campo]) || ((dd[ID_TRAMITE] || {})[campo]) || '').trim(); };
      const pc = rF ? String(rF.pregunta_campo || '') : '';
      if (rF && pc && yaCargado(pc) && Date.now() - tIni < TOPE_TURNO_MS + 20000) {
        const rF2 = iaLlamar_(c.wa_id, modTurno, sysF + ' ATENCIÓN: el dato ' + pc + ' YA ESTÁ cargado (' + yaCargado(pc) + '): no lo preguntes de ninguna forma, ni pidas disculpas. ' + (faltF.length ? 'Preguntá solo ' + faltF[0].f.campo + '.' : 'No falta ningún dato: cerrá con listo=true.'), tools, msgs, 'dato ya cargado');
        if (rF2 && String(rF2.respuesta || '').trim() && !(rF2.pregunta_campo && yaCargado(String(rF2.pregunta_campo)))) rF = rF2;
        else if (!faltF.length) rF = { respuesta: 'Perfecto, muchas gracias.', listo: true, pregunta_campo: '' };
      }
    } catch (e) { console.error('dato ya cargado: ' + e); }
    if (rF && String(rF.respuesta || '').trim()) {
      if (rF.datos) { const dF = datos_(c); mergeDatos_(cat, dF, c.tramite, rF.datos); c.datos = JSON.stringify(dF); delete c._datos; }
      respuesta = String(rF.respuesta || '').trim();
      r.listo = !!rF.listo && !faltF.length;
      r.pregunta_campo = rF.pregunta_campo || '';
    }
  }

  try { // Avisó que ya tiene turno: no se le explica el camino de pedir un turno; y si ya se sabe si se atendió, no se pregunta
    const dA = datos_(c), sesA = String(c.sesion_ts || '1'), idA = dA[ID_TRAMITE] || {};
    const sacarA = function (x) { return (dA._turno_dado_ses === sesA && /le va a asignar el turno/i.test(x)) || (String(idA.atendido_dra || '').trim() && /ya se atendi[oó] con la dra|ser[ií]a su primera consulta/i.test(x) && c.tramite !== 'primera_vez' && c.tramite !== 'control'); };
    if (respuesta && (c.tramite === '' || c.tramite === FICHA_T) && String(respuesta).split(/\s*\|\|?\s*/).some(sacarA)) {
      const quedan = String(respuesta).split(/\s*\|\|?\s*/).filter(function (x) { return !sacarA(x); });
      logError_(c.wa_id, 'aviso_turno_limpio', '', respuesta.slice(0, 200));
      if (quedan.some(function (x) { return /\?/.test(x); })) respuesta = quedan.join(' || ');
      else { // no quedó ninguna pregunta: la que sigue de la identificación
        const fA = faltantes_(cat, dA, '')[0];
        if (fA && fA.f.campo === 'quien_escribe') respuesta = 'Gracias por avisar. || ¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?';
        else if (fA) { const rA = iaLlamar_(c.wa_id, modTurno, sysMas_(systemIA_(c, cat), 'IMPORTANTE: avisó que ya tiene turno. Agradecé el aviso en pocas palabras y preguntá solo el próximo dato de la identificación (' + fA.f.campo + '). No hables de pedir turno ni preguntes si ya se atendió.'), tools, msgs, 'conversación'); if (rA && String(rA.respuesta || '').trim()) { respuesta = String(rA.respuesta).trim(); r.pregunta_campo = rA.pregunta_campo || fA.f.campo; } }
      }
    }
  } catch (e) { console.error('aviso limpio: ' + e); }

  try { // Completando la ficha: la IA a veces volvía a empezar ("¿En qué le puedo ayudar?", "empecemos de nuevo") o preguntaba si ya se atendió. Se rehace una vez con la pregunta del próximo dato
    const pidioF = c._fichaSigue ? ({ receta: 'las recetas', derivacion_especialista: 'la derivación', estudios: 'la orden de estudios', otra_orden: 'la orden', insumos: 'los insumos' }[c._fichaSigue] || c._fichaSigue.replace(/_/g, ' ')) : '';
    if (c.tramite === FICHA_T && !r.derivar && !r.listo && respuesta && (pidioF || /en qu[eé] (le |la |lo )?(puedo|podemos) ayudar|empecemos de nuevo|ya se atendi[oó]|ser[ií]a su primera consulta/i.test(respuesta))) {
      const fF = faltantes_(cat, datos_(c), FICHA_T)[0];
      if (fF) {
        logError_(c.wa_id, 'ficha_desvio', fF.f.campo, respuesta.slice(0, 300));
        const rF2 = iaLlamar_(c.wa_id, modTurno, sysMas_(systemIA_(c, cat), 'IMPORTANTE: estás completando la ficha clínica. No saludes de nuevo, no preguntes en qué lo podés ayudar ni si ya se atendió con la doctora. ' + (pidioF ? 'Acaba de pedir también: ' + pidioF + '. Decile en una frase corta que queda anotado y que se lo gestionamos apenas terminemos la ficha (es un requisito de la Dra.); no le pidas ningún dato de ese pedido ni le pases links. Después ' : '') + 'Escribí solo la pregunta del próximo dato de la ficha (' + fF.f.campo + '), con palabras simples y siguiendo su guía.'), tools, msgs, 'ficha');
        if (rF2 && String(rF2.respuesta || '').trim() && !/en qu[eé] (le |la |lo )?(puedo|podemos) ayudar|empecemos de nuevo|ya se atendi[oó]/i.test(rF2.respuesta)) { respuesta = String(rF2.respuesta).trim(); r.pregunta_campo = rF2.pregunta_campo || fF.f.campo; if (rF2.datos) { const dF2 = datos_(c); mergeDatos_(cat, dF2, FICHA_T, rF2.datos); c.datos = JSON.stringify(dF2); delete c._datos; } }
      }
    }
  } catch (e) { console.error('ficha desvío: ' + e); }

  try { // 1.9.514: ya dijo qué necesita (en un mensaje anterior, por ejemplo mientras se confirmaba el afiliado) y la IA igual pregunta "¿En qué le puedo
    // ayudar?": se rehace una vez con lo que pidió. Si sigue igual y lo que pidió es un turno con la Dra., va el camino del turno fijo. Casos reales 15/12 y 16/12.
    if (!r.tramite && !c.tramite && !r.derivar && respuesta && /en qu[eé] (m[aá]s )?(le |la |lo )?(puedo|podemos) ayudar/i.test(respuesta)) {
      const ppR = pedidoSinCamino_(c, cat, msgs);
      if (ppR.textos.length) {
        const dP = datos_(c); dP._pedidoPrevio = { t: ppR.textos.join(' / ').slice(0, 300), ts: Date.now() }; c.datos = JSON.stringify(dP); delete c._datos;
        const rP = iaLlamar_(c.wa_id, modTurno, sysMas_(systemIA_(c, cat), 'IMPORTANTE: el paciente ya dijo qué necesita: "' + ppR.textos.join('" / "') + '". No preguntes en qué lo podés ayudar: empezá ese trámite ahora, con el aviso del camino de CAMINO A LA SOLUCIÓN y su primera pregunta.'), tools, msgs, rolTurno);
        let rehecho = false;
        if (rP && String(rP.respuesta || '').trim() && !/en qu[eé] (m[aá]s )?(le |la |lo )?(puedo|podemos) ayudar/i.test(rP.respuesta)) {
          respuesta = String(rP.respuesta).trim(); r.pregunta_campo = rP.pregunta_campo || '';
          if (rP.tramite && cat[rP.tramite]) r.tramite = rP.tramite;
          if (Array.isArray(rP.pedidos)) r.pedidos = rP.pedidos;
          rehecho = true;
        } else if (ppR.textos.some(function (x) { const n = norm_(x); return /\bturnos?\b/.test(n) && RE_PIDE_TURNO.test(n) && !turnoDeOtro_(n); })) {
          respuesta = txt_('pedido_previo_turno'); r.pregunta_campo = ''; rehecho = true;
        }
        logError_(c.wa_id, 'pedido_previo', rehecho ? 'retomado' : 'sin rehacer', short_(ppR.textos.join(' / '), 200));
      }
    }
  } catch (e) { console.error('pedido previo: ' + e); }

  try { // Virtual: se acepta sin comentarios. La IA agregaba "por ser virtual la doctora le pide que la consulta siguiente sea en el consultorio": eso lo habla la Dra. en la consulta
    if (/^(primera_vez|control)$/.test(String(c.tramite || r.tramite || '')) && /(consulta|vez) siguiente|pr[oó]xima (consulta|vez)|siguiente consulta/i.test(respuesta)) {
      const partes = String(respuesta).split(/(?<=[.!])\s+|\s*\|\|?\s*/);
      const quedan = partes.filter(function (x) { return !/((consulta|vez) siguiente|pr[oó]xima (consulta|vez)|siguiente consulta)[^?]*(consultorio|presencial|en persona)|(consultorio|presencial|en persona)[^?]*((consulta|vez) siguiente|pr[oó]xima (consulta|vez)|siguiente consulta)/i.test(x); });
      if (quedan.length && quedan.length < partes.length) { logError_(c.wa_id, 'virtual_sin_comentario', '', short_(respuesta, 200)); respuesta = quedan.join(' ').replace(/^ahora,?\s+/i, '').trim(); respuesta = respuesta.replace(/^([¿¡]?)(\S)/, function (m, a, l) { return a + l.toUpperCase(); }); }
    }
  } catch (e) { console.error('virtual: ' + e); }

  try { // Modo test, recetas por chat
    if (/forms\.gle|docs\.google\.com\/forms/i.test(respuesta)) { // las recetas ya no van por el formulario: si la IA igual escribe el link (de una regla vieja), se saca con sus instrucciones
      respuesta = String(respuesta).split(/\s*\|\|?\s*/).filter(function (x) { return !/forms\.gle|docs\.google\.com\/forms|CONTINUAR|ENVIAR|Si necesita ayuda con eso/i.test(x); }).join(' || ');
      if (!/natalia/i.test(respuesta) && c.tramite === 'receta') respuesta = 'Bien, Natalia le va a preparar las recetas.' + (respuesta ? ' || ' + respuesta : '');
    }
    // Receta mandada hace menos de 24 h y el paciente sigue escribiendo del tema ("no hay ningún remedio nuevo", "le mando la de Prontal"): no se abre otra, se le avisa a Natalia una vez
    if (!r.derivar && !rcEstado_(c) && rcRecienEnviada_(c) && (c.tramite === 'receta' || (!c.tramite && c.nota === 'cerrado:receta'))) {
      const ultU = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).slice(-1).map(function (x) { return x.content; })[0] || '';
      c.tramite = ''; c.nota = 'cerrado:receta';
      if (ultU && !soloCortesia_(ultU)) rcDespuesDeEnviada_(ctx, 'Escribió después de la solicitud de receta: "' + short_(ultU, 300) + '"', true);
    }
    if (!r.derivar && c.tramite === 'receta') {
      if (c._rcRepreguntar && rcEstado_(c)) { // contestó la IA: vuelve la pregunta de la lista (en la versión corta, en el mismo mensaje que la respuesta)
        // 1.9.502: primera receta sin ningún remedio: la IA no puede decir que no hace falta mandar nada ni que Natalia le escribe (no hay solicitud)
        { const stQ = rcEstado_(c);
          if (stQ.paso === 'juntar' && !(stQ.adjs || []).length && rcPrimeraVez_(c, stQ) && /no (hace|hacen) falta|natalia[^.?!]{0,60}(escrib|avis|prepar|contact)|le (escribimos|avisamos)[^.?!]{0,40}cuando est/i.test(String(respuesta || ''))) {
            logError_(c.wa_id, 'receta_promesa_quitada', short_(String(respuesta), 150), 'primera receta sin remedios: la IA daba el pedido por hecho');
            const pq = !stQ.primQ; stQ.primQ = 1; rcGuardar_(c, stQ);
            botText_(ctx, pq ? txt_('receta_primera_lista') : 'Para armar la solicitud necesito los nombres de sus remedios o las fotos de las cajas. Cuando los tenga, mándemelos por acá.');
            return;
          } }
        if (rcCorto_()) { rcTrasOtraCosa_(ctx, String(respuesta || '').replace(/\s*\|\|?\s*/g, '\n\n').trim()); return; }
        if (respuesta) botText_(ctx, respuesta); rcSeguir_(ctx, rcEstado_(c)); return;
      }
      if (!rcEstado_(c) && !rcRecienEnviada_(c) && recetaChatLista_(c, cat)) { // ya se sabe lo de la primera consulta: arranca la lista. Con la solicitud recién mandada, no: una paciente comentó "no hay ningún remedio nuevo" y le arrancó otra receta
        const charlaR = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).slice(-4).map(function (x) { return x.content; }).join('\n');
        recetaChatInicio_(ctx, ['Bien, Natalia le va a preparar las recetas.', recetaPlazoTxt_(ctx, datos_(c))].filter(String).join('\n\n'), charlaR); return; // el plazo, en el mismo mensaje
      }
    }
  } catch (e) { console.error('receta chat: ' + e); logError_(c.wa_id, 'receta_chat', '', String(e)); }

  try { // Regla del consultorio: sin la ficha clínica completa no se pide la receta
    if (c.tramite === 'receta' && !r.derivar && cat[FICHA_T] && fichaPendiente_(c, cat) && !r.listo && !faltantes_(cat, datos_(c), 'receta').length) { r.listo = true; logError_(c.wa_id, 'receta_a_ficha', '', respuesta.slice(0, 200)); } // ya contestó lo de la primera consulta: sigue la ficha (antes la IA pedía los remedios)
  } catch (e) { console.error('receta sin ficha: ' + e); }

  if (r.derivar) {
    // 1.9.509: una consulta para la Dra. (regla CONSULTAS PARA LA DRA.) no es una receta: si la IA abrió la receta en este mismo turno, no queda abierta ni
    // sale como solicitud de receta derivada a Natalia. Caso real (16/12): "el antihistamínico que le dio la Dra. y no recordamos el nombre" y "algo para el
    // dolor lumbar, lo que ella considere" abrió la receta, la ficha y la demora, cuando lo tenía que ver la Dra.
    try { if (r.derivar_a === 'Adriana' && c.tramite === 'receta' && !rcEstado_(c) && trIni !== 'receta') { logError_(c.wa_id, 'consulta_dra', 'receta no abierta', short_(String(r.motivo || ''), 200)); c.tramite = ''; const dD = datos_(c); delete dD._espera; c.datos = JSON.stringify(dD); delete c._datos; } } catch (e) { console.error('consulta dra: ' + e); }
    derivar_(ctx, r.motivo || 'la IA lo deriva', respuesta || txt_('pablo_toma'), r.derivar_a);
    return;
  }

  const t = c.tramite;
  let fichaP = null;
  // La IA dio el pedido por terminado ("Con esto ya tenemos lo necesario. Natalia la gestiona") sin marcar listo: no quedaba guardado ni salía el mail
  // (pasó con una derivación y la ficha incompleta). Se toma como listo: si falta un dato se pide y si falta la ficha, arranca.
  // También en la ficha: "Ya tengo todos los datos" con 9 sin contestar se despedía, y al otro día el recordatorio le pedía seguir. Ahora, si falta algo, se pregunta.
  // "Si puede indíqueme en qué horario le viene mejor": pide un dato sin signo de pregunta. Cuenta como pregunta: antes el turno se cerraba, salía el mail a Pablo
  // mientras el bot seguía pidiendo el horario, y cada respuesta mandaba otro mail de actualización (caso real, 14/12: 4 mails por un control).
  const pideDato = /\?/.test(respuesta) || PIDE_DATO_RE.test(respuesta);
  if (!r.listo && !r.derivar && t && cat[t] && !pideDato && CIERRE_DICHO_RE.test(respuesta)) { r.listo = true; logError_(c.wa_id, 'listo_dicho', t, short_(respuesta, 200)); }
  // Los datos de identificación que pide solo este trámite (fecha de nacimiento en los turnos) van al final: si contestó ese y no falta nada, se cierra.
  // Caso real: dio la fecha y la IA, en vez de cerrar, preguntó "¿Y en qué le puedo ayudar hoy?" con el turno a medio pedir.
  if (!r.listo && !r.derivar && t && cat[t] && cat[ID_TRAMITE] && r.datos && Object.keys(r.datos).some(function (k) { return String(r.datos[k] || '').trim() && cat[ID_TRAMITE].campos.some(function (f) { return f.campo === k && (f.obl_en || []).indexOf(t) >= 0; }); }) && !faltantes_(cat, datos_(c), t).length) {
    r.listo = true; logError_(c.wa_id, 'listo_al_final', t, short_(respuesta, 200));
  }
  // Contestó el último dato que faltaba y la IA no marcó listo ni preguntó nada (1.9.454). Caso real: control, dio la disponibilidad y el bot dijo
  // "Muy bien, con esto Pablo le asigna el turno virtual. Ya casi terminamos." y ahí quedó: sin pregunta, sin mail a Pablo. Se cierra; el "ya casi" se saca.
  if (!r.listo && !r.derivar && t && cat[t] && t !== 'receta' && t !== ID_TRAMITE && !pideDato && r.datos && cat[t].campos.some(function (f) { return String(r.datos[f.campo] || '').trim(); }) && !faltantes_(cat, datos_(c), t).length) {
    r.listo = true; logError_(c.wa_id, 'listo_sin_marcar', t, short_(respuesta, 200));
    respuesta = String(respuesta).split(/(?<=[.!])\s+/).filter(function (o) { return !/\bya casi\b|falta(n)? (poco|unos? (pocos )?datos?)/i.test(o); }).join(' ').trim();
  }
  try { if (!r.listo && !r.derivar) algoMasOPromesa_(ctx, cat, msgs, respuesta); } catch (e) { console.error('algo mas: ' + e); }
  if (r.listo && t && cat[t]) {
    const falt = faltantes_(cat, datos_(c), t);
    if (falt.length) { // no le creemos el "listo" a ciegas
      // Antes se le mandaba al paciente la guía del campo tal cual (instrucciones internas de la hoja Trámites, "vos no cuentes dígitos..."). Ahora la IA redacta la pregunta.
      console.error('listo con datos faltantes en ' + c.wa_id + ': ' + falt.map(function (x) { return x.f.campo; }).join(', '));
      const sysL = sysMas_(systemIA_(c, cat), 'IMPORTANTE: marcaste listo=true pero todavía faltan datos obligatorios: ' + falt.slice(0, 3).map(function (x) { return x.f.campo; }).join(', ') + '. No cierres el trámite: decile con amabilidad y en pocas palabras que antes de terminar falta un dato (sin pedir disculpas ni decir "respóndame solo eso") y hacé la pregunta del primero (' + falt[0].f.campo + ') con palabras simples, siguiendo su guía del catálogo. Nunca copies la guía ni le muestres instrucciones internas.');
      let rL = null;
      [modTurno].concat(iaRespaldos_()).forEach(function (m) { if (!rL && Date.now() - tIni < TOPE_TURNO_MS + 20000) rL = iaLlamar_(c.wa_id, m, sysL, tools, msgs, 'falta dato'); });
      if (!rL || !String(rL.respuesta || '').trim()) { derivar_(ctx, 'faltan datos (' + falt[0].f.campo + ') y la IA no pudo pedirlos', txt_('pablo_toma'), 'Pablo'); return; }
      if (rL.datos) { const dL = datos_(c); mergeDatos_(cat, dL, t, rL.datos); c.datos = JSON.stringify(dL); delete c._datos; }
      respuesta = String(rL.respuesta || '').trim();
      r.listo = false;
      r.pregunta_campo = rL.pregunta_campo || '';
    } else if (FICHA_PARA.indexOf(t) >= 0 && cat[FICHA_T] && (fichaP = fichaPendiente_(c, cat))) {
      // La Dra. necesita la ficha clínica para hacer la orden o la receta: el pedido queda esperando y se completa la ficha
      const dE = datos_(c);
      dE._espera = t;
      const prevF = dE[FICHA_T] || {}; // lo que ya hay en la hoja Fichas manda sobre campos vacíos que quedaron de antes (antes un "" viejo tapaba el dato de la planilla y se volvía a preguntar)
      dE[FICHA_T] = Object.assign({}, fichaP.pre);
      Object.keys(prevF).forEach(function (k) { if (String(prevF[k] == null ? '' : prevF[k]).trim()) dE[FICHA_T][k] = prevF[k]; });
      if (fichaP.planilla) dE._ficha_planilla = 'si';
      fichaDePedido_(dE, cat); // peso, dónde vive o lo que ya contestó en el pedido o en la ficha de primera vez
      // Los remedios que ya nombró al pedir la receta se guardan ahora: cuando termine la ficha, esos mensajes quedaron muy atrás y el bot se los volvía a pedir
      if (t === 'receta') { try { recetaPedidaGuardar_(c, dE, msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).slice(-6).map(function (x) { return x.content; }).join('\n')); } catch (e) { console.error('receta pedida: ' + e); } }
      c.tramite = FICHA_T;
      c.datos = JSON.stringify(dE); delete c._datos;
      const pedI = t === 'receta' ? 'la receta' : 'la orden';
      // Un solo mensaje, redactado según quién escribe ("la ficha de su esposo"): antes salía un aviso fijo en segunda persona y después la IA lo repetía ("Entendido, ahora le hago unas preguntas...")
      // Si al empezar ya se le avisó de la ficha (ficha_previa) o le falta poco, una frase corta: un paciente leyó el aviso entero dos veces (los 4 temas, "si necesita cortar") para contestar una sola pregunta
      const nFaltan = (function () { try { return faltantes_(cat, dE, FICHA_T).length; } catch (e) { return 99; } })(), yaAvisado = dE._ficha_aviso === String(c.sesion_ts || '1');
      const sysI = (yaAvisado || nFaltan <= 3) ? sysMas_(systemIA_(c, cat), 'IMPORTANTE: la solicitud ya está anotada y ahora siguen ' + (nFaltan === 1 ? 'un dato' : 'unos pocos datos') + ' de la ficha clínica' + (yaAvisado ? ', que ya le avisaste al empezar' : '') + '. Escribí UN solo mensaje: una frase corta que diga que ya tenés la solicitud (nunca digas "pedido") y que ' + (nFaltan === 1 ? 'te falta un solo dato de su ficha' : 'te faltan unos pocos datos de su ficha') + ' (si escribe un familiar o cuidador, de la persona atendida, nombrada por el vínculo); después hacé la pregunta. No expliques qué es la ficha, ni los 4 temas, ni que se hace por única vez, ni que puede cortar. Sin "Entendido" ni otra introducción.')
        : sysMas_(systemIA_(c, cat), 'IMPORTANTE: la solicitud ya está anotada y ahora empieza la ficha clínica. Escribí UN solo mensaje: primero una frase corta que diga que ya tenés la solicitud (nunca digas "pedido") y que, para que la doctora pueda hacer ' + pedI + ', ' + (fichaP.planilla ? 'faltan algunos datos de la ficha clínica' : 'necesita la ficha clínica, que todavía no tenemos') + ' (si escribe un familiar o cuidador, de la persona atendida, nombrada por el vínculo: "la ficha de su esposo"), que se hace por única vez y así la doctora conoce su historia antes de atenderlo, y que son 4 temas: datos básicos, salud y antecedentes, alimentación y hábitos, y el día a día' + (fichaP.planilla ? ' (de algunos ya tenemos datos)' : '') + '; si necesita cortar, siguen cuando escriba. Todo eso en dos o tres frases cortas; después hacé solo la primera pregunta de la ficha que falte. Sin "Entendido" ni otra introducción, y sin repetir el aviso.');
      let rI = null;
      [modTurno].concat(iaRespaldos_()).forEach(function (m) { if (!rI && Date.now() - tIni < TOPE_TURNO_MS + 20000) rI = iaLlamar_(c.wa_id, m, sysI, tools, msgs, 'ficha'); });
      if (!rI || !String(rI.respuesta || '').trim()) { botText_(ctx, txt_(fichaP.planilla ? 'ficha_completar' : 'ficha_intro').replace('{PEDIDO}', pedI)); return; } // sin IA: el aviso fijo, y la ficha sigue cuando conteste
      respuesta = String(rI.respuesta || '').trim();
      r.listo = false;
      r.pregunta_campo = rI.pregunta_campo || '';
    } else if (t === FICHA_T) {
      cerrarFicha_(ctx, respuesta);
      return;
    } else {
      // Recetas por chat: la IA no cierra la receta (antes, si ya tenía los datos, la cerraba con el link del formulario y las fotos que mandó quedaban sueltas).
      // Arranca la lista con lo que ya mandó (fotos y nombres de esta charla).
      if (t === 'receta' && rcRecienEnviada_(c) && !rcEstado_(c)) { // ya mandó su solicitud hoy ("Gracias"): ni lista nueva ni otra solicitud
        c.tramite = ''; c.nota = 'cerrado:receta';
        botText_(ctx, respuesta || 'De nada. Natalia le escribe por este chat cuando estén las recetas.');
        return;
      }
      if (t === 'receta' && !rcEstado_(c)) {
        const charlaL = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).slice(-4).map(function (x) { return x.content; }).join('\n');
        logError_(c.wa_id, 'receta_sin_form', '', short_(respuesta, 200));
        recetaChatInicio_(ctx, ['Bien, Natalia le va a preparar las recetas.', recetaPlazoTxt_(ctx, datos_(c))].filter(String).join('\n\n'), charlaL);
        return;
      }
      cerrarTramite_(ctx, t, respuesta);
      return;
    }
  }
  // Quién escribe se pregunta UNA vez por charla (1.9.439). Caso real: la IA preguntó "¿es un turno para usted o para otra persona?", la persona contestó, y
  // al turno siguiente salió "¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?". Si ya se preguntó en esta charla (_qeQ), la
  // IA lo vuelve a preguntar y lo que contestó la persona lo dice claro ("para mí", "es para mi mamá"), lo anota el código: así la red de abajo lo frena.
  try {
    const dQe = datos_(c), idQe = dQe[ID_TRAMITE] = dQe[ID_TRAMITE] || {};
    if (respuesta && !r.listo && !r.derivar && !String(idQe.quien_escribe || '').trim() && dQe._qeQ === String(c.sesion_ts || '1') && QE_PREG_RE.test(respuesta)) {
      const uQe = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop(), qe = quienEscribeDeTexto_(uQe ? uQe.content : '');
      if (qe) { idQe.quien_escribe = qe; c.datos = JSON.stringify(dQe); delete c._datos; logError_(c.wa_id, 'quien_escribe_codigo', qe, short_(String(uQe.content), 120)); }
    }
  } catch (e) { console.error('quien escribe: ' + e); }
  try { // la IA promete mandar el pedido con la ficha a medias (1.9.488): no sale nada hasta terminarla, se le dice la verdad
    if (respuesta && !r.listo && !r.derivar && FICHA_PROMETE_RE.test(respuesta)) { const tPr = fichaRequisitoTxt_(c, cat, datos_(c)); if (tPr && !/\?/.test(respuesta)) { logError_(c.wa_id, 'ficha_promesa_quitada', String(datos_(c)._espera || ''), short_(respuesta, 200)); respuesta = tPr; } }
  } catch (e) { console.error('ficha promesa: ' + e); }
  try { const sv = respuesta ? sinDisculpaVacia_(respuesta, c.ultimo_in_ts ? (Date.now() - Number(c.ultimo_in_ts)) / 1000 : null) : respuesta; if (sv !== respuesta) { logError_(c.wa_id, 'disculpa_quitada', 'vacia', short_(respuesta, 200)); respuesta = sv; } } catch (e) { console.error('sinDisculpaVacia_: ' + e); }
  try { const sd = respuesta ? sinDisculpaYa_(respuesta) : respuesta; if (sd !== respuesta) { logError_(c.wa_id, 'disculpa_quitada', '', short_(respuesta, 200)); respuesta = sd; } } catch (e) { console.error('disculpa: ' + e); }
  try { // 1.9.514: "Disculpe" al empezar sin error del bot, y "no le entendí" cuando sí entendió
    const uD = (msgs || []).filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop();
    const anotoD = !!(r.datos && Object.keys(r.datos).some(function (k) { const v = r.datos[k]; return v && (typeof v !== 'object' || Object.keys(v).some(function (q) { return String(v[q] || '').trim(); })); }));
    const sm = respuesta ? sinDisculpaSinMotivo_(respuesta, uD ? uD.content : '', anotoD) : respuesta;
    if (sm !== respuesta) { logError_(c.wa_id, 'disculpa_quitada', 'sin_motivo', short_(respuesta, 200)); respuesta = sm; }
  } catch (e) { console.error('disculpa sin motivo: ' + e); }
  // Red de seguridad: la respuesta pide un dato que ya está cargado (nombre completo, número de afiliado) o que el bot nunca pide (DNI). Se rehace una vez con el modelo mayor; si sigue igual, se le saca esa parte.
  try {
    if (respuesta && !r.listo && !r.derivar && !pv && respuesta !== txt_('ficha_verif') && respuesta !== txt_('afiliado_invalido') && (pideDatoCargado_(respuesta, datos_(c), cat, c) || preguntaMedica_(respuesta))) {
      const dN = datos_(c), faltN = faltantes_(cat, dN, c.tramite);
      console.error('respuesta pide un dato ya cargado en ' + c.wa_id + ': ' + respuesta.slice(0, 120));
      logError_(c.wa_id, 'pide_dato_cargado', pideDatoCargado_(respuesta, datos_(c), cat, c) || (preguntaMedica_(respuesta) ? 'pregunta médica' : ''), respuesta.slice(0, 300));
      const sysN = sysMas_(systemIA_(c, cat), 'IMPORTANTE: tu mensaje anterior pedía un dato que ya está cargado (nombre y apellido, número de afiliado), que no se pide nunca (DNI o documento), o hacía preguntas médicas (desde cuándo, otros síntomas, cómo es el dolor). No pidas nada de eso de ninguna forma: no sos médico y solo se piden los datos del trámite. ' + (faltN.length ? 'Hacé solo la pregunta del próximo dato pendiente (' + faltN[0].f.campo + '), con palabras simples.' : (c.tramite ? 'No falta ningún dato obligatorio: cerrá con listo=true.' : 'Preguntale en qué le podés ayudar.')));
      let rN = null;
      [mayor || modTurno, modTurno].forEach(function (m) { if (!rN && m && Date.now() - tIni < TOPE_TURNO_MS + 30000) { const x = iaLlamar_(c.wa_id, m, sysN, tools, msgs, 'dato ya cargado'); if (x && String(x.respuesta || '').trim() && !pideDatoCargado_(String(x.respuesta), dN, cat, c) && !preguntaMedica_(String(x.respuesta))) rN = x; } });
      if (rN) {
        if (rN.datos) { const dX = datos_(c); mergeDatos_(cat, dX, c.tramite, rN.datos); c.datos = JSON.stringify(dX); delete c._datos; }
        respuesta = String(rN.respuesta).trim(); r.pregunta_campo = rN.pregunta_campo || ''; if (rN.listo && !faltN.length) r.listo = true;
      } else {
        const ora = respuesta.split(/(?<=[.?!])\s+/).filter(function (x) { return !pideDatoCargado_(x, dN, cat, c) && !preguntaMedica_(x); }).join(' ').trim();
        respuesta = /\?/.test(ora) ? ora : (ora ? ora + ' ' : '') + (c.tramite ? siguePregunta_(c, dN, faltN) : '¿En qué le puedo ayudar?');
        r.pregunta_campo = '';
      }
      // A23 (1.9.480): lo que queda no empalma dos preguntas ni repite "vamos de a poco" (caso real, 14/12 12:37: la respuesta rehecha juntaba la
      // pregunta vieja con la nueva y volvía a decir "Vamos de a poco, le voy pidiendo algunos datos por partes" a mitad del trámite)
      try { const yaPoco = msgs.some(function (x) { return x.role === 'assistant' && typeof x.content === 'string' && /de a poco|por partes/i.test(x.content); }), lim = sinEmpalme_(respuesta, yaPoco); if (lim && lim !== respuesta) { logError_(c.wa_id, 'empalme_quitado', '', short_(respuesta, 200)); respuesta = lim; } } catch (e) { console.error('empalme: ' + e); }
      if (r.listo && c.tramite && !faltantes_(cat, datos_(c), c.tramite).length) { cerrarTramite_(ctx, c.tramite, respuesta); return; }
    }
  } catch (e) { console.error('dato cargado: ' + e); }
  // La respuesta pregunta justo el dato que anotó en este mismo turno ("dolor de oído" ya dicho y le pregunta para qué necesita ver al otorrino): se rehace una vez
  try {
    let pc = String(r.pregunta_campo || '');
    if (!pc && c.tramite && cat[c.tramite] && /\?/.test(respuesta)) {
      // Sin pregunta_campo: si la pregunta nombra un campo que ya está anotado ("¿Para qué especialidad es la derivación? Ya me indicó otorrino, ¿es correcto?"), es ese campo
      const preg = norm_((String(respuesta).split(/\|\|?/).pop().match(/[^.?!]*\?/g) || []).join(' '));
      const dT = (datos_(c)[c.tramite]) || {};
      const hit = cat[c.tramite].campos.filter(function (f) { return f.campo.length >= 6 && String(dT[f.campo] || '').trim() && new RegExp('\\b' + norm_(f.campo.replace(/_/g, ' ')) + '\\b').test(preg); })[0];
      if (hit) pc = hit.campo;
      else if (/casad[oa].{0,40}(solter|viud|separad|divorciad)/.test(preg) && String(dT.estado_civil || '').trim()) pc = 'estado_civil';
      else if (DISP_PREG_RE.test(preg) && String(dT.disponibilidad || '').trim()) pc = 'disponibilidad';
      else if (MOTIVO_CAMPO[c.tramite] && /para qu[eé]/.test(preg) && String(dT[MOTIVO_CAMPO[c.tramite]] || '').trim()) pc = MOTIVO_CAMPO[c.tramite]; // "¿Para qué necesita la derivación a Dermatología?" con el motivo ya anotado (1.9.485) // "¿Me indica algunos días de la semana y si prefiere mañana o tarde?" (1.9.484) // "¿Su tía está casada, soltera, viuda o separada?" sin decir "estado civil"
      // "¿Me indica para qué la necesita? Ya me dijo que es por dolor de oído": se pregunta y se contesta sola; es el dato que anotó en este turno
      else if (/\bya me (dijo|coment[oó]|indic[oó]|cont[oó])\b/i.test(String(respuesta).split(/\|\|?/).pop()) && r.datos) pc = Object.keys(r.datos).filter(function (k) { return String(dT[k] || '').trim() && cat[c.tramite].campos.some(function (f) { return f.campo === k; }); })[0] || '';
    }
    // Medicación del turno: la pregunta es si toma y si va a necesitar recetas. Si contestó solo los remedios ("Clonazepam 0,25 por vértigo"), preguntar lo de las recetas no es repetir:
    // el freno la sacaba y quedaba sin saber si necesita recetas (4 de los 7 registros de medicación eran eso)
    if (pc === 'medicacion' && c.tramite === 'primera_vez' && !/receta|no tom|ningun|nada/i.test(String(((datos_(c)[c.tramite]) || {}).medicacion || ''))) pc = '';
    const yaCargadoAntes = pc && c.tramite && String(((datos0Turno_ || {})[pc]) || '').trim() && !/\b(otr[oa]s?|algo m[aá]s|alguna m[aá]s|adem[aá]s|correg|confirm)/i.test(respuesta); // ya estaba anotado antes de este turno (salvo que pida sumar otro o confirmar)
    if (respuesta && !r.listo && !r.derivar && !pv && pc && c.tramite && ((r.datos && String(r.datos[pc] || '').trim()) || yaCargadoAntes || (c._anotoCodigo && c._anotoCodigo[pc])) && String(((datos_(c)[c.tramite]) || {})[pc] || '').trim()) {
      const dQ = datos_(c), faltQ = faltantes_(cat, dQ, c.tramite);
      logError_(c.wa_id, 'pregunta_anotado', pc + ' = ' + String(((dQ[c.tramite]) || {})[pc] || '').slice(0, 80), respuesta.slice(0, 300));
      const sysQ = sysMas_(systemIA_(c, cat), 'IMPORTANTE: ' + pc + ' ya está anotado ("' + String(((dQ[c.tramite]) || {})[pc] || '').slice(0, 80) + '"): no lo preguntes de nuevo. ' + (faltQ.length ? 'Hacé solo la pregunta del próximo dato pendiente (' + faltQ[0].f.campo + ').' : 'No falta nada obligatorio: cerrá con listo=true.'));
      let rQ = null; // si el modelo de base vuelve a preguntar lo mismo, una vez más con el mayor
      [modTurno, mayor].forEach(function (m) { if (!rQ && m && Date.now() - tIni < TOPE_TURNO_MS + 30000) { const x = iaLlamar_(c.wa_id, m, sysQ, tools, msgs, 'ya anotado'); if (x && String(x.respuesta || '').trim() && x.pregunta_campo !== pc) rQ = x; } });
      logError_(c.wa_id, 'pregunta_anotado_' + (rQ ? 'frenada' : 'salio'), pc, rQ ? short_(String(rQ.respuesta), 200) : 'no se pudo rehacer: salió igual'); // para el informe: cuántas se frenaron y cuántas llegaron al paciente
      if (rQ) {
        if (rQ.datos) { const dX = datos_(c); mergeDatos_(cat, dX, c.tramite, rQ.datos); c.datos = JSON.stringify(dX); delete c._datos; }
        respuesta = String(rQ.respuesta).trim(); r.pregunta_campo = rQ.pregunta_campo || ''; if (rQ.listo && !faltantes_(cat, datos_(c), c.tramite).length) r.listo = true;
        if (r.listo) { cerrarTramite_(ctx, c.tramite, respuesta); return; }
      }
    }
  } catch (e) { console.error('ya anotado: ' + e); }
  try { const uU = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop(); respuesta = pulirRespuesta_(respuesta, c.tramite, datos_(c), cat, uU ? String(uU.content).split('\n').pop() : ''); } catch (e) {}
  // Derivación sin el motivo: la primera pregunta es para qué la necesita (de a una especialidad). Si la IA salta a quién la indicó o a la fecha, se cambia la pregunta.
  try {
    if (respuesta && !r.listo && !r.derivar && !pv && c.tramite === 'derivacion_especialista') {
      try { const uE = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop(), dE = datos_(c); if (uE && espJuntas_(dE, uE.content)) { c.datos = JSON.stringify(dE); delete c._datos; logError_(c.wa_id, 'orden_derivacion_esp', '', String(dE.derivacion_especialista.especialidad)); } } catch (e) {}
      const rO = ordenDerivacion_(respuesta, datos_(c), cat, !Object.keys(datos0Turno_ || {}).length);
      if (rO.campo) { logError_(c.wa_id, 'orden_derivacion', String(r.pregunta_campo || ''), respuesta.slice(0, 300)); respuesta = rO.texto; r.pregunta_campo = rO.campo; }
      if (rO.fechaJunta || rO.fecha) { const dD = datos_(c), vD = dD.derivacion_especialista = dD.derivacion_especialista || {}; if (rO.fechaJunta) vD._fechaJunta = 1; if (rO.fecha) vD.fecha_limite = rO.fecha; c.datos = JSON.stringify(dD); delete c._datos; }
    }
  } catch (e) { console.error('orden derivación: ' + e); }
  // Turno de primera vez con la ficha completa: lo primero que falta es la modalidad. Si la IA pregunta otra cosa (el motivo, "¿en qué le puedo ayudar?"), se rehace una vez; si sigue igual, va la pregunta de la guía.
  try {
    // Primera vez con la ficha sin completar: el aviso fijo (requisito, por única vez, los 4 temas) va antes de la primera pregunta, una vez por charla.
    // Lo que la IA haya escrito sobre la ficha o "para qué son los datos" se saca: si no, quedaba repetido.
    if (respuesta && !r.derivar && !pv && c.tramite === 'primera_vez') {
      const dI = datos_(c), sesI = String(c.sesion_ts || '1');
      const faltaFicha = faltantes_(cat, dI, 'primera_vez').some(function (x) { return x.tramite === 'primera_vez' && !/turno/i.test(String(x.f.tramo || '')); });
      // Solo cuando el turno de primera vez empieza en este mensaje: con la 1.9.353 salió en el medio de una ficha que ya venía de antes
      if (dI._ficha_intro !== sesI && faltaFicha && tramIni_ !== 'primera_vez') {
        dI._ficha_intro = sesI; c.datos = JSON.stringify(dI); delete c._datos;
        if (!(fichaSinc && fichaSinc.aviso)) { // si se encontró su ficha en la hoja, ya salió "Encontré su ficha..."
          const parcial = /planilla/.test(String((dI[ID_TRAMITE] || {}).ficha_clinica || ''));
          const resto = String(respuesta).split(/\s*\|\|?\s*/).map(function (x) {
            return /\?/.test(x) ? x.split(/(?<=[.!])\s+/).filter(function (o) { return /\?/.test(o) || !(/\bficha\b|vamos de a poco|por partes/i.test(o) || ZANAHORIA_RE.test(o)); }).join(' ').trim() : (/\bficha\b|vamos de a poco|por partes/i.test(x) || ZANAHORIA_RE.test(x) ? '' : x);
          }).filter(String).join(' || ');
          respuesta = txt_(parcial ? 'ficha_intro_turno_parcial' : 'ficha_intro_turno') + (resto ? ' || ' + resto : '');
        }
      }
    }
    // Turno: apenas eligió la modalidad, la demora va en este mismo mensaje (una sola vez). Con Haiku a veces no la decía y el paciente
    // se enteraba al final, o nunca; Pablo no tiene que escribirle para eso. Domicilio no tiene demora fija: no se dice nada.
    if (respuesta && !r.derivar && !presencialPausa_() && (c.tramite === 'primera_vez' || c.tramite === 'control')) { // con la pausa de presenciales, la pregunta de la modalidad ya dijo todo
      const dT = datos_(c)[c.tramite] || {}, modT = String(dT.modalidad || '');
      if (modT && !dT._demora_avisada && /presencial|virtual/i.test(modT)) {
        const pres = /presencial/i.test(modT);
        const ultB = msgs.filter(function (x) { return x.role === 'assistant'; }).map(function (x) { return typeof x.content === 'string' ? x.content : ''; }).pop() || '';
        const dijo = function (x) { return (pres ? /\bmes\b/ : /semana/).test(norm_(x)); }; // en control la demora va en la misma pregunta: no se repite
        if (!dijo(respuesta) && !dijo(ultB)) respuesta = txt_(pres ? 'demora_presencial' : 'demora_virtual') + ' ' + respuesta;
        dT._demora_avisada = 'si';
      }
    }
    // La fecha de nacimiento se pide al final del turno: sola ("Listo. ¿Cuál es su fecha de nacimiento?") no se entendía para qué. Va con el porqué y un ejemplo.
    if (respuesta && !r.derivar && !pv && esTurno_(c.tramite)) {
      const fN = faltantes_(cat, datos_(c), c.tramite)[0];
      if (fN && fN.f.campo === 'fecha_nacimiento' && /fecha de nacimiento|cu[aá]ndo naci/i.test(respuesta)) {
        const fam = !/^paciente/i.test(String((datos_(c)[ID_TRAMITE] || {}).quien_escribe || 'paciente'));
        const ora = respuesta.split(/(?<=[.?!])\s+/).filter(function (o) { return !/fecha de nacimiento|cu[aá]ndo naci|^(listo|perfecto|bien|gracias|muy bien)[.!,]*$/i.test(o.trim()); }).join(' ').trim();
        respuesta = (ora ? ora + ' ' : '') + txt_(fam ? 'fecha_turno_familiar' : 'fecha_turno');
        r.pregunta_campo = 'fecha_nacimiento';
      }
    }
    if (respuesta && !r.derivar && !pv && c.tramite === 'primera_vez') {
      const fM = faltantes_(cat, datos_(c), 'primera_vez')[0];
      if (fM && fM.f.campo === 'modalidad' && !/consultorio|presencial|virtual|en persona/i.test(respuesta)) {
        // Sin otra llamada a la IA: en los exámenes la rehecha también fallaba la mitad de las veces, y la pregunta es siempre la misma
        logError_(c.wa_id, 'modalidad', '', respuesta.slice(0, 300));
        respuesta = presencialPausa_() ? txt_('turnos_pausa_modalidad') : 'La doctora prefiere que la primera consulta sea en persona, en el consultorio. ¿Puede venir, o la prefiere virtual?'; // con la pausa, el texto de la pausa (antes ofrecía venir al consultorio)
        r.pregunta_campo = 'modalidad'; r.listo = false;
      }
    }
    // Presenciales en pausa: la pregunta de la modalidad va siempre con el texto de la pausa, también en control. La regla está en el prompt, pero la IA
    // a veces armaba la suya ("¿prefiere virtual o presencial? ... el presencial hoy tarda más de un mes") y el paciente elegía un presencial que no hay.
    const ultPausa = (msgs.filter(function (x) { return x.role === 'assistant'; }).map(function (x) { return typeof x.content === 'string' ? x.content : ''; }).pop() || '').indexOf(txt_('turnos_pausa_modalidad')) >= 0; // ya se la mandó: no se repite tal cual
    if (respuesta && !r.listo && !r.derivar && !pv && !ultPausa && presencialPausa_() && esTurno_(c.tramite) && respuesta.indexOf(txt_('turnos_pausa_modalidad')) < 0) {
      const fP = faltantes_(cat, datos_(c), c.tramite)[0];
      if (fP && fP.f.campo === 'modalidad' && (r.pregunta_campo === 'modalidad' || /\b(presencial|virtual|consultorio|en persona)\b/i.test(respuesta))) {
        const antes = String(respuesta).split(/\s*\|\|\s*|(?<=[.!?])\s+/).filter(function (o) { return o && !/\?/.test(o) && !/presencial|virtual|consultorio|en persona|demora|semana|\bmes\b/i.test(o); }).join(' ').trim();
        logError_(c.wa_id, 'modalidad_pausa', c.tramite, respuesta.slice(0, 300));
        respuesta = (antes ? antes + ' ' : '') + txt_('turnos_pausa_modalidad');
        r.pregunta_campo = 'modalidad';
      }
    }
    // La modalidad repetida sin respuesta (1.9.444): la primera vez va completa; la segunda, corta, solo con las opciones; la tercera no se insiste y
    // pasa a Pablo como "turno sin cerrar". Caso real: el paciente contestaba otra cosa (o mandaba la credencial) y recibía el texto largo una y otra vez.
    // Si en su último mensaje preguntó algo, lo que la IA le contesta (las frases sin pregunta) se conserva adelante de la pregunta corta.
    if (respuesta && !r.listo && !r.derivar && !pv && esTurno_(c.tramite)) {
      const fQ = faltantes_(cat, datos_(c), c.tramite)[0];
      if (fQ && fQ.f.campo === 'modalidad' && (r.pregunta_campo === 'modalidad' || (/\?/.test(respuesta) && /\b(presencial|virtual|consultorio|en persona)\b/i.test(respuesta)))) {
        const nQ = modalidadVez_(c);
        if (nQ >= 3) { turnoSinCerrar_(ctx); return; }
        if (nQ === 2) {
          const uQ = msgs.filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop(), larga = txt_('turnos_pausa_modalidad');
          const antesQ = uQ && /\?/.test(uQ.content) ? String(respuesta).split(larga).join(' ').split(/\s*\|\|\s*|(?<=[.!?])\s+/).filter(function (o) { return o && !/\?/.test(o); }).join(' ').trim() : '';
          logError_(c.wa_id, 'modalidad_repetida', c.tramite, 'segunda vez: va la pregunta corta');
          respuesta = (antesQ ? antesQ + ' ' : '') + modalidadCorta_();
          r.pregunta_campo = 'modalidad';
        }
      }
    }
    // Alimentación y antecedentes familiares: la pregunta la arma el código, no la IA. La guía de Tramites pide una sola pregunta con la lista
    // (y el ejemplo de respuesta en alimentación) y, en antecedentes, una sola pregunta más por lo que falte. La IA a veces la partía en una por
    // enfermedad ("¿familiar con cáncer?", después "¿demencia?") o sacaba el ejemplo ("cuénteme cómo come en una semana común"): más mensajes y
    // respuestas que después no se podían repartir.
    // Pregunta de un tema que no toca: la IA saltó a alimentación con antecedentes familiares, vacunas y hábitos sin contestar (y el aviso de la
    // mitad no salía, porque la ficha seguía en salud). Si el que toca es un bloque armado por código, va esa pregunta; si no, lo rehace el modelo mayor.
    if (respuesta && !r.listo && !r.derivar && !pv && (c.tramite === 'primera_vez' || c.tramite === FICHA_T)) {
      try {
        const fO = faltantes_(cat, datos_(c), c.tramite)[0], ultO = String(respuesta).split(/\|\|?/).pop();
        const trO = function (k) { const f = cat[c.tramite].campos.filter(function (x) { return x.campo === k; })[0]; return f ? parseInt(f.tramo, 10) || 0 : 0; };
        const saltoA = fO && fO.tramite === c.tramite && /\?/.test(ultO) ? Object.keys(BLOQUE_ITEMS).filter(function (k) { return trO(k) > (parseInt(fO.f.tramo, 10) || 0) && bloqueAbierto_(k, ultO); })[0] : '';
        if (saltoA) {
          logError_(c.wa_id, 'fuera_de_orden', fO.f.campo + ' -> ' + saltoA, respuesta.slice(0, 300));
          const pO = preguntaBloque_(c, cat, respuesta, true);
          if (pO) { respuesta = pO; r.pregunta_campo = ''; }
          else {
            const sysO = sysMas_(systemIA_(c, cat), 'IMPORTANTE: tu mensaje preguntaba por un tema que todavía no toca. Seguí el orden de la ficha: preguntá ahora por ' + fO.f.campo + ' (' + fO.f.tramo + '), con su guía. Si antes agradecías o comentabas algo de lo que contestó, mantenelo en pocas palabras.');
            const rO = iaLlamar_(c.wa_id, mayor || modTurno, sysO, tools, msgs, 'fuera de orden');
            if (rO && String(rO.respuesta || '').trim() && !(function (u) { return Object.keys(BLOQUE_ITEMS).some(function (k) { return trO(k) > (parseInt(fO.f.tramo, 10) || 0) && bloqueAbierto_(k, u); }); })(String(rO.respuesta))) { respuesta = String(rO.respuesta).trim(); r.pregunta_campo = rO.pregunta_campo || ''; }
          }
        }
      } catch (e) { console.error('fuera de orden: ' + e); }
      const pB = preguntaBloque_(c, cat, respuesta);
      if (pB) { respuesta = pB; r.pregunta_campo = ''; }
    }
  } catch (e) { console.error('modalidad: ' + e); }
  // Pedido "todo junto": si hay un texto junto_<trámite> (hoja Textos), una sola vez se le pide contar todo el pedido en un mensaje (escrito o audio) y el modelo mayor lo reparte; lo que falte se pregunta de a uno
  try {
    const tJ = c.tramite, txJ = tJ ? txtOpt_('junto_' + tJ) : '';
    if (txJ && cat[tJ] && respuesta && /\?/.test(respuesta) && !r.listo && !r.derivar && !pv && !fichaSoporte && respuesta !== txt_('ficha_verif') && respuesta !== txt_('afiliado_invalido')) {
      const dJ = datos_(c);
      juntoSesion_(dJ, c);
      if (!(dJ._junto && dJ._junto[tJ])) {
        const faltJ = faltantes_(cat, dJ, tJ);
        if (faltJ.length >= 3 && faltJ.every(function (x) { return x.tramite === tJ; })) {
          const ss = respuesta.split(/(?<=[.?!])\s+/);
          let kq = ss.length - 1; while (kq >= 0 && !/\?/.test(ss[kq])) kq--;
          const intro = ss.slice(0, Math.max(0, kq)).filter(function (x) { return !/de a poco|por partes|de a un[oa]\b/i.test(x); }).join(' ').trim(); // "vamos de a poco" contradice el pedido de contar todo junto
          respuesta = (intro ? intro + ' || ' : '') + txJ;
          r.pregunta_campo = '';
          dJ._junto = dJ._junto || {}; dJ._junto._s = String(c.sesion_ts || ''); dJ._junto[tJ] = 'pedido';
          c.datos = JSON.stringify(dJ); delete c._datos;
        }
      }
    }
  } catch (e) { console.error('todo junto: ' + e); }
  // Botones solo si ese campo todavía no tiene valor: a veces el modelo deja el campo que el paciente acaba de contestar
  // (por ejemplo quien_escribe) y la pregunta ya es otra ("¿Cómo se llama?"), y los botones viejos volvían a aparecer.
  let campoPreg = String(r.pregunta_campo || '').trim();
  if (!campoPreg && /\bsexo\b/i.test(respuesta) && (!c.tramite || (cat[c.tramite] && cat[c.tramite].campos.some(function (f) { return f.campo === 'sexo'; })))) campoPreg = 'sexo'; // si pregunta el sexo, siempre con botones
  if (!campoPreg && QE_PREG_RE.test(respuesta) && !String((datos_(c)[ID_TRAMITE] || {}).quien_escribe || '').trim()) campoPreg = 'quien_escribe'; // "¿es para usted o escribe por otra persona?": siempre con botones aunque el modelo no lo marque
  if (!campoPreg && c.tramite && respuesta && (String(respuesta).match(/\?/g) || []).length === 1 && !r.listo && !r.derivar) { // el modelo olvidó pregunta_campo: si lo que pregunta es el próximo dato con opciones que falta, van los botones igual
    try {
      const f1 = faltantes_(cat, datos_(c), c.tramite)[0];
      if (f1 && f1.f.opciones && String(f1.f.opciones).split('|').length >= 2 && !/^(sexo|nombre_apellido|nro_afiliado|puede_[a-z_]+|caida_ultimo_anio|baston_andador|mareos|alteraciones_visuales|convivencia)$/.test(f1.f.campo)) {
        const pal = String(f1.f.campo).split('_').filter(function (w) { return w.length >= 4; });
        const HINT = { tabaquismo: /fum/i, actividad_fisica: /actividad|ejercicio/i, convivencia: /vive con|con qui[eé]n/i, tipo_domicilio: /d[oó]nde vive/i, caida_ultimo_anio: /ca[ií]d/i, baston_andador: /bast[oó]n|andador/i, alteraciones_visuales: /vista|visual/i, puede_dinero: /dinero/i, puede_telefono_uso: /tel[eé]fono/i, puede_compras: /compras/i, puede_medicacion_sola: /medicaci[oó]n|medicamentos/i, puede_transporte: /transporte|viajar/i, puede_cocina: /cocin/i };
        const ok = (HINT[f1.f.campo] && HINT[f1.f.campo].test(respuesta)) || pal.some(function (w) { return respuesta.toLowerCase().indexOf(w.slice(0, Math.max(4, w.length - 2))) >= 0; });
        if (ok && !(f1.f.campo === 'tipo_domicilio' && /direcci[oó]n|calle/i.test(respuesta))) campoPreg = f1.f.campo; // "¿cuál es la dirección donde vive?" no es el tipo de domicilio
      }
    } catch (e) {}
  }
  try { // queda anotado que en esta charla ya se le preguntó quién escribe (con cualquier redacción): no se repite
    if (respuesta && QE_PREG_RE.test(respuesta)) { const dQ = datos_(c); if (!String((dQ[ID_TRAMITE] || {}).quien_escribe || '').trim() && dQ._qeQ !== String(c.sesion_ts || '1')) { dQ._qeQ = String(c.sesion_ts || '1'); c.datos = JSON.stringify(dQ); delete c._datos; } }
  } catch (e) { console.error('quien escribe, marca: ' + e); }
  try { if (respuesta && !r.listo && !r.derivar) { const av = avanceFicha_(c, cat, r.pregunta_campo, respuesta); if (av) respuesta = av + '\n\n' + respuesta; } } catch (e) { console.error('avance ficha: ' + e); }
  if (c._sintAviso && respuesta && !/anot|para la dra|se lo (paso|digo|cuento) a la dra/i.test(respuesta)) { respuesta = txt_('sintoma_anotado') + ' ' + respuesta; } delete c._sintAviso; // 1.9.514
  if (ctx._previo) { respuesta = ctx._previo + (respuesta ? ' || ' + respuesta : ''); ctx._previo = ''; } // el aviso de la ficha: una parte más, que se junta con la pregunta si entra
  const partesR = juntarPartes_(String(respuesta || '').split(/\s*\|\|?\s*/).map(function (x) { return x.trim(); }).filter(Boolean));
  // Lo que va antes de la pregunta entra en el mismo mensaje si todo junto no pasa de 1000 letras (el texto de un mensaje con botones admite 1024): un mensaje menos que pagar
  if (partesR.length > 1 && partesR.join('\n\n').length <= (Number(prop_('PARTIR_BOTONES')) || 1000)) { const todo = partesR.join('\n\n'); partesR.length = 0; partesR.push(todo); }
  if (partesR.length) { respuesta = partesR.pop(); partesR.forEach(function (x) { botText_(ctx, x); }); } // la última lleva los botones, si hay (si eran cortas, ya van juntas en una)
  const dd2 = datos_(c);
  const yaTiene = !!campoPreg && [ID_TRAMITE, c.tramite].some(function (tt) { return tt && dd2[tt] && String(dd2[tt][campoPreg] || '').trim() !== ''; });
  if (campoPreg === 'tipo_domicilio' && /direcci[oó]n|calle/i.test(respuesta)) campoPreg = ''; // pregunta la dirección: los botones de tipo de domicilio no van
  if (campoPreg && bloqueAbierto_(campoPreg, respuesta)) campoPreg = ''; // pregunta abierta del bloque: sin botones (la guía de la hoja ya lo pide)
  if (/^vac_/.test(campoPreg)) campoPreg = ''; // vacunas: siempre pregunta abierta, sin botones (un Sí/No no dice cuál se dio)
  if (respuesta && campoPreg && !yaTiene && enviarConOpciones_(ctx, campoPreg, respuesta)) return;
  if (respuesta) {
    // Pregunta o aviso sin botones: los botones de la pregunta anterior ya no valen
    try { CacheService.getScriptCache().put('opc_' + c.wa_id, JSON.stringify({ campo: '', n: 0, uts: c.ultimo_ts }), 21600); } catch (e) {}
    botText_(ctx, respuesta);
  }
}

/* ===================== Avance de la ficha por temas =====================
 * La ficha es larga: al pasar de un tema al siguiente, una línea antes de la pregunta ("Listo con los datos básicos. Quedan 3 temas: ...")
 * y, una vez, "Vamos por la mitad" con la posibilidad de cortar, al terminar salud y antecedentes (Nico: ahí, no más adelante; antes iba por cantidad de preguntas y salía tarde). Temas: datos básicos (tramos 1-2), salud y antecedentes (3-6),
 * alimentación y hábitos (7-8), el día a día (9-11) y, en el turno de primera vez, el turno.
 */
const PEDIDO_CORTO = { receta: 'las recetas', insumos: 'los pañales o apósitos', primera_vez: 'el turno', control: 'el turno de control', estudios: 'la orden de estudios', derivacion_especialista: 'la derivación', otra_orden: 'la otra orden' };
const FICHA_TEMAS = ['los datos básicos', 'salud y antecedentes', 'alimentación y hábitos', 'el día a día', 'el turno'];
function temaFicha_(tramo) {
  if (/turno/i.test(String(tramo || ''))) return 4;
  const n = parseInt(String(tramo || ''), 10);
  return !n || n <= 2 ? 0 : n <= 6 ? 1 : n <= 8 ? 2 : 3;
}
/** La línea de avance para este mensaje ('' si no toca). Guarda en datos._av lo ya avisado. */
function avanceFicha_(c, cat, campo, texto) {
  const t = c.tramite;
  if ((t !== FICHA_T && t !== 'primera_vez') || !cat[t]) return '';
  const d = datos_(c);
  const falt = faltantes_(cat, d, t).filter(function (x) { return x.tramite === t; });
  if (!falt.length) return '';
  const tema = temaFicha_(falt[0].f.tramo);
  // 1.9.514: si la pregunta de este mensaje es de un tema anterior (las vacunas, que no son obligatorias, se preguntan después de los antecedentes),
  // todavía no se dice "Listo con salud y antecedentes": el aviso sale con la primera pregunta del tema nuevo. Caso real (10/12 y 16/12).
  const fC = campo ? (cat[t].campos || []).filter(function (x) { return x.campo === String(campo); })[0] : null;
  const temaPreg = fC ? temaFicha_(fC.tramo) : /vacun/i.test(String(texto || '')) ? 1 : -1;
  if (temaPreg >= 0 && temaPreg < tema) return '';
  const av = d._av && d._av.t === t ? d._av : { t: t, tema: tema, mitad: tema >= 2 }; // al empezar (o en otro trámite) no se avisa nada: el primer mensaje ya dice los temas. Si ya arranca pasada la mitad (ficha con datos de antes, o el turno después de la ficha), la mitad no se avisa
  const out = [];
  if (tema > av.tema) {
    const resto = falt.map(function (x) { return temaFicha_(x.f.tramo); }).filter(function (x, i, v) { return v.indexOf(x) === i; }).sort();
    const y = function (xs) { return xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]; };
    const mitad = !av.mitad && av.tema <= 1 && tema >= 2;
    if (mitad) av.mitad = true;
    // 1.9.514: "vamos por la mitad" y "Último tema" juntos se contradecían ("Listo con salud y antecedentes, vamos por la mitad. Último tema: alimentación"):
    // con un solo tema por delante va solo "Falta un último tema"; la mitad, solo si quedan dos o más. Textos editables en la hoja Textos.
    const hecho = FICHA_TEMAS[av.tema], temas = y(resto.map(function (k) { return FICHA_TEMAS[k]; }));
    out.push(resto.length === 1 ? txt_('ficha_avance_ultimo').replace('{HECHO}', hecho).replace('{TEMA}', temas)
      : txt_(mitad ? 'ficha_avance_mitad' : 'ficha_avance').replace('{HECHO}', hecho).replace('{N}', String(resto.length)).replace('{TEMAS}', temas));
    // Lo que pidió además queda a la vista, en el mismo mensaje: una familiar escribió tres pedidos y no supo si se habían anotado
    const cola = (t === FICHA_T && d._espera ? [d._espera] : []).concat(pendientesList_(c)).filter(function (x, i, v) { return x && x !== t && x !== FICHA_T && v.indexOf(x) === i; });
    if (cola.length) out.push('Después seguimos con ' + y(recetaAlFinal_(cola).map(function (x) { return PEDIDO_CORTO[x] || etiquetaPedido_(x); })) + '.');
    if (mitad) out.push('Si necesita cortar, seguimos cuando me escriba.');
  }
  av.tema = Math.max(av.tema, tema);
  d._av = av; c.datos = JSON.stringify(d); delete c._datos;
  return out.join(' ');
}
/** El pedido "todo junto" se ofrece una vez por charla: en una charla nueva (otro día, o "reiniciar sin borrar") se puede ofrecer de nuevo. */
function juntoSesion_(d, c) {
  if (d && d._junto && String(d._junto._s || '') !== String(c.sesion_ts || '')) delete d._junto;
}

/** La pregunta de quién escribe, con cualquier redacción: "¿La consulta es para usted, o escribe por otra persona...?", "¿es un turno para usted o para otra
 *  persona?", "¿escribe por un familiar o es para usted?". Antes se reconocía solo la primera forma y la repetición con otras palabras pasaba. */
const QE_PREG_RE = /para usted[^?]*\b(otra persona|otro paciente|familiar|cuidador|alguien m[aá]s)|\b(otra persona|un familiar|familiar|cuidador|alguien m[aá]s)\b[^?.]*\bpara usted\b/i;
/** Quién escribe, si el mensaje lo dice claro: 'paciente', 'familiar' o 'cuidador'; '' si no (lo lee la IA). Solo para no repetir la pregunta. */
function quienEscribeDeTexto_(texto) {
  const t = ' ' + norm_(String(texto || '')) + ' ';
  if (t.length > 160) return '';
  const fam = / (para|por|de) (mi|mis|el|la|un|una) (mama|papa|madre|padre|esposo|esposa|marido|mujer|senora|hijo|hija|hermano|hermana|tio|tia|abuelo|abuela|suegro|suegra|nieto|nieta|pareja|familiar|cunado|cunada|yerno|nuera|sobrino|sobrina|vecino|vecina|amigo|amiga) /.test(t);
  const cuid = / (soy|como) (el |la |su )?(cuidador|cuidadora|enfermero|enfermera|acompanante) | (persona|senor|senora|paciente) (que|a quien) cuido /.test(t);
  const yo = / para mi | soy yo | yo mismo | yo misma | es mio | para un servidor | soy (el|la) paciente | para mi persona /.test(t.replace(/ para mi (mama|papa|madre|padre|espos[oa]|marido|mujer|senora|hij[oa]|herman[oa]|ti[oa]|abuel[oa]|suegr[oa]|niet[oa]|pareja|familiar|cunad[oa]|yerno|nuera|sobrin[oa]|vecin[oa]|amig[oa]) /g, ' '));
  if ((fam ? 1 : 0) + (cuid ? 1 : 0) + (yo ? 1 : 0) !== 1) return ''; // nada claro, o dice dos cosas: lo lee la IA
  return fam ? 'familiar' : cuid ? 'cuidador' : 'paciente';
}
/** ¿La respuesta le pide al paciente un dato que ya está cargado (nombre completo, número de afiliado) o que el bot no pide nunca (DNI, si ningún trámite lo tiene como campo)? */
/** Qué dato ya cargado pide la respuesta ('' si ninguno): el nombre del campo, para que el registro diga cuál era (antes salía vacío). */
/** El nombre de la persona atendida pedido con otras palabras (1.9.451): "¿Cómo se llama su mamá?", "¿Cuál es el nombre de la paciente?". Caso real: escribía
 *  un familiar, el nombre ya estaba cargado y se lo volvió a preguntar; contestó otra cosa y el bot dijo "Disculpe, ya lo tengo anotado". El nombre de
 *  quien escribe ("¿Cómo se llama usted?") no entra: ese sí se pregunta. */
const PIDE_NOMBRE_PAC_RE = /c[oó]mo se llama (?:su|la|el) (?:mam[aá]|pap[aá]|madre|padre|esposo|esposa|marido|mujer|hij[oa]|abuel[oa]|t[ií][oa]|herman[oa]|suegr[oa]|familiar|paciente|persona)|(?:cu[aá]l es el |me (?:dice|indica|pasa) el )?nombre(?: completo)? de (?:su|la|el) (?:mam[aá]|pap[aá]|madre|padre|esposo|esposa|marido|mujer|hij[oa]|abuel[oa]|t[ií][oa]|herman[oa]|suegr[oa]|familiar|paciente|persona)/i;
/** "Disculpe, ya lo tengo anotado": el bot no se disculpa por tener un dato (1.9.451). Se saca esa frase; si la oración sigue con una pregunta, queda la pregunta. */
function sinDisculpaYa_(texto) {
  const t = String(texto || ''), ya = /\bya (?:lo |la |los |las |eso |su [a-zñáéíóú]+ |el [a-zñáéíóú]+ )?(?:tengo|ten[ií]a|est[aá]|qued[oó])\b|\b(?:anotad|registrad|cargad)[oa]s?\b/i;
  const out = t.split(/(?<=[.!?])\s+/).map(function (o) {
    if (!/^disculp(?:e|en|á)\b/i.test(o) || !ya.test(o)) return o;
    if (!/\?/.test(o)) return '';
    const resto = o.replace(/^disculp\w*[^,.]*,\s*ya[^,]*,\s*/i, '');
    return resto === o ? o : resto.replace(/^([¿¡]?)(\S)/, function (m, x, y) { return x + y.toUpperCase(); });
  }).filter(String).join(' ').trim();
  return out || t;
}
/** 1.9.490: "Disculpe la demora" sin demora real (el paciente escribió hace menos de 5 minutos) y "Lo siento, con gusto lo anoto" (lamentar y "con gusto" en la misma frase) se sacan. Una disculpa que no corresponde suena a robot. seg = segundos desde el último mensaje del paciente. */
/** 1.9.514: "Disculpe, Mónica. No tengo el horario de Natalia para darle." y "Disculpe, no le entendí bien" con un mensaje claro (casos reales 16/12).
 *  - "Disculpe" (con el nombre o sin él) al empezar se saca si el paciente no se quejó de un error del bot ("ya le dije", "está mal", "no es así"…).
 *  - "No le entendí" se saca si la IA anotó algún dato de lo que dijo o si la respuesta no le pide que lo repita o lo aclare: entonces sí entendió. */
const QUEJA_BOT_RE = /ya (le|te) (dije|cont[eé]|mand[eé]|escrib[ií])|est[aá] mal|no es as[ií]|no es eso|se equivoc|equivocad|otra vez|de nuevo|no (me )?entiende|no le dije|le dije que|no (era|es) (eso|lo que)|no pregunt[eé]|cu[aá]ntas veces|no (me )?escucha|confund/i;
function sinDisculpaSinMotivo_(texto, ult, anoto) {
  const t0 = String(texto || '');
  let t = t0;
  const pideRepetir = /repet|de nuevo|otra vez|me lo (vuelve a |puede )?(decir|escribir|aclarar|explicar)|me (aclara|explica|lo aclara)|puede aclarar|a qu[eé] se refiere|qu[eé] quiso decir/i.test(t);
  if (anoto || !pideRepetir) t = t.replace(/(^|[.!?]\s+)(?:disculp\w*,?\s*)?no (?:le |lo |la )?(?:entend[ií]|comprend[ií])(?: (?:bien|muy bien|del todo))?(?: (?:lo que|su mensaje)[^.!?]*)?[.!,]\s*/i, '$1');
  if (!QUEJA_BOT_RE.test(String(ult || ''))) t = t.replace(/^\s*(?:disculp(?:e|en|á)|perd[oó]n(?:e|eme)?)(?:,\s*[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)?\s*[.,!]\s*(?!\s*(?:tiene raz[oó]n|no me qued[oó]|no (?:le |lo |la )?(?:entend|comprend)))/i, '');
  if (t === t0) return t0;
  t = t.replace(/^\s+/, '').replace(/^([¿¡]?)([a-zñáéíóú])/, function (m, x, y) { return x + y.toUpperCase(); });
  return t.trim() ? t : t0;
}
function sinDisculpaVacia_(texto, seg) {
  let t = String(texto || '');
  if (seg != null && seg < 300) t = t.replace(/(^|[.!?]\s+)(?:disculp\w+|perd[oó]n\w*)(?: (?:por|la|por la|por su))* (?:demora|tardanza|espera)\b[^.!?,]*[.!,]?\s*/gi, '$1');
  t = t.replace(/(^|[.!?]\s+)(?:lo siento|lamento (?:mucho )?(?:eso|escuchar eso|lo que le pas[oó]))(?: mucho)?,\s*(con gusto)/gi, function (m, a, g) { return a + 'C' + g.slice(1); });
  if (t === String(texto || '')) return t; // sin cambios: tal cual (antes ponía mayúscula igual)
  t = t.replace(/^\s+/, '').replace(/^([¿¡]?)([a-zñáéíóú])/, function (m, x, y) { return x + y.toUpperCase(); });
  return t.trim() ? t : String(texto || '');
}
function pideDatoCargado_(texto, d, cat, c) {
  const id = (d && d[ID_TRAMITE]) || {};
  const t = String(texto || '').split(/(?<=[.?!])\s+/).filter(function (o) { return /\?/.test(o) || !/\bya (lo )?(tengo|est[aá]|qued[oó])|anotad|registrad|cargad/i.test(o); }).join(' '); // "Ya tengo su número de afiliado." no lo está pidiendo
  if (!/\?|necesito|me podr[ií]a|me indica|me dice|dígame|diga/i.test(t)) return false;
  const conDni = Object.keys(cat || {}).some(function (k) { return cat[k].campos.some(function (f) { return /^(dni|documento)$/.test(f.campo); }); });
  if (!conDni && /\b(dni|documento|n[uú]mero de documento)\b/i.test(t)) return 'dni';
  if (String(id.nombre_apellido || '').trim() && (/nombre\s+(completo|y apellido)|apellido y nombre/i.test(t) || PIDE_NOMBRE_PAC_RE.test(t)) && !(id.ficha_preg && !id.ficha_chk)) return 'nombre_apellido';
  if (String(id.fecha_nacimiento || '').trim() && /fecha de nacimiento|cu[aá]ndo naci[oó]|qu[eé] d[ií]a naci/i.test(t)) return 'fecha_nacimiento';
  if (String(id.quien_escribe || '').trim() && QE_PREG_RE.test(t)) return 'quien_escribe'; // ya se sabe quién escribe
  if (d && d._dirQ && /tel[eé]fono/i.test(t) && /contacto|otro|distinto|alternativ/i.test(t)) return 'otro_telefono'; // ya se le ofreció con la dirección
  if (String(id.mail || '').trim() && /correo|mail|e-mail/i.test(t) && !/confirm/i.test(t)) return 'mail';
  // Datos de la ficha ya contestados (1.9.462). Caso real (11/12): peso y altura se preguntaron 4 veces, alergias, medicación y antecedentes
  // familiares 2; la red solo miraba la identificación. Solo del trámite en curso (la ficha o la de primera vez)
  const dt = (d && c && d[c.tramite]) || {}, ll = function (k) { return !!String(dt[k] || '').trim(); };
  if (c && (c.tramite === FICHA_T || c.tramite === 'primera_vez')) {
    if (ll('peso') && ll('altura') && /cu[aá]nto (pesa|mide)/i.test(t)) return 'peso';
    if (ll('alergias') && /\balergi/i.test(t)) return 'alergias';
    if (ll('medicacion') && /\b(toma|tomar|usa)\b[^?]*\b(medicaci[oó]n|medicamentos?|remedios?)\b/i.test(t) && !/otr[oa]|algo m[aá]s|adem[aá]s/i.test(t)) return 'medicacion';
    if (['fam_cardiovascular', 'fam_diabetes', 'fam_cancer', 'fam_demencia'].every(ll) && /familia directa|padres, hermanos|enfermedad(es)? de la familia/i.test(t)) return 'antecedentes familiares';
    // 1.9.504: estado civil, estudios y sexo ya contestados. Caso real (16/12): "¿Cuál es su estado civil? Ya tengo anotado que es separada, así que
    // ¿puedo confirmar su nivel de estudios?": la IA preguntaba el dato cargado y el que faltaba en el mismo mensaje
    if (ll('estado_civil') && /estado civil|\b(casad|solter|viud|divorciad|separad)[oa]s?\b[^?]*\?/i.test(t.split(/(?<=[.?!])\s+/).filter(function (o) { return /\?/.test(o); }).join(' '))) return 'estado_civil';
    if (ll('escolaridad') && /nivel de estudios|hasta qu[eé] (grado|a[nñ]o) (estudi|lleg)|escolaridad|estudios (alcanz|termin|complet)/i.test(t.split(/(?<=[.?!])\s+/).filter(function (o) { return /\?/.test(o); }).join(' '))) return 'escolaridad';
    if (ll('sexo') && /\bsu sexo\b|cu[aá]l es (su|el) sexo|\bes (usted )?(hombre|mujer)\b/i.test(t)) return 'sexo';
  }
  if (String(id.nro_afiliado || '').replace(/\D/g, '').length >= 12 && /n[uú]mero de afiliad|nro\.? de afiliad/i.test(t) && !(id.ficha_preg && !id.ficha_chk) && !/NOMBRE_DISTINTO|FUERA_PADRON/.test(String(id.verif_afiliado || ''))) return 'nro_afiliado';
  return false;
}

/** Modalidad de la primera consulta pedida por el bot para este afiliado (hoja S_primera_vez), o ''. Caché 10 min. */
function modalidadPrimera_(afil) {
  const a = String(afil || '').replace(/\D/g, '').slice(0, 12);
  if (a.length !== 12) return '';
  const cache = CacheService.getScriptCache(), k = 'modp_' + a;
  try { const hit = cache.get(k); if (hit !== null) return hit === '-' ? '' : hit; } catch (e) {}
  let out = '';
  try {
    const sh = ss_().getSheetByName('S_primera_vez');
    if (sh && sh.getLastRow() >= 2) {
      const v = sh.getDataRange().getValues(), hd = v[0].map(String), ia = hd.indexOf('nro_afiliado'), im = hd.indexOf('modalidad');
      if (ia >= 0 && im >= 0) for (let i = v.length - 1; i >= 1; i--) if (String(v[i][ia]).replace(/\D/g, '').slice(0, 12) === a && String(v[i][im]).trim()) { out = String(v[i][im]).trim().toLowerCase(); break; }
    }
  } catch (e) {}
  try { cache.put(k, out || '-', 600); } catch (e) {}
  return out;
}

/** Arreglos de texto fijos sobre la respuesta de la IA (también los aplica el examen, para medir lo que de verdad le llega al paciente):
 *  - pedidos de Natalia o la Dra.: se saca el aviso "Pablo le va a asignar el turno" (Haiku copia el primer ejemplo de la regla CAMINO);
 *  - primera vez con la ficha ya completa: se saca "primero tenemos que completar la ficha". */
function pulirRespuesta_(respuesta, t, d, cat, ultUser) {
  let out = String(respuesta || '');
  if (!out) return out;
  const partes = out.split(/\s*\|\|\|?\s*/);
  const destR = t && cat[t] ? cat[t].destino : '';
  const fcl = String(((d || {})[ID_TRAMITE] || {}).ficha_clinica || '').trim();
  const fichaOk = t === 'primera_vez' && /^si/i.test(fcl) && !/^si \(planilla\)$/i.test(fcl);
  const sacar = function (x) {
    if (/(^|[.!?]\s+)(por favor,?\s*)?resp[oó]nda(me)? (solo|solamente|s[oó]lo) (eso|esto|a eso)\s*[.!]?\s*$/i.test(x)) return true; // suena a reto: la pregunta ya alcanza
    if (destR && destR !== 'Pablo' && /\bPablo\b/.test(x)) return true;
    if (fichaOk && /complet\w*\s+(la|su)\s+ficha|tenemos que completar/i.test(x)) return true;
    if ((t === 'primera_vez' || t === 'control' || t === FICHA_T) && ultUser !== undefined && norm_(ultUser).split(' ').filter(String).length <= 3 && /(^|[.!?]\s*)(lo siento( mucho)?( por su p[eé]rdida)?|lamento (mucho )?(su|la) p[eé]rdida|mis (sinceras )?condolencias|siento mucho (su|la) p[eé]rdida)\s*[.!]/i.test(x)) return true; // pésame en un dato de la ficha ("viudo"): es un dato, no se comenta
    return false;
  };
  const quedan = partes.map(function (pt) {
    if (!sacar(pt)) return pt;
    if (!/\?/.test(pt)) return ''; // un aviso entero que no corresponde: afuera
    return pt.split(/(?<=[.?!…])\s+/).filter(function (o) { return !sacar(o); }).join(' ').trim(); // si trae la pregunta, solo se saca la frase
  }).filter(function (x) { return String(x).trim(); });
  return quedan.length ? quedan.join(' || ') : out;
}

/** ¿La IA anotó como nombre del paciente el de OTRA persona que el mensaje presenta ("por mi marido, Jorge, que también necesita")? Solo si ya había un paciente
 *  identificado que escribía por sí mismo, el nombre nuevo no comparte ninguna palabra con el anterior y el mensaje dice para quién y que es otra cosa (ahora, también, otro). */
function otroPacientePorNombre_(r, idAntes, texto) {
  if (!r || r.nuevo_paciente) return false;
  const ant = String((idAntes || {}).nombre_apellido || '').trim(), nue = String((r.datos || {}).nombre_apellido || '').trim();
  if (!ant || !nue) return false;
  const qe = String((idAntes || {}).quien_escribe || '').trim();
  if (qe && !/^paciente/i.test(qe)) return false; // ya escribía un familiar: un nombre distinto puede ser una corrección, no otro paciente
  const ws = function (x) { return norm_(x).split(' ').filter(function (w) { return w.length >= 3; }); }, a = ws(ant), n = ws(nue);
  if (!n.length || n.some(function (w) { return a.indexOf(w) >= 0; })) return false;
  const t = String(texto || '');
  return /\b(?:por|para)\s+(?:mi|su)\s+(?:mam[aá]|pap[aá]|madre|padre|esposo|esposa|marido|mujer|hij[oa]|abuel[oa]|t[ií][oa]|herman[oa]|suegr[oa]|pareja|vecin[oa]|amig[oa]|cu[ñn]ad[oa]|prim[oa]|sobrin[oa])\b/i.test(t) &&
    /\b(?:ahora|tambi[eé]n|otr[ao]s?)\b/i.test(t);
}

/** ¿Es para otra persona, aunque la IA no lo marque? (1.9.461) Caso real (11/12): la paciente ya identificada escribió "Necesito recetas para un familiar"
 *  y, a "¿Son para la misma persona de las recetas de ayer, o para otra?", contestó "Para" y el nombre del marido. Nada de eso abría otro paciente
 *  (la red pedía "mi marido" o "su mamá"): todo quedó con la identidad de ella (el nombre de él con el afiliado de ella, a Soporte; la ficha de él
 *  mezclada con la de ella) y la receta de él terminó "junto con la solicitud anterior" de ella. Dos casos:
 *  1) el bot preguntó si era para la misma persona o para otra, y el mensaje nombra a alguien que no comparte ninguna palabra con el paciente;
 *  2) escribía el propio paciente y pide algo "para un familiar", "para otra persona" o "para mi marido" (si escribe un familiar, "para mi mamá" es el paciente). */
function otroPacienteSinMarcar_(idAntes, texto, ultBot) {
  const ant = String((idAntes || {}).nombre_apellido || '').trim(), t = String(texto || '').trim();
  if (!ant || !t) return false;
  const qe = String((idAntes || {}).quien_escribe || '').trim();
  const ws = function (x) { return norm_(x).split(' ').filter(function (w) { return w.length >= 3 && !/^(para|por|son|del|los|las|que|mismo|misma|persona|paciente|senor|senora|sra|sr)$/.test(w); }); };
  // Solo la pregunta de "¿la misma persona o otra?" y una respuesta que empieza con "para" ("Soy su hija, Laura" a "¿es para usted?" es quien escribe, no otro paciente)
  if (/\bmisma persona\b/i.test(String(ultBot || '')) && /\?/.test(String(ultBot || '')) && /^\s*(es |son )?(para|por)\s+/i.test(t)) {
    if (/\b(para m[ií]|soy yo|la misma|el mismo|yo misma|yo mismo|las mismas|mismas?)\b/i.test(t)) return false;
    const a = ws(ant), n = ws(t.replace(/^\s*(es |son )?(para|por)\s+/i, '')).filter(function (w) { return !/\d/.test(w); });
    if (n.length >= 2 && n.length <= 5 && !n.some(function (w) { return a.indexOf(w) >= 0; }) && /^[^\d?]{4,60}$/.test(t)) return 'pregunta'; // "Para Nombre Apellido"
  }
  if (qe && !/^paciente/i.test(qe)) return false;
  return /\bpara\s+(?:un|una|mi|otr[oa])\s+(?:familiar|persona|pariente|esposo|esposa|marido|mujer|pareja|hij[oa]|herman[oa]|mam[aá]|pap[aá]|madre|padre)\b/i.test(t) && /^paciente/i.test(qe) ? 'pedido' : false;
}

/** Turno sin saber si ya se atendió con la Dra. por PAMI: la IA puso primera_vez o control por su cuenta. 'rehacer' si todavía no se le preguntó;
 *  'vaciar' si ya se le preguntó o lo pregunta en esta misma respuesta (examen del 4 de diciembre, U8: "¿para cuándo tendría turno?" después de la
 *  pregunta y Haiku ponía control: el turno siguiente decía "ya se atendió" y no podía pasar a primera vez). '' si no hay nada que hacer. */
function turnoSinSaber_(r, tramActual, id, txtAsist, txtUser) {
  const n = String((r && r.tramite) || '').trim();
  if (!(n === 'primera_vez' || n === 'control') || n === tramActual || /^(si|no)/.test(String((id || {}).atendido_dra || ''))) return '';
  if (/primera (vez|consulta)|nunca me atend|ya me atend|ya se atendi|me atiendo con|control/i.test(String(txtUser || ''))) return '';
  const preg = /se atendi[oó][^?]*Dra\.? Angel/i;
  return preg.test(String(txtAsist || '')) || preg.test(String(r.respuesta || '')) ? 'vaciar' : 'rehacer';
}

/** Otro paciente en medio de un trámite que sigue ("Y también pañales para mi mamá" en medio del turno): la IA dice que primero termina este
 *  (se queda en el mismo trámite) pero marca otro paciente, y el código borraba los datos del turno a medio hacer (examen del 4 de diciembre, T2: 3 de 5).
 *  Se deja para cuando termine: no se marca ahora y no se pisan los datos del paciente actual. */
function nuevoDiferido_(r, tramActual, faltan) {
  if (!r || !r.nuevo_paciente || !tramActual || !faltan) return false;
  const n = String(r.tramite || '').trim();
  if (n && n !== tramActual) return false; // se pasa a otro trámite: puede ser de verdad otro paciente
  r.nuevo_paciente = false;
  if (r.datos) ['nombre_apellido', 'fecha_nacimiento', 'nro_afiliado', 'dni', 'quien_escribe'].forEach(function (k) { delete r.datos[k]; });
  return true;
}

/** Especialidades que nombra un texto, con el nombre de la lista de Tramites ("el cardiólogo y el traumatólogo" -> Cardiología, Traumatología). */
const ESP_TEXTO_ = [[/cardi[oó]log/, 'Cardiología'], [/traumat[oó]log/, 'Traumatología'], [/gastroenter/, 'Gastroenterología'], [/diabet[oó]log/, 'Diabetología'],
  [/endocrin/, 'Endocrinología'], [/oftalm|oculista|de los ojos/, 'Oftalmología'], [/ciruj|cirug/, 'Cirugía general'], [/dermat[oó]log/, 'Dermatología'], [/fleb[oó]log/, 'Flebología'],
  [/onc[oó]log/, 'Oncología'], [/reumat[oó]log/, 'Reumatología'], [/ginec[oó]log/, 'Ginecología'], [/hemat[oó]log/, 'Hematología'], [/hepat[oó]log/, 'Hepatología'],
  [/infect[oó]log/, 'Infectología'], [/nutricion/, 'Nutrición'], [/\bur[oó]log/, 'Urología'], [/nefr[oó]log/, 'Nefrología'], [/fisiatr/, 'Fisiatría'], [/fonoaudi[oó]log/, 'Fonoaudiología'],
  [/neum[oó]log|neumonolog/, 'Neumonología'], [/\bneur[oó]log/, 'Neurología'], [/otorrino/, 'Otorrinolaringología'], [/pediatr/, 'Pediatría']];
function espDelTexto_(t) {
  const x = String(t || '').toLowerCase(), out = [];
  ESP_TEXTO_.forEach(function (e) { if (e[0].test(x) && out.indexOf(e[1]) < 0) out.push(e[1]); });
  return out;
}
/** Pidió dos o más especialidades en el mensaje y la IA anotó solo una: se anotan todas, para que ordenDerivacion_ haga UNA pregunta con todas.
 *  (examen del 4 de diciembre: "al cardiólogo y al traumatólogo", Haiku anotó "cardiólogo" 5 de 5 y preguntaba solo por esa). Devuelve true si cambió. */
/** "Soy lacto ovo vegetariana": carne roja y pescado NUNCA, aunque no nombre ninguna de las dos (caso real, 4 de diciembre: la IA preguntó por la carne
 *  después de que lo dijo). Pescetariano: solo la carne roja. Solo completa lo que está vacío y lo que la IA no anotó. Devuelve true si anotó algo. */
function alimVegetariano_(cat, d, t, r, msgs) {
  if (!cat[t] || !cat[t].campos.some(function (f) { return f.campo === 'alim_carne_roja'; })) return false;
  const u = []; for (let i = msgs.length - 1; i >= 0 && msgs[i].role === 'user'; i--) if (typeof msgs[i].content === 'string') u.unshift(msgs[i].content);
  const x = norm_(u.join(' '));
  const pesce = /pesc[ae]tarian/.test(x), vege = /vegetarian|vegan|\blacto|\bovo\b/.test(x);
  if ((!vege && !pesce) || /(ahora no|ya no|antes) (soy|era)/.test(x)) return false;
  const ks = pesce ? ['alim_carne_roja'] : ['alim_carne_roja', 'alim_pescado'], dt = d[t] || {};
  r.datos = r.datos || {}; let puso = false;
  ks.forEach(function (k) { if (!String(dt[k] || '').trim() && !String(r.datos[k] || '').trim()) { r.datos[k] = 'NUNCA'; puso = true; } });
  return puso;
}
function espJuntas_(d, textoUsuario) {
  const v = d && d.derivacion_especialista; if (!v) return false;
  const dichas = espDelTexto_(textoUsuario); if (dichas.length < 2) return false;
  const cur = String(v.especialidad || '').trim(), ya = espDelTexto_(cur);
  if (ya.length >= dichas.length || !ya.every(function (e) { return dichas.indexOf(e) >= 0; })) return false; // una que no está en el mensaje (otra charla, o una que no reconozco): no se toca
  if (cur && !ya.length) return false;
  v.especialidad = dichas.join(', ');
  return true;
}

/** Orden de la derivación, sin depender de la IA. Con la especialidad y sin el motivo, la pregunta es para qué la necesita (de la primera especialidad).
 *  Si recién empieza el pedido y ya dijo especialidad y motivo, la pregunta es quién se la indicó (la IA a veces repreguntaba el motivo o hacía preguntas médicas).
 *  Devuelve { texto, campo }; sin cambios, el mismo texto y campo ''. */
function ordenDerivacion_(respuesta, d, cat, inicio) {
  const dV = (d.derivacion_especialista) || {};
  const partes = String(respuesta).split(/\s*\|\|?\s*/), ultP = partes[partes.length - 1];
  const sin = { texto: respuesta, campo: '' };
  if (!/\?/.test(ultP) || !String(dV.especialidad || '').trim()) return sin;
  if (VALOR_RELLENO_RE.test(String(dV.especialidad).trim())) return sin; // "pendiente" de antes de la 1.9.485
  const esps = String(dV.especialidad).split(/\s*(?:,|;|\by\b|\be\b)\s*/).map(function (x) { return x.trim().toLowerCase(); }).filter(String);
  // Varias especialidades: el motivo de cada una y si ya tiene fecha, en UN mensaje (Nico, 4 de diciembre: salían "¿Para qué Cardiología?", "¿ya tiene fecha?" y
  // "¿Para qué Flebología?", tres mensajes cobrados; el último después de decir "ya tengo anotados los motivos de las dos").
  if (!String(dV.motivo || '').trim() && esps.length >= 2) {
    if (/para qu[eé]|motivo/i.test(ultP) && esps.every(function (e) { return norm_(ultP).indexOf(norm_(e)) >= 0; })) return sin; // ya las nombra a todas
    const idD = d[ID_TRAMITE] || {}, qeD = String(idD.quien_escribe || ''), nomD = String(idD.nombre_apellido || '').trim().split(/\s+/);
    const pers = qeD && !/^paciente/i.test(qeD) && nomD.length > 1 ? ' ' + nomD[nomD.length - 1].charAt(0).toUpperCase() + nomD[nomD.length - 1].slice(1).toLowerCase() : ''; // "Lopez Clara" -> Clara (el padrón trae APELLIDO NOMBRE)
    const lista = esps.slice(0, -1).join(', ') + ' y ' + esps[esps.length - 1];
    const ejE = function (e) { return e.charAt(0).toUpperCase() + e.slice(1); };
    partes[partes.length - 1] = '¿Para qué necesita' + pers + ' cada derivación, ' + lista + '? Dígamelo por separado, y si ya tiene un turno o una fecha para alguna, también. Por ejemplo: "' + ejE(esps[0]) + ': control, turno el 15 de enero; ' + ejE(esps[1]) + ': várices, sin fecha".';
    return { texto: partes.join(' || '), campo: 'motivo', fechaJunta: true };
  }
  // La fecha ya se preguntó con los motivos: si no la dijo, queda "no dijo" y no se pregunta sola (el caller lo guarda)
  if (dV._fechaJunta && String(dV.motivo || '').trim() && !String(dV.fecha_limite || '').trim()) return { texto: respuesta, campo: '', fecha: 'no dijo' };
  if (!String(dV.motivo || '').trim()) {
    if (/para qu[eé]|motivo/i.test(ultP)) return sin;
    const esp = esps[0] || String(dV.especialidad).trim().toLowerCase();
    partes[partes.length - 1] = '¿Para qué necesita la derivación a ' + esp + '?';
    return { texto: partes.join(' || '), campo: 'motivo' };
  }
  if (!inicio || !cat.derivacion_especialista) return sin;
  const fijas = { indicado_por: { p: '¿Quién le indicó la derivación?', ok: /indic/i }, fecha_limite: { p: '¿Ya tiene un turno con el especialista o una fecha para la que lo necesite?', ok: /turno|fecha/i } };
  const sig = cat.derivacion_especialista.campos.filter(function (f) { return fijas[f.campo] && !String(dV[f.campo] || '').trim(); })[0]; // el próximo de la hoja (indicado_por si está activo, si no la fecha)
  if (sig && !fijas[sig.campo].ok.test(ultP)) {
    partes[partes.length - 1] = fijas[sig.campo].p;
    return { texto: partes.join(' || '), campo: sig.campo };
  }
  return sin;
}

/** ¿La respuesta hace preguntas médicas que ningún trámite pide (desde cuándo, otros síntomas, cómo es el dolor)? El bot toma pedidos, no evalúa síntomas. */
function preguntaMedica_(texto) {
  const t = String(texto || '');
  return /\?/.test(t) && /desde cu[aá]ndo|hace cu[aá]nto (tiempo )?(tiene|le|que|siente|est[aá])|otros? s[ií]ntomas?|qu[eé] s[ií]ntomas|cu[aá]nto le duele|intensidad del dolor|c[oó]mo es (el|ese) dolor|le duele mucho/i.test(t);
}

/** Busca un campo en identificación o en el trámite activo. */
function campoCat_(cat, c, campo) {
  let out = null;
  [ID_TRAMITE, c.tramite].forEach(function (t) {
    if (!out && t && cat[t]) cat[t].campos.forEach(function (f) { if (!out && f.campo === campo) out = f; });
  });
  return out;
}

/** La pregunta de alimentación o de antecedentes familiares, armada por el código (ver pasoIA_). '' si no toca o la IA está hablando de otra cosa.
 *  Lo que la IA dijo antes de la pregunta (un "Gracias", el aviso de avance) queda; su pregunta se reemplaza. */
const FAM_NOMBRE = { fam_cardiovascular: 'enfermedades del corazón', fam_diabetes: 'diabetes', fam_cancer: 'cáncer', fam_demencia: 'demencia (como Alzheimer)' };
/** ¿Lo que dijo de la actividad física es hacer ejercicio de verdad? (moderada, intensa, gimnasio, pilates, caminatas...) */
function haceActividad_(v) { return /moderad|intens|gimnas|pilates|camin|yoga|nata|bicic|baile|bailo|tenis|f[uú]tbol|aqua|zumba|entren/i.test(String(v || '')); }
function preguntaBloque_(c, cat, respuesta, forzar) { // forzar: la IA preguntó otro tema; si el que toca es alimentación o antecedentes familiares, va esa pregunta igual
  const t = c.tramite, d = datos_(c), dt = d[t] || {};
  if (!cat[t]) return '';
  const f1 = faltantes_(cat, d, t)[0]; if (!f1 || f1.tramite !== t) return '';
  const campo = f1.f.campo, tiene = function (k) { return cat[t].campos.some(function (f) { return f.campo === k; }); };
  const lleno = function (k) { return !!String(dt[k] || '').trim(); };
  const qe = String((d[ID_TRAMITE] || {}).quien_escribe || ''), otro = !!qe && !/^paciente/i.test(qe);
  const sx = String(dt.sexo || (d.primera_vez || {}).sexo || ''), pac = /^fem/i.test(sx) ? 'la paciente' : /^masc/i.test(sx) ? 'el paciente' : 'la o el paciente';
  const partes = String(respuesta).split(/\s*\|\|?\s*/), ult = partes.pop(), antes = ult.split(/(?<=[.!])\s+/).filter(function (o) { return !/\?/.test(o) && !/por ejemplo|puede cont|escribiendo o con un audio/i.test(o); }).join(' ').trim();
  const armar = function (q) { return partes.concat(antes ? [antes + ' ' + q] : [q]).filter(String).join(' || '); };
  if (campo === 'direccion' && !d._dirQ && /direcci[oó]n|d[oó]nde vive|domicilio/i.test(ult)) {
    d._dirQ = '1'; c.datos = JSON.stringify(d); delete c._datos;
    const nomP = String((d[ID_TRAMITE] || {}).nombre_apellido || '').trim().split(/\s+/)[0] || '';
    return armar(otro ? txt_('pregunta_direccion_familiar').replace('{persona}', nomP ? nomP.charAt(0).toUpperCase() + nomP.slice(1).toLowerCase() : pac) : txt_('pregunta_direccion'));
  }
  if (/^(convivencia|tipo_domicilio|actividades_sociales)$/.test(campo) && restoVive_(d, dt)) {
    d._b11 = '1'; c.datos = JSON.stringify(d); delete c._datos;
    const q = [lleno('tipo_domicilio') ? '' : 'en qué tipo de lugar vive', 'qué actividades hace con otras personas', 'si tiene internación domiciliaria', lleno('usa_panales') ? '' : 'si usa pañales'].filter(String);
    return armar('Cuénteme' + (otro ? ', de ' + pac + ',' : '') + ' ' + q.slice(0, -1).join(', ') + ' y ' + q[q.length - 1] + '. Puede escribirme o mandarme un audio.');
  }
  // Peso y altura en una sola pregunta (Nico: la IA las preguntaba de a una, a ratos). Si ya dio una, lo pregunta la IA.
  if ((campo === 'peso' || campo === 'altura') && tiene('peso') && tiene('altura') && !lleno('peso') && !lleno('altura') && (forzar || /pes[ao]|kilo|altura|mide/i.test(ult))) {
    return armar('¿Cuánto ' + (otro ? 'pesa y cuánto mide ' + pac : 'pesa y cuánto mide') + ', aunque sea aproximado? Por ejemplo: 70 kilos y 1,60 metros.');
  }
  if (BLOQUES_FICHA.caida_ultimo_anio.indexOf(campo) >= 0) {
    const blq = BLOQUES_FICHA.caida_ultimo_anio.filter(tiene), oblF = faltantes_(cat, d, t).map(function (x) { return x.f.campo; });
    const PAL = { caida_ultimo_anio: 'si tuvo caídas en el último año', baston_andador: 'si usa bastón o andador', mareos: 'si tiene mareos', alteraciones_visuales: 'si tiene algún problema de la vista' };
    const contoAlgo = blq.some(function (k) { return lleno(k) && !(k === 'baston_andador' && /actividad f/i.test(String(dt[k]))); }); // el "No" del andador por la actividad física lo puso el sistema
    if (!contoAlgo && (forzar || /ca[ií]d/i.test(ult))) { // la pregunta abierta, sin "bastón o andador" si ya se sabe (hace actividad física)
      return armar('¿' + (otro ? pac.charAt(0).toUpperCase() + pac.slice(1) + ' tuvo' : 'Tuvo') + ' caídas en el último año, mareos o problemas de la vista' + (lleno('baston_andador') ? '' : ', o usa bastón o andador') + '? Cuénteme como le resulte más cómodo, puede escribirme o mandarme un audio.');
    }
    const falta = blq.filter(function (k) { return !lleno(k) && oblF.indexOf(k) >= 0; });
    const ses = String(c.sesion_ts || '1');
    if (contoAlgo && falta.length >= 2 && d._caiQ !== ses && (forzar || /ca[ií]d|bast[oó]n|andador|mareo|vista/i.test(ult))) { // "¿Usa bastón?" y después "¿Problemas de la vista?": en un solo mensaje
      d._caiQ = ses; c.datos = JSON.stringify(d); delete c._datos;
      const ls = falta.map(function (k) { return PAL[k]; });
      return armar('Me falta saber' + (otro ? ', de ' + pac + ',' : '') + ' ' + ls.slice(0, -1).join(', ') + ' y ' + ls[ls.length - 1] + '. Dígame sí o no a cada una.');
    }
  }
  if (/^alim_/.test(campo)) {
    const alim = cat[t].campos.filter(function (f) { return /^alim_/.test(f.campo); }).map(function (f) { return f.campo; });
    if (!forzar && !/verdura|fruta|carne|pescado|legumbre|aliment|come|comida|\bsal\b/i.test(ult)) return '';
    if (!alim.some(lleno)) { // la pregunta abierta. Desde la 1.9.394 semillas y aceites van como "si come" (no son obligatorios) y la sal en cantidad, no en frecuencia
      return armar('¿Cada cuánto come' + (otro ? ' ' + pac : '') + ' verduras, frutas, carne roja, pescado y legumbres? Si come semillas o usa aceite de oliva o de girasol, cuénteme también. Y la sal: ¿le pone poca, normal o mucha a las comidas? Por ejemplo: verduras todos los días, pescado una vez por semana, legumbres nunca, sal poca. Puede contármelo escribiendo o con un audio.');
    }
    // Ya contestó algo y faltan obligatorios: una sola repregunta por charla con todo lo que falta (antes la IA preguntaba de a uno, con botones: un mensaje cobrado por alimento)
    const ses = String(c.sesion_ts || '1'); if (d._alimQ === ses) return ''; // la segunda vez lo pregunta la IA, con botones
    const oblA = faltantes_(cat, d, t).map(function (x) { return x.f.campo; }).filter(function (k) { return /^alim_/.test(k); });
    if (!oblA.length) return '';
    d._alimQ = ses; c.datos = JSON.stringify(d); delete c._datos;
    const NOM = { alim_verdura: 'verduras', alim_fruta: 'frutas', alim_carne_roja: 'carne roja', alim_pescado: 'pescado', alim_legumbres: 'legumbres', alim_semillas: 'semillas', alim_aceites_saludables: 'aceite de oliva o de girasol' };
    const fr = oblA.filter(function (k) { return k !== 'alim_sal'; }).map(function (k) { return NOM[k] || k.replace(/^alim_/, '').replace(/_/g, ' '); }), sal = oblA.indexOf('alim_sal') >= 0;
    const y = function (ls) { return ls.length > 1 ? ls.slice(0, -1).join(', ') + ' y ' + ls[ls.length - 1] : ls[0]; };
    const qSal = otro ? '¿' + pac.charAt(0).toUpperCase() + pac.slice(1) + ' le pone poca, normal o mucha sal a las comidas?' : '¿Le pone poca, normal o mucha sal a las comidas?';
    if (!fr.length) return armar('¿Y ' + (otro ? pac + ' ' : '') + 'le pone poca, normal o mucha sal a las comidas?');
    return armar('Me falta saber cada cuánto come' + (otro ? ' ' + pac : '') + ' ' + y(fr) + ': todos los días, 3 o más veces por semana, 2 veces, 1 vez o nunca.' + (sal ? ' ' + qSal : ''));
  }
  if (/^fam_/.test(campo)) {
    const fam = BLOQUES_FICHA.fam_cardiovascular.filter(tiene), falta = fam.filter(function (k) { return !lleno(k); });
    if (falta.length < 2 || (!forzar && !/famil|coraz|diabet|c[aá]ncer|demencia|alzheimer/i.test(ult))) return ''; // uno solo: lo pregunta la IA, con botones
    const ses = String(c.sesion_ts || '1'), fq = d._famQ && d._famQ.s === ses ? d._famQ : { s: ses, n: 0 };
    if (fq.n >= 2) return ''; // la lista y una pregunta más, como dice la guía: no se repite sin fin
    fq.n++; d._famQ = fq; c.datos = JSON.stringify(d); delete c._datos;
    const de = otro ? ' de ' + pac : '', nom = falta.map(function (k) { return FAM_NOMBRE[k]; });
    if (falta.length === fam.length) return armar('¿En la familia directa' + de + ' (padres, hermanos o hijos) hubo alguna de estas enfermedades? Enfermedades del corazón, diabetes, cáncer o demencia. Puede contestarme escribiendo o con un audio, y si no lo sabe, dígame que no recuerda.');
    return armar('¿Y en la familia directa' + de + ' hubo ' + nom.slice(0, -1).join(', ') + ' o ' + nom[nom.length - 1] + '? Si no, dígame que no, y si no lo sabe, que no recuerda.');
  }
  return '';
}
/** Pregunta abierta de un bloque de la ficha (alimentación, antecedentes, vacunas, autonomía, caídas, cómo vive): nombra varias cosas a la vez y va sin botones.
 *  Antes salían los botones del primer campo ("Diario | 3 o más veces...") y el paciente contestaba "Diario" sin saber a qué. */
const BLOQUE_ITEMS = {
  alim_verdura: /verdura|fruta|carne|pescado|legumbre|semilla|aceite|\bsal\b/gi,
  fam_cardiovascular: /coraz[oó]n|cardi|diabetes|c[aá]ncer|demencia/gi,
  vac_antigripal: /antigripal|neumococo|covid|herpes(?: z[oó]ster)?|z[oó]ster|doble adulto/gi, // "herpes zóster" es una sola
  puede_dinero: /dinero|tel[eé]fono|compras|medicaci[oó]n|medicamentos|transporte|cocin/gi,
  caida_ultimo_anio: /ca[ií]das?|mareos?|vista|bast[oó]n|andador/gi,
  convivencia: /vive|lugar|actividades|internaci[oó]n|pa[ñn]ales/gi,
  direccion: /direcci[oó]n|vive|residencia|tel[eé]fono/gi, // la pregunta armada por código: Sonnet reparte dirección, con quién vive y teléfono
  actividades_sociales: /actividades|internaci[oó]n|pa[ñn]ales|lugar/gi
};
function bloqueAbierto_(campo, texto) {
  if (/^alim_/.test(String(campo || ''))) campo = 'alim_verdura'; // "¿Cómo es con la carne roja, el pescado y las legumbres?" pregunta por alim_carne_roja: es del bloque de alimentación (antes salían los botones de la carne)
  if (!BLOQUE_ITEMS[campo]) Object.keys(BLOQUES_FICHA).forEach(function (k) { if (BLOQUES_FICHA[k].indexOf(campo) >= 0 && BLOQUE_ITEMS[k]) campo = k; }); // "¿Se dio también la de herpes o la doble?" pregunta por vac_herpes: es del bloque de vacunas
  const re = BLOQUE_ITEMS[campo];
  if (!re) return false;
  const vistos = {};
  (String(texto || '').match(re) || []).forEach(function (x) { vistos[norm_(x).slice(0, 5)] = 1; });
  return Object.keys(vistos).length >= 2;
}

/** Manda la pregunta con las opciones del campo: botones hasta 3, menú desde 4. Devuelve false si no corresponde. */
function enviarConOpciones_(ctx, campo, texto) {
  const catO = catalogo_();
  let f = campoCat_(catO, ctx.c, campo);
  if (!f) Object.keys(catO).forEach(function (t) { if (!f) (catO[t].campos || []).forEach(function (x) { if (!f && x.campo === campo && x.opciones) f = x; }); }); // el trámite todavía no figura en el chat (se acaba de elegir): se busca el campo en cualquiera, así no sale sin botones
  if (!f || !f.opciones) return false;
  const ops = f.opciones.split('|').map(function (o) { return o.trim(); }).filter(Boolean);
  if (ops.length < 2 || ops.length > 10) return false;
  const cap = function (o) { return o.charAt(0).toUpperCase() + o.slice(1).toLowerCase(); };
  const ETIQ_BOTON = { paciente: 'Para mí', familiar: 'Soy familiar', cuidador: 'Soy cuidador/a', Si: 'Sí',
    presencial: 'En el consultorio', virtual: 'Virtual', domicilio: 'No puedo movilizarme' }; // domicilio es la excepción para quien no puede ir, no una opción más
  const qeB = String(((datos_(ctx.c)[ID_TRAMITE]) || {}).quien_escribe || '');
  const TERCERA = { 'domicilio': 'No puede movilizarse', 'Tomo': 'Toma', 'No tomo': 'No toma', 'Tomo y tengo recetas': 'Toma, tiene recetas', 'Necesito recetas': 'Necesita recetas' }; // escribe un familiar: el botón habla de la persona atendida
  const sinCaso = function (m, o) { if (m[o]) return m[o]; const k = Object.keys(m).filter(function (x) { return x.toLowerCase() === String(o).toLowerCase(); })[0]; return k ? m[k] : ''; }; // "Domicilio" o "domicilio" en la hoja: mismo botón
  if (campo === 'modalidad' && presencialPausa_()) ETIQ_BOTON.presencial = 'Prefiero esperar'; // la pregunta de la pausa ofrece virtual o escribir a fin de diciembre: "En el consultorio" no se entendía
  const lindo = function (o) { return (qeB && !/^paciente/i.test(qeB) && sinCaso(TERCERA, o)) || sinCaso(ETIQ_BOTON, o) || (/^[A-ZÁÉÍÓÚ0-9 ]+$/.test(o) ? cap(o) : o); };
  const recordar = function (ok) { // para entender "la primera" / "la segunda" escrito a mano después de los botones
    if (ok) { try { CacheService.getScriptCache().put('opc_' + ctx.c.wa_id, JSON.stringify({ campo: campo, n: ops.length, uts: ctx.c.ultimo_ts }), 21600); } catch (e) {} }
    return ok;
  };
  if (ops.length <= 3 && ops.every(function (o) { return lindo(o).length <= 20; })) {
    return recordar(botButtons_(ctx, texto, ops.map(function (o, i) { return { id: 'op:' + campo + ':' + i, title: lindo(o) }; })));
  }
  return recordar(botLista_(ctx, texto, ops.map(function (o, i) {
    const t = lindo(o);
    return { id: 'op:' + campo + ':' + i, title: short_(t, 24), description: t.length > 24 ? short_(t, 72) : '' };
  })));
}

/** Menú de WhatsApp (hasta 10 opciones). */
function botLista_(ctx, texto, filas, boton) {
  if (ctx && ctx._previo) texto = previoJuntar_(ctx, texto);
  const r = api_({
    messaging_product: 'whatsapp', to: ctx.c.wa_id, type: 'interactive',
    interactive: { type: 'list', body: { text: String(texto || '').slice(0, 4096) },
      action: { button: String(boton || 'Elegir').slice(0, 20), sections: [{ title: 'Opciones', rows: filas.map(function (f) { const x = { id: f.id, title: f.title }; if (f.description) x.description = f.description; return x; }) }] } }
  });
  out_(ctx, 'interactive', texto + ' [' + filas.map(function (f) { return f.title; }).join(' | ') + ']', r, 'bot');
  if (r.ok) return true;
  if ([131030, 190, 131047, 131026, 130429, 131031, 368].indexOf(Number(r.waCode)) >= 0 || r.code === 401) return false;
  return botText_(ctx, texto + '\n\n' + filas.map(function (f) { return '• ' + (f.description || f.title); }).join('\n'));
}

/* ===================== Recetas por chat (modo test) =====================
 * En un chat en modo test, cuando ya se sabe lo de la primera consulta y la ficha está completa, la lista de remedios la arma el código:
 * el paciente manda fotos de cajas o recetas, o escribe los nombres; de cada remedio se completan los datos de a uno
 * (forma, miligramos, pastillas por caja, cuántas por día, cajas) y se confirma antes de anotarlo. Al final: para cuántos días le quedan
 * (pregunta abierta, sin botones), la lista completa para confirmar, y el mail de resumen. La IA solo entiende lo que escribe el paciente.
 * Estado en datos._receta = { lista, cola, actual, paso, dias, diasTxt, repDias, fotos }. */
const RC_PSICO = /clonazepam|rivotril|alprazolam|alplax|tranquinal|lorazepam|trapax|diazepam|valium|bromazepam|lexotanil|clobazam|zolpidem|somit|midazolam|metilfenidato|ritalina|tramadol|morfina|oxicodona|code[ií]na|fentanilo|buprenorfina|metadona/i;
const RC_PASTILLA = /^(comprimidos?|c[aá]psulas?|grageas?|pastillas?|tabletas?|comprimidos? (recubiertos?|ranurados?|birranurados?))$/i; // "tabletas" o "comprimido" de la IA o de Gemini también son pastillas

/** ¿Ya puede arrancar la lista? Modo test, trámite receta, primera consulta sabida y ficha completa. */
function recetaChatLista_(c, cat) {
  if (c.tramite !== 'receta') return false;
  const d = datos_(c), pc = String((d.receta || {}).primera_consulta || ''), at = String((d[ID_TRAMITE] || {}).atendido_dra || '');
  if (!pc && !at) return false;
  try { if (cat[FICHA_T] && fichaPendiente_(c, cat)) return false; } catch (e) {}
  return true;
}
// 1.9.502: "repetir las mismas", "las que ya me emitió la Dra.", "¿hace falta mandar fotos?": en la primera receta por el chat no hay lista anterior
const RC_REPETIR_RE = /\b(las mismas|los mismos|lo mismo|repetir|repetirme|repita|de siempre|que ya me (emiti|recet|hizo|hicieron|dio|dieron|dej)|ya me (las |los )?(emiti|recet|hizo|hicieron)|ya (las|los) tienen|en el sistema|en la computadora|hace falta|hacen falta|necesita\w* (las |los )?fotos|tengo que mandar)/;
/** Primera receta por el chat: no hay lista anterior para ofrecer ("La última vez pidió…"). */
function rcPrimeraVez_(c, st) { const ant = (datos_(c)._receta_ant || {}).lista; return !(st && (st.ant || []).length) && !(Array.isArray(ant) && ant.length); }
/** 1.9.508: el trato es de usted. Caso real (16/12): la pregunta de duda de la lista salió "¿Qué querés hacer…? ¿Cómo lo querés dejar?". */
const VOSEO_ = { 'querés': 'quiere', 'tenés': 'tiene', 'podés': 'puede', 'sabés': 'sabe', 'decís': 'dice', 'mandás': 'manda', 'necesitás': 'necesita', 'tomás': 'toma', 'preferís': 'prefiere', 'contame': 'cuénteme', 'decime': 'dígame', 'pasame': 'páseme', 'mandame': 'mándeme', 'fijate': 'fíjese' };
function sinVoseo_(t) { return String(t || '').replace(/(^|[^a-záéíóúñ])(querés|tenés|podés|sabés|decís|mandás|necesitás|tomás|preferís|contame|decime|pasame|mandame|fijate)(?=$|[^a-záéíóúñ])/gi, function (m0, a, w) { const r = VOSEO_[w.toLowerCase()]; return a + (w.charAt(0) === w.charAt(0).toUpperCase() ? r.charAt(0).toUpperCase() + r.slice(1) : r); }); }
function rcEstado_(c) {
  const d = datos_(c), st = d._receta || null;
  if (st && st.id && d._receta_ant && d._receta_ant.id === st.id) { rcRevivida_(c, d); return null; } // 1.9.501: la lista ya se mandó, es una copia vieja
  return st;
}
// 1.9.501: cada lista lleva un id (st.id) y rcEnviar_ lo deja en _receta_ant.id. Si después aparece otra vez la misma lista, la volvió a escribir
// una ejecución que había leído el chat antes del envío (la mezcla de saveChat_ conserva lo que esa ejecución cambió). Caso real (16/12): mandó la
// receta, el bot siguió con el control ("¿Para qué es el control?") y "de rutina, el anual" se leyó como corrección de la receta: "No entendí qué
// cambiar", la lista otra vez y un segundo "Sí, enviar". Se descarta la copia y, si el trámite volvió a receta, se sigue con el próximo pedido.
// 1.9.514: la lista está en la confirmación final o en "¿Qué quiere cambiar?", pero el último mensaje del bot no era de la receta (era la pregunta
// de otro pedido, como "¿Para qué es el control?") y la receta ya se mandó hace poco: es una copia vieja aunque no tenga id (listas de antes de
// la 1.9.501 o un id perdido). La respuesta es para la otra pregunta, nunca una corrección de la lista ya mandada.
function rcFueraDePaso_(c) {
  try {
    const st = datos_(c)._receta || {};
    if (st.paso !== 'final' && st.paso !== 'corregir_lista') return false;
    if (!rcRecienEnviada_(c)) return false;
    const ms = ultimosMsgs_(c.wa_id, 8).filter(function (m) { return m.dir === 'out' && m.autor === 'bot'; });
    if (!ms.length) return false;
    const t = String(ms[ms.length - 1].texto || '');
    return /\?/.test(t) && !/receta|remedio|lista|cambiar|enviar|corregir|caja|comprimido|pastilla/i.test(t);
  } catch (e) { return false; }
}
function rcRevivida_(c, d) {
  delete d._receta;
  const antes = String(c.tramite || '');
  if (antes === 'receta') {
    const pend = pendientesList_(c).filter(function (x) { return x !== 'receta'; });
    c.tramite = pend.length ? pend.shift() : '';
    c.pendientes = pend.length ? JSON.stringify(pend) : '';
    c.nota = c.tramite ? '' : 'cerrado:receta';
  }
  c.datos = JSON.stringify(d); delete c._datos;
  try { logError_(c.wa_id, 'receta_revivida', antes + ' > ' + (c.tramite || '(ninguno)'), 'la lista ya mandada volvió a aparecer (copia vieja del chat): se descartó'); } catch (e) {}
}
/** 1.9.514: dos listas con los mismos remedios (por nombre, sin importar el orden). */
function rcMismaLista_(a, b) {
  const k = function (l) { return (l || []).map(function (it) { return norm_(rcNom_(it)); }).sort().join('|'); };
  return !!(a && a.length) && k(a) === k(b);
}
function rcGuardar_(c, st) { const d = datos_(c); if (st) { if (!st.id) st.id = Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36); d._receta = st; } else delete d._receta; c.datos = JSON.stringify(d); delete c._datos; }

/** Los remedios que el paciente nombró al pedir la receta, guardados para cuando arranque la lista: datos._receta_pedida = { ts, items }.
 *  Caso real: escribió sus 3 remedios en el primer mensaje, la receta pasó por la ficha (unos 20 mensajes) y al terminar el bot le mandó
 *  "mándeme todo junto: fotos de las cajas o escríbame los nombres", como si no hubiera nombrado ninguno. recetaChatInicio_ lee solo los
 *  últimos 4 mensajes y, al volver de la ficha, ni eso. Se leen con la misma IA que usa la lista (rol receta_lista) y vencen a las 48 h.
 *  d: los datos del chat que después guarda quien llama. No manda ningún mensaje. */
const RC_PEDIDA_MS = 48 * 3600 * 1000;
function recetaPedidaGuardar_(c, d, charla) {
  const t = String(charla || '').replace(/\[[^\]]*\]\s*/g, ' ').trim().slice(-1500); // sin las marcas del sistema ("[envió una foto o archivo]")
  if (!/[a-záéíóúñ]{5,}/i.test(t)) return;
  const r = rcIA_(c, 'item', t, null);
  const its = (r.items || []).map(function (x) { return rcConGenerico_(rcLimpio_(x), x.generico, t); }).filter(function (it) { return it.droga && !/^recetas?$|^remedios?$|^medicamentos?$/i.test(it.droga) && !rcYaNoToma_(it, t) && !rcEsDatoDelChat_(it, d); });
  if (!its.length) return;
  // Si ya había guardados (pidió la receta, pasó a la ficha y a media ficha nombra otro), se suman sin repetir: antes los nuevos pisaban a los primeros
  const ya = d._receta_pedida && Array.isArray(d._receta_pedida.items) && Date.now() - (Number(d._receta_pedida.ts) || 0) <= RC_PEDIDA_MS ? d._receta_pedida.items : [];
  d._receta_pedida = { ts: Date.now(), items: ya.concat(its.filter(function (x) { return !ya.some(function (y) { return rcMismo_(x, y); }); })).slice(0, 20) };
}
/** Pide la receta en medio de la ficha (o de la ficha del turno de primera vez), nombrando remedios (1.9.436): el pedido queda para el final, y los
 *  remedios de ese mensaje se guardan igual que cuando la receta pasa a la ficha. Antes se perdían: al terminar la ficha el bot le pedía que los mandara
 *  de nuevo. Se lee solo el último mensaje del paciente, para no tomar como pedido lo que contestó en la ficha. No manda ningún mensaje. */
function recetaPedidaEnFicha_(c, d, msgs) {
  c._rpFicha = msgs; // recetaDeMedicacion_ no vuelve a leer el mismo mensaje en este turno (la marca vale para estos mensajes, no para el próximo turno)
  try { const u = (msgs || []).filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).pop(); if (u) recetaPedidaGuardar_(c, d, u.content); } catch (e) { console.error('receta pedida en ficha: ' + e); }
}
/** En la ficha del turno de primera vez contestó que necesita recetas (botón "Necesito recetas", 1.9.450): la receta queda en la cola, al final, y los
 *  remedios que nombró en la medicación se guardan para arrancar la lista con ellos. Caso real (9/12): un hijo contestó "Necesito recetas" para la
 *  levotiroxina de su mamá y mandó la foto de la caja; la IA dijo "al terminar con el turno seguimos con ellas", pero no abrió el pedido y, al
 *  cerrar el turno, el bot se despidió. Una vez por charla (_recMed); no se encola si ya hay una receta en curso, en la cola o pedida hoy. */
const RC_PIDE_RECETA_RE = /\b(?:necesit|quier|precis|ped[ií]|pido)\w*\s+(?:tambi[eé]n\s+)?(?:las\s+|unas\s+|la\s+|una\s+)?recetas?\b/i;
function recetaDeMedicacion_(c, d, cat, msgs) {
  if (c.tramite !== 'primera_vez' || !cat.receta) return;
  const med = String((d.primera_vez || {}).medicacion || '');
  // Lo que escribió en este turno (1.9.469): "No, ninguna. Y necesito las recetas del losartán 50 y del enalapril 10" con la IA anotando medicacion =
  // "Necesito recetas" sin los nombres, o sin anotar nada. Caso real (examen de charlas, E21): la receta quedaba en la cola sin ningún remedio y, al
  // arrancar, pedía las fotos como si no hubiera nombrado ninguno.
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const u = us.join('\n').replace(/\[[^\]]*\]\s*/g, ' ').trim();
  const NEG = /\bno\s+(?:\w+\s+)?(?:necesit|quier|precis|pid)\w*\s+(?:\w+\s+)?recetas?/i; // "no necesita recetas", "no le pido recetas": no es un pedido
  const enMed = /necesit\w*\s+(?:las\s+|unas\s+)?recetas?/i.test(med) && !NEG.test(med), enTexto = RC_PIDE_RECETA_RE.test(u) && !NEG.test(u);
  if (!(enMed || enTexto) || d._recMed === c.sesion_ts || (c._rpFicha === msgs && !enMed)) return; // _rpFicha: la IA abrió la receta y el mensaje ya se leyó
  d._recMed = c.sesion_ts;
  const hace12 = Date.now() - 12 * 3600000, cola = pendientesList_(c);
  const hecha = (Array.isArray(d._pedidos) ? d._pedidos : []).some(function (x) { return x.t === 'receta' && Number(x.ts) > hace12; });
  if (hecha || d._espera === 'receta') return;
  if (cola.indexOf('receta') < 0) { cola.push('receta'); c.pendientes = JSON.stringify(recetaAlFinal_(cola)); }
  const nombres = med.replace(/\(?\s*(?:toma\s*,?\s*)?necesit\w*\s+(?:las\s+|unas\s+)?recetas?\s*\)?/ig, ' ').replace(/^[\s,.;:]+|[\s,.;:]+$/g, '').trim();
  const nAntes = ((d._receta_pedida || {}).items || []).length;
  try { if (nombres) recetaPedidaGuardar_(c, d, nombres); if (enTexto && c._rpFicha !== msgs && /[a-záéíóúñ]{5,}/i.test(u.replace(RC_PIDE_RECETA_RE, ' '))) recetaPedidaGuardar_(c, d, u); } catch (e) { console.error('receta de la medicacion, remedios: ' + e); }
  const its = (d._receta_pedida || {}).items || [];
  // La ficha de la Dra.: si la medicación quedó solo como "Necesito recetas", se le suman los nombres (es lo que toma)
  if (enMed && !nombres && its.length) d.primera_vez.medicacion = its.map(function (x) { return [rcNom_(x), x.mg].filter(String).join(' '); }).join(', ') + ' (necesita recetas)';
  logError_(c.wa_id, 'pedido_en_ficha', 'receta', 'medicacion: ' + short_(med) + (its.length > nAntes ? ' | remedios guardados: ' + (its.length - nAntes) : '') + (enMed ? '' : ' | por el texto'));
}
/** "Necesito una OME por un medicamento que me hicieron en Lagleyze" es un pedido de RECETA (1.9.483). Muchos pacientes le dicen "orden" u "OME" a
 *  la receta. Caso real (15/12): con la foto del remedio, la IA tomó otra_orden y preguntó "¿Para qué la necesita?". Si lo que escribió después del
 *  último mensaje del bot nombra una orden y un remedio, y no un estudio, una derivación o un elemento de otra_orden, el pedido es receta. */
const OME_RE = /\b(ome|omes|orden(?:es)?)\b/;
const OME_REMEDIO_RE = /\b(medicament\w*|medicacion|remedios?|gotas|colirios?|pastillas?|comprimidos?|capsulas?|inyecci\w*|inyectables?|ampollas?|insulinas?|jarabes?|pomadas?|cremas?|parches?)\b/;
const OME_OTRO_RE = /\b(estudios?|analisis|laboratorio|eco\w*|radiograf\w*|placas?|resonancia|tomograf\w*|mamograf\w*|electro\w*|holter|derivacion\w*|especialista|kinesio\w*|rehabilitacion|silla|andador|baston|muletas?|cama|colchon|oxigeno|panales|apositos|ostomia|tiras|lancetas|agujas)\b/;
function omeEsRemedio_(t) { const n = norm_(t); return OME_RE.test(n) && OME_REMEDIO_RE.test(n) && !OME_OTRO_RE.test(n); }
function omeRemedio_(c, d, cat, r, msgs) {
  const nuevo = String(r.tramite || '');
  if (['otra_orden', 'estudios', 'derivacion_especialista', 'insumos'].indexOf(nuevo) < 0 || c.tramite === 'receta') return;
  if (c.tramite === nuevo && Object.keys(d[nuevo] || {}).some(function (k) { return k.charAt(0) !== '_' && String(d[nuevo][k] || '').trim(); })) return; // ya venía con ese pedido: no se cambia a mitad
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const u = us.join('\n');
  if (!omeEsRemedio_(u)) return;
  r.tramite = 'receta';
  const deOrden = ((cat[nuevo] || {}).campos || []).map(function (f) { return f.campo; }), deId = ((cat[ID_TRAMITE] || {}).campos || []).map(function (f) { return f.campo; });
  if (r.datos && typeof r.datos === 'object') Object.keys(r.datos).forEach(function (k) { if (deOrden.indexOf(k) >= 0 && deId.indexOf(k) < 0) delete r.datos[k]; }); // lo de la orden ("¿para qué la necesita?") no va: lo del paciente sí
  const sabe = String((d.receta || {}).primera_consulta || '').trim() || String((d[ID_TRAMITE] || {}).atendido_dra || '').trim();
  r.respuesta = 'Bien, Natalia le va a preparar las recetas.' + (sabe ? '' : ' || ¿Ya se atendió alguna vez con la Dra. Angel por PAMI?');
  r.pregunta_campo = sabe ? '' : 'primera_consulta';
  r.listo = false;
  logError_(c.wa_id, 'ome_es_receta', nuevo, short_(u, 150));
}
/** La IA abre o encola una receta que el paciente no pidió (1.9.482). Caso real: pidió órdenes de estudios, en la ficha contestó que toma
 *  medicación y la IA arrancó una receta; dijo "no necesito recetas" y se lo volvió a ofrecer. Con otro pedido en curso, la receta se abre solo si lo que
 *  escribió después del último mensaje del bot habla de recetas o remedios (sin "no necesito"), o contesta que sí a una pregunta del bot sobre recetas. */
const RC_NO_PIDE_RE = /\bno\s+(?:\w+\s+)?(?:necesit|quier|precis|pid)\w*\s+(?:\w+\s+)?recetas?|\bno,?\s+(?:por ahora|gracias|ninguna)\b/i;
/** 1.9.495: un contacto o una ubicación compartidos no son un pedido. Caso real (15/12): compartió el contacto "Clínica X - Cardiología" y la IA lo tomó
 *  como segundo pedido (derivación a cardiología) y preguntó para qué necesitaba cada derivación. Si lo que escribió desde el último mensaje del bot es
 *  solo eso, no se abre ni se encola un trámite nuevo, y se sacan las frases de la respuesta que nombran al contacto. */
const COMPARTIDO_RE = /^\s*\[compartió (?:un contacto|una ubicación)\][^\n]*$/gm;
function compartidoSinPedido_(c, r, msgs) {
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const u = us.join('\n'); COMPARTIDO_RE.lastIndex = 0;
  if (!/\[compartió (?:un contacto|una ubicación)\]/.test(u) || u.replace(COMPARTIDO_RE, '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim().split(' ').filter(String).length > 1) return false;
  const nuevo = r.tramite && String(r.tramite) !== String(c.tramite || ''), ped = Array.isArray(r.pedidos) ? r.pedidos.map(String) : [], ya = pendientesList_(c);
  const pedN = ped.filter(function (x) { return x !== c.tramite && ya.indexOf(x) < 0; });
  if (!nuevo && !pedN.length) return false;
  if (nuevo) r.tramite = c.tramite || '';
  if (pedN.length) r.pedidos = ped.filter(function (x) { return pedN.indexOf(x) < 0; });
  const pal = norm_(u.replace(/\[[^\]]*\]/g, ' ')).split(' ').filter(function (w) { return w.length >= 5 && !/^\d+$/.test(w); });
  const fr = String(r.respuesta || '').split(/(?<!\b(?:[Dd]ra?|[Ss]ra?)\.)(?<=[.!?])\s+/), sin = fr.filter(function (x) { const n = ' ' + norm_(x) + ' '; return !pal.some(function (w) { return n.indexOf(w) >= 0; }) && !/cada derivaci/i.test(x); });
  r.respuesta = !c.tramite ? txt_('compartido_ok') : sin.join(' ').trim() || 'Gracias, lo recibí.'; // sin pedido en curso, todo lo que dijo era del trámite que no se abre
  logError_(c.wa_id, 'compartido_no_pedido', String(nuevo ? r.tramite || '' : '') + (pedN.length ? ' ' + pedN.join(',') : ''), short_(u, 150));
  return true;
}
/** 1.9.498: la IA explicó sin que nadie preguntara que la Dra. atiende por PAMI como médica de cabecera y que la cardiología es particular (caso real,
 *  15/12: lo disparó un contacto compartido de una clínica de cardiología). Ese dato está en Conocimiento y en la regla MÉDICA DE CABECERA, pero solo se dice
 *  si el paciente habla de cardiología, de la cardióloga o de una consulta particular. Si no, se sacan esas frases. */
const ESPECIALIDAD_DRA_RE = /cardi[oó]log[ao]s?|m[eé]dica de cabecera|particular/i;
function especialidadSinPedir_(c, r, msgs) {
  const resp = String(r.respuesta || ''); if (!/cardi[oó]log/i.test(resp) || !/cabecera|particular/i.test(resp)) return false;
  const us = (msgs || []).filter(function (x) { return x.role === 'user' && typeof x.content === 'string'; }).map(function (x) { return x.content.replace(/\[compartió (?:un contacto|una ubicación)\][^\n]*/g, ' '); });
  if (us.some(function (u) { return /cardi[oó]|particular|especialista|cabecera/i.test(u); })) return false;
  const fr = resp.split(/(?<!\b(?:[Dd]ra?|[Ss]ra?)\.)(?<=[.!?])\s+/), sin = fr.filter(function (x) { return !ESPECIALIDAD_DRA_RE.test(x); }); // "la Dra. Angel" no corta la frase
  if (sin.length === fr.length) return false;
  r.respuesta = sin.join(' ').trim() || (c.tramite ? 'Gracias, lo recibí.' : txt_('compartido_ok'));
  logError_(c.wa_id, 'especialidad_quitada', c.tramite || '', short_(resp, 200));
  return true;
}
function recetaSinPedido_(c, d, r, msgs) {
  const ped = Array.isArray(r.pedidos) ? r.pedidos.map(String) : [];
  if (!(r.tramite === 'receta' || ped.indexOf('receta') >= 0) || !c.tramite || c.tramite === 'receta' || d._espera === 'receta' || pendientesList_(c).indexOf('receta') >= 0) return;
  const ms = msgs || []; let i = ms.length - 1; const us = [];
  while (i >= 0 && ms[i].role === 'user') { if (typeof ms[i].content === 'string') us.unshift(ms[i].content); i--; }
  const u = us.join('\n'), a = i >= 0 && typeof ms[i].content === 'string' ? ms[i].content : '';
  const nombra = (/receta|remedio|medicamento|pastilla|caja/i.test(u) || omeEsRemedio_(u)) && !RC_NO_PIDE_RE.test(u);
  const siARecetas = /receta/i.test(a) && /^\s*(s[ií]|claro|dale|por favor|necesito|bueno)(?![a-záéíóúñ])/i.test(u) && !RC_NO_PIDE_RE.test(u);
  if (nombra || siARecetas) return;
  if (r.tramite === 'receta') r.tramite = '';
  if (Array.isArray(r.pedidos)) r.pedidos = r.pedidos.filter(function (x) { return String(x) !== 'receta'; });
  const fr = String(r.respuesta || '').split(/(?<=[.!?])\s+/), sin = fr.filter(function (x) { return !/receta/i.test(x); });
  if (sin.join(' ').trim() && sin.length < fr.length) r.respuesta = sin.join(' ');
  logError_(c.wa_id, 'receta_sin_pedido', c.tramite, short_(u, 150));
}
/** Los remedios guardados al pedir la receta que siguen valiendo (menos de 48 h). Los vencidos se borran. */
function recetaPedida_(c) {
  const d = datos_(c), p = d._receta_pedida;
  if (!p) return [];
  if (Date.now() - (Number(p.ts) || 0) > RC_PEDIDA_MS || !Array.isArray(p.items)) { delete d._receta_pedida; c.datos = JSON.stringify(d); delete c._datos; return []; }
  return JSON.parse(JSON.stringify(p.items));
}

/** ¿Lo que la IA tomó como remedio es en realidad un dato que el paciente ya dio (la dirección, un nombre)? Caso real (1.9.447): pidió una cama
 *  ortopédica y recetas; contestó "Calle Falsa 123" a "¿En qué domicilio habría que entregar la cama?" y, al arrancar la receta, salió "Anoté: Calle Falsa 123".
 *  Se compara con los datos de domicilio, nombre y contacto ya cargados en el chat: si todas las palabras del "remedio" están en uno de ellos, no va. */
const RC_DATO_NO_REMEDIO = /domicilio|direcci|calle|entrega|localidad|barrio|nombre|apellido|referente|contacto|correo|mail/i;
function rcEsDatoDelChat_(it, d) {
  const w = norm_([it.droga, it.mg].filter(String).join(' ')).split(/[^a-z0-9]+/).filter(function (x) { return x.length >= 3; });
  if (!w.length) return false;
  return Object.keys(d || {}).some(function (t) {
    const o = d[t];
    if (!o || typeof o !== 'object' || Array.isArray(o) || t.charAt(0) === '_') return false;
    return Object.keys(o).some(function (k) {
      if (!RC_DATO_NO_REMEDIO.test(k) || typeof o[k] !== 'string') return false;
      const v = ' ' + norm_(o[k]).split(/[^a-z0-9]+/).join(' ') + ' ';
      return w.every(function (x) { return v.indexOf(' ' + x + ' ') >= 0; });
    });
  });
}
/** Las fotos que ya mandó en esta charla, antes de que arrancara la lista (por ejemplo, las recetas con "le envío las 3 recetas"): se leen y quedan
 *  en st.adjs, no se le vuelven a pedir. */
function rcFotosDeLaCharla_(c, st) {
  try {
    const t0F = Date.now();
    rcFotosSesion_(c).slice(-6).forEach(function (mid) {
      if (Date.now() - t0F > 90000) return; // cada lectura tarda 15 a 30 s: con mucho, las que falten se le piden de nuevo
      const r = rcLeer_(c.wa_id, mid) || {};
      if (r.tipo === 'analisis') { st.analisis = 'si'; st.fotos = (st.fotos || []).concat([mid]); return; }
      if (!(r.items || []).length) return;
      st.adjs.push({ m: mid, tipo: r.tipo || 'caja', medico: r.medico || '', items: r.items });
      st.fotos = (st.fotos || []).concat([mid]);
      rcNuevaLinea_(st, r);
    });
  } catch (e) { console.error('fotos de la charla: ' + e); }
}
/** Primer mensaje de la lista. */
function recetaChatInicio_(ctx, previo, charla) {
  const c = ctx.c;
  try { const dD = datos_(c), dem = recetaDemoraTxt_(c, dD); if (dem) { c.datos = JSON.stringify(dD); previo = previo ? String(previo).replace(/^([^\n]*)/, '$1\n\n' + dem) : dem; } } catch (e) { console.error('demora: ' + e); } // la demora, en el mismo mensaje (1.9.487)
  const st = { lista: [], cola: [], actual: null, paso: 'item', dias: '', diasTxt: '', repDias: 0, fotos: [] };
  // Si ya nombró remedios en la charla ("necesito la receta de la amlodipina"), se empieza por esos, sin volver a preguntarlos
  // Si la receta arranca sola después de cerrar otro pedido (c._sigueAuto), los últimos mensajes son las respuestas a ESE pedido (la dirección de
  // entrega, "otro médico"): no se leen como remedios. Lo que nombró al pedir la receta ya está en _receta_pedida y las fotos se leen abajo.
  if (c._sigueAuto) charla = '';
  if (charla && /[a-záéíóúñ]{5,}/i.test(charla)) {
    const r = rcIA_(c, 'item', charla, null), dCh = datos_(c);
    st.cola = (r.items || []).map(rcLimpio_).filter(function (it) {
      if (!it.droga || /^recetas?$|^remedios?$|^medicamentos?$/i.test(it.droga) || rcYaNoToma_(it, charla)) return false;
      if (rcEsDatoDelChat_(it, dCh)) { logError_(c.wa_id, 'receta_no_remedio', it.droga, 'es un dato ya cargado del chat (dirección o nombre): no va a la lista'); return false; }
      return true;
    });
    rcExclAnotar_(st, r, st.cola, charla);
  }
  // Lo que nombró al pedir la receta, antes de la ficha: va primero y sin repetir lo que la charla reciente ya trajo. Ya quedan en la lista, así que se borran
  const pedida = recetaPedida_(c);
  if (pedida.length) {
    st.cola = pedida.concat(st.cola.filter(function (x) { return !pedida.some(function (y) { return rcMismo_(x, y); }); }));
    const dP = datos_(c); delete dP._receta_pedida; c.datos = JSON.stringify(dP); delete c._datos;
  }
  // La solicitud anterior: se le pregunta si sigue con la misma medicación (las recetas se repiten cada 3 meses salvo cambios)
  const ant = datos_(c)._receta_ant;
  if (ant && (ant.lista || []).length) { st.ant = ant.lista; st.antTs = ant.ts || ''; }
  // "Fui a retirar y estaban todos menos el Aturen", "solo necesito el Aturen": de la lista anterior se ofrece solo lo que nombró (1.9.479).
  // Caso real (14/12): se le ofreció la lista entera, tocó "Sí, la misma" y a Natalia le llegaron los 5.
  try { const sub = st.ant && !st.cola.length ? rcSoloDeAnt_(st.ant, charla) : null; if (sub) { st.ant = sub; st.antSolo = true; logError_(c.wa_id, 'receta_ant_parcial', sub.map(function (x) { return x.nombre || x.droga || ''; }).join(', '), short_(String(charla || ''), 200)); } } catch (e) { console.error('ant parcial: ' + e); }
  // 1.9.516: la lista anterior se ofrece para repetir solo si se mandó hace RECETA_ANT_DIAS días o más (20) y no era un tratamiento corto (antibióticos,
  // antimicóticos). Caso real (17/12): pidió la ciprofloxacina el 15/12, a los 2 días escribió "para solicitar una receta", se le ofreció "¿Sigue con la
  // misma medicación?", tocó "Sí, la misma" y la receta salió con la ciprofloxacina en vez del Iruxol que quería. "Me faltó el X" (lo nombró) sigue valiendo.
  try {
    if (st.ant && !st.antSolo) {
      const diasA = st.antTs ? (Date.now() - Number(st.antTs)) / 86400000 : 999, minA = Number(prop_('RECETA_ANT_DIAS')) || 20;
      const agudo = st.ant.every(function (x) { return RC_AGUDO.test(String(x.droga || '') + ' ' + String(x.generico || '')); });
      if (diasA < minA || agudo) { logError_(c.wa_id, 'receta_ant_no_ofrecida', agudo ? 'tratamiento corto' : 'hace ' + Math.round(diasA) + ' días', st.ant.map(rcNom_).join(', ')); delete st.ant; delete st.antTs; }
    }
  } catch (e) { console.error('receta anterior: ' + e); }
  if (st.ant && !st.cola.length) {
    st.paso = 'repetir';
    rcGuardar_(c, st);
    let cuerpo = rcPreguntaRepetir_(st);
    if ((previo ? previo.length + 2 : 0) + cuerpo.length > 1000) { // el mensaje con botones acepta hasta 1024 letras: una lista larga va aparte
      botText_(ctx, [previo, cuerpo.replace(/\n\n¿Sigue con la misma medicación\?$/, '')].filter(String).join('\n\n'));
      previo = ''; cuerpo = '¿Sigue con la misma medicación?';
    }
    botButtons_(ctx, (previo ? previo + '\n\n' : '') + cuerpo, RC_BOTONES_REPETIR);
    return;
  }
  if (st.cola.length && rcCorto_()) { // los que nombró quedan anotados y el resto (fotos u otros nombres) se junta como la primera vez
    st.paso = 'juntar'; st.modo = 'junto'; st.adjs = [{ m: '', tipo: 'texto', medico: '', items: st.cola }]; st.cola = [];
    // Las fotos que mandó antes también se leen acá (1.9.447): antes, si había nombrado algún remedio, las fotos de la charla se perdían
    rcFotosDeLaCharla_(c, st);
    const tFA = st.adjs.length > 1 ? rcFotosTxt_(st) : ''; st.nuevas = [];
    rcGuardar_(c, st);
    botButtons_(ctx, (previo ? previo + '\n\n' : '') + 'Anoté: ' + st.adjs[0].items.map(function (x) { return [rcNom_(x), x.mg].filter(String).join(' '); }).join(', ') + '.' + (tFA ? '\n' + tFA : '') + '\n\nSi necesita otros remedios, mándeme las fotos de las cajas o escríbame los nombres. Cuando termine, toque *Listo*.', [{ id: 'rc_listo', title: 'Listo, es todo' }]);
    return;
  }
  if (st.cola.length) { rcGuardar_(c, st); rcSeguir_(ctx, st, previo || ''); return; }
  // Como en el formulario: manda todo junto (cajas, indicaciones, PDF) y el bot lo interpreta; después pregunta solo lo que falte
  st.paso = 'juntar'; st.modo = 'junto'; st.adjs = [];
  rcFotosDeLaCharla_(c, st);
  rcGuardar_(c, st);
  if (st.adjs.length) { const tF = rcFotosTxt_(st); st.nuevas = []; rcGuardar_(c, st); botButtons_(ctx, (previo ? previo + '\n\n' : '') + tF + '\n\nSi tiene más, mándelas. Cuando termine, toque *Listo*.', [{ id: 'rc_listo', title: 'Listo, es todo' }]); return; }
  botText_(ctx, (previo ? previo + '\n\n' : '') + txt_('receta_juntar'));
}
/** Fotos y PDF que mandó el paciente en esta charla (desde sesion_ts), hasta 10, de la más vieja a la más nueva. */
function rcFotosSesion_(c) {
  const sh = sheet_('Mensajes'), last = sh.getLastRow();
  if (last < 2) return [];
  const desde = Number(c.sesion_ts) || 0, ini = filaDesde_(sh, last, desde);
  const v = sh.getRange(ini, 1, last - ini + 1, 9).getValues(), out = [];
  v.forEach(function (r) { if (String(r[1]) === String(c.wa_id) && r[2] === 'in' && /^(image|document)$/.test(String(r[4])) && String(r[8] || '') && Number(r[0]) >= desde && out.indexOf(String(r[8])) < 0) out.push(String(r[8])); });
  return out.slice(-10);
}
const RC_SON_ESAS = /\b(necesito|quiero|pido|preciso)\b.{0,25}\b(est[aá]s|esas|estos|esos|las|los|todas|todos)(?![a-záéíóúñ]).{0,20}\b(recetas?|remedios?|medicamentos?|pastillas)\b|\b(son|eran) (esas|esos|est[aá]s|estos|todas|todos)(?![a-záéíóúñ])|\b(esas|esos|est[aá]s|estos) (son|nom[aá]s|solamente|solas?)\b/i; // "Necesito estas recetas", "son esas": la lista está completa
const RC_MESES_RE = /\b(varios|\d+|dos|tres|cuatro|seis)\s+meses\b|\bmes a mes\b|\bdiferid|\bpara (los )?(pr[oó]ximos|otros) meses\b/i; // pide recetas por más de un mes
const RC_LISTO_RE = /^\s*(listo|ya est[aá]|es todo|eso es todo|nada m[aá]s|ya (te |le )?mand[eé] todo|ya mand[eé]|termin[eé]|eso nom[aá]s|eso)\b/i;
/** Lo que entendió de una foto, en una línea. */
function rcLeidoTxt_(r) {
  const it = (r.items || []), uno = function (x) { return [rcNom_(x), x.mg, x.x_caja ? (r.tipo === 'caja' ? '' : 'caja de ') + x.x_caja + (/c[aá]psul/i.test(x.forma || '') ? ' cápsulas' : (RC_PASTILLA.test(x.forma || '') || /^(comp|cpr)/i.test(x.forma || '')) ? ' comprimidos' : '') : '', x.por_dia ? x.por_dia + (rcPorDiaNum_(x.por_dia) && /^\s*[\d.,]+\s*$/.test(x.por_dia) ? ' por día' : '') : ''].filter(String).join(', '); };
  if (!it.length) return 'Recibí ' + (r.tipo === 'indicacion' ? 'la indicación' : 'la foto') + ', pero no pude leer bien los remedios. Si puede, mándela de nuevo más de cerca o escríbame los nombres.';
  if (r.tipo === 'indicacion' || r.tipo === 'receta') {
    const tomar = it.filter(function (x) { return !x.suspender; }), dejar = it.filter(function (x) { return x.suspender; });
    return '📄 ' + (r.tipo === 'receta' ? 'Receta' : 'Indicación') + (r.medico ? (/^dra\b/i.test(r.medico) ? ' de la ' : /^dr\b/i.test(r.medico) ? ' del ' : ' de ') + r.medico : '') + ': ' + (tomar.map(uno).join('; ') || 'sin remedios para pedir') + '.' + (dejar.length ? ' Dice que deja ' + dejar.map(rcNom_).join(', ') + '.' : '');
  }
  return '📦 ' + it.map(uno).join('; ') + '.';
}
/** Lo leído en las fotos que todavía no se le contestó, una línea por foto (la misma foto dos veces va una sola vez).
 *  Las que no se pudieron leer no van como una línea más: caso real, 3 fotos, y entre las dos leídas salió "Recibí la foto, pero no pude leer
 *  bien los remedios. Si puede, mándela de nuevo…": a la paciente le resultó contradictorio. Ahora van al final, en una frase ("Una foto no la pude leer bien.").
 *  Si ya escribió sus remedios no se le pide que la reenvíe: de una foto que no se leyó no se sabe qué remedio era, así que no se puede comparar
 *  con lo escrito (la foto igual le llega a Natalia). Con todas ilegibles y nada escrito, sigue como antes: se le pide de nuevo. */
const RC_ILEGIBLE_RE = /^Recibí (la indicación|la foto), pero no pude leer bien los remedios\./;
/** 1.9.507: la línea de lo leído en una foto, y de qué caja es (st.nuevasK), para juntar dos fotos de la misma caja leídas un poco distinto. */
function rcNuevaLinea_(st, r) {
  const l = rcLeidoTxt_(r);
  st.nuevas = (st.nuevas || []).concat([l]);
  const its = (r.items || []).filter(function (x) { return !x.suspender; });
  if (r.tipo !== 'indicacion' && r.tipo !== 'receta' && its.length === 1) {
    st.nuevasK = st.nuevasK || {}; st.nuevasK[l] = { droga: its[0].droga, mg: its[0].mg || '', x_caja: its[0].x_caja || '', forma: its[0].forma || '' };
    const ks = Object.keys(st.nuevasK); if (ks.length > 30) delete st.nuevasK[ks[0]];
  }
}
function rcFotosTxt_(st) {
  const cuenta = {}, orden = [];
  let malas = 0;
  // Dos fotos de la misma caja leídas un poco distinto ("Racorval A 160/5 (valsartán + amlodipina)" y "Racorval A (valsartán + amlodipina)"):
  // van en una línea, la más completa, con "me llegó 2 veces". Caso real (16/12): salían las dos y parecían dos remedios. Solo cajas de un remedio,
  // con la misma dosis y las mismas unidades por caja (o una sin leer).
  const K = st.nuevasK || {}, mismaCaja = function (a, b) { const x = K[a], y = K[b]; if (!x || !y) return false; const xc = String(x.x_caja).replace(/\D/g, ''), yc = String(y.x_caja).replace(/\D/g, ''); return (!xc || !yc || xc === yc) && rcMismo_(x, y) && rcSePuedenJuntar_(x, y); };
  (st.nuevas || []).forEach(function (l) {
    if (RC_ILEGIBLE_RE.test(l)) { malas++; return; }
    if (!cuenta[l]) { const j = orden.findIndex(function (o) { return mismaCaja(o, l); }); if (j >= 0) { const o = orden[j]; if (l.length > o.length) { orden[j] = l; cuenta[l] = cuenta[o]; delete cuenta[o]; } cuenta[orden[j]]++; return; } }
    if (!cuenta[l]) orden.push(l); cuenta[l] = (cuenta[l] || 0) + 1;
  });
  const leidas = orden.map(function (l) { return l + (cuenta[l] > 1 ? ' (me llegó ' + cuenta[l] + ' veces)' : ''); });
  if (!malas) return leidas.join('\n');
  const frase = malas === 1 ? 'Una foto no la pude leer bien' : malas + ' fotos no las pude leer bien';
  if (leidas.length) return leidas.concat([frase + '.']).join('\n');
  const escritos = (st.adjs || []).some(function (a) { return a.tipo === 'texto' && (a.items || []).length; });
  if (escritos) return frase + ', pero se ' + (malas === 1 ? 'la' : 'las') + ' paso igual a Natalia.';
  return (st.nuevas || []).filter(function (l) { return RC_ILEGIBLE_RE.test(l); })[0] + (malas > 1 ? ' (me llegó ' + malas + ' veces)' : ''); // nada leído y nada escrito: como antes
}
/** Contesta de una vez todas las fotos que mandó seguidas. */
function rcAvisarFotos_(ctx, st) {
  const t = rcFotosTxt_(st);
  if (!t) return false;
  st.nuevas = [];
  rcGuardar_(ctx.c, st);
  botButtons_(ctx, t + '\n\nSi tiene más, mándelas. Cuando termine, toque *Listo*.', [{ id: 'rc_listo', title: 'Listo, es todo' }]);
  return true;
}
/** Terminó de mandar: arma la lista con todo (las cajas completan lo de las indicaciones) y pregunta solo lo que falte. */
function rcConsolidar_(ctx, st) {
  const meds = [], dejar = [];
  const pal = function (n) { const ws = norm_(n).split(/[^a-z0-9]+/); return ws.concat(ws.map(function (w) { return RC_ALIAS[w] || ''; })).filter(function (w) { return w.length >= 4 && !/^\d/.test(w); }); }; // con los alias: "T4" es levotiroxina
  // La misma droga en otra dosis son dos remedios (1.9.402): "omeprazol 20 mg" y "omeprazol 40 mg" escritos en el mismo mensaje no se juntan. Caso real (examen
  // de charlas, 1.9.469): "Anoté:" decía los 5 y el resumen siguiente traía 4, sin el Omeprazol 40 ni ningún registro. Una indicación contra una caja sí
  // (rcSePuedenJuntar_: la indicación a mano puede decir otra dosis que la caja que tiene en casa).
  const igual = function (a, b) { if (!rcSePuedenJuntar_(a, b)) return false; const pa = pal(a.droga), pb = pal(b.droga); return pa.some(function (w) { return pb.indexOf(w) >= 0; }) || rcParecidoMg_(a, b); };
  const adjs = st.adjs || [];
  const unidos = [], p1 = function (x) { return norm_(String(x.droga || '').replace(/\([^)]*\)/g, ' ')).split(' ')[0]; }, nm = function (x) { return [rcNom_(x), x.mg].filter(String).join(' '); };
  adjs.filter(function (a) { return a.tipo === 'indicacion' || a.tipo === 'receta'; }).forEach(function (a) {
    a.items.forEach(function (x) {
      if (x.suspender) { dejar.push(rcNom_(x)); return; }
      const mI = meds.filter(function (m) { return igual(m, x); })[0];
      if (mI) { if (p1(mI) !== p1(x)) unidos.push(nm(x) + ' = ' + nm(mI)); return; }
      const y = JSON.parse(JSON.stringify(x));
      if (a.tipo === 'receta') { if (y.x_caja || y.forma) y.foto = 'si'; } // la receta trae la presentación ("comp. x 30"): vale como la foto de la caja
      else delete y.x_caja; // en una indicación a mano, las unidades salen de la caja
      y.nuevo = true; y.indico = /angel/i.test(a.medico || '') ? 'Dra. Angel' : (a.medico || 'otro médico'); y.foto_ind = 'si'; y.origen = a.tipo === 'receta' ? 'receta' : 'indicación';
      meds.push(y);
    });
  });
  adjs.filter(function (a) { return a.tipo !== 'indicacion' && a.tipo !== 'receta'; }).forEach(function (a) {
    a.items.forEach(function (x) {
      if (x.suspender) return;
      const m = meds.filter(function (y) { return igual(y, x); })[0];
      if (m) { // la caja completa lo de la indicación
        if (p1(m) !== p1(x)) unidos.push(nm(x) + ' = ' + nm(m));
        if (a.tipo !== 'texto') { m.foto = 'si'; rcDrogaDeFoto_(m, x); }
        ['mg', 'forma', 'x_caja', 'por_dia', 'cajas'].forEach(function (k) { if (!m[k] && x[k]) m[k] = x[k]; });
        // 1.9.508: "eso es una muestra, la caja es de 30": lo que escribió manda sobre las unidades de la foto (la muestra médica trae menos)
        if (a.tipo === 'texto' && x.xMuestra && x.x_caja && String(m.x_caja || '').replace(/\D/g, '') !== String(x.x_caja).replace(/\D/g, '')) { m.x_caja = x.x_caja; delete m.presentacion; delete m._pxc; if (m.cajas_auto) delete m.cajas; try { logError_(ctx.c.wa_id, 'receta_muestra', rcNom_(m), 'la foto era una muestra: x' + x.x_caja); } catch (e) {} }
        return;
      }
      const y = JSON.parse(JSON.stringify(x)); if (a.tipo !== 'texto') { y.foto = 'si'; y.origen = 'foto'; }
      meds.push(y);
    });
  });
  if (st.soloTxt) { // "solo la Quidex" (1.9.486): quedan los que nombró, los demás a st.excl
    const subC = rcSoloEstos_(meds, st.soloTxt);
    if (subC) { const fueraC = rcSoloAplicar_(st, meds, subC, st.soloTxt); meds.splice.apply(meds, [0, meds.length].concat(subC)); if (fueraC.length) logError_(ctx.c.wa_id, 'receta_solo_estos', subC.map(rcNom_).join(', '), 'al juntar quedan afuera: ' + fueraC.map(rcNom_).join(', ')); }
    delete st.soloTxt;
  }
  if (!meds.length) {
    const exV = rcExclVigentes_(st);
    if (exV.length && !st.exclDicho) { st.exclDicho = true; rcGuardar_(ctx.c, st); botText_(ctx, 'No anoté ' + rcExclFrase_(exV) + '.\n\n¿Para qué medicamentos necesita recetas?'); return; } // todo lo que nombró quedó afuera: se pregunta una vez, derecho
    rcGuardar_(ctx.c, st); botText_(ctx, 'No encontré remedios en lo que mandó. Mándeme las fotos de las cajas o escríbame los nombres.'); return;
  }
  const n1 = meds.length, antes1 = meds.map(nm);
  meds.forEach(function (x) { x._fA = String(x.forma || '').trim(); }); // 1.9.512: la forma que trajo lo escrito o la foto, antes del catálogo y de la IA
  if (typeof medResolver_ === 'function') { try { medResolver_(ctx.c, meds); } catch (e) { console.error('catálogo parecidos: ' + e); } } // nombres con errores: Haiku elige entre las marcas parecidas
  if (typeof medCompletar_ === 'function') meds.forEach(function (it) { try { medCompletar_(it); } catch (e) { console.error('catálogo: ' + e); } }); // 1) la hoja Medicamentos
  try { rcPresentaciones_(ctx.c, meds); } catch (e) { console.error('presentaciones: ' + e); } // 2) la IA, para lo que la hoja no tiene
  // 1.9.512: una forma inyectable (ampollas, inyectable, vial) que no dijo nadie, la puso el catálogo o la IA de presentaciones: se saca y se pregunta.
  // Caso real (16/12): la indicación decía "pantoprazol 40 mg, 1 por día", quedó "inyectable", se le preguntaron ampollas tres veces y el paciente decía cápsulas.
  meds.forEach(function (x) {
    if (!x._fA && RC_PARENTERAL.test(norm_(x.forma || ''))) { try { logError_(ctx.c.wa_id, 'receta_forma_inferida', rcNom_(x), 'forma ' + x.forma + ' sin que la diga nadie: se saca'); } catch (e) {} x.forma = ''; ['x_caja', 'presentacion', 'envase', 'xOpc'].forEach(function (k) { delete x[k]; }); if (x.cajas_auto) { delete x.cajas; delete x.cajas_auto; } }
    delete x._fA;
  });
  rcUnirMismaDroga_(meds);
  try { const u = rcSinRepetidos_(meds); meds.length = 0; u.forEach(function (x) { meds.push(x); }); } catch (e) { console.error('repetidos: ' + e); }
  try { if (rcMarcaYCaja_(meds)) logError_(ctx.c.wa_id, 'receta_repetido', meds.map(rcNom_).join(', '), 'la marca escrita y la caja de la misma marca: queda la caja'); } catch (e) { console.error('marca y caja: ' + e); }
  try { rcRevisarRepetidos_(ctx.c, meds); } catch (e) { console.error('revisión: ' + e); } // 3) el modelo mayor mira si quedó alguno repetido con otro nombre
  // Un remedio que se sacó por ser "el mismo" que otro queda a la vista en Errores (1.9.469), para ver si se perdió uno que no era repetido: los que se juntaron
  // con otro nombre, y los que sacaron los pasos de después (catálogo, misma droga, grafías, marca y caja, revisión). La caja que completa lo escrito con el
  // mismo nombre no se anota: es lo normal.
  try {
    if (unidos.length) logError_(ctx.c.wa_id, 'receta_unido', short_(unidos.join('; '), 200), 'al juntar lo que mandó: se tomaron como el mismo remedio');
    if (meds.length < n1) logError_(ctx.c.wa_id, 'receta_unido', n1 + ' a ' + meds.length, 'antes: ' + short_(antes1.join(', '), 300) + ' | quedaron: ' + short_(meds.map(nm).join(', '), 300));
  } catch (e) {}
  st.suspendidos = dejar; st.cola = meds; st.paso = 'item'; st.total = meds.length;
  const dejo = dejar.length ? ' La indicación dice que deja ' + dejar.join(', ') + (dejar.length > 1 ? ': esos no los pido.' : ': ese no lo pido.') : '';
  const pre = rcCorto_() ? 'Revisé todo lo que mandó.' + dejo // la lista va en el mensaje que sigue, con lo que falte de cada uno
    : 'Revisé todo lo que mandó. Voy a pedir ' + (meds.length === 1 ? 'este remedio' : 'estos ' + meds.length + ' remedios') + ': ' + meds.map(function (x) { return [rcNom_(x), x.mg].filter(String).join(' '); }).join(', ') + '.' + dejo + (meds.length > 1 ? ' Los confirmamos de a uno.' : '');
  rcSeguir_(ctx, st, pre);
}

/** El mismo remedio escrito distinto: los mismos mg (completos, "160/12,5") y el nombre parecido. Caso real: el paciente escribió "Sarvalde 160/12,5"
 *  y la foto de la caja se leyó "Starval D 160/12,5" (es Sarval D): quedaron dos, y al paciente se le preguntó dos veces lo mismo y se le pidió la
 *  foto que ya había mandado. Sin mg iguales no alcanza: Losartán y Valsartán se parecen y son otros. */
function rcParecidoMg_(a, b) {
  const mg = function (x) { return String(x.mg || '').toLowerCase().replace(/\s+/g, '').replace(/[a-z%]+$/, '').replace(/\d+(?:[.,]\d+)*/g, rcNumNorm_); }; // "160/12,5" con los números normalizados
  const ma = mg(a), mb = mg(b);
  if (!ma || ma !== mb || !/\d/.test(ma)) return false;
  const nom = function (x) { return norm_(String(x.droga || '').replace(/\([^)]*\)/g, ' ')).replace(/[^a-z]/g, ''); };
  const na = nom(a), nb = nom(b);
  return na.length >= 4 && nb.length >= 4 && rcParecido_(na, nb);
}
/** Junta los que resultaron ser el mismo remedio con otro nombre (marca y droga: "T4" escrito y la receta de "Levotiroxina 75 mcg").
 *  Queda el primero (las recetas e indicaciones van primero), completado con lo del otro, y el nombre con la droga: "T4 Montpellier (levotiroxina)". */
/** "sacubitrilo + valsartán" y "sacubitril valsartan" son la misma droga: palabras plegadas a sus primeras 6 letras, en orden. */
/** La marca escrita sin datos y la foto de la caja de esa marca son el mismo remedio: queda la caja (1.9.455). Caso real: escribió "Siagris" (se corrigió
 *  a Siaglix con el catálogo) y mandó la caja de Siaglix Met 50/500: quedaron dos, y al paciente se le preguntaron los mg de uno que no existía.
 *  Solo si lo escrito no trae mg propios (o trae los mismos) y la primera palabra de la marca es la misma (o con un error). */
function rcMarcaYCaja_(meds) {
  const fon = typeof medFon_ === 'function' ? medFon_ : function (x) { return x; };
  const marca = function (x) { return fon(norm_(String(x.droga || '').replace(/\([^)]*\)/g, ' ')).split(' ')[0] || ''); };
  let junto = false;
  for (let i = meds.length - 1; i >= 0; i--) {
    const a = meds[i];
    if (a.foto || a.foto_ind) continue;
    const ma = marca(a); if (ma.length < 4) continue;
    const b = meds.filter(function (y) { if (y === a || !y.foto) return false; const mb = marca(y); return mb.length >= 4 && (mb === ma || (typeof medDist_ === 'function' && medDist_(ma, mb, 1) <= 1)); })[0];
    if (!b) continue;
    const mgA = String(a.mg || '').trim();
    const cn = typeof medConcNorm_ === 'function' ? medConcNorm_ : function (x) { return norm_(x); };
    if (mgA && mgA !== 'no sabe' && b.mg && cn(mgA) !== cn(b.mg)) continue;
    ['por_dia', 'cajas', 'indico'].forEach(function (k) { if (a[k] && !b[k]) b[k] = a[k]; });
    meds.splice(i, 1); junto = true;
  }
  return junto;
}
function rcPrinClave_(p) { return norm_(p).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 3; }).map(function (w) { return w.slice(0, 6); }).sort().join(' '); }
function rcUnirMismaDroga_(meds) {
  for (let i = 0; i < meds.length; i++) {
    for (let j = meds.length - 1; j > i; j--) {
      const a = meds[i], b = meds[j];
      const parecido = rcParecidoMg_(a, b) && !(a.principio && b.principio && rcPrinClave_(a.principio) !== rcPrinClave_(b.principio)); // dos drogas sabidas distintas: no
      if (!parecido && (!a.principio || !b.principio || (a.principio !== b.principio && rcPrinClave_(a.principio) !== rcPrinClave_(b.principio)))) continue;
      if (!rcSePuedenJuntar_(a, b)) continue;
      if (parecido && (!a.principio || a.principio === b.principio)) rcNombreDeCaja_(a, b); // mal escrito: queda el nombre de la caja, que trae la droga
      rcJuntarPar_(a, b);
      meds.splice(j, 1);
    }
  }
  return meds;
}
/** Al juntar todo lo que mandó (escrito, cajas, indicaciones), el modelo mayor (Opus; MODELO_RECETA_REVISION lo cambia) mira si quedó el mismo remedio
 *  dos veces con otro nombre: una marca y su droga, un nombre mal escrito o mal leído en la foto. Caso real: "Sarvalde 160/12,5" escrito y la caja leída
 *  "Starval D" (es Sarval D) quedaron como dos, y al paciente se le preguntó dos veces lo mismo. Una sola llamada por receta, solo con 2 o más remedios
 *  que vienen de fuentes distintas (si todo vino de un solo lado no hay con qué cruzar). Junta solo lo que da por seguro, con las reglas de siempre
 *  (misma droga en otra dosis son dos, salvo indicación contra caja). RECETA_REVISION = no lo apaga. Cuesta unos US$ 0,02: menos que un mensaje. */
function rcRevisarRepetidos_(c, meds) {
  if (!meds || meds.length < 2 || /^no/i.test(String(prop_('RECETA_REVISION') || ''))) return [];
  const fuente = function (x) { return RC_DE_IND(x) ? 'indicación' : x.foto === 'si' ? 'caja' : 'escrito'; };
  const fs = meds.map(fuente).filter(function (x, i, a) { return a.indexOf(x) === i; });
  if (fs.length < 2) return [];
  const herr = { name: 'repetidos', description: 'Grupos de remedios de la lista que son el mismo.', input_schema: { type: 'object', properties: { grupos: { type: 'array', items: { type: 'object', properties: { nros: { type: 'array', items: { type: 'integer' } }, motivo: { type: 'string' } }, required: ['nros', 'motivo'] } } }, required: ['grupos'] } };
  const sis = 'Sos farmacéutico en Argentina. Te paso la lista de remedios que pidió un paciente de PAMI, armada con lo que escribió, las fotos de las cajas (leídas por una máquina, a veces con errores) y las indicaciones del médico. ' +
    'Decí qué remedios aparecen dos o más veces con otro nombre: la marca y su droga ("Entresto" y "sacubitrilo + valsartán"), un nombre mal escrito o mal leído ("Sarvalde" y "Starval D", los dos 160/12,5), o el nombre con y sin la droga. ' +
    'Devolvé solo los grupos de los que estés SEGURO, con el número de cada uno y el motivo en pocas palabras. Si dudás, no los pongas. ' +
    'No son el mismo: dos drogas distintas aunque los nombres se parezcan (losartán y valsartán), ni la misma droga en dosis distintas si las dos vienen de lo que escribió o de cajas (puede tomar las dos). ' +
    'La misma droga en otra dosis SÍ es el mismo remedio si una viene de la indicación y la otra de lo escrito o la caja (el médico escribe la dosis de la toma). Si no hay repetidos, grupos vacío.';
  const lista = meds.map(function (x, i) { return (i + 1) + '. ' + [x.droga, x.mg, x.forma, x.principio ? 'droga: ' + x.principio : ''].filter(String).join(' | ') + ' (de ' + fuente(x) + ')'; }).join('\n');
  const r = iaLlamar_(c.wa_id, gastoMes_() < topeMes_() * 0.9 ? IA_MODELOS.opus : IA_MODELOS.sonnet, sis, [herr], [{ role: 'user', content: lista }], 'receta_revision') || {};
  const hechos = [], sacar = {};
  (Array.isArray(r.grupos) ? r.grupos : []).forEach(function (g) {
    const ns = (Array.isArray(g.nros) ? g.nros : []).map(Number).filter(function (n, i, a) { return n >= 1 && n <= meds.length && !sacar[n] && a.indexOf(n) === i; }).sort(function (x, y) { return x - y; });
    if (ns.length < 2) return;
    const a = meds[ns[0] - 1], juntos = [];
    ns.slice(1).forEach(function (n) {
      const b = meds[n - 1];
      if (!rcSePuedenJuntar_(a, b)) return; // la regla de las dosis manda sobre la IA
      if (a.principio && b.principio && rcPrinClave_(a.principio) !== rcPrinClave_(b.principio)) return; // dos drogas sabidas distintas: el catálogo o la caja mandan sobre la IA
      const antes = rcTexto_(b);
      rcNombreDeCaja_(a, b); rcJuntarPar_(a, b); sacar[n] = 1; juntos.push(antes);
    });
    if (juntos.length) hechos.push(rcTexto_(a) + ' = ' + juntos.join(' + ') + (g.motivo ? ' (' + short_(String(g.motivo), 80) + ')' : ''));
  });
  Object.keys(sacar).map(Number).sort(function (x, y) { return y - x; }).forEach(function (n) { meds.splice(n - 1, 1); });
  if (hechos.length) logError_(c.wa_id, 'receta_revision', String(hechos.length), short_(hechos.join(' | '), 450));
  return hechos;
}
const RC_DE_IND = function (x) { return x.origen === 'indicación' || x.origen === 'receta'; };
/** Un número de dosis para comparar: "0,50" y "0,5" son lo mismo, y "100.000" y "100000" también (1.9.474). Antes se comparaba el texto: caso real
 *  (14/12), "Tranquinal 0,50" escrito y la caja "0,5" quedaron como dos (y el bot dijo "lo agrego"), y "TRIP D3 100000 unidades" escrito y la
 *  caja "100.000 UI" también. Con tres cifras después del punto o la coma, es separador de miles (salvo "0,500"). */
function rcNumNorm_(t) {
  let s = String(t || '').trim();
  if (/^[1-9]\d{0,2}(?:[.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  const n = Number(s.replace(',', '.'));
  return s && isFinite(n) ? String(n) : s;
}
function rcMgN_(x) { const m = String(x.mg || '').match(/\d+(?:[.,]\d+)*/); return m ? rcNumNorm_(m[0]) : ''; }
/** Misma droga en otra dosis: son dos remedios, salvo que uno venga de la indicación y el otro de lo que escribió o de la caja. Un paciente
 *  escribió "Entresto 50mg" y "Espirinolactona 25" y la indicación decía "Sacubitril-valsartán 25 mg, 2 por día" y "Espironolactona 12,5":
 *  el bot pidió 8 remedios en vez de 6. El hospital escribe la dosis de la toma (media pastilla de 25 son 12,5), el paciente la de la caja que compra. */
function rcSePuedenJuntar_(a, b) { return !(rcMgN_(a) && rcMgN_(b) && rcMgN_(a) !== rcMgN_(b) && RC_DE_IND(a) === RC_DE_IND(b)); }
/** Queda el nombre de la caja (con la droga), si el otro no tiene foto. */
function rcNombreDeCaja_(a, b) {
  if (b.foto === 'si' && a.foto !== 'si') { a.droga = b.droga; if (b.principio) { a.principio = b.principio; a.genFoto = b.genFoto; } }
  else if (!a.principio && b.principio) a.principio = b.principio;
}
/** a se queda con lo de b (son el mismo remedio): los datos que le faltan, la foto, la indicación y el nombre con marca y droga. */
function rcJuntarPar_(a, b) {
  if (rcMgN_(a) && rcMgN_(b) && rcMgN_(a) !== rcMgN_(b)) {
    const ind = RC_DE_IND(a) ? a : b, pac = RC_DE_IND(a) ? b : a;
    a.mgDif = 'la ' + ind.origen + ' dice ' + [ind.mg, ind.por_dia ? ind.por_dia + ' por día' : ''].filter(String).join(', ') + '; ' + (pac.foto === 'si' ? 'la caja dice ' : 'el paciente escribió ') + pac.mg;
    if (a === ind) { a.mg = pac.mg; delete a.por_dia; ['x_caja', 'cajas'].forEach(function (k) { if (pac[k]) a[k] = pac[k]; }); } // las cuentas de cajas van con la pastilla que compra: la toma la pregunta el bot
    if (a === pac && !a.por_dia) a._sinPd = true;
  }
  ['mg', 'forma', 'x_caja', 'por_dia', 'cajas', 'unidad', 'presentacion'].forEach(function (k) { if (!a[k] && b[k] && !(k === 'por_dia' && a._sinPd)) a[k] = b[k]; });
  delete a._sinPd;
  if (b.foto === 'si') a.foto = 'si';
  if (b.foto_ind === 'si' && !a.foto_ind) { a.foto_ind = 'si'; a.indico = a.indico || b.indico; }
  if (!a.principio) return;
  const na = norm_(a.droga), nb = norm_(b.droga);
  if (na.indexOf(a.principio.split(' ')[0]) < 0 && !/\(/.test(a.droga)) a.droga = a.droga + ' (' + a.principio + ')'; // el nombre que quedó es la marca: se le suma la droga
  else if (nb.indexOf(a.principio.split(' ')[0]) < 0 && (' ' + na + ' ').indexOf(' ' + norm_(b.droga).split(' ')[0] + ' ') < 0 && norm_(b.droga).length >= 4 && !/\(/.test(a.droga)) a.droga = b.droga + ' (' + a.droga + ')'; // quedó la droga y el otro era la marca: "T4 Montpellier (Levotiroxina)"
}
/** Una sola vez, al terminar de mandar todo ("Listo"): el modelo mayor mira los remedios que no son pastillas (o de forma dudosa) y dice cómo se
 *  presentan y en qué se piden (frasco, pomo, ampolla...), y si el tamaño del envase importa para la receta (casi nunca). Así no se le habla de
 *  cajas al que usa gotas ni se le preguntan ml sin necesidad. Con todo pastillas, no se llama (no gasta). */
const RC_FORMAS_OK = ['comprimidos', 'cápsulas', 'gotas', 'jarabe', 'inhalador', 'crema', 'parches', 'inyectable', 'ampollas', 'sobres'];
function rcPresentaciones_(c, meds) {
  meds = meds || [];
  const dudosos = meds.filter(function (it) { return !RC_PASTILLA.test(String(it.forma || '')) || !it.forma; });
  // Con dos o más, también se pregunta la droga de cada uno: "T4 Montpellier" y "Levotiroxina" son el mismo remedio (nombre comercial y droga) y no se piden dos veces
  const sinMg = meds.filter(function (it) { return !String(it.mg || '').trim() && rcPide_(it, 'mg'); });
  if ((!dudosos.length && meds.length < 2 && !sinMg.length) || /^no/i.test(prop_('RECETA_PRESENTACIONES'))) return;
  const mod = rcModeloCorto_();
  const sis = 'Sos farmacéutico en Argentina. Te paso remedios que pidió un paciente de PAMI (marca o droga, mg y forma si se leyeron). Para cada uno, en el mismo orden, decí: ' +
    'droga (el principio activo genérico en minúsculas y sin sal, por ejemplo "T4 Montpellier" o "Eutirox" es "levotiroxina", "Rivotril" es "clonazepam", "Sinlip" es "rosuvastatina"; si ya es la droga, repetila; si es una combinación, las drogas separadas por " + "; vacío si no lo conocés), ' +
    'forma (una de: comprimidos, cápsulas, gotas, jarabe, inhalador, crema, parches, inyectable, ampollas, sobres; gotas incluye colirios y goteros; ampollas también las bebibles), ' +
    'unidad (en qué se pide por mes, como lo dice un paciente: caja, frasco, pomo, ampolla, inhalador, sobre, lapicera), ' +
    'envase (true solo si ese remedio se vende en tamaños distintos y hay que saber cuál usa para hacer la receta; casi siempre false) y ' +
    'presentacion (la presentación habitual en pocas palabras, por ejemplo "frasco gotero de 5 ml") y ' +
    'concentracion_unica (SOLO si ese remedio, con esa marca, se vende en Argentina en una única concentración y estás seguro, escribila: por ejemplo "100.000 UI"; si hay varias concentraciones, no lo conocés bien o dudás, vacío). Si no conocés el remedio, dejá forma y unidad vacías. No inventes marcas. ' +
    'Devolvé cada remedio con su n. Cada remedio es independiente: nunca le pongas a uno la droga de otro de la lista (si en la lista están "Coroval" y "Bisoprolol", son dos remedios distintos). Si no estás seguro de qué droga lleva una marca, dejá droga vacía: es mejor vacío que equivocado.';
  const herr = { name: 'presentaciones', description: 'Presentación de cada remedio.', input_schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: {
    n: { type: 'number' }, droga: { type: 'string' }, forma: { type: 'string' }, unidad: { type: 'string' }, envase: { type: 'boolean' }, presentacion: { type: 'string' }, concentracion_unica: { type: 'string' } }, required: ['n'] } } }, required: ['items'] } };
  const u = 'Remedios: ' + JSON.stringify(meds.map(function (it, i) { return { n: i + 1, remedio: it.droga, mg: it.mg || '', forma: it.forma || '' }; }));
  let r = null;
  try { r = iaLlamar_(c.wa_id, mod, sis, [herr], [{ role: 'user', content: u }], 'receta_presentacion'); } catch (e) { console.error('rcPresentaciones: ' + e); }
  const lista = (r && r.items) || [];
  lista.forEach(function (x, i) {
    const it = meds[(Number(x.n) || (lista.length === meds.length ? i + 1 : 0)) - 1]; // Haiku a veces no devuelve n: si vinieron todos, van en el mismo orden (antes se perdía todo)
    if (!it) return;
    const dr = norm_(String(x.droga || '')).replace(/\b(sodica|sodico|potasica|potasico|calcica|calcico|clorhidrato|maleato|besilato|succinato|tartrato|bromhidrato)\b/g, '').replace(/\s+/g, ' ').trim();
    if (dr && dr.length >= 4 && !it.genFoto) it.principio = dr; // la droga leída en la caja no se pisa
    else if (dr && it.genFoto && it.principio && dr !== it.principio && dr.split(' ')[0] !== it.principio.split(' ')[0]) logError_(c.wa_id, 'receta_droga_distinta', rcNom_(it), 'La caja dice ' + it.principio + ' y la IA creía ' + dr + ': quedó la de la caja.');
    const cu = IA_ULT_MODELO && /haiku/.test(IA_ULT_MODELO.id) ? '' : String(x.concentracion_unica || '').trim(); // la concentración única no se le cree a Haiku: para eso está la hoja Medicamentos
    if (cu && cu.length <= 25 && /\d/.test(cu) && sinMg.indexOf(it) >= 0 && !String(it.mg || '').trim()) { // 2) la IA: se vende en una sola concentración
      it.mg = cu; it.mgIA = true;
      if (typeof medAnotarIA_ === 'function') medAnotarIA_(it); // queda en la hoja como "IA: sí" para que el equipo lo confirme
    }
    if (dudosos.indexOf(it) < 0) return; // la presentación, solo de los que no son pastillas
    const f = rcValor_('forma', String(x.forma || ''), {});
    if (f && RC_FORMAS_OK.indexOf(f) >= 0 && (!it.forma || RC_FORMAS_OK.indexOf(it.forma) < 0)) it.forma = f; // completa o corrige una forma rara ("solución oral" de una ampolla); una forma ya clara no se pisa
    if (RC_UNIDADES[String(x.unidad || '').toLowerCase()]) it.unidad = String(x.unidad).toLowerCase();
    if (x.envase === true) it.envase = true;
    if (String(x.presentacion || '').trim()) it.presentacion = short_(String(x.presentacion).trim(), 60);
  });
}

/** Texto de un remedio: "Amlodipina 10 mg comprimidos x30, 2 cajas (1 por día)". */
/** Nombre para mostrar: "Ilduc 5" con 5 mg queda "Ilduc" (el número de la marca son los mg, si no sale "Ilduc 5 5 mg"). */
function rcNom_(it) {
  const n = String(it.droga || '').trim(), mg = String(it.mg || '').match(/^\s*(\d+(?:[.,]\d+)?)/);
  if (!mg) return n;
  const num = mg[1].replace('.', ',');
  return n.replace(new RegExp('\\s+' + num.replace(/[.,]/, '[.,]') + '(\\s*mg)?(?=\\s*(\\(|$))', 'i'), '').trim() || n;
}
function rcTexto_(it) {
  const pas = RC_PASTILLA.test(it.forma || '');
  const p = [rcNom_(it), it.mg && it.mg !== 'no sabe' && it.mg !== 'única' ? it.mg : '', it.forma && it.forma !== 'no sabe' ? it.forma : '', it.x_caja && it.x_caja !== 'no sabe' ? (pas ? 'x' + String(it.x_caja).replace(/^x/i, '') : it.x_caja) : ''].filter(String).join(' ');
  const det = [], frec = it.frecuencia || rcFrecLarga_(it.por_dia) || rcFrecLarga_(it.cajas);
  if (frec) det.push('1 por receta (' + frec + ')');
  else if (rcDemanda_(it) && !(rcCajasDichas_(it) && !it.cajas_auto)) det.push('a demanda'); // de venta libre y "solo si tengo malestar": sin cajas por mes, decide Natalia
  else if (it.cajas && it.cajas !== 'no sabe') det.push(it.cajas + ' ' + rcUnidad_(it, it.cajas) + ' por mes');
  else if (pas && rcPorDiaNum_(it.por_dia)) det.push(Math.ceil(rcPorDiaNum_(it.por_dia) * 30) + ' comprimidos por mes'); // no sabe cuántas trae la caja: con la dosis alcanza
  let s = p + (det.length ? ', ' + det.join(', ') : '');
  if (it.por_dia && it.por_dia !== 'no sabe' && !(frec && norm_(it.por_dia).indexOf(norm_(frec)) >= 0)) s += ' (' + it.por_dia + (/^\s*(\d+([.,]\d+)?|una|uno|dos|tres|cuatro|media)\s*$/i.test(it.por_dia) ? ' por día' : '') + ')'; // "1" -> "1 por día"; "una a la mañana" queda como lo dijo
  return s;
}
/** Presentaciones comunes (la más habitual y baja) para que los ejemplos de las preguntas sean realistas: "Clonazepam 0,5 mg", no "Amlodipina 10 mg" para todo.
 *  Se busca por droga o por marca (también "Neuryl (clonazepam)"). Si no está, el ejemplo que propuso la IA al leer el mensaje (ej_mg). */
const RC_EJEMPLOS = {
  amlodipina: '5 mg', enalapril: '10 mg', losartan: '50 mg', valsartan: '80 mg', atenolol: '50 mg', bisoprolol: '5 mg', carvedilol: '6,25 mg', nebivolol: '5 mg',
  hidroclorotiazida: '25 mg', furosemida: '40 mg', espironolactona: '25 mg', atorvastatina: '10 mg', simvastatina: '20 mg', rosuvastatina: '10 mg',
  metformina: '500 mg', glibenclamida: '5 mg', gliclazida: '30 mg', levotiroxina: '50 mcg', omeprazol: '20 mg', pantoprazol: '40 mg', esomeprazol: '20 mg',
  aspirina: '100 mg', clopidogrel: '75 mg', acenocumarol: '4 mg', paracetamol: '500 mg', ibuprofeno: '400 mg', diclofenac: '50 mg', pregabalina: '75 mg', gabapentin: '300 mg',
  clonazepam: '0,5 mg', alprazolam: '0,5 mg', lorazepam: '1 mg', diazepam: '5 mg', zolpidem: '10 mg', sertralina: '50 mg', escitalopram: '10 mg', fluoxetina: '20 mg',
  mirtazapina: '15 mg', quetiapina: '25 mg', risperidona: '1 mg', donepecilo: '5 mg', memantina: '10 mg', tamsulosina: '0,4 mg', finasteride: '5 mg', alopurinol: '100 mg',
  prednisona: '5 mg', meprednisona: '4 mg', amiodarona: '200 mg', digoxina: '0,25 mg', levetiracetam: '500 mg'
};
const RC_MARCAS = { rivotril: 'clonazepam', neuryl: 'clonazepam', alplax: 'alprazolam', tranquinal: 'alprazolam', trapax: 'lorazepam', valium: 'diazepam', tafirol: 'paracetamol', ilduc: 'amlodipina', amloc: 'amlodipina', lotrial: 'enalapril', cozaar: 'losartan', taural: 'losartan', atorvan: 'atorvastatina', lipitor: 'atorvastatina', crestor: 'rosuvastatina', glucophage: 'metformina', t4: 'levotiroxina', eutirox: 'levotiroxina', aspirineta: 'aspirina', plavix: 'clopidogrel', sintrom: 'acenocumarol', lasix: 'furosemida', aldactone: 'espironolactona', lyrica: 'pregabalina', zoloft: 'sertralina', lexapro: 'escitalopram', seroquel: 'quetiapina', risperdal: 'risperidona', ebixa: 'memantina', secotex: 'tamsulosina', ibupirac: 'ibuprofeno', actron: 'ibuprofeno', ibuevanol: 'ibuprofeno', termofren: 'paracetamol', novalgina: 'dipirona', novemina: 'dipirona', buscapina: 'hioscina', clarityne: 'loratadina', alergiral: 'loratadina', imodium: 'loperamida', mylicon: 'simeticona', dulcolax: 'bisacodilo', mylanta: 'aluminio', voltaren: 'diclofenac' };
function rcEjemplo_(it) {
  const pal = norm_(it.droga || '').split(' ');
  for (let i = 0; i < pal.length; i++) {
    const w = pal[i], g = RC_EJEMPLOS[w] ? w : RC_MARCAS[w];
    if (g && RC_EJEMPLOS[g]) return RC_EJEMPLOS[g];
  }
  return /^\d/.test(String(it.ej_mg || '')) ? String(it.ej_mg).trim() : '';
}

/** El mismo remedio: comparten marca o droga y tienen los mismos mg (o a uno le faltan). "Neuryl (clonazepam) 0,25 mg" y "Clonazepam 0,25 mg" sí; clonazepam 0,5 y 2 mg no. */
/** Nombres de todos los días que son otro remedio de la lista: "T4" es levotiroxina (el paciente escribe "T4" y la receta dice "Levotiroxina"). */
const RC_ALIAS = { t4: 'levotiroxina', eutirox: 'levotiroxina', rivotril: 'clonazepam', clonagin: 'clonazepam', alplax: 'alprazolam', tranquinal: 'alprazolam', sinlip: 'rosuvastatina', losacor: 'losartan', glucophage: 'metformina', sintrom: 'acenocumarol' };
/** Al elegir los 5 de la lista o corregirla: el paciente nombra cada remedio con sus palabras ("Dapaglifosina", "Entresto 50mg (sacubitril-valsartan)",
 *  "Espirinolactona 25mg"). Antes la IA los devolvía como remedios nuevos y la lista pasaba de 8 a 8 otra vez, con repetidos. */
const RC_ELEGIR5 = 'Se le pidió elegir hasta 5 remedios de la lista. Si nombra los que necesita, devolvé SOLO esos; si nombra los que saca, devolvé los demás. ' +
  'Si nombra uno que ya está en la lista con otro nombre (marca o droga, o mal escrito) u otros mg, es el mismo remedio: devolvelo una sola vez, con los mg y la dosis que dice ahora.';
/** El remedio de la lista que corresponde a uno que nombró el paciente: el mismo nombre, el mismo remedio con los mismos mg, la misma droga, o el nombre
 *  con un error de tipeo. Primero con los mismos mg (Furosemida 40 y Furosemida 20 son dos), después sin mirar los mg. */
function rcViejoDe_(lista, it, usados) {
  const libres = (lista || []).filter(function (v) { return (usados || []).indexOf(v) < 0; });
  if (!libres.length) return null;
  const pc = function (x) { return x.principio ? rcPrinClave_(x.principio) : ''; };
  const pal = function (x) { return norm_(String(x.droga || '') + ' ' + (x.generico || '')).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 5 && !/^\d/.test(w); }); };
  const parecido = function (a, b) {
    const pa = pal(a), pb = pal(b);
    if (typeof medFon_ !== 'function' || typeof medDist_ !== 'function') return false;
    return pa.some(function (w) { const fw = medFon_(w); return pb.some(function (v) { const fv = medFon_(v); const tol = Math.min(fw.length, fv.length) >= 9 ? 2 : 1; return fw === fv || medDist_(fw, fv, tol) <= tol; }); }); // más estricto que el catálogo: Losartán y Valsartán no son el mismo
  };
  const exacto = libres.filter(function (v) { return norm_(v.droga) === norm_(it.droga); })[0];
  if (exacto) return exacto;
  const mismo = libres.filter(function (v) { return rcMismo_(v, it); })[0];
  if (mismo) return mismo;
  const mgN = rcMgN_;
  const uno = function (cs) { // varios candidatos: el de los mismos mg; si no, el primero solo si son todos la misma droga (dos dosis de la espironolactona)
    if (cs.length <= 1) return cs[0] || null;
    const m = cs.filter(function (v) { return mgN(v) && mgN(v) === mgN(it); });
    if (m.length) return m[0];
    const k = cs.map(function (v) { return pc(v) || norm_(v.droga); });
    return k.every(function (x) { return x === k[0]; }) ? cs[0] : null;
  };
  const dr = libres.filter(function (v) { return pc(v) && pc(it) && pc(v) === pc(it); });
  if (dr.length) return uno(dr);
  return uno(libres.filter(function (v) { return parecido(v, it) || (v.principio && parecido({ droga: v.principio }, it)); }));
}
/** ¿Es el mismo remedio con la marca mal escrita o mal transcripta de un audio? (1.9.474) Caso real (14/12): en un audio, "Lipifen" se transcribió
 *  "Delipidfen" ("de Lipifen"), "Elafax" como "Lafax", "Elifer" como "Lifer" y "Barex" como "Varex": cada uno entró como un remedio nuevo y la lista
 *  pasó a 9 con 4 que no existían. Compara la primera palabra de la marca (sin un "de" o "del" pegado adelante), con el sonido plegado: igual, a un
 *  error (5 letras o más) o una que termina con la otra ("lafax" y "elafax"). No junta otra dosis ni dos drogas sabidas distintas. */
function rcNombreParecido_(a, b) {
  if (!rcSePuedenJuntar_(a, b) || typeof medFon_ !== 'function' || typeof medDist_ !== 'function') return false;
  const ga = norm_(a.principio || ''), gb = norm_(b.principio || '');
  if (ga && gb && ga.split(' ')[0].slice(0, 6) !== gb.split(' ')[0].slice(0, 6)) return false;
  const w = function (x) { const ws = norm_(String(x.droga || '').replace(/\([^)]*\)/g, ' ')).split(' '); return medFon_(ws[0] || ''); };
  const wa = w(a), wb = w(b);
  if (wa.length < 4 || wb.length < 4) return false;
  const una = function (x, y) {
    if (x === y) return true;
    const n = Math.min(x.length, y.length);
    if (n >= 5 && medDist_(x, y, 1) <= 1) return true; // a dos errores ya hay drogas distintas: Clonazepam y Lorazepam
    const lar = x.length >= y.length ? x : y, cor = lar === x ? y : x;
    return cor.length >= 4 && lar.length - cor.length <= 2 && lar.slice(-cor.length) === cor;
  };
  const sinDe = function (x) { return [x.replace(/^de(?=[a-z]{4,})/, ''), x.replace(/^del(?=[a-z]{4,})/, '')]; }; // "delipifen": "de Lipifen" o "del Ipifen"
  return una(wa, wb) || sinDe(wa).some(function (x) { return una(x, wb); }) || sinDe(wb).some(function (y) { return una(wa, y); });
}
function rcMismo_(a, b) {
  const pal = function (n) { const ws = norm_(n).split(/[^a-z0-9]+/); return ws.concat(ws.map(function (w) { return RC_ALIAS[w] || ''; })).filter(function (w) { return w.length >= 4 && !/^\d/.test(w); }); };
  const pa = pal(a.droga + ' ' + (a.principio || '')), pb = pal(b.droga + ' ' + (b.principio || ''));
  if (!pa.some(function (w) { return pb.indexOf(w) >= 0; })) return false;
  if (rcComboDistinto_(a, b) || rcComboDistinto_(b, a)) return false;
  const mg = rcMgN_;
  return !mg(a) || !mg(b) || mg(a) === mg(b);
}
/** Una combinación y un remedio de una sola droga no son el mismo, aunque compartan la droga y los mg (1.9.453). Caso real: la caja de Alpertan D
 *  (valsartán + hidroclorotiazida) 160/12,5 y "Paliax valsartan 160" escrito: rcMismo_ los daba por iguales (comparten "valsartan" y el 160) y el
 *  Paliax desapareció del pedido. Se aplica cuando a es una combinación conocida (dos drogas en su droga genérica), las marcas son distintas y b no
 *  nombra alguna de las drogas de a. Con la misma marca ("Alpertan D 160/12.5" escrito y la caja) siguen siendo el mismo. */
function rcComboDistinto_(a, b) {
  const gen = String(a.principio || rcGenDe_(a.droga) || '');
  const drogas = gen.replace(/\s+y\s+|,|\//g, '+').split('+').map(function (x) { return norm_(x).split(' ')[0]; }).filter(function (x) { return x.length >= 4; });
  if (drogas.length < 2) return false;
  const marca = function (x) { return norm_(String(x.droga || '').replace(/\([^)]*\)/g, ' ')).split(' ')[0]; };
  const ma = marca(a), mb = marca(b);
  const fon = typeof medFon_ === 'function' ? medFon_ : function (x) { return x; };
  if (ma && mb && (ma === mb || fon(ma) === fon(mb) || (typeof medDist_ === 'function' && medDist_(fon(ma), fon(mb), 1) <= 1))) return false; // la misma marca, aunque mal escrita ("Alpertan" y "Alpertam")
  const tb = norm_(String(b.droga || '') + ' ' + String(b.principio || ''));
  return drogas.some(function (d) { return tb.indexOf(d.slice(0, 6)) < 0; });
}
/** Cuántas por día, en número: "2", "una a la mañana y otra a la noche" (2), "media" (0,5), "1 cada 8 horas" (3), "1/2 por noche" (0,5), "1 y 1/2" (1,5),
 *  "1,5" (1,5), "15 al mes" (0,5), "3 por semana", "día por medio" (la mitad). '' si no se puede saber.
 *  Antes "1/2" pasaba por norm_ como "1 2" y sumaba 3 por día: Rosa Michel, media pastilla por noche, salía 3 cajas por mes. */
function rcPorDiaNum_(t) {
  let raw = String(t || '').toLowerCase().replace(/½/g, ' 1/2 ').replace(/¼/g, ' 1/4 ').replace(/¾/g, ' 3/4 ');
  if (!norm_(raw) || norm_(raw) === 'no sabe') return '';
  let extra = 0;
  raw = raw.replace(/\d+(?:[.,]\d+)?\s*(?:mg|mcg|ug|gr?|ml|ui)\b/g, ' '); // "1 de 2,5 mg": los mg no son pastillas
  // fracciones y decimales: se suman aparte (norm_ les borra la barra y la coma)
  raw = raw.replace(/(\d+)\s*\/\s*(\d+)/g, function (m, x, y) { if (Number(y) > 0 && Number(x) < Number(y)) { extra += Number(x) / Number(y); return ' '; } return m; });
  raw = raw.replace(/\d+[.,]\d+/g, function (m) { extra += Number(m.replace(',', '.')); return ' '; });
  // "3 cuartos", "tres cuartos", "un cuarto", "dos medios", "un tercio" (1.9.482). Caso real: "3 cuartos a la noche" se leyó 3 por día y salieron 3 cajas por mes
  const NUMW = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
  raw = norm_(raw).replace(/\b(\d+|un|una|uno|dos|tres|cuatro|cinco|seis)\s+(cuartos?|medios?|tercios?)\b/g, function (m, x, y) { const k = /^\d+$/.test(x) ? Number(x) : NUMW[x]; extra += k / (/^cuart/.test(y) ? 4 : /^medi/.test(y) ? 2 : 3); return ' '; });
  let s = norm_(raw), factor = 1;
  // por mes o por semana: se pasa a por día
  const mes = s.match(/(\d+)\s*(?:comprimidos?|pastillas?|capsulas?)?\s*(?:al mes|por mes|mensuales?|en el mes)\b/);
  if (mes) { const v = Number(mes[1]) / 30; return v > 0 && v <= 12 ? Math.round(v * 100) / 100 : ''; }
  const sem = s.match(/(\d+)\s*(?:comprimidos?|pastillas?|capsulas?)?\s*(?:por semana|a la semana|semanales?|en la semana)\b/);
  if (sem) { const v = Number(sem[1]) / 7; return v > 0 && v <= 12 ? Math.round(v * 100) / 100 : ''; }
  // "una ampolla cada tres meses", "una cada 2 semanas", "una vez por año": se pasa a por día (1/(30 x N)). Lo que sale menos de 1 por mes lo maneja la frecuencia (rcFrecLarga_)
  const cadaL = s.match(/\bcada (\d+|un|una|dos|tres|cuatro|cinco|seis|doce)?\s*(mes(?:es)?|semanas?|anos?)\b|\b(?:por|al|a la) (mes|ano|semana)\b/);
  if (cadaL) { const k = cadaL[1] ? (/^\d+$/.test(cadaL[1]) ? Number(cadaL[1]) : NUMW[cadaL[1]] || ({ doce: 12 })[cadaL[1]]) : 1, u = cadaL[2] || cadaL[3]; if (k > 0) factor = 1 / ((/^mes/.test(u) ? 30 : /^semana/.test(u) ? 7 : 365) * k); s = s.replace(cadaL[0], ' '); }
  if (/dia por medio|un dia si y otro no|dias alternos/.test(s)) { factor = 0.5; s = s.replace(/dia por medio|un dia si y otro no|dias alternos/g, ' '); }
  const cadaD = s.match(/cada (\d+|dos|tres|cuatro) dias\b/);
  if (cadaD) { const k = { dos: 2, tres: 3, cuatro: 4 }[cadaD[1]] || Number(cadaD[1]); if (k > 0) factor = 1 / k; s = s.replace(cadaD[0], ' '); }
  const r = function (v) { if (!v && factor < 1) v = 1; v = v * factor; return v > 0 && v <= 12 ? (v < 0.1 ? Math.round(v * 10000) / 10000 : Math.round(v * 100) / 100) : ''; };
  const cada = s.match(/cada (\d+)\s*(h|hs|horas)\b/);
  if (cada) { const k = extra || Number(rcNumero_(s.replace(cada[0], ''))) || 1; return r(k * 24 / Number(cada[1])); }
  const W = { un: 1, una: 1, uno: 1, otra: 1, otro: 1, media: 0.5, medio: 0.5, dos: 2, tres: 3, cuatro: 4 };
  let n = extra;
  s.replace(/\d+/g, function (m) { n += Number(m); return m; });
  s.split(/[^a-z]+/).forEach(function (w) { if (W[w]) n += W[w]; });
  return r(n);
}
/** En qué se cuenta lo que pide por mes: cajas para pastillas, frascos para gotas y jarabes, pomos, ampollas, inhaladores. Los pacientes hablan de frascos, no de cajas.
 *  it.unidad la propone la IA al cerrar la lista (rcPresentaciones_). n: cantidad, para singular o plural. */
const RC_UNIDADES = { caja: 'cajas', frasco: 'frascos', pomo: 'pomos', ampolla: 'ampollas', inhalador: 'inhaladores', sobre: 'sobres', lapicera: 'lapiceras', unidad: 'unidades' };
function rcUnidad_(it, n) {
  const f = String(it.forma || '');
  let u = RC_UNIDADES[it.unidad] ? it.unidad : '';
  if (!u) u = !f || f === 'no sabe' || RC_PASTILLA.test(f) || /parche/i.test(f) ? 'caja' : /gota|jarabe|suspensi|soluci/i.test(f) ? 'frasco' : /crema|pomada|gel/i.test(f) ? 'pomo' : /ampoll/i.test(f) ? 'ampolla' : /inhal|aerosol|spray/i.test(f) ? 'inhalador' : /sobre/i.test(f) ? 'sobre' : 'unidad';
  return Number(n) === 1 ? u : RC_UNIDADES[u];
}
/** ¿Hace falta este dato? De las pastillas, todo (mg, cuántas trae, cuántas por día). De lo demás (gotas, jarabes, cremas, ampollas), alcanza con cuántos frascos o pomos usa por mes:
 *  los ml o el tamaño del envase solo si la IA marcó que en ese remedio importa (it.envase). */
function rcPide_(it, k) {
  if (k === 'x_caja' && Array.isArray(it.xOpc) && it.xOpc.length) return false; // la hoja Medicamentos dice x30 o x60: lo elige Natalia, no se le pregunta
  const f = String(it.forma || '');
  if (!f || f === 'no sabe' || RC_PASTILLA.test(f)) return true;
  if (k === 'forma') return true;
  if (k === 'x_caja') return !!it.envase;
  return false; // mg y por_dia: no se insiste
}
/** Cajas por mes: pastillas por día × 30 ÷ pastillas por caja. '' si no se puede calcular (gotas, jarabes, o falta un dato). */
/** ¿La foto de la caja traería datos que faltan (mg, forma o cuántas trae)? Entonces se pide antes de preguntarlos. */
function rcFotoSirve_(it) { return !it.foto && ['mg', 'forma', 'x_caja'].some(function (k) { return rcPide_(it, k) && !it[k]; }); }
function rcCajasMes_(it) {
  if (!RC_PASTILLA.test(it.forma || '')) return '';
  const pd = rcPorDiaNum_(it.por_dia), xc = Number(String(it.x_caja || '').replace(/\D/g, ''));
  if (!pd || !xc) return '';
  return String(Math.max(1, Math.ceil(pd * 30 / xc)));
}
/** Lo que falta de un remedio, en orden: primero la foto de la caja (de ahí salen los mg y cuántas trae), después lo que no se vio,
 *  y si es nuevo o cambió (o es la primera vez), quién lo indicó y la foto de esa indicación (salvo que sea la Dra. Angel). */
/** Remedios de venta libre: nunca se pregunta quién los indicó (ninguna opción sirve: no los indicó nadie) y, si se toman a demanda, tampoco
 *  cuántas cajas por mes: van al mail como "a demanda" y decide Natalia. Caso real: a un paracetamol "solo si tengo algún malestar" se le preguntó,
 *  solo a él, quién se lo indicó y cuántas cajas usa por mes. Se marcan en la hoja Medicamentos (columna venta_libre = Sí; medCompletar_ lo pasa a
 *  it.venta_libre) y, por defecto, paracetamol e ibuprofeno (por la droga o por la marca: Tafirol, Ibupirac, Actron). El omeprazol no va por
 *  defecto: no todas sus presentaciones son de venta libre.
 *  PENDIENTE CON NATALIA: cuáles son de venta libre, y si PAMI los cubre con receta o no se piden (si no se piden, habría que avisarle al paciente). */
const RC_VENTA_LIBRE = ['paracetamol', 'ibuprofeno', 'diclofenac', 'diclofenaco', 'dipirona', 'metamizol', 'hioscina', 'loratadina', 'loperamida', 'simeticona', 'bisacodilo', 'aluminio']; // los que se compran solos y se toman de vez en cuando (Nico, 8/12; el diclofenac también en pastillas). No van: aspirina 100, omeprazol, vitamina D, calcio, lactulosa (suelen ser indicados)
function rcVentaLibre_(it) {
  if (!it) return false;
  if (it.venta_libre === true) return true;
  return norm_(String(it.droga || '') + ' ' + (it.principio || '')).split(/[^a-z0-9]+/).some(function (w) { return RC_VENTA_LIBRE.indexOf(w) >= 0 || RC_VENTA_LIBRE.indexOf(RC_MARCAS[w]) >= 0; });
}
/** "Solo si tengo malestar", "si necesito", "cuando me duele", "de vez en cuando": se toma a demanda, no todos los días. */
const RC_DEMANDA_RE = /\ba demanda\b|\bsolo (si|cuando)\b|\b(si|cuando) (me |le |lo |la )?(duele|necesit\w*|hace falta|siento|siente|tengo|tiene|agarra|da)\b|\bde vez en cuando\b|\bcada tanto\b|\ba veces\b|\bsegun (necesidad|dolor)\b|\bocasional\w*\b|\bpor las dudas\b/;
function rcDemanda_(it) { return rcVentaLibre_(it) && RC_DEMANDA_RE.test(norm_(String((it || {}).por_dia || ''))); }
/** Contestó "el paracetamol solo si tengo algún malestar": si la IA no lo anotó como dosis, queda acá (con un solo remedio de venta libre sin dosis, o nombrándolo). */
function rcDemandaTexto_(cola, texto) {
  const tn = norm_(texto), m = tn.match(RC_DEMANDA_RE);
  if (!m) return;
  const pend = (cola || []).filter(function (it) { return rcVentaLibre_(it) && (!String(it.por_dia || '').trim() || it.por_dia === 'no sabe'); });
  const nombrado = pend.filter(function (it) { return norm_(it.droga + ' ' + (it.principio || '')).split(/[^a-z0-9]+/).some(function (w) { return w.length >= 4 && tn.indexOf(w) >= 0; }); });
  // Queda la parte del mensaje que lo dice ("el geniol solo si tengo algún malestar"), no el mensaje entero
  const parte = String(texto || '').split(/[,.;\n]+/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return RC_DEMANDA_RE.test(norm_(x)); })[0] || 'a demanda';
  (nombrado.length ? nombrado : pend.length === 1 ? pend : []).forEach(function (it) { it.por_dia = short_(parte, 60); });
}
/** ¿Dijo cuántas cajas (frascos, pomos) usa por mes? Un número, no "no sabe". */
function rcCajasDichas_(it) { return /\d/.test(String(it.cajas || '')); }
function rcFaltas_(it) {
  rcFrecDeItem_(it);
  const f = it.sugerido ? ['nombre'] : [];
  if (!it.foto) f.push('foto');
  // Ya dijo cuántas cajas usa por mes ("de todos 1 caja por mes"): no se pregunta cuántas toma por día ni cuántas trae la caja (eran solo para calcular las cajas)
  const yaCajas = rcCajasDichas_(it);
  const demanda = rcDemanda_(it); // de venta libre y a demanda: ni cuántas trae la caja ni cuántas cajas por mes (lo decide Natalia); y de venta libre nunca se pregunta quién lo indicó
  ['forma', 'mg', 'x_caja', 'por_dia'].forEach(function (k) { if ((yaCajas || demanda) && (k === 'x_caja' || k === 'por_dia')) return; if (rcPide_(it, k) && !String(it[k] || '').trim()) f.push(k); });
  if (!demanda && !String(it.cajas || '').trim() && !(it.forma && it.x_caja && it.por_dia && rcCajasMes_(it))) f.push('cajas');
  if (it.nuevo === true && !rcVentaLibre_(it)) { if (!it.indico) f.push('indico'); else if (!it.foto_ind && rcPideInd_(it)) f.push('foto_ind'); }
  const pas = !it.forma || RC_PASTILLA.test(String(it.forma)); // de las pastillas, las cajas se calculan: se preguntan solo si no se puede
  return f.filter(function (k) { return k !== 'cajas' || (pas ? ['forma', 'x_caja', 'por_dia'].every(function (x) { return String(it[x] || '').trim(); }) : !!String(it.forma || '').trim()); });
}
function rcPregunta_(it, k) {
  const pas = RC_PASTILLA.test(it.forma || ''), nom = rcNom_(it) || 'ese remedio';
  if (k === 'nombre') return { t: 'Escribió "' + it.droga + '". ¿Es ' + it.sugerido + '? Se lo pregunto para que la receta salga bien.', b: [{ id: 'rc_n_si', title: 'Sí, ' + short_(it.sugerido, 15) }, { id: 'rc_n_no', title: 'No' }] };
  if (k === 'forma') {
    const ET = { comprimidos: 'pastillas', 'cápsulas': 'cápsulas', gotas: 'gotas', jarabe: 'jarabe', inhalador: 'inhalador', crema: 'crema', parches: 'parches', inyectable: 'inyectable', ampollas: 'ampollas', sobres: 'sobres' };
    const fs = (it.formas || []).filter(function (f) { return ET[f]; });
    const cap = function (x) { return x.charAt(0).toUpperCase() + x.slice(1); };
    if (fs.length === 1) return { t: nom + ': ¿son ' + ET[fs[0]] + '?', b: [{ id: 'rc_f_0', title: 'Sí, ' + ET[fs[0]] }, { id: 'rc_f_otra', title: 'Otra cosa' }] }; // se vende de una sola forma: se confirma
    if (fs.length >= 2) { const dos = fs.slice(0, 2); return { t: nom + ': ¿son ' + ET[dos[0]] + ' o ' + ET[dos[1]] + '?', b: dos.map(function (f, i) { return { id: 'rc_f_' + i, title: cap(ET[f]) }; }).concat([{ id: 'rc_f_otra', title: 'Otra cosa' }]) }; } // las dos más comunes de ese remedio
    return { t: nom + ': ¿son pastillas, cápsulas, gotas, jarabe o un inhalador?', b: [{ id: 'rc_f_pas', title: 'Pastillas' }, { id: 'rc_f_cap', title: 'Cápsulas' }, { id: 'rc_f_otra', title: 'Otra cosa' }] };
  }
  if (k === 'mg') { const ej = rcEjemplo_(it); return { t: pas ? '¿De cuántos miligramos es cada pastilla de ' + nom + '? Es el número que dice la caja al lado del nombre' + (ej ? ', por ejemplo "' + nom.replace(/\s*\(.*\)$/, '').replace(/\s+\d+([.,]\d+)?\s*(mg)?$/i, '') + ' ' + ej + '"' : '') + '. Si tiene la caja a mano, también me puede mandar una foto.' : '¿Qué dice la caja de ' + nom + ' al lado del nombre? Por ejemplo "2 mg/ml" o "100 mcg". Si tiene la caja a mano, también me puede mandar una foto.' }; }
  if (k === 'x_caja') return { t: pas ? '¿Cuántas pastillas trae cada caja de ' + nom + '? Suelen ser 28 o 30.' : '¿De cuánto es cada envase de ' + nom + '? Por ejemplo "20 ml" o "200 dosis".' };
  if (k === 'por_dia') return { t: pas ? '¿Cuántas toma por día?' : '¿Cuánto usa por día?' };
  if (k === 'cajas') { const u1 = rcUnidad_(it, 1), u2 = rcUnidad_(it, 2), fem = /^(caja|ampolla|lapicera)$/.test(u1); return { t: '¿' + (fem ? 'Cuántas ' : 'Cuántos ') + u2 + ' de ' + nom + (pas ? ' necesita' : ' usa') + ' por mes?', b: [{ id: 'rc_c1', title: '1 ' + u1 }, { id: 'rc_c2', title: '2 ' + u2 }, { id: 'rc_c3', title: 'Otra cantidad' }] }; }
  if (k === 'foto') return { t: 'Mándeme una foto de la caja de ' + nom + ', que se lea el nombre y los miligramos. Natalia la necesita para hacer la receta.', b: [{ id: 'rc_sinfoto', title: 'No la tengo' }] };
  if (k === 'indico') return { t: '¿Quién le indicó ' + nom + '?', b: [{ id: 'rc_ind_dra', title: 'La Dra. Angel' }, { id: 'rc_ind_cab', title: 'Dr. cabecera previo' }, { id: 'rc_ind_otro', title: 'Otro médico' }] };
  if (k === 'foto_ind') return { t: RC_PSICO.test(String(it.droga || '')) ? nom + ' es un psicofármaco: para recetarlo, la Dra. necesita la indicación del médico que se lo dio. Si la tiene, mándeme una foto. Si no, se lo paso igual a la Dra. para que lo evalúe. Para mayor seguridad le recomiendo sacar turno con su psiquiatra para que se lo indique y se lo recete.' : 'Si tiene la indicación o la receta del médico que le indicó ' + nom + ', mándeme una foto así la Dra. la tiene a mano. Si no la tiene, no hay problema.', b: [{ id: 'rc_sinind', title: 'No la tengo' }] };
  return { t: '' };
}
function rcNoSabe_(t) { return /no (s[eé]|lo s[eé]|me acuerdo|recuerdo|tengo idea)|ni idea|no la tengo|no tengo la caja/i.test(t); }
function rcNumero_(t) {
  const m = String(t).match(/(\d+(?:[.,]\d+)?)/); if (m) return m[1].replace(',', '.');
  const w = { una: 1, uno: 1, un: 1, media: 0.5, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 }, x = norm_(t).split(' ').filter(function (p) { return w[p] !== undefined; })[0];
  return x ? String(w[x]) : '';
}
/** Respuesta a la pregunta de un dato. Devuelve el valor o '' si no se entendió. */
function rcValor_(k, t, it) {
  t = String(t || '').trim();
  if (!t) return '';
  if (k !== 'cajas' && k !== 'forma' && (rcNoSabe_(t) || ((k === 'foto' || k === 'foto_ind') && /no (la |las )?(tengo|tiene|puedo|encuentro)|no est[aá]/i.test(t)))) return 'no sabe';
  if (k === 'foto' || k === 'foto_ind') return ''; // la foto llega como foto, no como texto
  if (k === 'indico') {
    if (/cabecera|previo|anterior/i.test(t)) return 'médico de cabecera anterior';
    if (/\b(dra|doctora|angel|ella|usted(es)?|ustedes)\b/i.test(t) && !/otro|otra/i.test(t)) return 'Dra. Angel';
    return t.length <= 60 ? (/^otro m[eé]dico$/i.test(t.trim()) ? 'otro médico' : t.trim()) : '';
  }
  if (k === 'forma') {
    if (/pastill|compr|\bcomp\b|\bcomp\.|\bcpr?s?\b|tablet|gragea/i.test(t)) return 'comprimidos';
    if (/c[aá]psul|\bcaps?\b|\bc[aá]ps\./i.test(t)) return 'cápsulas';
    if (/gota|gotero|colirio/i.test(t)) return 'gotas';
    if (/inyec|lapicera|pluma|cartucho|\bvial|ui\s*\/\s*ml/i.test(t)) return 'inyectable'; // 1.9.515: antes que "suspensión": "suspensión inyectable" de una insulina quedaba jarabe (caso real 16/12)
    if (/jarabe|suspensi/i.test(t)) return 'jarabe';
    if (/inhal|aerosol|puff|spray/i.test(t)) return 'inhalador';
    if (/crema|pomada|gel/i.test(t)) return 'crema';
    if (/parche/i.test(t)) return 'parches';
    if (/ampoll/i.test(t)) return 'ampollas';
    if (/otra cosa/i.test(t)) return '';
    if (rcNoSabe_(t)) return 'no sabe';
    return t.length <= 25 && t.trim().split(/\s+/).length <= 2 ? t.toLowerCase() : ''; // "sobres", "óvulos"; una frase ("es para mi mamá") no es una forma (1.9.452)
  }
  if (k === 'mg') {
    const m = t.match(/(\d+(?:[.,]\d+)?)\s*(mg\/ml|mcg|µg|mg|g\b|ml|ui|%)?/i);
    if (!m) return '';
    return m[1].replace('.', ',') + ' ' + (m[2] ? m[2].toLowerCase().replace('µg', 'mcg') : (RC_PASTILLA.test(it.forma || '') || !it.forma ? 'mg' : '')).trim();
  }
  if (k === 'x_caja') { const n = rcNumero_(t); if (!n) return ''; const u = t.match(/\d\s*(ml|dosis|g)\b/i); return n + (u ? ' ' + u[1].toLowerCase() : ''); }
  if (k === 'por_dia') { const n = rcNumero_(t); return n ? (t.length <= 40 ? t.replace(/\s+/g, ' ') : n) : (t.length <= 40 ? t : ''); }
  if (k === 'cajas') { if (/otra cantidad/i.test(t)) return ''; const n = rcNumero_(t); return n && Number(n) >= 1 && Number(n) <= 50 ? String(Math.round(Number(n))) : ''; }
  return '';
}
function rcSi_(t) { return /^\s*(s[ií]|correcto|exacto|dale|ok|okey|perfecto|est[aá] bien|as[ií] es|enviar)(?=$|[\s,.!])/i.test(String(t || '')); } // sin \b: la í no cuenta como letra para \b
function rcNo_(t) { return /^\s*(no\b|no,|corregir|est[aá] mal)/i.test(String(t || '')); }

/** La IA lee lo que escribió el paciente: remedios nuevos, o la lista corregida. */
function rcIA_(c, modo, texto, base) {
  const props = { droga: { type: 'string' }, generico: { type: 'string' }, nombre_real: { type: 'string' }, ej_mg: { type: 'string' }, formas: { type: 'array', items: { type: 'string' } }, mg: { type: 'string' }, forma: { type: 'string' }, x_caja: { type: 'string' }, por_dia: { type: 'string' }, cajas: { type: 'string' } };
  const herr = { name: 'remedios', description: 'Remedios.', input_schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: props } }, termino: { type: 'boolean' }, otra_cosa: { type: 'boolean' } }, required: ['items'] } };
  if (modo === 'corto') { props.indico = { type: 'string' }; herr.input_schema.properties.dias = { type: 'string' }; herr.input_schema.properties.pregunta = { type: 'string' }; herr.input_schema.required = ['items', 'pregunta']; } // pregunta (1.9.508): lo que preguntó además de contestar
  if (modo === 'lista') herr.input_schema.properties.duda = { type: 'string' };
  // Los que nombró y quedaron afuera (los tomaba antes, ya tiene la receta, los compra, no los pide): el resumen se lo dice en una línea y Natalia los ve en el mail (1.9.458).
  // Obligatorio en el esquema: Haiku omite los campos opcionales
  if (modo === 'item') { herr.input_schema.properties.excluidos = { type: 'array', items: { type: 'object', properties: { droga: { type: 'string' }, motivo: { type: 'string', enum: ['antes', 'tiene_receta', 'compra', 'no_pide'] } }, required: ['droga', 'motivo'] } }; herr.input_schema.required = ['items', 'excluidos']; }
  let sis = modo === 'corto' ? RC_SIS_CORTO : modo === 'lista'
    ? 'Ayudás a armar un pedido de recetas. Te paso la lista actual de remedios (JSON) y lo que el paciente quiere cambiar. Devolvé la lista COMPLETA corregida en items, con los mismos campos. Si pide sacar uno, no lo incluyas. No inventes datos: lo que no dijo queda como estaba. ' +
      'Si no queda claro qué remedio de la lista quiere cambiar o qué cambio pide (hay dos lecturas posibles), no adivines: devolvé la lista sin cambios y en duda una pregunta corta, de usted, que nombre las opciones con su número en la lista ' +
      '(por ejemplo: "¿El Salbutamol en aerosol es el 1 (Frevia aerosol) o el 3 (Salbutral AC)?"). Si queda claro, duda vacío.'
    : 'Ayudás a armar un pedido de recetas. Leé el mensaje del paciente y devolvé en items cada remedio que nombra y TOMA AHORA (no incluyas los que dice que tomaba antes, que dejó, que le sacaron o que le cambiaron por otro: "Antes tomaba bisoprolol" no va; tampoco los que dice que ya tiene la receta o se la bajaron, que compra por su cuenta o que no está pidiendo: "Tengo bajada la receta del losartán" o "el Sertal lo pago yo" no van), con lo que diga de cada uno: droga (nombre del remedio, como lo escribe, con mayúscula inicial, sin la droga entre paréntesis), generico (la droga que el paciente escribió junto a la marca, por ejemplo "Coroval 5 (amlodipina)" es "amlodipina"; vacío si no la escribió: no la deduzcas), mg (lo que va al lado del nombre: "10 mg", "2 mg/ml"), forma (comprimidos, cápsulas, gotas, jarabe, inhalador, crema...), x_caja (cuántas trae cada caja o envase), por_dia (cuántas toma por día, en sus palabras) y cajas (cuántas cajas necesita, solo el número). Dejá vacío lo que no dijo: no inventes ni completes con lo habitual. nombre_real: si el nombre parece mal escrito o no es un remedio que exista en Argentina ("Basartan", "losartan" sin tilde no cuenta), poné el remedio real más probable, bien escrito (droga o marca, por ejemplo "Valsartán"); si está bien escrito, dejalo vacío. ej_mg: la presentación más habitual y baja de ese remedio en Argentina, solo para usar de ejemplo (por ejemplo "0,5 mg" para clonazepam o "500 mg" para paracetamol); vacío si no la sabés. No la pongas en mg. formas: en qué presentaciones se vende ese remedio en Argentina, con estas palabras: pastillas, cápsulas, gotas, jarabe, inhalador, crema, parches o inyectable; la más común primero, como mucho 3; vacío si no lo sabés. En forma poné solo lo que dijo el paciente, nunca lo deduzcas del remedio. termino=true si dice que no necesita más remedios ("no, eso es todo", "nada más"). otra_cosa=true si el mensaje no habla de remedios (una pregunta, otro tema, un saludo).';
  const u = modo === 'corto' ? 'Remedios: ' + JSON.stringify((base || []).map(function (it, i) { return { n: i + 1, droga: it.droga, mg: it.mg || '', forma: it.forma || '', x_caja: it.x_caja || '', por_dia: it.por_dia || '', cajas: it.cajas || '', indico: it.indico || '' }; })) + '\nEl paciente contesta: ' + texto
    : modo === 'lista' ? 'Lista actual: ' + JSON.stringify(base || []) + '\nEl paciente dice: ' + texto : (base ? 'Remedio en curso: ' + JSON.stringify(base) + '\n' : '') + 'Mensaje del paciente: ' + texto;
  let r = {};
  if (modo === 'item') sis += ' En excluidos poné cada remedio que nombró y dejaste afuera por eso, con el motivo: antes (lo tomaba antes, lo dejó, se lo sacaron o cambiaron), tiene_receta, compra (lo compra por su cuenta) o no_pide. Si no dejaste afuera ninguno, excluidos vacío.';
  try { r = iaLlamar_(c.wa_id, modo === 'corto' ? rcModeloCorto_() : iaModelo_(), sis, [herr], [{ role: 'user', content: u }], modo === 'corto' ? 'receta_corta' : 'receta_lista') || {}; } catch (e) { console.error('rcIA: ' + e); return {}; }
  // La forma solo si el paciente la dijo: la IA anotaba "comprimidos" por su cuenta y nunca se preguntaba (y había remedios en gotas)
  if (modo === 'item' && !RC_FORMA_RE.test(String(texto || ''))) (r.items || []).forEach(function (x) { if (x) x.forma = ''; });
  return r;
}
/** ¿Dos nombres se parecen lo suficiente para que uno sea un error de tipeo del otro? (distancia de edición hasta 40% del más largo) */
function rcParecido_(a, b) {
  a = norm_(String(a || '')).replace(/[^a-z]/g, ''); b = norm_(String(b || '')).replace(/[^a-z]/g, '');
  if (!a || !b) return false;
  const m = a.length, n = b.length; let prev = []; for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n] <= Math.max(2, Math.round(Math.max(m, n) * 0.4));
}
function rcLimpio_(x) { // un remedio que devolvió la IA o Gemini, con los campos como los usa el resto
  const it = { droga: String(x.droga || '').trim(), sugerido: '', mg: String(x.mg || '').trim(), forma: rcValor_('forma', x.forma || '', {}) || String(x.forma || '').trim().toLowerCase(), x_caja: String(x.x_caja || '').replace(/^x\s*/i, '').trim(), por_dia: String(x.por_dia || '').trim(), cajas: String(x.cajas || '').replace(/\D/g, ''), origen: x.origen || 'escrito' };
  if (it.mg && /^[1-9]\d{0,2}(?:[.,]\d{3})+$/.test(it.mg)) it.mg = it.mg.replace(/,/g, '.') + (/vitamina d|colecalciferol|\bd3\b/i.test(String(it.droga || '') + ' ' + String(it.principio || '')) ? ' UI' : ''); // "10.000" son diez mil (1.9.475), no "10,000 mg"
  else if (it.mg && /^\d+([.,]\d+)?$/.test(it.mg)) it.mg = it.mg.replace('.', ',') + ' mg';
  else if (it.mg && !/^[1-9]\d{0,2}\.\d{3}(?!\d)/.test(it.mg)) it.mg = it.mg.replace(/^(\d+)\.(\d+)(?=\s*(mg|mcg|g|ml|ui)?\b)/i, '$1,$2'); // "0.5 mg" -> "0,5 mg"; "100.000 UI" queda (es separador de miles)
  if (/insulin/i.test(it.droga + ' ' + String(x.generico || '')) && /^(jarabe|gotas)$/.test(it.forma)) it.forma = 'inyectable'; // 1.9.515: una insulina nunca es jarabe
  const fx = String(x.forma || '').match(/\bx\s*(\d{1,3})\b/i); // receta electrónica: "comp. x 50" en la forma = comprimidos y 50 por caja
  if (fx) { if (!it.x_caja) it.x_caja = fx[1]; it.forma = rcValor_('forma', String(x.forma).replace(fx[0], '').trim(), {}) || it.forma; }
  if (String(x.ej_mg || '').trim()) it.ej_mg = String(x.ej_mg).trim().slice(0, 15);
  const fs = []; (Array.isArray(x.formas) ? x.formas : []).forEach(function (f) { const v = rcValor_('forma', f, {}); if (v && fs.indexOf(v) < 0) fs.push(v); });
  if (fs.length) it.formas = fs.slice(0, 3); // las presentaciones en que se vende: la pregunta de la forma ofrece esas
  const real = String(x.nombre_real || '').trim();
  if (real && it.droga && norm_(real) !== norm_(it.droga) && norm_(real).indexOf(norm_(it.droga)) < 0 && norm_(it.droga).indexOf(norm_(real)) < 0 && rcParecido_(it.droga, real)) it.sugerido = real; // 1.9.499: "Rosustatin (rosuvastatina)" ya trae la droga escrita: no se pregunta "¿Es Rosuvastatina?" (caso real, 16/12; además la respuesta borraba la marca) // "Basartan": se le pregunta si es Valsartán
  // (solo si se parecen: "Krytantek" no es un error de "Timolol", es una marca que la IA no conoce; antes le preguntaba "¿Es Timolol?")
  if (!it.sugerido) delete it.sugerido;
  return it;
}

/** Gemini lee una foto de caja, blíster o receta: los remedios que se ven, sin inventar. */
/** Lee una foto o PDF que mandó para las recetas: qué es (caja, indicación de un médico, receta anterior), el médico si figura,
 *  y cada remedio con lo que se vea (y, en una indicación, cuántas por día y si lo tiene que dejar). { tipo, medico, items }. */
function rcLeer_(wa, mediaId) {
  const vacio = { tipo: '', medico: '', items: [] };
  const key = prop_('GEMINI_KEY');
  if (!key || !mediaId) return vacio;
  const cache = CacheService.getScriptCache();
  try { const hit = cache.get('rcleer_' + mediaId); if (hit) return JSON.parse(hit); } catch (e) {}
  let out = vacio;
  try {
    const d = bajarMedia_(mediaId);
    if (!d.ok) return vacio;
    const parte = geminiParte_(key, d);
    if (!parte) { logError_(wa, 'archivo_pesado', Math.round(d.bytes.length / 1048576) + ' MB', 'Muy pesado para leerlo (más de 40 MB): queda en el chat para el equipo.'); return vacio; }
    const modelo = prop_('GEMINI_VISION_MODELO') || VISION_MODELO_DEFAULT;
    const prompt = 'Es una foto o un PDF que mandó un paciente para pedir recetas. Puede ser la caja o el blíster de un remedio, la indicación o receta de un médico, u otra cosa. ' +
      'Primera línea: TIPO: caja, indicacion, receta, analisis (un análisis de laboratorio) u otro. Segunda línea: MEDICO: el nombre del médico si figura (vacío si no). ' +
      'Después, una línea por cada remedio que se lea con claridad (TODOS los que haya, aunque sea una lista larga escrita a mano o en el celular), con este formato exacto: marca | droga | miligramos o concentración | forma | unidades por caja | cuántas por día | estado | presentación copiada tal cual está escrita. ' +
      'Ejemplos: "Ilduc 5 | Amlodipina | 5 mg | comprimidos | 30 |  | tomar | Ilduc 5 mg 30 comprimidos" (una caja) o " | Losartán | 50 mg | comprimidos |  | 1 | tomar | " (una indicación que dice una por día) o " | Rosuvastatina | 10 mg | comprimidos | 30 |  | tomar | comp.rec.x 30" (una receta). ' +
      'Una receta electrónica (Rp/, código de barras, diagnóstico, firma o sello del médico) es TIPO receta, aunque no se vea el nombre del médico. ' +
      'En una receta la presentación suele venir como "comp. x 30" o "comp.rec.x 30": forma comprimidos y 30 unidades por caja (cada dato en su lugar; las unidades por caja nunca quedan vacías si figura la "x"). ' +
      'En una receta, el número que va debajo del remedio ("1 (uno)", "Cantidad: 2") es cuántas cajas se recetan, no cuántas por día: dejá "cuántas por día" vacío salvo que diga la dosis (por ejemplo "1 por día", "cada 12 horas"). ' +
      'Si es un genérico sin marca, dejá la marca vacía. Si los miligramos no figuran aparte pero la marca lleva el número de la dosis (por ejemplo "Losacor 50"), poné ese número en mg. ' +
      'En una indicación: "cuántas por día" sale de la dosis (una cada 24 horas = 1, cada 12 horas = 2, cada 8 horas = 3); estado es "suspender" si dice que lo deje, lo suspenda o lo cambie por otro, y "tomar" en los demás. ' +
      'Si un dato no se ve, dejalo vacío entre las barras. La droga escribila solo si figura. No inventes nada ni completes con lo habitual.';
    const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      // Más lugar para la respuesta: los modelos que "piensan" gastan parte del tope en pensar, y con 1024 una lista de 6 remedios se cortaba en el segundo
      payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }, parte] }], generationConfig: Object.assign(geminiCorto_(modelo), { maxOutputTokens: 8192 }) })
    });
    let body = {};
    try { body = JSON.parse(res.getContentText()); } catch (e) {}
    const txt = ((((body.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('');
    out = rcLeerTexto_(txt);
    const fin = ((body.candidates || [])[0] || {}).finishReason;
    if (fin && fin !== 'STOP') logError_(wa, 'receta_lectura_cortada', String(fin), 'La lectura de la foto terminó antes de tiempo (' + fin + '): leyó ' + out.items.length + ' remedios. Puede faltar alguno.');
    registrarGemini_(wa, modelo, body, res.getResponseCode() === 200, 'receta foto', '', res);
    if (res.getResponseCode() === 200) { try { cache.put('rcleer_' + mediaId, JSON.stringify(out), 3600); } catch (e) {} }
    if (res.getResponseCode() === 200 && typeof medAnotarFoto_ === 'function') { try { medAnotarFoto_(out); } catch (e) { console.error('catálogo: ' + e); } } // aprende de cada caja y receta (hoja Medicamentos)
  } catch (e) { console.error('rcLeer: ' + e); }
  return out;
}
/** Lo que devolvió la lectura, en datos: { tipo, medico, items } (los items con por_dia y estado). */
function rcLeerTexto_(txt) {
  const t = String(txt || '');
  const tipo = (t.match(/TIPO:\s*(caja|indicaci[oó]n|indicacion|receta|an[aá]lisis|otro)/i) || [])[1] || '';
  const medico = ((t.match(/MEDICO:\s*([^\n|]*)/i) || [])[1] || '').trim().replace(/^(vac[ií]o|-|ninguno|no figura)$/i, '');
  const lineas = t.split(/\n+/).filter(function (l) { return l.indexOf('|') >= 0 && !/^\s*(TIPO|MEDICO):/i.test(l); });
  const items = [], cat = []; // cat: lo que se leyó, tal cual, para el catálogo de Medicamentos
  lineas.forEach(function (l) {
    const p = l.replace(/^[-*•\d.)\s]+/, '').split('|').map(function (x) { return x.trim(); });
    const it = rcFotoTexto_(p.slice(0, 5).join(' | '))[0];
    if (!it) return;
    if (p[5]) it.por_dia = p[5];
    if (/suspend|dejar|deja/i.test(p[6] || '')) it.suspender = true;
    // Control: las unidades por caja salen también del texto copiado ("comp.rec.x 30"). Una vez llegó "x3" de una receta que decía "x 30".
    const lit = String(p[7] || '').match(/\bx\s*(\d{1,3})\b/i);
    if (lit && String(it.x_caja || '') !== lit[1]) it.x_caja = lit[1];
    items.push(it);
    if (!it.suspender) cat.push({ marca: p[0] || '', droga: p[1] || '', concentracion: p[2] || it.mg || '', forma: it.forma || '', x_caja: it.x_caja || '', presentacion: p[7] || '' });
  });
  return { tipo: /indicaci/i.test(tipo) ? 'indicacion' : /an[aá]lisis/i.test(tipo) ? 'analisis' : tipo.toLowerCase(), medico: medico, items: tipo && /an[aá]lisis/i.test(tipo) ? [] : items, cat: cat };
}
function rcFoto_(wa, mediaId) { return rcLeer_(wa, mediaId).items.filter(function (x) { return !x.suspender; }); } // solo los remedios (para los pasos de a uno)

/** La droga que se leyó en la caja o la receta manda sobre la que dedujo la IA desde el nombre ("Coroval" escrito salía bisoprolol; la caja dice amlodipina).
 *  Le pasa a yy el nombre con la droga de la foto y la marca para que rcPresentaciones_ no la cambie. */
function rcGenDe_(droga) { const m = String(droga || '').match(/\(([^)]+)\)\s*$/); return m ? norm_(m[1]) : ''; }
/** La droga que el paciente escribió junto a la marca ("Coroval 5 (amlodipina)") vale como la de la caja: la IA no la cambia después.
 *  Solo si de verdad está en lo que escribió (la IA no la puede agregar por su cuenta). */
/** "Antes tomaba Bisoprolol", "dejé el Atenolol": lo nombra pero ya no lo toma (por si la IA lo incluyó igual). */
function rcYaNoToma_(it, texto) {
  const w = norm_(it.droga).split(' ').filter(function (x) { return x.length >= 4 && !/^\d/.test(x); })[0];
  if (!w) return false;
  return String(texto || '').split(/\n+/).some(function (l) {
    const n = norm_(l), i = n.indexOf(w);
    return i >= 0 && /(antes tomaba|tomaba antes|tomaba|deje de tomar|deje el|deje la|ya no tomo|me sacaron el|me sacaron la|me cambiaron el|me cambiaron la)\s*(el|la|los|las)?\s*$/.test(n.slice(0, i).trim());
  });
}
/** Los remedios que nombró y no van al pedido (1.9.458), en st.excl: { droga, motivo }. Salen de lo que la IA dejó afuera (excluidos) y de los que
 *  rcYaNoToma_ saca ("antes tomaba"). Caso real: "Antes tomaba Bisoprolol" se sacaba bien, pero en silencio; si también necesitaba esa receta, no se enteraba nadie. */
const RC_EXCL_TXT = { antes: 'me dijo que lo tomaba antes', tiene_receta: 'me dijo que ya tiene la receta', compra: 'me dijo que lo compra por su cuenta', no_pide: 'me dijo que no lo necesita' };
const RC_EXCL_MAIL = { antes: 'lo tomaba antes', tiene_receta: 'ya tiene la receta', compra: 'lo compra por su cuenta', no_pide: 'dijo que no lo pide' };
function rcExclMotivo_(m) { m = norm_(String(m || '')); return /antes|dej|sac|cambi/.test(m) ? 'antes' : /receta/.test(m) ? 'tiene_receta' : /compr/.test(m) ? 'compra' : 'no_pide'; }
function rcExclAnotar_(st, r, its, texto) {
  const ex = Array.isArray(st.excl) ? st.excl.slice() : [];
  const add = function (droga, mot) {
    droga = String(droga || '').trim(); const x = { droga: droga };
    if (norm_(droga).replace(/[^a-z]/g, '').length < 4 || /^recetas?$|^remedios?$|^medicamentos?$/i.test(droga)) return;
    if ((its || []).some(function (it) { return rcMismo_(x, it); }) || ex.some(function (e) { return norm_(e.droga) === norm_(droga) || rcMismo_(x, e); })) return;
    ex.push({ droga: droga, motivo: rcExclMotivo_(mot) });
  };
  ((r || {}).excluidos || []).forEach(function (x) { if (x) add(x.droga, x.motivo); });
  ((r || {}).items || []).forEach(function (x) { const it = rcLimpio_(x || {}); if (it.droga && rcYaNoToma_(it, texto)) add(it.droga, 'antes'); });
  if (ex.length) st.excl = ex.slice(-8);
}
/** Los que quedaron afuera y no volvió a pedir después ("sí, el bisoprolol también"). */
function rcExclVigentes_(st) { return (st.excl || []).filter(function (e) { return !(st.lista || []).concat(st.cola || []).some(function (it) { return rcMismo_({ droga: e.droga }, it); }); }); }
function rcExclFrase_(ex) { return ex.slice(0, 4).map(function (e) { return e.droga + ' (' + (RC_EXCL_TXT[e.motivo] || RC_EXCL_TXT.no_pide) + ')'; }).join(ex.length > 1 ? '; ' : ''); }
function rcConGenerico_(it, gen, texto) {
  const g = norm_(String(gen || ''));
  if (!it || !it.droga || g.length < 4 || norm_(texto).indexOf(g) < 0) return it;
  it.principio = g; it.genFoto = true;
  if (rcGenDe_(it.droga) !== g && norm_(it.droga).indexOf(g) < 0) it.droga = String(it.droga).replace(/\s*\([^)]*\)\s*$/, '') + ' (' + g + ')';
  return it;
}
/** A20/A13 (1.9.480): la droga de la caja con la grafía del catálogo antes de elegir ("atorvastatin" queda atorvastatina, "gabapentin" gabapentina).
 *  Cambia la droga del remedio de la foto (entre paréntesis, o el nombre entero si es la droga sola). Si no está en el catálogo, queda la de la caja
 *  marcada "a confirmar" (drogaConf). Sin catálogo para comparar (null) no toca nada. */
function rcDrogaCatFoto_(x) {
  const g0 = String(x.principio || rcGenDe_(x.droga) || '').trim();
  if (!g0 || typeof medDrogaCatalogo_ !== 'function') return;
  let dc = null; try { dc = medDrogaCatalogo_(g0); } catch (e) { return; }
  if (dc === '') { x.drogaConf = true; return; }
  if (!dc || !dc.droga || norm_(dc.droga) === norm_(g0)) return;
  const g = dc.droga.toLowerCase();
  if (/\([^)]*\)\s*$/.test(String(x.droga || ''))) x.droga = String(x.droga).replace(/\([^)]*\)\s*$/, '(' + g + ')');
  else if (norm_(x.droga) === norm_(g0)) x.droga = g.charAt(0).toUpperCase() + g.slice(1);
  x.principio = g; delete x.drogaConf;
}
function rcDrogaDeFoto_(yy, x) {
  if ((yy.mgIA || yy.mgPami || yy.mg === 'única') && String(x.mg || '').trim()) { yy.mg = x.mg; delete yy.mgIA; delete yy.mgPami; } // la concentración que propuso la IA la corrige la caja
  if (x.genFoto) { try { rcDrogaCatFoto_(x); } catch (e) { console.error('droga de la caja: ' + e); } }
  const g = x.genFoto ? (x.principio || rcGenDe_(x.droga)) : '';
  if (!g) { if (/\(/.test(x.droga) && !/\(/.test(yy.droga)) yy.droga = x.droga; return; }
  if (rcGenDe_(yy.droga) !== g) yy.droga = x.droga; // sin droga, o con otra droga (la de la IA): queda la de la caja
  yy.principio = g; yy.genFoto = true;
  if (x.drogaConf && yy.droga === x.droga) yy.drogaConf = true; else if (yy.droga === x.droga) delete yy.drogaConf; // la droga de la caja que no está en el catálogo, a confirmar
}
function rcFotoTexto_(txt) {
  return String(txt || '').split(/\n+/).map(function (l) { return l.replace(/^[-*•\d.)\s]+/, '').trim(); }).filter(function (l) { return l && !/^nada$/i.test(l) && l.indexOf('|') >= 0; }).slice(0, 8).map(function (l) {
    let p = l.split('|').map(function (x) { return x.trim(); });
    let nombre = p[0];
    if (p.length >= 5) { // marca | droga | mg | forma | unidades
      const marca = p[0]; let gen = p[1], genConf = false;
      // La droga con la grafía del catálogo (1.9.451): "clorhidrato de donepecilo" queda donepezilo como en la hoja; si no está, queda la de la caja "a confirmar"
      if (gen && typeof medDrogaCatalogo_ === 'function') { try { const dc = medDrogaCatalogo_(gen); if (dc && dc.droga) gen = dc.droga; else if (dc === '') genConf = true; } catch (e) {} }
      // "Losacor 50" sin los mg escritos aparte: el número de la marca son los mg (queda para confirmar al final, con todo el remedio)
      const nM = String(marca || '').match(/\s(\d+(?:[.,]\d+)?)\s*(mg)?\s*$/i);
      if (!String(p[2] || '').trim() && nM && gen) p[2] = nM[1].replace('.', ',') + ' mg';
      nombre = marca && gen && norm_(marca).indexOf(norm_(gen)) < 0 ? marca + ' (' + gen.toLowerCase() + ')' : (marca || gen);
      p = [nombre].concat(p.slice(2)); p.genConf = genConf;
    }
    const it = rcLimpio_({ droga: nombre, mg: p[1], forma: p[2], x_caja: (p[3] || '').replace(/\D/g, '') ? (p[3] || '').match(/\d+/)[0] : '', origen: 'foto' });
    if (it && p.genConf) it.drogaConf = true;
    const gF = rcGenDe_(it && it.droga); if (it && gF && gF.length >= 4) { it.principio = gF; it.genFoto = true; if (!p.genConf && p.length < 5) { try { rcDrogaCatFoto_(it); } catch (e) {} } } // la droga impresa en la caja o la receta (con la grafía del catálogo, 1.9.480)
    return it;
  }).filter(function (it) { return it && it.droga; });
}

/** Días que le quedan: "no me queda nada" -> 0, "hasta el lunes" -> días hasta el lunes, "dos semanas" -> 14. '' si no se entiende. */
/** Respuestas cortas que no necesitan IA: cada línea nombra un remedio de la lista y dice "1 caja", "2 frascos" o "1 por día".
 *  Devuelve { items } como la IA, o null si alguna línea no se entiende así (entonces la lee la IA). */
function rcCortoLocal_(cola, texto) {
  const lineas = String(texto || '').split(/\n+/).map(function (l) { return l.trim(); }).filter(String);
  if (!lineas.length || lineas.length > 8) return null;
  const items = [];
  for (let i = 0; i < lineas.length; i++) {
    const s = norm_(lineas[i]);
    const it = (cola || []).filter(function (y) { return norm_(y.droga).split(/[^a-z]+/).filter(function (w) { return w.length >= 5; }).some(function (w) { return s.indexOf(w) >= 0; }); })[0];
    const cj = s.match(/\b(\d{1,2})\s*(cajas?|frascos?|pomos?|ampollas?|sobres?|inhaladores?|lapiceras?)\b/);
    const pd = s.match(/\b(\d{1,2})\s*(vez|veces|comprimidos?|pastillas?)?\s*(por|al)\s*dia\b/);
    if (!it) { if (cj || pd) continue; return null; } // nombra uno que no está en la pregunta (por ejemplo, uno que ya estaba completo): se ignora esa línea
    if (/\?|no s[eé]|cambi|sac|ya no/.test(s) || (!cj && !pd)) return null;
    const x = { droga: it.droga };
    if (cj) x.cajas = cj[1];
    if (pd) x.por_dia = pd[1];
    items.push(x);
  }
  return items.length ? { items: items } : null;
}
/** ¿Es una dosis y no los días que le quedan? "Rivotril 1 por la noche", "tomo 1 al día", "cada 12 horas", o nombra un remedio de la lista sin hablar de días. */
function rcEsDosis_(st, t) {
  const s = norm_(t);
  if (/\b(dias?|semanas?|mes|meses|manana|pasado|hoy|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(s.replace(/\b(por|al|cada|a la|un|una)\s+(dia|noche|manana|tarde)\b/g, ''))) return false;
  if (/\b(por|a) la (noche|manana|tarde)\b|\bpor dia\b|\bal dia\b|\bdiari[ao]s?\b|cada \d+\s*(h|hs|horas)\b|\btomo\b|\buso\b|\bme pongo\b/.test(s)) return true;
  return (st.lista || []).some(function (it) { return norm_(it.droga).split(/[^a-z]+/).filter(function (w) { return w.length >= 5; }).some(function (w) { return s.indexOf(w) >= 0; }); });
}
function rcDias_(t) {
  const s = norm_(t);
  if (!s) return '';
  // "Se termina la levotiroxina en una semana" son 7 días, no 0: el "se termina" es 0 solo si no dice cuándo
  const cuando = /(\d+|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|diez|quince|veinte)\s*(dia|semana|mes)|manana|hoy|domingo|lunes|martes|miercoles|jueves|viernes|sabado/.test(s);
  if (/(no|ya no) (me )?(queda|quedan|tengo)|sin (pastillas|remedios|nada)|^nada|ninguna|se (me )?termin(o|aron)\b/.test(s) && !cuando) return 0;
  if (/se (me )?termin/.test(s) && !cuando) return ''; // "se me termina" sin decir cuándo: se repregunta
  if (/pasado manana/.test(s)) return 2;
  if (/manana/.test(s)) return 1;
  if (/^hoy|solo hoy|para hoy/.test(s)) return 0;
  const dias = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const dd = dias.filter(function (x) { return s.indexOf(x) >= 0; })[0];
  if (dd) { const hoy = Number(Utilities.formatDate(new Date(), TZ, 'u')) % 7; let n = (dias.indexOf(dd) - hoy + 7) % 7; return n || 7; }
  const num = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, diez: 10, quince: 15, veinte: 20 };
  const m = s.match(/(\d+|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|diez|quince|veinte)\s*(dia|semana|mes)?/); // "una" antes que "un": si no, "una semana" no se entendía
  if (!m) return '';
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : num[m[1]];
  if (!m[2] && (m[1] === 'un' || m[1] === 'una')) return ''; // "una caja", "una tira": no son días
  return m[2] === 'semana' ? n * 7 : m[2] === 'mes' ? n * 30 : n;
}

/* ---------- Versión corta de la lista de recetas (RECETA_CORTA, por defecto): lo que falta de todos los remedios va en un solo mensaje
 *  y la lista se confirma una vez, en el resumen. Las fotos se contestan por tanda. Repetir la misma lista no pasa por el resumen. ---------- */
// Para cuántos días le quedan remedios: ya no se pregunta (Nico, 2 de diciembre: las recetas salen en 24 h y alcanza). Si lo dice solo, se anota igual.
function rcPideDias_() { return /^s[ií]/i.test(prop_('RECETA_DIAS')); }
function rcCorto_() { return !/^no/i.test(prop_('RECETA_CORTA')); }
/** ¿Se pide la foto de la caja de lo que repite igual que la vez anterior? RECETA_FOTO_REPITE=no: no (es la pregunta 4 a la Dra.). */
function rcFotoRepite_() { return !/^no/i.test(prop_('RECETA_FOTO_REPITE')); }
const RC_FORMA_RE = /pastill|compr|c[aá]psul|gota|jarabe|suspensi|inhal|aerosol|puff|spray|crema|pomada|gel\b|parche|inyec|ampoll|tablet|gragea|sobre/i;
const RC_BOTONES_REPETIR = [{ id: 'rc_rep_si', title: 'Sí, la misma' }, { id: 'rc_rep_no', title: 'Hubo cambios' }];
const RC_QUE_CAMBIO = '¿Qué cambió? Puede ser un remedio nuevo, uno que dejó de tomar o una dosis distinta. Si es un remedio nuevo, mándeme la foto de la caja.';
const RC_SIS_CORTO = 'Ayudás a armar un pedido de recetas. Te paso los remedios del pedido (JSON, en orden: el primero es el 1) y la respuesta del paciente a lo que faltaba de cada uno. ' +
  'Devolvé en items TODOS los remedios de la lista, en el mismo orden y con los mismos campos, completando con lo que dijo: por_dia (cuántas toma o usa por día, en sus palabras), ' +
  'indico (quién se lo indicó: "Dra. Angel" si dice la doctora, la Dra., Angel, ella o ustedes; "médico de cabecera anterior" si dice su médico de cabecera de antes; si nombra otro médico o una especialidad, ese nombre o especialidad, por ejemplo "cardiólogo"), ' +
  'mg, forma, x_caja (cuántas trae cada caja, o los ml del envase) y cajas (cuántas cajas, frascos, goteros, pomos o ampollas usa por mes, solo el número: "2 goteros por mes" o "2 frascos" es cajas=2). Si dice "todos", "los dos", "cada uno" o "los demás", aplicalo a los que correspondan. ' +
  'Si habla de "el primero", "el 2" o "el último", es por el orden de la lista. Si nombra un remedio que no está en la lista, agregalo al final, salvo que el nombre se parezca a uno de la lista (un audio mal transcripto: "Lafax" es Elafax, "de Lipifen" puede llegar como "Delipidfen"): ese es el de la lista. Si dice que uno no lo necesita o ya no lo toma, no lo incluyas. ' +
  'Si algo se usa cada varios meses o semanas (por ejemplo "una aplicación cada 6 meses"), poné cajas="1": no es por mes. No inventes datos: lo que no dijo queda como estaba. dias: para cuántos días le quedan remedios, en sus palabras, solo si lo dice. otra_cosa=true SOLO si el mensaje no contesta nada de esto (una pregunta, otro tema). Si contesta algo y además pregunta o cuenta otra cosa, anotá lo que contesta con otra_cosa=false y poné esa pregunta, en pocas palabras, en pregunta; si no pregunta nada, pregunta vacío. ' +
  'EJEMPLOS (no los copies, son para ver cómo se reparte): ' +
  '1) Remedios: Losartán, Atorvastatina, Levotiroxina. "el 1 y el 2 uno por día, de la Dra.; el 3 dos por día, del cardiólogo. Me quedan 10 días" → Losartán por_dia="uno por día" indico="Dra. Angel"; Atorvastatina por_dia="uno por día" indico="Dra. Angel"; Levotiroxina por_dia="dos por día" indico="cardiólogo"; dias="10 días". ' +
  '2) Remedios: Colpotrophine, Coroval, Deblax. "De todos 1 caja y frasco o pomo por mes" → los tres con cajas="1" y nada más (no inventes por_dia). ' +
  '3) Remedios: Enalapril, Metformina, Omeprazol. "el omeprazol ya no lo tomo, los otros dos uno por día" → solo Enalapril y Metformina, cada uno con por_dia="uno por día". ' +
  '4) Remedios: Somit. "es 1/2 comprimido por noche, 15 al mes" → por_dia="1/2 comprimido por noche" (tal cual, sin hacer cuentas). ' +
  '5) Remedios: Losartán. "uno por día, y también necesito el clonazepam de 0,5" → Losartán por_dia="uno por día"; y al final Clonazepam con mg="0,5 mg".';

/** De la lista anterior, los que nombró cuando dice que falta uno o que necesita solo esos. null si no nombra ninguno, nombra todos o pide "todos menos X". */
function rcSoloDeAnt_(ant, charla) {
  const t = String(charla || '');
  if (!ant || ant.length < 2 || !t.trim()) return null;
  if (!/(?:^|[^a-záéíóúñ])(menos|solo|s[oó]lo|[uú]nicamente|falt[oóa]|faltan|faltaba|no (estaba|estaban|hab[ií]a|ten[ií]an|me (lo |la |los )?dieron|figura|aparec[ea]|sal[ií]a|est[aá] en el sistema))(?![a-záéíóúñ])/i.test(t)) return null; // sin \b: con acento al final ("faltó") no corta
  if (/\b(necesito|quiero|pido|preciso|p[ií]dame|haga|hagan)\b[^.!?\n]{0,25}\btodos?\b[^.!?\n]{0,10}\bmenos\b/i.test(t)) return null; // "necesito todos menos el X": es al revés
  const pal = norm_(t).split(' ').filter(function (w) { return w.length >= 4; });
  const sub = ant.filter(function (it) {
    const w0 = norm_(String(it.nombre || it.droga || '')).split(' ')[0] || '';
    if (w0.length < 4) return false;
    return pal.some(function (w) { return w === w0 || (w0.length >= 5 && typeof medFon_ === 'function' && (medFon_(w) === medFon_(w0) || medDist_(medFon_(w), medFon_(w0), 1) <= 1)); });
  });
  return sub.length && sub.length < ant.length ? sub : null;
}
/** "Solo la Quidex", "lo único que necesito es el Quidex", "el Quidex nada más" (1.9.486): de los remedios de la lista, los que nombró en esa frase.
 *  null si no hay una frase así, si no nombra ninguno o si nombra todos. Caso real (15/12): mandó la receta de una crema y las cajas de 4 remedios de la
 *  presión que le manda su cardióloga, escribió "Esta medicación me las envía la cardióloga. Solo la Quidex", y el bot armó la lista con los 5 y le preguntó
 *  todo de cada uno; Pablo la resolvió a mano. "Solo lo tomo cuando me duele" (una dosis) no cuenta: no nombra un remedio después del "solo". */
const RC_SOLO_RE = /(?:^|[^a-záéíóúñ])(?:s[oó]lo|[uú]nicamente)(?: que)?(?: (?:necesito|quiero|pido|preciso|me falta|me hace falta|me faltan))?(?: (?:la receta|las recetas))?(?: (?:de la|del|de|el|la|los|las))?\s+([^.,;!?\n\s][^.,;!?\n]{2,50})|lo [uú]nico que (?:necesito|quiero|pido|preciso|me falta)(?: es)?\s+([^.,;!?\n]{3,50})|([^.,;!?\n]{3,50}?)\s*,?\s*nada m[aá]s(?![a-záéíóúñ])/gi;
const RC_SOLO_DOSIS_RE = /^\s*(?:lo |la |los |las )?(?:tomo|uso|me pongo|me lo|me la|cuando|si |a la|por la|al d[ií]a|por d[ií]a|\d)/i;
function rcSoloEstos_(items, texto) {
  const t = String(texto || '');
  if (!items || items.length < 2 || !t.trim()) return null;
  const tramos = []; let m; RC_SOLO_RE.lastIndex = 0;
  while ((m = RC_SOLO_RE.exec(t))) { const tr = m[1] || m[2] || m[3] || ''; if (tr && !RC_SOLO_DOSIS_RE.test(tr)) tramos.push(tr); }
  if (!tramos.length || /\bno (s[oó]lo|[uú]nicamente)\b/i.test(t)) return null;
  const pal = norm_(tramos.join(' ')).split(' ').filter(function (w) { return w.length >= 4; });
  const sub = items.filter(function (it) {
    const ws = norm_(String(it.droga || it.nombre || '').replace(/[()+]/g, ' ')).split(' ').filter(function (w) { return w.length >= 4 && !/^\d/.test(w); }).slice(0, 2);
    return ws.some(function (w0) { return pal.some(function (w) { return w === w0 || (w0.length >= 5 && typeof medFon_ === 'function' && (medFon_(w) === medFon_(w0) || medDist_(medFon_(w), medFon_(w0), 1) <= 1)); }); });
  });
  return sub.length && sub.length < items.length ? sub : null;
}
/** El motivo de los que quedan afuera por "solo X": "me las envía la cardióloga" o "ya tengo la receta" es tiene_receta; si no, no_pide. */
function rcSoloMotivo_(texto) { return /env[ií]a|mand[ao]|ya (las |los )?tengo|tengo (la |las )?recetas?|me (las|los) (hace|da)/i.test(String(texto || '')) ? 'tiene_receta' : 'no_pide'; }
/** Saca de la lista los que no nombró y los anota en st.excl (salen en el resumen una vez y en el mail a Natalia). Devuelve lo que sacó. */
function rcSoloAplicar_(st, items, sub, texto) {
  const fuera = items.filter(function (x) { return sub.indexOf(x) < 0; });
  const ex = Array.isArray(st.excl) ? st.excl.slice() : [], mot = rcSoloMotivo_(texto);
  fuera.forEach(function (x) { const d = String(x.droga || x.nombre || '').trim(); if (d && !ex.some(function (e) { return norm_(e.droga) === norm_(d); })) ex.push({ droga: d, motivo: mot }); });
  st.excl = ex.slice(-8);
  return fuera;
}
/** 1.9.516: remedios de un tratamiento corto, que no se repiten como la medicación de siempre. */
const RC_AGUDO = /ciprofloxac|levofloxac|amoxicil|ampicil|cefalex|cefadrox|cefuroxim|azitromic|claritromic|eritromic|doxicicl|minocicl|metronidazol|nitrofurant|trimetoprim|sulfametox|clindamic|fosfomic|norfloxac|fluconazol|itraconazol|aciclovir|valaciclovir|oseltamivir|ivermectin|mebendazol|albendazol/i;
function rcPreguntaRepetir_(st) {
  const fecha = st.antTs ? ' (' + Utilities.formatDate(new Date(Number(st.antTs)), TZ, 'dd/MM') + ')' : '';
  if (st.antSolo) return 'De lo que pidió la última vez' + fecha + ', anoté solo:\n' + (st.ant || []).map(function (it, i) { return (i + 1) + '. ' + rcTexto_(it); }).join('\n') + '\n\n¿Sigue con la misma medicación?';
  return 'La última vez' + fecha + ' pidió:\n' + (st.ant || []).map(function (it, i) { return (i + 1) + '. ' + rcTexto_(it); }).join('\n') + '\n\n¿Sigue con la misma medicación?';
}
/** La respuesta con todos los datos es una respuesta libre: la lee el modelo mayor, con la misma regla que IA_ABIERTAS (y el mismo freno por gasto). */
/** Modelo para leer la respuesta con todos los datos de las recetas y para las presentaciones: Sonnet, salvo con el gasto del mes arriba del 75% del tope.
 *  Ya no depende de IA_ABIERTAS (apagarla para la ficha no tiene que pasar las recetas a Haiku sin examen). Para cambiarlo: MODELO_RECETA_CORTA y
 *  MODELO_RECETA_PRESENTACION (haiku | sonnet), después de ver el examen de 10 vueltas (examenRecetasIA). */
function rcModeloCorto_() {
  const base = iaModelo_(), m = IA_MODELOS[String(prop_('IA_ABIERTAS_MODELO') || 'sonnet').toLowerCase().trim()];
  return m && m.id !== base.id && gastoMes_() < topeMes_() * 0.75 ? m : base;
}
/** Lo que ya se sabe de un remedio antes de preguntar: lo que dice una indicación que lo nombra, si es nuevo (con los datos completos, comparado con la vez anterior) y las cajas por mes. */
function rcCompletar_(st, A) {
  const enInd = (st.indItems || []).filter(function (x) { return !A.sugerido && (rcMismo_(x, A) || norm_(x.droga).split(' ')[0] === norm_(A.droga).split(' ')[0]); })[0];
  if (enInd) { ['mg', 'forma'].forEach(function (k) { if (!A[k] && enInd[k]) A[k] = enInd[k]; }); A.nuevo = true; if (!A.indico) A.indico = st.indDe || ''; A.foto_ind = 'si'; st.indItems = st.indItems.filter(function (x) { return x !== enInd; }); }
  if (A.nuevo == null && A.forma && (!rcPide_(A, 'mg') || A.mg) && (!rcPide_(A, 'por_dia') || A.por_dia || rcCajasDichas_(A))) A.nuevo = !(st.ant || []).some(function (y) { return rcMismo_(A, y) && (!String(A.por_dia || '').trim() || rcPorDiaNum_(A.por_dia) === rcPorDiaNum_(y.por_dia)); }); // con las cajas y sin la dosis: alcanza con que sea el mismo remedio
  if (!A.cajas && rcCajasMes_(A)) { A.cajas = rcCajasMes_(A); A.cajas_auto = true; }
}
/** Lo que falta de un remedio para el mensaje con todo junto (las fotos se piden aparte, al final). */
function rcFaltasCorto_(it) { return rcFaltas_(it).filter(function (k) { return k !== 'foto' && k !== 'foto_ind' && k !== 'nombre'; }); }
/** Remedios sin la foto de la caja que hay que pedir (con RECETA_FOTO_REPITE=no, solo los nuevos o con cambios). */
// 1.9.499: el remedio que llegó escrito ya con la presentación completa (mg, forma y unidades por caja, it.presDicha, rcPresDicha_ al juntar lo escrito)
// no pide la foto de la caja: no agrega nada. Caso real (16/12): escribió cada remedio con droga, dosis, cajas y "20 mg comp.x 30", y el bot igual pidió
// las fotos (un mensaje de más). Si los datos se completaron después, contestando el bloque, la foto se pide como siempre (una vez y sin exigir).
function rcPresDicha_(it) { if (it && ['mg', 'forma', 'x_caja'].every(function (k) { const v = String(it[k] || '').trim(); return v && v !== 'no sabe'; })) it.presDicha = 1; return it; }
function rcFaltaFoto_(st) { const rep = rcFotoRepite_(); return (st.lista || []).filter(function (it) { return !it.foto && (rep || it.nuevo !== false) && !it.presDicha; }); }
/** Remedios nuevos indicados por otro médico sin la foto de esa indicación (la Dra. la necesita para aprobarlos). */
/** A qué remedios nuevos se les pide la foto de la indicación. Lo que indicó el médico de cabecera anterior no: la Dra. lo ve en el sistema de PAMI.
 *  Lo de otro especialista sí, sin exigirla. Los psicofármacos siempre (salvo que los indicó la Dra.), aunque no sepa quién se los dio. */
function rcFaltaInd_(st) { return (st.lista || []).filter(function (it) { return it.nuevo === true && !it.foto_ind && rcPideInd_(it); }); }
function rcPideInd_(it) {
    if (rcVentaLibre_(it)) return false; // de venta libre: no hay indicación que pedir
    const i = String(it.indico || '');
    if (RC_PSICO.test(String(it.droga || ''))) return i !== 'Dra. Angel';
    return !!i && i !== 'Dra. Angel' && i !== 'no sabe' && i !== 'médico de cabecera anterior';
}

/** rcSeguir_ en la versión corta. rep: repregunta después de que la IA contestó otra cosa o llegó una foto (no cuenta como otra vuelta).
 *  rep = 'foto': llegó una foto con el bloque de preguntas ya mandado. No se reenvía el bloque: un mensaje corto con lo que se agregó y solo
 *  lo que todavía no se le preguntó (caso real: una foto de un remedio más y el bloque largo entero salió de nuevo a los 2 minutos). */
function rcSeguirCorto_(ctx, st, prefijo, pre, rep, causa) {
  const c = ctx.c;
  st.cola = st.cola || [];
  if (st.actual) { st.cola.unshift(st.actual); st.actual = null; }
  if (!st.cola.length) {
    if (/^(dias|final|juntar)$/.test(String(st.paso))) { rcGuardar_(c, st); if (prefijo) botText_(ctx, prefijo); return; } // la pregunta pendiente (con sus botones) ya está a la vista
    if (st.paso === 'repetir') { rcGuardar_(c, st); botButtons_(ctx, pre + rcPreguntaRepetir_(st), RC_BOTONES_REPETIR); return; }
    if (st.paso === 'cambios') { rcGuardar_(c, st); botText_(ctx, pre + RC_QUE_CAMBIO); return; }
  }
  // Lo que ya se sabe de cada uno: lo de la vez anterior (si es el mismo remedio), lo de las indicaciones, si es nuevo y las cajas por mes
  st.cola.forEach(function (A) {
    const prev = (st.ant || []).filter(function (y) { return rcMismo_(A, y); })[0];
    if (prev) ['mg', 'forma', 'x_caja', 'por_dia'].forEach(function (k) { if (!String(A[k] || '').trim() && prev[k]) A[k] = prev[k]; });
    rcCompletar_(st, A);
    if (prev && !String(A.cajas || '').trim() && prev.cajas) { A.cajas = prev.cajas; A.cajas_auto = true; }
    if (A.nuevo == null && !prev) A.nuevo = true; // no estaba en el pedido anterior (o es el primero): es nuevo, y quién lo indicó va en la misma pregunta
  });
  // Un nombre dudoso ("Basartan": ¿es Valsartán?) se pregunta aparte, con botones (pasa poco)
  const dud = st.cola.filter(function (x) { return x.sugerido; })[0];
  if (dud) {
    st.cola.splice(st.cola.indexOf(dud), 1); st.actual = dud; st.paso = 'campo:nombre';
    rcGuardar_(c, st);
    const q = rcPregunta_(dud, 'nombre');
    botButtons_(ctx, pre + q.t, q.b);
    return;
  }
  // Cuántas trae la caja se pregunta UNA vez: si no lo contesta, queda "no sabe" y, si se sabe la dosis, no hace falta preguntar las cajas
  // (las recetas son por 3 meses, postdatadas, y lo que importa es cuánto usa por mes: Natalia lo calcula con la dosis)
  if (typeof medResolver_ === 'function') { try { medResolver_(c, st.cola); } catch (e) {} }
  if (typeof medCompletar_ === 'function') st.cola.forEach(function (it) { try { medCompletar_(it); } catch (e) {} }); // los que llegaron después (fotos, correcciones)
  const soloNuevo = rep === 'foto'; // una foto con el bloque ya mandado: todavía no contestó, así que nada pasa a "no sabe" por no haberlo dicho
  if (!soloNuevo) st.cola.forEach(function (it) {
    if (it._pmg && !String(it.mg || '').trim() && rcPide_(it, 'mg')) it.mg = 'no sabe'; // los mg también se preguntan una sola vez: Natalia los completa
    if (it._pxc && !String(it.x_caja || '').trim() && rcPide_(it, 'x_caja')) it.x_caja = 'no sabe';
    if (it.x_caja === 'no sabe' && !String(it.cajas || '').trim() && RC_PASTILLA.test(it.forma || '') && rcPorDiaNum_(it.por_dia)) it.cajas = 'no sabe';
  });
  // Cada dato de cada remedio se pregunta UNA vez (Nico: que le vuelvan a preguntar cuántos toma por día es frustrante). Si contestó algo de ese remedio
  // y ese dato no, queda "no sabe" y Natalia lo ve en el mail. Lo que no tocó porque va de a un remedio por mensaje se le sigue preguntando, y una respuesta
  // que no completa nada gasta una de las dos vueltas, como antes. _toco lo marca recetaChatPaso_ (después de las cuentas de arriba, que llenan las cajas solas).
  st.cola.forEach(function (it) {
    if (!it._toco) return; delete it._toco;
    const pq = it._pq || {};
    rcFaltasCorto_(it).forEach(function (k) { if (!pq[k]) return; it[k] = 'no sabe'; try { logError_(c.wa_id, 'receta_no_dijo', rcNom_(it) + ': ' + k, 'contestó otros datos de este remedio y este no: queda para Natalia'); } catch (e) {} });
  });
  const faltas = st.cola.map(rcFaltasCorto_);
  // Con el bloque ya mandado y una foto nueva, se pregunta solo lo que nunca se preguntó (el remedio que se agregó, o un dato que recién ahora se puede pedir):
  // lo demás sigue pendiente arriba y no cuenta como otra pregunta
  const sinPreguntar = faltas.map(function (f, i) { return f.filter(function (k) { return !((st.cola[i]._pq || {})[k]); }); });
  // Por qué se vuelve a preguntar (1.9.429): va en el detalle del registro receta_repregunta, el mismo de siempre (no suma registros). Antes decía solo
  // "vez 2" y había que abrir el chat para saber si fue por una foto, por una respuesta que no se entendió o porque contestó otra cosa
  const porQue = causa || (rep === 'avance' ? 'contestó solo una parte' : rep ? 'otra' : 'la respuesta no traía ese dato');
  const pedir = soloNuevo ? sinPreguntar : faltas, eranNuevos = st.cola.map(function (it) { return !it._pq; });
  st.cola.forEach(function (it) { it._pq = it._pq || {}; }); // queda marcado que ya estuvo en una pregunta, aunque no le faltara nada
  // La repregunta se anota solo si la pregunta sale (1.9.440). Antes se anotaba antes de decidirlo: a las dos vueltas el bot no pregunta más (queda "no sabe"
  // para Natalia), pero igual quedaba "se vuelve a preguntar (vez 2)". En las métricas, "cuántas cajas por mes" figuraba repetida habiéndose preguntado una vez.
  const sale = faltas.some(function (f) { return f.length; }) && (rep || (Number(st.cortoN) || 0) < 2);
  st.cola.forEach(function (it, i) { if (pedir[i].length) { it._pq = it._pq || {}; pedir[i].forEach(function (k) { it._pq[k] = (Number(it._pq[k]) || 0) + 1; if (sale && it._pq[k] > 1) { try { logError_(c.wa_id, 'receta_repregunta', rcNom_(it) + ': ' + k, 'se vuelve a preguntar (vez ' + it._pq[k] + '): ' + porQue); } catch (e) {} } }); } });
  st.cola.forEach(function (it, i) { if (pedir[i].indexOf('x_caja') >= 0) it._pxc = 1; if (pedir[i].indexOf('mg') >= 0) it._pmg = 1; });
  if (sale) {
    st.cortoN = rep === 'avance' ? (Number(st.cortoN) || 0) + 1 : rep ? Math.max(1, Number(st.cortoN) || 0) : (Number(st.cortoN) || 0) + 1; // avance: contestó algo, se sigue preguntando lo que falta ("Me falta un poco más")
    st.paso = 'corto'; st.preguntaAnt = st.preguntaSig || ''; st.preguntaSig = rcPreguntaSig_(st);
    rcGuardar_(c, st);
    if (soloNuevo) { botText_(ctx, pre + rcPreguntaAgregado_(st, pedir, eranNuevos)); return; }
    botText_(ctx, pre + rcPreguntaCorta_(st, faltas, rcPideDias_() && st.modo === 'junto' && (st.dias === '' || st.dias == null)));
    return;
  }
  st.cola.forEach(function (it, i) { faltas[i].forEach(function (k) { it[k] = 'no sabe'; }); }); // dos vueltas y sigue faltando: queda "no sabe" y lo revisa Natalia (no se traba)
  st.cola.forEach(function (it) { const iD = st.lista.findIndex(function (y) { return rcMismo_(it, y); }); if (iD >= 0 && norm_(it.droga).split(' ')[0] !== norm_(st.lista[iD].droga).split(' ')[0]) { try { logError_(c.wa_id, 'receta_unido', rcNom_(it) + ' = ' + rcNom_(st.lista[iD]), 'se tomó como el mismo remedio: revisar si se perdió uno'); } catch (e) {} } if (iD >= 0) st.lista[iD] = it; else st.lista.push(it); }); // se confirman todos juntos, en el resumen
  st.cola = []; st.cortoN = 0;
  if (!rcPedirInd_(ctx, st, pre)) rcPedirFotos_(ctx, st, pre);
}
/** El mensaje corto después de una foto, con el bloque de preguntas ya mandado: qué se agregó (con su número en la lista, para que pueda contestar
 *  "el 4, uno por día") y solo lo que falta de eso. pedir: por remedio, los datos que todavía no se le preguntaron. eranNuevos: los que no estaban
 *  en el bloque. De un remedio que ya estaba y al que la foto le completó algo, se dice lo que sigue faltando (ya no vale "lo de arriba": pedía también lo de la caja). */
function rcPreguntaAgregado_(st, pedir, eranNuevos) {
  const its = st.cola, y = function (xs) { return xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]; };
  const faltas = its.map(rcFaltasCorto_);
  let antes = []; try { antes = JSON.parse(st.preguntaAnt || '[]')[1] || []; } catch (e) {} // lo que se le había preguntado de cada uno (los nuevos van al final de la lista)
  const achico = its.map(function (it, i) { return !eranNuevos[i] && faltas[i].length > 0 && Array.isArray(antes[i]) && antes[i].some(function (k) { return faltas[i].indexOf(k) < 0; }); });
  const nuevos = its.map(function (it, i) { return eranNuevos[i] ? rcNom_(it) + ' (' + (i + 1) + ')' : ''; }).filter(String);
  const con = its.map(function (it, i) { return i; }).filter(function (i) { return pedir[i].length || achico[i]; });
  const p = [];
  if (nuevos.length) p.push('Agregué ' + y(nuevos) + '.');
  if (con.length) {
    // La misma redacción que el bloque, pero solo de estos remedios ("De Artrodar: cuántas toma por día")
    const sub = { cola: con.map(function (i) { return its[i]; }), cortoN: 2 };
    const bullets = rcPreguntaCorta_(sub, con.map(function (i) { return achico[i] ? faltas[i] : pedir[i]; }), false).split('\n').slice(1).map(function (l) { return l.replace(/^• /, ''); });
    const min = function (b) { return b.charAt(0).toLowerCase() + b.slice(1); };
    if (con.length === 1 && achico[con[0]]) p.push((its.length === 1 ? 'Con eso, solo me falta ' : 'De ' + rcNom_(its[con[0]]) + ' ahora solo me falta ') + min(bullets[0]));
    else if (con.length === 1) p.push((eranNuevos[con[0]] && nuevos.length === 1 ? 'De ese, dígame ' : 'De ' + rcNom_(its[con[0]]) + ', dígame ') + min(bullets[0]));
    else p.push('Dígame:\n' + bullets.map(function (b) { return '• ' + b; }).join('\n') + '\n\n');
  }
  const otros = its.some(function (it, i) { return faltas[i].length && con.indexOf(i) < 0; });
  if (otros) p.push(con.length ? 'Lo demás sigue igual: contésteme lo que le pregunté arriba.' : 'Lo demás sigue igual: cuando pueda, contésteme lo que le pregunté arriba.');
  return p.join(' ').replace(/\n /g, '\n').trim();
}
/** Qué se le está preguntando (para no repetir la pregunta larga si una foto no cambia nada). */
function rcPreguntaSig_(st) { return JSON.stringify([(st.cola || []).length, (st.cola || []).map(rcFaltasCorto_), st.dias === '' || st.dias == null]); }
/** El mensaje con lo que falta de todos los remedios: la lista y, agrupado, qué dato falta de cuáles. La segunda vez, solo lo que sigue faltando. */
function rcPreguntaCorta_(st, faltas, pedirDias) {
  const its = st.cola, n = its.length, primera = (Number(st.cortoN) || 1) <= 1;
  const pas = function (it) { return !it.forma || it.forma === 'no sabe' || RC_PASTILLA.test(it.forma); };
  const ET = { comprimidos: 'pastillas', 'cápsulas': 'cápsulas', gotas: 'gotas', jarabe: 'jarabe', inhalador: 'inhalador', crema: 'crema', parches: 'parches', inyectable: 'inyectable', ampollas: 'ampollas', sobres: 'sobres' };
  const y = function (xs) { return xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]; };
  const frase = function (k, grupo) {
    if (k === 'por_dia') return grupo.every(pas) ? 'cuántas toma por día' : 'cuánto usa por día';
    if (k === 'indico') return 'quién se ' + (grupo.length > 1 ? 'los' : 'lo') + ' indicó (la Dra. Angel, su médico de cabecera anterior u otro médico)';
    if (k === 'mg') return 'los miligramos (el número que dice la caja al lado del nombre)';
    if (k === 'forma') { const fs = grupo.length === 1 ? (grupo[0].formas || []).filter(function (f) { return ET[f]; }) : []; return fs.length >= 2 ? 'si son ' + ET[fs[0]] + ' o ' + ET[fs[1]] : fs.length === 1 ? 'si son ' + ET[fs[0]] : 'si son pastillas, gotas, jarabe u otra cosa'; }
    if (k === 'x_caja') return grupo.every(pas) ? 'cuántas pastillas trae la caja' : grupo.some(pas) ? 'cuántas pastillas trae la caja (o de cuántos ml es el frasco)' : 'de cuántos ml es el frasco';
    if (k === 'cajas') {
      const us = grupo.map(function (x) { return rcUnidad_(x, 2); }).filter(function (u, i, a) { return a.indexOf(u) === i; });
      if (us.indexOf('cajas') > 0) { us.splice(us.indexOf('cajas'), 1); us.unshift('cajas'); } // "cajas o frascos", no "frascos o cajas"
      const fem = /^(cajas|ampollas|lapiceras|unidades)$/.test(us[0]); // antes decía "cuántas cajas o frascos o ampollas" aunque ninguno fuera de caja
      return (fem ? 'cuántas ' : 'cuántos ') + (us.length > 1 ? us.slice(0, -1).join(', ') + ' o ' + us[us.length - 1] : us[0]) + (grupo.every(pas) ? ' necesita' : ' usa') + ' por mes';
    }
    return '';
  };
  const ORDEN = ['por_dia', 'indico', 'mg', 'forma', 'x_caja', 'cajas'];
  // Lo que les falta a todos (o, con 4 o más remedios, a la mayoría) va en una sola línea: con 14 remedios salían 14 renglones de "cuántas toma por día"
  const comunes = n > 1 ? ORDEN.filter(function (k) { const c = faltas.filter(function (f) { return f.indexOf(k) >= 0; }).length; return c === n || (n >= 4 && c >= Math.ceil(n * 0.6)); }) : [];
  const lineas = [];
  // 1.9.512: la frase de la línea común mira solo los remedios a los que les falta ese dato (caso real, 16/12: 9 pastillas y un pantoprazol inyectable,
  // y salió "De cada uno: de cuántos ml es el frasco")
  if (comunes.length) lineas.push('De cada uno: ' + y(comunes.map(function (k) { return frase(k, its.filter(function (x, i) { return faltas[i].indexOf(k) >= 0; })); })) + '.');
  its.forEach(function (it, i) {
    const resto = ORDEN.filter(function (k) { return faltas[i].indexOf(k) >= 0 && comunes.indexOf(k) < 0; });
    if (!resto.length) return;
    const foto = !it.foto && resto.some(function (k) { return k === 'mg' || k === 'forma' || k === 'x_caja'; });
    lineas.push((n > 1 ? 'De ' + rcNom_(it) + ': ' : '') + y(resto.map(function (k) { return frase(k, [it]); })) + (foto ? ' (o mándeme una foto ' + (rcUnidad_(it, 1) === 'caja' ? 'de la caja' : 'del envase') + ')' : '') + '.');
  });
  if (pedirDias && primera) lineas.push('Para cuántos días le quedan remedios (fíjese en el que se le termina primero).');
  const bullets = lineas.map(function (l) { return '• ' + l.charAt(0).toUpperCase() + l.slice(1); }).join('\n');
  if (!primera) return 'Para mandarle la solicitud a Natalia me falta un poco más. Dígame:\n' + bullets;
  const pd = comunes.indexOf('por_dia') >= 0, ind = comunes.indexOf('indico') >= 0;
  const ej = n > 1 && (pd || ind) ? '\n\nPor ejemplo: "' + (n > 2 ? 'el 1 y el 2, ' : 'el 1, ') + [pd ? 'uno por día' : '', ind ? 'de la Dra.' : ''].filter(String).join(', ') + '; el ' + (n > 2 ? '3' : '2') + ', ' + [pd ? 'dos por día' : '', ind ? 'del cardiólogo' : ''].filter(String).join(', ') + '".' : '';
  // Primero que todavía no se mandó: con "Voy a pedir estos remedios" adelante, varios pacientes creían que ya estaba y no contestaban
  return 'Me faltan unos datos para mandarle la solicitud a Natalia (todavía no la mandé).\n\n' +
    (n === 1 ? 'Tengo anotado este remedio' : 'Tengo anotados estos ' + n + ' remedios') + ':\n' + its.map(function (it, i) { return (i + 1) + '. ' + rcTexto_(it); }).join('\n') +
    '\n\nDígame en un solo mensaje, escrito o en audio:\n' + bullets + ej;
}
/** "Una aplicación cada 6 meses" (Prolia), "una ampolla cada 15 días": no se usa por mes. Queda la frecuencia dicha y 1 unidad por receta,
 *  y no se repregunta "cuántas unidades usa por mes" (caso Graciela). Con un solo remedio pendiente, o nombrándolo. */
const RC_FREC_RE = /((?:\d+|una?|dos|tres)\s+(?:aplicaci[oó]n(?:es)?|inyecci[oó]n(?:es)?|ampollas?|dosis|vez|veces|jeringas?|unidad(?:es)?)\s+)?cada\s+(\d+|una?|dos|tres|cuatro|seis|doce|quince)\s+(mes(?:es)?|semanas?|d[ií]as|a[nñ]os?)/i;
/** La frecuencia dicha si es de menos de una vez por mes ("una ampolla cada tres meses", "cada 6 meses"); '' si no. */
function rcFrecLarga_(texto) {
  const m = String(texto || '').match(RC_FREC_RE);
  if (!m) return '';
  const n = /^\d+$/.test(m[2]) ? Number(m[2]) : ({ un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, seis: 6, doce: 12, quince: 15 })[norm_(m[2])] || 1;
  const largo = /^mes/i.test(m[3]) ? n >= 2 : /^a/i.test(m[3]) ? true : /^semana/i.test(m[3]) ? n >= 5 : n >= 35;
  return largo ? m[0].trim() : ''; // "cada 8 horas", "cada 2 semanas": eso es por día o por mes y lo lee la IA
}
/** La dosis o las cajas que anotó la IA dicen "cada tres meses" (1.9.482): va como frecuencia, 1 por receta, y no "1 frasco por mes". Caso real: "una ampolla
 *  cada tres meses" a la pregunta de cuántos frascos usa por mes; la IA anotó 1 y la solicitud salió "1 frasco por mes". */
function rcFrecDeItem_(it) {
  if (!it || it.frecuencia) return;
  const f = rcFrecLarga_(it.por_dia) || rcFrecLarga_(it.cajas);
  if (!f) return;
  it.frecuencia = f; it.cajas = '1'; delete it.cajas_auto;
}
function rcFrecuencia_(cola, texto) {
  const m = String(texto || '').match(RC_FREC_RE);
  if (!m || !rcFrecLarga_(texto)) return;
  const tn = norm_(texto);
  const pend = cola.filter(function (it) { return !String(it.cajas || '').trim() || it.cajas === 'no sabe'; });
  const nombrado = pend.filter(function (it) { return norm_(it.droga).split(/[^a-z0-9]+/).some(function (w) { return w.length >= 4 && tn.indexOf(w) >= 0; }); });
  const its = nombrado.length ? nombrado : pend.length === 1 ? pend : [];
  its.forEach(function (it) { it.frecuencia = m[0].trim(); it.cajas = '1'; delete it.cajas_auto; });
}
/** Lo que el paciente le pide a Natalia en el medio ("recuerde enviarlo con firma y sello electrónico"): va como nota en el mail. */
function rcNotaPaciente_(st, texto) {
  const t = String(texto || '').trim();
  if (!/\b(recuerd\w*|firma|sello|importante|ojo|no se olvide|necesito que)\b/i.test(norm_(t))) return;
  st.notas = (st.notas || []).concat([short_(t, 200)]).slice(-5);
}
/** Lo que contestó al mensaje con todo junto: completa cada remedio (por nombre o por número), suma los que nombró de más y saca los que dijo que no necesita. */
/** "Eso no es un remedio, es la dirección": se saca de la lista de verdad (1.9.447). Caso real: el paciente lo aclaró dos veces, la IA de la charla
 *  le contestó "ya lo saqué de la lista" y abajo volvió a salir la misma lista con "1. Calle Falsa 123", cuatro veces. Se saca el que nombra; si no nombra
 *  ninguno, el que coincide con un dato del chat o el único que hay. Si la lista queda vacía, vuelve a juntar remedios. true si lo atendió. */
const RC_NO_REMEDIO_RE = /\bno (es|son|era|eran) (un |una |unos |ning[uú]n )?(remedios?|medicamentos?|medicaci[oó]n|pastillas?)\b(?!\s+(nuev|que\b|de\b|del\b|para\b|recetad|indicad|car[oa]s?\b|com[uú]n))|\b(es|era) (la|mi|una|el|su) (direcci[oó]n|domicilio|calle)\b/i;
/** ¿El mensaje nombra remedios o dosis? Para volver a leerlo cuando el lector de respuestas lo tomó como otro tema. */
const RC_NOMBRA_RE = /\b(remedios?|medicamentos?) (son|que necesito)\b|\bcomprimidos?\b|\bpastillas?\b|\bc[aá]psulas?\b|\bgotas\b|\d\s*mg\b|\bpor d[ií]a\b|\bdiari[oa]s?\b/i;
/** Red para lo que el paciente nombró y no quedó en la lista (1.9.453). Caso real: contestó "Alpertan D 160/12.5 1 cada 24 hs / Paliax valsartan 160
 *  1 cada 24 hs / Sommit 10 1 cada 24 hs" y el resumen salió sin el Paliax. Cada entrada que se arregló antes cubría un camino (juntar, fotos, "otra
 *  cosa"); esta mira el resultado: si una línea empieza con un nombre que no se parece a ningún remedio de la lista, se lee el mensaje como lista
 *  (rol receta_lista, una llamada solo cuando hace falta) y se agregan los que no estaban. Registro receta_agregado_codigo. */
const RC_NO_NOMBRE = /^(uno|una|un|dos|tres|cada|por|para|dia|dias|de|del|la|el|los|las|y|con|sin|me|mi|lo|le|es|son|tomo|toma|tambien|todos|todas|ambos|medio|media|comprimidos?|pastillas?|capsulas?|gotas|caja|cajas|mg|mcg|ml|hs|horas?|noche|manana|tarde|indico|indicado|doctora|dra|dr|medico|cardiologo|cabecera|si|no|ok|gracias|hola|listo|nada|ninguno|antes|despues|ahora|solo|el|al|que)$/;
/** A19 (1.9.480): ¿lo nombrado es uno de la lista (incluidas las cajas de las fotos), mal escrito? Búsqueda tolerante (medFon_ y medDist_) sobre la marca y
 *  la droga genérica de los dos: misma primera letra y, como mucho, 2 errores (con 3, "Clonazepam" y "Clobazam" o drogas de la misma familia se cruzan).
 *  No junta otra dosis ni una combinación con una droga sola. Devuelve el de la lista, o null. */
function rcEnListaTolerante_(it, lista) {
  if (typeof medFon_ !== 'function' || typeof medDist_ !== 'function') return null;
  const pals = function (x) {
    const out = [];
    [String(x.droga || '').replace(/\([^)]*\)/g, ' '), String(x.principio || ''), (String(x.droga || '').match(/\(([^)]*)\)/) || [])[1] || ''].forEach(function (t) { const w = norm_(t).split(' ')[0] || ''; if (w.length >= 5 && !/\d/.test(w)) out.push(medFon_(w)); });
    return out;
  };
  const pa = pals(it);
  if (!pa.length) return null;
  return (lista || []).filter(function (y) {
    if (!rcSePuedenJuntar_(it, y) || rcComboDistinto_(it, y) || rcComboDistinto_(y, it)) return false;
    const ga = norm_(it.principio || '').split(' ')[0], gb = norm_(y.principio || '').split(' ')[0];
    if (ga && gb && medDist_(medFon_(ga), medFon_(gb), 2) > 2) return false; // dos drogas sabidas distintas
    return pals(y).some(function (k) { return pa.some(function (f) { return f === k || (f.charAt(0) === k.charAt(0) && medDist_(f, k, Math.min(medTolerancia_(Math.min(f.length, k.length)), 2)) <= 2); }); });
  })[0] || null;
}
/** Lo nombrado que coincide con uno de la lista se une a ese (completa lo que le falta) en vez de entrar como nuevo. Devuelve los que sí son nuevos. */
function rcUnirConLista_(c, its, lista) {
  return its.filter(function (it) {
    const y = rcEnListaTolerante_(it, lista);
    if (!y) return true;
    ['mg', 'por_dia', 'cajas', 'x_caja', 'forma', 'indico', 'principio'].forEach(function (k) { if (String(it[k] || '').trim() && !String(y[k] || '').trim()) y[k] = it[k]; });
    logError_(c.wa_id, 'receta_repetido', rcNom_(it) + ' = ' + rcNom_(y), 'lo nombrado coincide con uno de la lista (búsqueda tolerante): se unió en vez de agregarlo');
    return false;
  });
}
function rcNombradoFaltante_(c, st, texto) {
  const todos = (st.cola || []).concat(st.lista || [], st.actual ? [st.actual] : []);
  const fon = typeof medFon_ === 'function' ? medFon_ : norm_;
  const conocidas = []; todos.forEach(function (it) { norm_(String(it.droga || '') + ' ' + String(it.principio || '')).split(' ').forEach(function (w) { if (w.length >= 4 && !/^\d/.test(w)) conocidas.push(fon(w)); }); });
  const cerca = function (w) { const f = fon(w); return conocidas.some(function (k) { return k === f || (typeof medDist_ === 'function' ? medDist_(f, k, 2) <= 2 : rcParecido_(f, k)) || (f.length >= 5 && k.indexOf(f) === 0); }); };
  // Solo las líneas con forma de remedio (un número o una dosis): un audio contado ("Tengo bajada la receta del losartán y la aspirineta...") empieza con
  // "Tengo" y releía todo como lista (caso real, 10/12: entraron 7 remedios que ya tenía recetados o compraba por su cuenta)
  const nombres = String(texto || '').split(/\n+/).filter(function (l) { return /\d|\bcomprimid|\bpastill|\bc[aá]psul|\bgotas\b|\bpor d[ií]a\b|\bdiari/i.test(l); }).map(function (l) { return norm_(l).split(' ')[0] || ''; }).filter(function (w) { return w.length >= 4 && !/\d/.test(w) && !RC_NO_NOMBRE.test(w); });
  if (!nombres.some(function (w) { return !cerca(w); })) return false;
  const dN = datos_(c), its = ((rcIA_(c, 'item', texto, null) || {}).items || []).map(function (x) { return rcConGenerico_(rcLimpio_(x), x.generico, texto); }).filter(function (it) {
    return it.droga && !/^recetas?$|^remedios?$|^medicamentos?$/i.test(it.droga) && !rcYaNoToma_(it, texto) && !rcEsDatoDelChat_(it, dN) && !todos.some(function (y) { return rcMismo_(it, y) || fon(norm_(it.droga).split(' ')[0]) === fon(norm_(y.droga).split(' ')[0]) || rcNombreParecido_(it, y); });
  });
  const nuevosF = rcUnirConLista_(c, its, todos);
  if (!nuevosF.length) return false;
  its.length = 0; Array.prototype.push.apply(its, nuevosF);
  st.cola = (st.cola || []).concat(its);
  logError_(c.wa_id, 'receta_agregado_codigo', its.map(rcNom_).join(', '), 'nombró un remedio que no quedó en la lista al leer la respuesta: se agrega');
  return true;
}
/** La charla contestó algo que no era para la lista y hay que volver a la pregunta pendiente. La primera vez va el bloque entero, como siempre. Si
 *  pasa otra vez seguida, va un recordatorio de una línea (1.9.449): en un caso real el bloque con la lista salió 4 veces seguidas, igual. */
function rcTrasOtraCosa_(ctx, respuesta) {
  const c = ctx.c, st = rcEstado_(c);
  st.otraN = (Number(st.otraN) || 0) + 1;
  // No colabora con el bloque (1.9.452, Nico): a la segunda vez seguida que contesta otra cosa, se pasa a una pregunta por mensaje, con botones
  // (st.uno, el camino de a un dato de rcSeguir_). A la tercera no se insiste: lo que falta queda como "no contestó" y la receta va a Natalia
  // como incompleta, con etiqueta, para que ella lo complete con el paciente. Antes (hasta la 1.9.450) se repetía el bloque sin fin: en un caso
  // real preguntó 3 veces seguidas forma, tomas por día y quién lo indicó del mismo remedio, y el equipo terminó cargando la receta.
  if (st.otraN >= 3 && st.uno) { rcIncompleta_(ctx, st, respuesta); return; }
  if (st.otraN === 2 && st.paso === 'corto' && (st.cola || []).some(function (it) { return rcFaltasCorto_(it).length; })) {
    st.uno = true;
    logError_(c.wa_id, 'receta_uno_a_uno', '', 'contestó otra cosa dos veces seguidas: pasa a una pregunta por mensaje');
    rcSeguir_(ctx, st, respuesta, true, 'contestó otra cosa dos veces: de a una pregunta');
    return;
  }
  if (st.otraN >= 2 && st.paso === 'corto' && st.preguntaSig) {
    rcGuardar_(c, st);
    logError_(c.wa_id, 'receta_recordatorio', 'vez ' + st.otraN, 'contestó otra cosa de nuevo: va el recordatorio corto, no el bloque');
    botText_(ctx, [respuesta, txt_('receta_pendiente_corta')].filter(String).join('\n\n'));
    return;
  }
  rcSeguir_(ctx, st, respuesta, true, 'preguntó otra cosa');
}
/** Tercera vez sin contestar (1.9.452): lo que falta queda "no sabe" con la marca noCont (en el mail dice "no contestó", no "no sabe"), la receta va a
 *  Natalia con la etiqueta "Receta incompleta" y al paciente se le dice que Natalia le escribe para completarla. Sin más preguntas. */
function rcIncompleta_(ctx, st, respuesta, frustra) {
  const c = ctx.c, its = (st.actual ? [st.actual] : []).concat(st.cola || []);
  its.forEach(function (it) {
    rcFaltasCorto_(it).forEach(function (k) { it[k] = 'no sabe'; });
    rcFaltasCorto_(it).forEach(function (k) { it[k] = 'no sabe'; }); // lo que recién ahora haría falta (las cajas, si no sabe cuántas toma)
    const nc = ['forma', 'mg', 'x_caja', 'por_dia', 'cajas', 'indico'].filter(function (k) { return it[k] === 'no sabe'; }); if (nc.length && !frustra) it.noCont = nc; // se le preguntó y no contestó
    const iD = (st.lista || []).findIndex(function (y) { return rcMismo_(it, y); }); if (iD >= 0) st.lista[iD] = it; else st.lista.push(it);
  });
  st.actual = null; st.cola = []; st.uno = false;
  if (frustra) {
    st.frustrada = true;
    logError_(c.wa_id, 'frustracion_derivada', 'receta', short_(frustra, 200));
    try { etiquetaBot_(c.wa_id, 'Revisar: paciente confundida'); } catch (e) { console.error('etiqueta frustrada: ' + e); }
  } else {
    st.incompleta = true;
    logError_(c.wa_id, 'receta_incompleta', its.map(rcNom_).join(', '), 'contestó otra cosa tres veces seguidas: pasa a Natalia sin esos datos');
    try { etiquetaBot_(c.wa_id, 'Receta incompleta'); } catch (e) { console.error('etiqueta receta incompleta: ' + e); }
  }
  if (frustra) ctx._encadeno = true; // no sigue con otro pedido de la cola: lo retoma el equipo
  rcEnviar_(ctx, st, respuesta);
  if (frustra) c.estado = 'humano'; // el bot no sigue: ya se le dijo que Natalia le escribe
}
/** Confundida o molesta en medio de la receta: va a Natalia con lo que haya y el chat pasa a una persona. Sin remedios anotados todavía, se deriva sin solicitud. */
function rcFrustrada_(ctx, st, texto) {
  const c = ctx.c, maq = MAQUINA_RE.test(String(texto || '')) ? txt_('soy_asistente') : '';
  st.notas = (st.notas || []).concat(texto ? [short_(texto, 200)] : []).slice(-5);
  if ((st.lista || []).length || (st.cola || []).length || st.actual) { rcIncompleta_(ctx, st, maq, texto || 'la charla se trabó'); return; }
  logError_(c.wa_id, 'frustracion_derivada', 'receta', short_(texto, 200));
  try { etiquetaBot_(c.wa_id, 'Revisar: paciente confundida'); } catch (e) {}
  derivar_(ctx, 'paciente confundida en la receta: "' + short_(texto, 150) + '"', [maq, txt_('receta_frustrada')].filter(String).join(' '), 'Natalia');
}
/** La charla de la receta se trabó: la lista ya salió 3 veces y van 2 cambios que no se pudieron hacer. */
function rcTrabada_(st) { return (Number(st.resN) || 0) >= 3 && (Number(st.noPudoN) || 0) >= 2; }
function rcSacarNoRemedio_(ctx, st, texto) {
  if (!RC_NO_REMEDIO_RE.test(String(texto || ''))) return false;
  const c = ctx.c, cola = st.cola || [], tn = norm_(texto), d = datos_(c);
  const nombrado = cola.filter(function (y) { return norm_(y.droga).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4; }).some(function (w) { return tn.indexOf(w) >= 0; }); });
  const fuera = nombrado.length ? nombrado : cola.filter(function (y) { return rcEsDatoDelChat_(y, d); }).length ? cola.filter(function (y) { return rcEsDatoDelChat_(y, d); }) : (cola.length === 1 ? cola.slice() : []);
  if (!fuera.length) return false; // no se sabe cuál: lo contesta la IA
  st.cola = cola.filter(function (y) { return fuera.indexOf(y) < 0; }); st.otraN = 0;
  (st.adjs || []).forEach(function (a) { a.items = (a.items || []).filter(function (x) { return !fuera.some(function (y) { return rcMismo_(x, y); }); }); });
  logError_(c.wa_id, 'receta_no_remedio', fuera.map(rcNom_).join(', '), 'el paciente avisó que no es un remedio: se saca de la lista');
  if (st.cola.length) { rcSeguir_(ctx, st, txt_('receta_no_remedio'), true, 'se sacó lo que no era un remedio'); return true; }
  // La lista quedó vacía: vuelve a juntar, como al principio (lo que mande ahora, escrito o en fotos, entra por ahí)
  st.paso = 'juntar'; st.modo = 'junto'; st.adjs = []; st.nuevas = []; delete st.preguntaSig; delete st.preguntaAnt; delete st.cortoN;
  rcGuardar_(c, st);
  botButtons_(ctx, txt_('receta_no_remedio') + ' ' + txt_('receta_no_remedio_sigue'), [{ id: 'rc_listo', title: 'Listo, es todo' }]);
  return true;
}
/** ¿El número de v está escrito suelto en el texto? No vale pegado a letras ("D3", "B12") ni como parte de otro número ("10" de "10.000", "3" de "1,3"). */
function rcNumSuelto_(v, texto) {
  const m = String(v || '').match(/\d+(?:[.,]\d+)*/);
  if (!m) return true; // sin número ("una caja"): no hay qué mirar
  const n = rcNumNorm_(m[0]);
  const nums = String(texto || '').match(/(^|[^a-zA-Z0-9.,])(\d+(?:[.,]\d+)*)(?![a-zA-Z]*\d)/g) || [];
  return nums.some(function (x) { const y = x.replace(/^[^0-9]+/, ''); return rcNumNorm_(y) === n || rcNumNorm_(y.replace(/[.,]$/, '')) === n; }) || /\b(una?|dos|tres|cuatro|cinco|seis|media)\b/i.test(texto) && Number(n) <= 6;
}
/** La parte del mensaje que habla de este remedio: desde la línea que lo nombra hasta la que nombra a otro de la lista. Si no lo nombra, todo el mensaje.
 *  "Ezetimibe 10mg / medico anterior / vitamina D3 / 10.000 unidades": el 10 suelto es del Ezetimibe, no de la vitamina. */
/** 1.9.496: "D.b.I." es DBI: las siglas con puntos se juntan antes de comparar (con los puntos, norm_ las partía en letras sueltas). */
function rcSigla_(s) { return String(s || '').replace(/\b(?:[A-Za-z]\.\s?){2,}[A-Za-z]?\.?/g, function (m) { return m.replace(/[.\s]/g, '') + ' '; }); }
function rcTramoDe_(texto, it, cola) {
  const lin = rcSigla_(texto).split(/\n+|(?<=[.;])\s+/);
  // 1.9.496: una marca corta (DBI, AAS) también nombra al remedio, como palabra entera. Antes solo contaban las palabras de 4 letras o más: "D.b.I. 2 por dia"
  // no se reconocía como la línea del DBI y su "2 por día" se perdía (caso real, 15/12).
  const nombra = function (l, x) { const ws = norm_(rcSigla_(String(x.droga || '').replace(/\([^)]*\)/g, ' '))).split(' ').filter(String), w = ws.filter(function (p) { return p.length >= 4 && !/^\d/.test(p); }); const n = norm_(l), nb = ' ' + n + ' '; return w.some(function (p) { return n.indexOf(p) >= 0; }) || (ws[0] && ws[0].length >= 2 && ws[0].length < 4 && !/^\d/.test(ws[0]) && nb.indexOf(' ' + ws[0] + ' ') >= 0); };
  const i = lin.findIndex(function (l) { return nombra(l, it); });
  if (i < 0) return String(texto || '');
  const out = [lin[i]];
  for (let j = i + 1; j < lin.length; j++) { if ((cola || []).some(function (y) { return y !== it && nombra(lin[j], y); })) break; out.push(lin[j]); }
  return out.join('\n');
}
/** 1.9.514: "1 Urólogo, 2 la médica clínica, 3 cardiólogo": quién lo indicó por número de la lista. Devuelve { 1: 'Urólogo', 2: 'la médica clínica', … }
 *  o null si la respuesta no trae números de la lista seguidos de un médico. Los números de dosis ("2 por día", "50 mg") no cuentan. */
const RC_IND_MED_RE = /\b(dra|doctora|dr|doctor|angel|adriana|m[eé]dic[oa]s?|cl[ií]nic[oa]|cabecera|cardi[oó]log[oa]|ur[oó]log[oa]|neur[oó]log[oa]|psiqui[aá]tra|reumat[oó]log[oa]|traumat[oó]log[oa]|gastroenter[oó]log[oa]|endocrin[oó]log[oa]|oftalm[oó]log[oa]|dermat[oó]log[oa]|ginec[oó]log[oa]|diabet[oó]log[oa]|onc[oó]log[oa]|nefr[oó]log[oa]|neum[oó]log[oa]|hemat[oó]log[oa]|especialista|ciruj[aá]n[oa]?)\b/i;
function rcIndicoNumerado_(texto, n) {
  const t = String(texto || ''), grupos = [];
  const re = /(^|[\s,;:\n(])(?:el |la |del |los )?(\d{1,2})((?:\s*(?:y|e|,)\s*(?:el |la )?\d{1,2}(?!\d))*)(?!\d)/gi;
  let m;
  while ((m = re.exec(t))) {
    const fin = m.index + m[0].length, sig = t.slice(fin, fin + 14);
    if (/^\s*([.,]\d|mg|ml|ui|u\b|mcg|gr?\b|por\b|al\b|a la|comp|pastill|c[aá]psul|caja|cada|veces|vez|gota|x\b|unid|de \d|\/|hs?\b|horas|d[ií]as?|sobre|ampoll|frasco|puff|semana|mes)/i.test(sig)) continue;
    const nums = [Number(m[2])].concat((m[3].match(/\d{1,2}/g) || []).map(Number));
    if (nums.some(function (x) { return x < 1 || x > n; })) continue;
    grupos.push({ nums: nums, ini: fin, desde: m.index });
  }
  if (!grupos.length) return null;
  const mapa = {}; let alguno = false;
  grupos.forEach(function (g, i) {
    const seg = t.slice(g.ini, i + 1 < grupos.length ? grupos[i + 1].desde : t.length);
    const mm = seg.match(RC_IND_MED_RE);
    if (!mm) return;
    const art = seg.slice(0, mm.index).match(/(?:\b(?:de |del |por )?(?:la |el |mi |su |un |una )?)$/i);
    let frase = seg.slice(mm.index - (art ? art[0].length : 0)).split(/[,;.\n]/)[0].replace(/^(de |del |por )/i, '').trim();
    if (!frase) frase = mm[0];
    g.nums.forEach(function (x) { mapa[x] = frase.slice(0, 60); }); alguno = true;
  });
  return alguno ? mapa : null;
}
function rcAplicarCorto_(st, r, texto) {
  const tn = norm_(texto), tnum = String(texto || '').replace(/,/g, '.'), formaDicha = RC_FORMA_RE.test(String(texto || ''));
  const cola = st.cola || [], items = (r.items || []).filter(Boolean), porIndice = items.length === cola.length;
  const colaIni = cola.slice(), indAntes = cola.map(function (y) { return y.indico; }); // 1.9.514: para revisar lo que la IA puso en "quién lo indicó"
  rcFrecuencia_(cola, texto);
  rcNotaPaciente_(st, texto);
  const demandaAlFinal = function () { rcDemandaTexto_(st.cola || cola, texto); };
  const usados = [];
  items.forEach(function (x0, i) {
    const x = rcLimpio_(x0);
    if (!x.droga) return;
    let it = cola.filter(function (y) { return usados.indexOf(y) < 0 && (rcMismo_(x, y) || norm_(rcSigla_(x.droga)).split(' ')[0] === norm_(rcSigla_(y.droga)).split(' ')[0]); })[0];
    if (!it && porIndice && cola[i] && usados.indexOf(cola[i]) < 0) it = cola[i]; // la IA le cambió el nombre: mismo lugar en la lista
    if (!it) { // la marca mal transcripta de un audio ("Lafax" por Elafax): es ese, si hay uno solo parecido (1.9.474)
      const par = cola.filter(function (y) { return usados.indexOf(y) < 0 && rcNombreParecido_(x, y); });
      if (par.length === 1) { it = par[0]; st._parecidos = (st._parecidos || []).concat([norm_(x.droga) + ' = ' + rcNom_(it)]); }
    }
    if (!it) { if (!formaDicha) x.forma = ''; cola.push(x); usados.push(x); return; } // nombró uno más
    usados.push(it);
    ['por_dia', 'cajas', 'mg', 'x_caja', 'forma'].forEach(function (k) {
      const v = String(x[k] || '').trim(), tenia = String(it[k] || '').trim();
      if (!v || v === tenia) return;
      // El número tiene que estar suelto en el mensaje (1.9.475). Caso real (14/12): contestó en varias líneas "vitamina D3 / 10.000 unidades / diarias"
      // y quedó "10 mg gotas 3": el 3 de "D3" como unidades por caja y el 10 de "10.000" como los mg
      if ((k === 'cajas' || k === 'x_caja' || k === 'mg') && !rcNumSuelto_(v, rcTramoDe_(texto, it, cola))) return;
      if (k === 'cajas' && it.frecuencia) return; // "cada 6 meses": ya quedó 1 por receta
      if (tenia && tenia !== 'no sabe') { // lo que ya venía de la foto o de la vez anterior se cambia solo si lo dijo
        if (k === 'forma') return;
        const num = (v.match(/\d+(?:[.,]\d+)?/) || [''])[0].replace(',', '.');
        if ((k === 'mg' || k === 'x_caja') && (!num || tnum.indexOf(num) < 0)) return;
      } else if (k === 'forma' && !formaDicha) return; // la forma, solo si la dijo
      it[k] = v;
      if (k === 'por_dia' && it.cajas_auto) { delete it.cajas; delete it.cajas_auto; }
      if (k === 'cajas') delete it.cajas_auto;
      if ((k === 'por_dia' || k === 'mg') && it.nuevo === false) it.nuevo = null; // otra dosis que la vez anterior: se vuelve a ver si cambió
    });
    const ind = String(x0.indico || '').trim();
    if (ind) it.indico = rcValor_('indico', ind, it) || ind.slice(0, 60);
  });
  // 1.9.514: con una respuesta por número ("1 Urólogo, 2 la médica clínica, 3 cardiólogo"), quién lo indicó sale de la respuesta y no de la IA: a cada
  // número, el médico que lo sigue; a los remedios que no nombró (ni por número ni por nombre) no se les pone ninguno, salvo que diga "todos" o "los
  // demás". Caso real (16/12): 10 remedios, la IA le puso casi todos al cardiólogo y ninguno a la médica clínica. Lo que queda vacío se vuelve a preguntar.
  try {
    const mapa = rcIndicoNumerado_(texto, colaIni.length);
    if (mapa && !/\b(todos|todas|los dem[aá]s|las dem[aá]s|el resto|cada uno|los otros|las otras)\b/i.test(String(texto || ''))) {
      const cambios = [];
      colaIni.forEach(function (it, i) {
        const p = i + 1, antes = indAntes[i];
        if (mapa[p]) { const v = rcValor_('indico', mapa[p], it) || mapa[p]; if (v !== it.indico) cambios.push(rcNom_(it) + ': ' + (it.indico || '-') + ' > ' + v); it.indico = v; return; }
        if (it.indico === antes) return;
        const tramo = rcTramoDe_(texto, it, colaIni);
        if (tramo !== String(texto || '') && RC_IND_MED_RE.test(tramo)) return; // lo nombró por su nombre, con el médico
        cambios.push(rcNom_(it) + ': ' + (it.indico || '-') + ' > (no lo dijo)');
        if (antes === undefined || antes === '') delete it.indico; else it.indico = antes;
      });
      if (cambios.length) st._indNum = cambios.join('; ').slice(0, 300);
    }
  } catch (e) { console.error('indicó numerado: ' + e); }
  // Los que la IA no devolvió quedan, salvo que haya dicho que no los necesita ("el clonazepam ya no lo tomo")
  // "Calcimax y Letrozol han sido eliminados", "me lo suspendieron", "lo dejé": también cuenta (antes solo "saqué", "ya no"... y se los volvía a preguntar)
  const saca = /\b(sac[aáe]|no (lo |la |los |las )?(necesito|tomo|uso|quiero)|ya no|dej[eéoó]|no va|borr|elimin|suspend|discontinu|cort[eéoó]|retir[eéoó]|no (lo |la |los |las )?tomo m[aá]s)/i.test(String(texto || ''));
  st.cola = cola.filter(function (y) {
    if (usados.indexOf(y) >= 0) return true;
    const w = norm_(y.droga).split(/[^a-z0-9]+/).filter(function (p) { return p.length >= 4; });
    const fuera = saca && w.some(function (p) { return tn.indexOf(p) >= 0; });
    if (fuera) st.suspendidos = (st.suspendidos || []).concat([rcNom_(y)]); // en el mail a Natalia: "dejó ..."
    return !fuera;
  });
  demandaAlFinal(); // después de lo que anotó la IA: solo si el de venta libre quedó sin dosis
  const dias = String(r.dias || '').trim();
  if (dias && (st.dias === '' || st.dias == null)) {
    const nd = rcDias_(dias);
    if (nd !== '') { st.dias = String(nd); st.diasTxt = dias.slice(0, 120); }
    else if (rcNoSabe_(dias)) { st.dias = 'no sabe'; st.diasTxt = dias.slice(0, 120); }
  }
}
/** Las fotos de las indicaciones de otros médicos que faltan, todas en un mensaje (la Dra. las necesita para aprobar esos remedios). true si las pidió. */
function rcPedirInd_(ctx, st, pre) {
  const falta = rcFaltaInd_(st);
  if (!falta.length) return false;
  st.paso = 'ind'; rcGuardar_(ctx.c, st);
  const ESP = /log[oa]|psiqui|neur|reumat|traumat|gastro|endocrin|oftalm|dermat|ginec|onc[oó]l|nefr|neum|hemat|ciruj|cl[ií]nic|diabet/i;
  const quien = function (it) { const i = String(it.indico || ''); return i === 'médico de cabecera anterior' ? 'su médico de cabecera anterior' : i === 'otro médico' ? 'el otro médico' : /^dra\b/i.test(i) ? 'la ' + i : /^dr\b/i.test(i) ? 'el ' + i : ESP.test(i) ? 'su ' + i.charAt(0).toLowerCase() + i.slice(1) : 'su médico (' + i + ')'; };
  // Se pide, no se exige. Los psicofármacos llevan la recomendación de sacar turno con su psiquiatra.
  const psi = falta.filter(function (it) { return RC_PSICO.test(String(it.droga || '')); });
  const otros = falta.filter(function (it) { return psi.indexOf(it) < 0; });
  const nombres = function (arr) { const n = arr.map(rcNom_); return n.length > 1 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n[0]; };
  const partes = [];
  if (otros.length === 1) partes.push('Si tiene la indicación o la receta de ' + rcNom_(otros[0]) + ' que le dio ' + quien(otros[0]) + ', mándeme una foto así la Dra. la tiene a mano. Si no la tiene, no hay problema.');
  else if (otros.length) partes.push('Si tiene la indicación o la receta de estos remedios, mándeme una foto así la Dra. la tiene a mano: ' + otros.map(function (it) { return rcNom_(it) + ' (' + quien(it) + ')'; }).join(', ') + '. Si no la tiene, no hay problema.');
  if (psi.length) {
    const uno = psi.length === 1, lo = uno ? 'lo' : 'los';
    partes.push(nombres(psi) + (uno ? ' es un psicofármaco' : ' son psicofármacos') + ': para recetar' + lo + ', la Dra. necesita la indicación del médico que se ' + lo + ' dio. Si la tiene, mándeme una foto. Si no, se ' + lo + ' paso igual a la Dra. para que ' + lo + ' evalúe. Para mayor seguridad le recomiendo sacar turno con su psiquiatra para que se ' + lo + ' indique y se ' + lo + ' recete.');
  }
  botButtons_(ctx, (pre || '') + partes.join('\n\n') + (falta.length > 1 ? '\n\nSi están en la misma hoja, alcanza con una foto.' : ''), [{ id: 'rc_sinind', title: 'No la tengo' }]);
  return true;
}
/** Una foto en la versión corta, fuera de "juntar": se lee, se anota a qué remedio corresponde y se contesta una sola vez, cuando deja de mandar. */
function rcFotoCorta_(ctx, st, foto, nomFoto) {
  const c = ctx.c;
  const a = st.fotoAck = st.fotoAck || { vistos: [], nuevos: [], ind: [], ilegibles: 0 };
  st.fotos = (st.fotos || []).concat([foto]).slice(-20);
  if (st.paso === 'repetir') { // mandó las fotos en vez de tocar "Sí, la misma": sigue con la lista anterior, y el resumen se muestra igual para que la confirme
    st.modo = 'repetir'; st.sinConfirmar = true; st.paso = 'fotos';
    st.lista = (st.ant || []).map(function (it) { const x = JSON.parse(JSON.stringify(it)); delete x.foto; delete x.foto_ind; delete x.indico; x.origen = 'anterior'; x.nuevo = false; return x; });
  }
  let its = [], leido = { tipo: '', items: [] };
  try { leido = rcLeer_(c.wa_id, foto) || leido; its = (leido.items || []).filter(function (x) { return !x.suspender; }); } catch (e) {}
  // Con la indicación pedida, la foto de una CAJA no es la indicación (1.9.474): caso real (14/12), mandó las cajas de Lipifen y de Elafax y
  // Elifer, el bot dijo "Recibí la indicación de Lipifen, Tranquinal, ELAFAX LP y ELIFER" y no la volvió a pedir. Va por el camino de las cajas.
  if (st.paso === 'ind' && !/^caja$/i.test(String(leido.tipo || ''))) { // la indicación de otro médico: se adjunta para la Dra. (sus remedios no se piden)
    const falta = rcFaltaInd_(st);
    const mismo = function (x, it) { return rcMismo_(x, it) || norm_(x.droga).split(' ')[0] === norm_(it.droga).split(' ')[0]; };
    const toca = falta.filter(function (it) { return its.some(function (x) { return mismo(x, it); }); });
    const marca = toca.length ? toca : falta.slice(0, 1);
    marca.forEach(function (it) { it.foto_ind = 'si'; a.ind.push(rcNom_(it)); });
    if (leido.tipo === 'receta') its.forEach(function (x) { // una receta: trae la presentación, vale como la foto de la caja
      const yy = (st.lista || []).filter(function (z) { return mismo(x, z); })[0];
      if (!yy) return;
      ['mg', 'forma', 'x_caja'].forEach(function (k) { if ((!yy[k] || yy[k] === 'no sabe') && x[k]) yy[k] = x[k]; });
      if (yy.x_caja || yy.forma) yy.foto = 'si';
      yy.foto_ind = 'si';
    });
    nomFoto('Indicación ' + marca.map(rcNom_).join(', '));
  } else if (!its.length) {
    const sin = st.paso === 'fotos' ? rcFaltaFoto_(st) : [];
    if (sin.length === 1) { sin[0].foto = 'si'; a.vistos.push(rcNom_(sin[0])); nomFoto('Caja ' + rcNom_(sin[0])); } // faltaba una sola: es esa (la ve Natalia)
    else { a.ilegibles++; nomFoto('Foto'); }
  } else {
    nomFoto('Caja ' + its.map(rcNom_).join(', '));
    its.forEach(function (x) {
      x.foto = 'si';
      const todos = (st.lista || []).concat(st.cola || [], st.actual ? [st.actual] : []);
      const yy = todos.filter(function (z) { return rcMismo_(x, z); })[0] || todos.filter(function (z) { return rcParecidoMg_(x, z); })[0];
      if (yy) {
        yy.foto = 'si';
        ['mg', 'forma', 'x_caja'].forEach(function (k) { if (!yy[k] || yy[k] === 'no sabe') yy[k] = x[k]; });
        rcDrogaDeFoto_(yy, x); // queda con marca y droga, y la droga de la caja le gana a la que dedujo la IA
        a.vistos.push(rcNom_(yy));
      } else { st.cola = (st.cola || []).concat([x]); a.nuevos.push(rcNom_(x)); }
    });
  }
  rcGuardar_(c, st);
  if (ctx.pendientes && ctx.mid) ctx.pendientes.push({ wa: String(c.wa_id), mid: ctx.mid, rcFotos: true }); // cada foto nueva reinicia la espera
  else rcFotosListas_(ctx, st);
}
/** Terminó una tanda de fotos (o llegó una sola, sin espera): una respuesta con lo recibido y lo que sigue. false si no había nada que contestar. */
function rcFotosListas_(ctx, st) {
  if (st.paso === 'juntar') return rcAvisarFotos_(ctx, st);
  const a = st.fotoAck;
  if (!a) return false;
  delete st.fotoAck;
  const uniq = function (xs) { return (xs || []).filter(function (x, i, v) { return v.indexOf(x) === i; }); };
  const y = function (xs) { return xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]; };
  const ind = uniq(a.ind), vis = uniq(a.vistos), nue = uniq(a.nuevos), p = [];
  if (ind.length) p.push('Recibí la indicación de ' + y(ind) + '.');
  if (vis.length) p.push((vis.length === 1 ? 'Recibí la foto de ' : 'Recibí las fotos de ') + y(vis) + '.');
  if (nue.length) p.push('En la foto veo ' + y(nue) + (nue.length > 1 ? ', que no estaban en la lista: los agrego.' : ', que no estaba en la lista: lo agrego.'));
  if (a.ilegibles) p.push(a.ilegibles === 1 ? 'Una foto no la pude leer bien.' : a.ilegibles + ' fotos no las pude leer bien.');
  const pre = p.join(' '), pp = pre ? pre + '\n\n' : '';
  // Una foto de algo que ya estaba en la lista y no cambia lo que se le preguntó (por ejemplo, llegó junto con "Listo"): aviso corto, sin repetir la pregunta larga
  if (st.paso === 'corto' && (st.cola || []).length && !ind.length && !nue.length && !a.ilegibles && st.preguntaSig && rcPreguntaSig_(st) === st.preguntaSig) {
    rcGuardar_(ctx.c, st);
    botText_(ctx, (pre || 'Recibí la foto.') + ' Lo demás sigue igual: cuando pueda, contésteme lo que le pregunté arriba.');
    return true;
  }
  // Con el bloque de preguntas ya mandado no se reenvía entero: lo que se agregó lo dice el mensaje corto ("Agregué Artrodar (4). De ese, dígame...")
  const yaPreguntado = st.paso === 'corto' && !!st.preguntaSig;
  if ((st.cola || []).length) { st.paso = 'item'; rcSeguir_(ctx, st, yaPreguntado ? p.filter(function (x) { return !/^En la foto veo /.test(x); }).join(' ') : pre, yaPreguntado ? 'foto' : true, 'foto nueva'); return true; }
  if (st.paso === 'ind') { if (!rcPedirInd_(ctx, st, pp)) rcPedirFotos_(ctx, st, pp); return true; }
  if (st.paso === 'fotos') { rcPedirFotos_(ctx, st, pp, true); return true; }
  rcSeguir_(ctx, st, pre, true, 'foto nueva');
  return true;
}
/** Con los días ya dichos: el resumen para confirmar o, si repite la misma lista sin cambios (ya la vio y tocó "Sí, la misma"), se manda directo. */
function rcFinal_(ctx, st, pre) {
  const sinMed = String(st.dias) === '0' ? 'Le aviso a Natalia que ya no tiene. Mientras tanto, si le falta una pastilla de todos los días, consulte en su farmacia.' : '';
  const p = [String(pre || '').trim(), sinMed].filter(String).join('\n\n');
  if (rcCorto_() && st.modo === 'repetir' && !st.sinConfirmar && st.lista.length && st.lista.every(function (it) { return it.nuevo === false; }) && (st.lista.length <= 5 || rcAtendido_(ctx.c))) {
    if (st.lista.length > 5 && !rcAtendido_(ctx.c)) { rcResumen_(ctx, st, p); return; } // más de 5 sin atención: que elija
    rcEnviar_(ctx, st, p);
    return;
  }
  rcResumen_(ctx, st, p);
}

/** Arma la próxima pregunta según el estado y la manda. */
/** El mismo remedio dos veces en la lista con otra grafía ("Terbenol Duo" y "Terbenol Dúo", 1.9.451): se unen antes de preguntar, para que no se
 *  pregunte ni salga dos veces en el mail. Solo si el nombre es igual sin acentos ni mayúsculas (y suena igual: b/v, s/z) y los mg no se contradicen;
 *  lo parecido de verdad (marca y droga, mal escrito) lo resuelven rcUnirMismaDroga_ y la revisión de repetidos. Queda el primero, completado con el otro. */
/** "El 3 y el 5 se repiten" (1.9.458): queda uno solo, el más completo, con los datos que le falten tomados del otro. Sin IA: antes lo leía la IA de la
 *  lista, que cambió el 5 en vez de sacarlo y la paciente tuvo que pedirlo dos veces más (caso real, 10 de diciembre). Solo con dos números de la lista. */
/** seguir (1.9.470): cómo sigue después de juntar los dos. Sin seguir, la lista final (rcResumen_); en los pasos de antes (indicación, fotos, análisis,
 *  días), la misma pregunta de ese paso, con "Listo, dejé uno solo." adelante. */
function rcRepetidosDijo_(ctx, st, texto, seguir, campo) { // campo: la lista que numeró el último mensaje ('lista', o 'cola' en el bloque de preguntas)
  const K = campo || 'lista', tn = norm_(texto), L = st[K] || [];
  if (!/(repit|repet|duplicad|dos veces|(es|son) (el |lo )?mismo|son iguales|mismo remedio)/.test(tn)) return false;
  if (/\d+\s*(mg|mcg|ml|cajas?|por dia|al dia|comprimidos?|pastillas?)\b/.test(tn)) return false; // trae otros cambios: lo lee la IA
  const ns = (tn.match(/\b\d{1,2}\b/g) || []).map(Number).filter(function (n, i, a) { return a.indexOf(n) === i; });
  if (ns.length !== 2) return false;
  // Un número que no está en la lista ("el 3 y el 5" con 4 remedios): lo dice el código, con la lista numerada (1.9.469). Antes lo contestaba la charla
  // con "no me quedó registrado" y la paciente no sabía qué había anotado. Un solo mensaje, sin IA; la lista no cambia.
  const fuera = ns.filter(function (n) { return n < 1 || n > L.length; });
  if (fuera.length) {
    if (!L.length) return false;
    logError_(ctx.c.wa_id, 'receta_repetido', 'fuera de la lista: ' + fuera.join(', '), 'dijo que se repiten ' + ns.join(' y ') + ' y la lista tiene ' + L.length + ': se le mostró la lista');
    rcGuardar_(ctx.c, st);
    botText_(ctx, 'En la lista tengo ' + (L.length === 1 ? 'un solo remedio' : L.length + ' remedios') + ', no hay un ' + fuera[0] + ':\n' + L.map(function (it, i) { return (i + 1) + '. ' + rcTexto_(it); }).join('\n') + '\n\nDígame con los números cuáles se repiten.');
    return true;
  }
  const a = L[ns[0] - 1], b = L[ns[1] - 1], CAMPOS = ['mg', 'forma', 'x_caja', 'por_dia', 'cajas', 'unidad', 'presentacion', 'indico'];
  const lleno = function (x) { return CAMPOS.filter(function (k) { return x[k] != null && x[k] !== '' && x[k] !== 'no sabe'; }).length + (x.foto === 'si' ? 1 : 0); };
  const queda = lleno(b) > lleno(a) ? b : a, sale = queda === a ? b : a;
  CAMPOS.forEach(function (k) { if ((queda[k] == null || queda[k] === '' || queda[k] === 'no sabe') && sale[k] != null && sale[k] !== '') queda[k] = sale[k]; });
  if (sale.foto === 'si') queda.foto = 'si';
  if (sale.foto_ind === 'si' && queda.foto_ind !== 'si') queda.foto_ind = 'si';
  st[K] = L.filter(function (x) { return x !== sale; });
  delete st.dudaN;
  logError_(ctx.c.wa_id, 'receta_repetido', rcNom_(sale) + ' = ' + rcNom_(queda), 'el paciente dijo que se repiten: quedó uno solo');
  if (seguir) seguir('Listo, dejé uno solo.\n\n'); else rcResumen_(ctx, st, 'Listo, dejé uno solo.');
  return true;
}
function rcSinRepetidos_(arr) {
  const out = [], nom = function (x) { return typeof medFon_ === 'function' ? medFon_(String(x.droga || '').replace(/\([^)]*\)/g, ' ')).replace(/\s+/g, '') : norm_(x.droga); };
  const mg = rcMgN_;
  (arr || []).forEach(function (x) {
    const y = out.filter(function (o) { return nom(o) && nom(o) === nom(x) && (!mg(o) || !mg(x) || mg(o) === mg(x)); })[0];
    if (!y) { out.push(x); return; }
    Object.keys(x).forEach(function (k) { if ((y[k] == null || y[k] === '' || y[k] === 'no sabe') && x[k] != null && x[k] !== '') y[k] = x[k]; });
    if (x.foto === 'si') y.foto = 'si';
  });
  return out;
}
function rcSeguir_(ctx, st, prefijo, rep, causa) {
  const c = ctx.c;
  try { const n0 = (st.cola || []).length + (st.lista || []).length; if (Array.isArray(st.cola)) st.cola = rcSinRepetidos_(st.cola); if (Array.isArray(st.lista)) st.lista = rcSinRepetidos_(st.lista); if ((st.cola || []).length + (st.lista || []).length < n0) logError_(c.wa_id, 'receta_repetido', '', 'el mismo remedio con otra grafía: quedó uno solo'); } catch (e) { console.error('repetidos: ' + e); }
  let pre = prefijo ? prefijo + '\n\n' : '';
  // Uno que ya está en la lista (misma marca o droga, y mismos mg o sin mg) no se vuelve a preguntar: pasaba con la foto de la caja del remedio que se estaba completando
  const antes = (st.cola || []).length;
  st.cola = (st.cola || []).filter(function (x) {
    const y = st.lista.filter(function (y) { return rcMismo_(x, y); })[0] || (st.actual && rcMismo_(x, st.actual) ? st.actual : null);
    if (y && norm_(x.droga).split(' ')[0] !== norm_(y.droga).split(' ')[0]) { try { logError_(c.wa_id, 'receta_unido', rcNom_(x) + ' = ' + rcNom_(y), 'se tomó como el mismo remedio que ya estaba: revisar si se perdió uno'); } catch (e) {} } // a la vista en Errores (1.9.453)
    return !y;
  });
  if (st.cola.length < antes && !prefijo) pre = 'Ese remedio ya lo tengo anotado.\n\n';
  if (rcCorto_() && !st.uno) { rcSeguirCorto_(ctx, st, prefijo, pre, rep, causa); return; }
  if (!st.actual && st.cola.length) st.actual = st.cola.shift();
  if (st.uno) { // de a una pregunta (1.9.452): solo lo que falta para la receta, sin confirmar cada uno; al terminar sigue como la versión corta
    while (st.actual && !rcFaltasCorto_(st.actual).length) { const iU = st.lista.findIndex(function (y) { return rcMismo_(st.actual, y); }); if (iU >= 0) st.lista[iU] = st.actual; else st.lista.push(st.actual); st.actual = st.cola.length ? st.cola.shift() : null; }
    if (!st.actual) { st.uno = false; st.otraN = 0; st.cortoN = 0; if (!rcPedirInd_(ctx, st, pre)) rcPedirFotos_(ctx, st, pre); return; }
    const kU = rcFaltasCorto_(st.actual)[0], qU = rcPregunta_(st.actual, kU);
    st.paso = 'campo:' + kU; rcGuardar_(c, st);
    if (qU.b) botButtons_(ctx, pre + qU.t, qU.b); else botText_(ctx, pre + qU.t);
    return;
  }
  if (st.modo === 'junto' && !st.actual) { rcPedirFotos_(ctx, st, pre); return; } // ya se confirmaron todos: las fotos que falten, todas juntas
  if (st.actual) {
    rcCompletar_(st, st.actual); // ¿es nuevo o cambió? (con los datos ya completos; la primera vez por el bot, todos son nuevos) y las cajas por mes
    const f = rcFaltas_(st.actual).filter(function (k) { return st.modo !== 'junto' || k !== 'foto' || rcFotoSirve_(st.actual); });
    if (f.length) {
      st.paso = 'campo:' + f[0];
      const q = rcPregunta_(st.actual, f[0]);
      const nq = rcNom_(st.actual) + ': ';
      if (pre && /^Sigamos con /.test(pre) && pre.indexOf(rcNom_(st.actual)) >= 0 && q.t.indexOf(nq) === 0) q.t = q.t.slice(nq.length).replace(/^(¿?)(.)/, function (m, a, b) { return a + b.toUpperCase(); }); // "Sigamos con Losartán. ¿Son pastillas...?"
      rcGuardar_(c, st);
      if (q.b) botButtons_(ctx, pre + q.t, q.b); else botText_(ctx, pre + q.t);
      return;
    }
    st.paso = 'confirmar';
    rcGuardar_(c, st);
    const nro = st.modo === 'junto' && (st.total || 0) > 1 ? 'Remedio ' + Math.min(st.lista.length + 1, st.total) + ' de ' + st.total + ':\n' : ''; // se confirma de a uno, sabiendo cuántos son
    const quien = st.modo === 'junto' && st.actual.indico ? ', indicado por ' + (st.actual.indico === 'Dra. Angel' ? 'la Dra. Angel' : st.actual.indico === 'médico de cabecera anterior' ? 'su médico de cabecera anterior' : st.actual.indico) : '';
    botButtons_(ctx, pre + (nro ? nro + rcTexto_(st.actual) + quien + '\n\n¿Está bien?' : '¿Me confirma si está bien?\n' + rcTexto_(st.actual) + quien), [{ id: 'rc_si', title: 'Sí, está bien' }, { id: 'rc_corr', title: 'Corregir' }]);
    return;
  }
  if (st.paso === 'dias' || st.paso === 'final') return;
  if (st.paso === 'fotos') { rcPedirFotos_(ctx, st, pre); return; }
  st.paso = 'otro';
  rcGuardar_(c, st);
  const anot = st.lista.map(function (it, i) { return (i + 1) + '. ' + [rcNom_(it), it.mg && it.mg !== 'no sabe' ? it.mg : ''].filter(String).join(' '); }).join('\n'); // lo que ya tiene, para que sepa qué falta
  botButtons_(ctx, pre + (anot ? 'Hasta ahora tengo anotado:\n' + anot + '\n\n' : '') + (st.modo === 'cambios' ? '¿Hay otro cambio?' : '¿Hay otro remedio para agregar?'), [{ id: 'rc_otro', title: st.modo === 'cambios' ? 'Sí, otro cambio' : 'Sí, otro' }, { id: 'rc_fin', title: 'No, eso es todo' }]);
}
const RC_DIABETES = /metformin|glibenclamid|gliclazid|glimepirid|sitagliptin|vildagliptin|linagliptin|saxagliptin|empagliflozin|dapagliflozin|canagliflozin|insulin|glargin|detemir|degludec|lispro|aspart|nph|lantus|tresiba|humalog|novorapid|galvus|januvia|jardiance|forxiga|xigduo|janumet|glucovance|trayenta|dulaglutid|semaglutid|liraglutid|ozempic|trulicity|victoza|rybelsus/i;
/** Antes de los días: las fotos de las cajas que faltan (una receta con la presentación ya cuenta como la caja). Se piden una vez, sin insistir:
 *  si después de pedirlas manda algunas, una sola línea por las que siguen faltando; si contesta otra cosa o vuelve a faltar, sigue sin ellas
 *  (el mail le avisa a Natalia cuáles faltan). deFotos: lo llama la respuesta a unas fotos que acaba de mandar. */
/** Antes de pedir las fotos de las cajas: las que ya mandó en esta charla (antes de "Sí, la misma", o con la lista ya armada) valen. Un paciente mandó las cajas y el bot se las volvió a pedir: al repetir la receta la lista sale de la anterior, sin fotos, y las de la charla no se miraban. */
function rcFotosYaMandadas_(c, st) {
  if (!rcFaltaFoto_(st).length) return 0;
  let mids = (st.fotos || []).slice();
  try { rcFotosSesion_(c).forEach(function (m) { if (mids.indexOf(m) < 0) mids.push(m); }); } catch (e) {}
  const t0 = Date.now(); let n = 0;
  mids.slice(-10).forEach(function (mid) {
    if (Date.now() - t0 > 60000) return; // cada lectura nueva tarda 15 a 30 s (las de la receta ya están en la caché): las que falten se le piden
    const r = rcLeer_(c.wa_id, mid) || {};
    if (r.tipo === 'indicacion' || r.tipo === 'analisis') return; // la indicación del médico no muestra la caja
    (r.items || []).filter(function (x) { return !x.suspender && (r.tipo !== 'receta' || x.x_caja || x.forma); }).forEach(function (x) {
      st.lista.filter(function (z) { return !z.foto && rcMismo_(x, z); }).forEach(function (z) {
        z.foto = 'si'; n++;
        ['mg', 'forma', 'x_caja'].forEach(function (k) { if ((!z[k] || z[k] === 'no sabe') && x[k]) z[k] = x[k]; });
        if ((st.fotos || []).indexOf(mid) < 0) st.fotos = (st.fotos || []).concat([mid]);
        st.fotosNom = st.fotosNom || {}; if (!st.fotosNom[mid]) st.fotosNom[mid] = 'Caja ' + rcNom_(z);
      });
    });
  });
  return n;
}
function rcPedirFotos_(ctx, st, pre, deFotos) {
  if (!deFotos && !(Number(st.fotosN) || 0)) { try { rcFotosYaMandadas_(ctx.c, st); } catch (e) { console.error('fotos ya mandadas: ' + e); } }
  const falta = rcFaltaFoto_(st);
  if (!falta.length) { rcPedirAnalisis_(ctx, st, pre); return; }
  const n = Number(st.fotosN) || 0;
  if (n >= 2 || (n >= 1 && !deFotos)) { falta.forEach(function (it) { it.foto = 'no sabe'; }); rcPedirAnalisis_(ctx, st, pre); return; }
  st.fotosN = n + 1; st.paso = 'fotos'; rcGuardar_(ctx.c, st);
  const noms = falta.map(rcNom_), lista = noms.length > 1 ? noms.slice(0, -1).join(', ') + ' y ' + noms[noms.length - 1] : noms[0];
  const uno = falta.length === 1;
  botButtons_(ctx, (pre || '') + (n === 0
    ? (uno ? 'Si tiene a mano la caja de ' + lista + ', mándeme una foto, así Natalia ve la presentación. Si no la tiene, no hay problema.'
      : 'Si tiene a mano las cajas, mándeme una foto de cada una (' + lista + '), así Natalia ve la presentación. Si no las tiene, no hay problema.')
    : 'Si tiene también ' + (uno ? 'la caja' : 'las cajas') + ' de ' + lista + ', mándeme la foto. Si no, seguimos así.'), [{ id: 'rc_sinfoto_todas', title: uno ? 'No la tengo' : 'No las tengo' }]);
}
/** ¿Ya se atendió con la Dra.? (primera consulta o la ficha). Regla de la Dra.: sin atención, hasta 5 remedios; con seguimiento, los que tenga. */
/** En la receta, la pregunta de si ya se atendió no habla de consultas: la IA copiaba la del turno ("¿Ya se atendió con la Dra. Angel por PAMI, o sería su
 *  primera consulta?") y a quien pedía una receta le sonaba a que le ofrecían una consulta (Nico, 4 de diciembre). */
function recetaPreguntaAtendido_(t) {
  return String(t).replace(/¿?\s*(ya )?se atendi[oó] (alguna vez )?con la (dra\.?|doctora)( adriana)?( [aá]ngel)?( por pami)?,? o (ser[ií]a|es) (su|la) primera (consulta|vez)( por pami)?\s*\?/i, function (m) { return '¿Ya se atendió alguna vez con la Dra. Angel por PAMI?'; });
}
function rcAtendido_(c) { const d = datos_(c); return /^s[ií]/i.test(String((d.receta || {}).primera_consulta || '')) || /^si/i.test(String((d[ID_TRAMITE] || {}).atendido_dra || '')); }
/** "La vitamina en pastillas" al corregir la lista: cambia la forma de ese remedio, sin IA (1.9.475). Caso real (14/12): escribió "no la vitamina en
 *  pastillas. quiero", el bot dijo "Anoté el cambio" y la lista volvió igual (gotas), solo con otro orden. Tiene que nombrar a uno solo de la lista
 *  (o la lista tener uno solo). Lo que dependía de la forma vieja (unidades por caja, presentación, cajas calculadas) se borra y se vuelve a preguntar. */
const RC_FORMAS = [[/pastill|comprimid|tableta/, 'comprimidos'], [/capsul/, 'cápsulas'], [/gotas/, 'gotas'], [/jarabe/, 'jarabe'], [/sobre/, 'sobres'], [/ampoll|inyecc|inyect/, 'ampollas'], [/crema|pomada/, 'crema'], [/inhalador|aerosol|spray/, 'aerosol']];
const RC_PARENTERAL = /ampoll|inyect|inyecc|vial|parenteral|endoven|intramusc/;
/** 1.9.512: cambio de forma dicho al contestar el bloque (st.cola): "pantoprazol 40 mg por día en cápsula, no inyectable", o "comprimidos" solo cuando
 *  hay un único remedio inyectable en la lista. Antes el bloque seguía preguntando "cuántas ampollas usa por mes" (caso real, 16/12, tres veces).
 *  Cambia la forma, borra lo que dependía de la vieja y devuelve "Listo, cambié … a …." para el mensaje siguiente; '' si no hay nada claro. */
function rcFormaBloque_(c, st, texto) {
  const cola = st.cola || []; if (!cola.length) return '';
  const hechos = [], parent = cola.filter(function (x) { return RC_PARENTERAL.test(norm_(x.forma || '')); });
  const grupo = function (f) { const n = norm_(f || ''); return (RC_FORMAS.filter(function (g) { return g[0].test(n); })[0] || [null, n])[1]; };
  String(texto || '').split(/\n+|[,;]|\by\b/).forEach(function (seg) {
    const t = norm_(seg);
    const ws = t.match(/\b(no\s+(?:uso\s+|es\s+|son\s+)?)?(pastillas?|comprimidos?|tabletas?|capsulas?|gotas|jarabe|sobres?|ampollas?|inyectables?|inyecciones|crema|pomada|inhalador|aerosol|spray)\b/g) || [];
    const pos = ws.filter(function (w) { return !/^no\s/.test(w); }).map(function (w) { return (RC_FORMAS.filter(function (f) { return f[0].test(w); })[0] || [])[1]; }).filter(Boolean);
    if (pos.length !== 1) return;
    let cual = cola.filter(function (it) { return norm_(String(it.droga || '') + ' ' + String(it.principio || '')).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 && !/^\d/.test(w); }).some(function (w) { return t.indexOf(w) >= 0; }); });
    if (cual.length !== 1) { if (parent.length === 1 && pos[0] !== 'ampollas' && (ws.some(function (w) { return /^no\s/.test(w); }) || t.trim().split(/\s+/).length <= 2)) cual = parent; else return; }
    const it = cual[0];
    if (grupo(it.forma) === pos[0] || hechos.some(function (h) { return h.it === it; })) return;
    it.forma = pos[0];
    ['x_caja', 'presentacion', 'envase', 'xOpc', 'foto'].forEach(function (k) { delete it[k]; });
    if (it.cajas_auto || RC_PARENTERAL.test(norm_(String(it.cajas || '')))) { delete it.cajas; delete it.cajas_auto; }
    hechos.push({ it: it, f: pos[0] });
  });
  if (!hechos.length) return '';
  try { logError_(c.wa_id, 'receta_forma', hechos.map(function (h) { return rcNom_(h.it) + ': ' + h.f; }).join(', '), short_(texto, 150)); } catch (e) {}
  return 'Listo, cambié ' + hechos.map(function (h) { return rcNom_(h.it) + ' a ' + h.f; }).join(' y ') + '.';
}
function rcCambioForma_(ctx, st, texto) {
  const t = norm_(texto);
  const m = t.match(/\b(?:en|es en|son|es|las quiero en|la quiero en|lo quiero en)\s+(pastillas?|comprimidos?|tabletas?|capsulas?|gotas|jarabe|sobres?|ampollas?|inyecciones|crema|pomada|inhalador|aerosol|spray)\b/);
  if (!m) return false;
  const forma = (RC_FORMAS.filter(function (f) { return f[0].test(m[1]); })[0] || [])[1];
  if (!forma) return false;
  const lista = st.lista || [];
  const nombra = function (it) { return norm_(String(it.droga || '') + ' ' + String(it.principio || '')).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 && !/^\d/.test(w); }).some(function (w) { return t.indexOf(w) >= 0; }); };
  const cuales = lista.length === 1 ? lista : lista.filter(nombra);
  if (cuales.length !== 1) return false;
  const it = cuales[0];
  const grupo = function (f) { const n = norm_(f); return (RC_FORMAS.filter(function (g) { return g[0].test(n) || (g[1] === 'aerosol' && /inhal|puff/.test(n)); })[0] || [null, n])[1]; };
  if (grupo(it.forma || '') === forma || norm_(it.droga || '').indexOf(norm_(m[1]).slice(0, 5)) >= 0) return false; // ya es esa forma, o la palabra es parte del nombre ("Frevia aerosol")
  it.forma = forma;
  ['x_caja', 'presentacion', 'envase', 'xOpc', 'foto'].forEach(function (k) { delete it[k]; });
  if (it.cajas_auto) { delete it.cajas; delete it.cajas_auto; }
  if (it.nuevo === false) it.nuevo = null;
  logError_(ctx.c.wa_id, 'receta_forma', rcNom_(it) + ': ' + forma, short_(texto, 150));
  const pre = 'Listo, cambié ' + rcNom_(it) + ' a ' + forma + '.';
  if (rcFaltas_(it).filter(function (k) { return k !== 'foto' && k !== 'foto_ind'; }).length) {
    st.lista = lista.filter(function (x) { return x !== it; }); st.cola = [it].concat(st.cola || []); st.paso = 'item'; delete st.dudaN;
    rcSeguir_(ctx, st, pre); return true;
  }
  rcResumen_(ctx, st, pre);
  return true;
}
/** 1.9.496: lo que le falta a un remedio de la lista final para saber cuánto pedir: sin cajas, sin "a demanda" y sin cuántas toma por día. */
function rcFaltaTxt_(it) {
  const t = rcTexto_(it);
  if (/por mes|por receta|a demanda|\(/.test(t)) return '';
  return ' (falta cuántas ' + (RC_PASTILLA.test(it.forma || '') || !it.forma ? 'toma por día' : 'usa por mes') + ')';
}
function rcResumen_(ctx, st, prefijo) {
  st.paso = 'final';
  // 1.9.508: las cajas calculadas por el código se recalculan con la caja de ahora. Caso real (16/12): la foto era una muestra de 7, salió
  // "5 cajas por mes"; corrigió a 30 comprimidos y la lista siguió con 5 cajas (150 comprimidos para uno por día)
  try { (st.lista || []).forEach(function (it) { if (!it.cajas_auto) return; const cm = rcCajasMes_(it); if (cm && cm !== String(it.cajas)) { try { logError_(ctx.c.wa_id, 'receta_cajas_recalc', rcNom_(it), it.cajas + ' a ' + cm + ' (x' + it.x_caja + ')'); } catch (e) {} it.cajas = cm; } }); } catch (e) { console.error('cajas: ' + e); }
  st.resN = (Number(st.resN) || 0) + 1; // cuántas veces salió la lista: con cambios que no se pueden hacer, es la señal de que se trabó
  const vistos = {}; st.lista = st.lista.filter(function (it) { const k = norm_(rcTexto_(it)); if (vistos[k]) return false; vistos[k] = 1; return true; }); // dos iguales: uno solo
  try { rcUnirMismaDroga_(st.lista); } catch (e) { console.error('unir: ' + e); } // la misma droga con otro nombre (marca y droga) que llegó al corregir la lista
  // 1.9.496: un remedio sin la cantidad no sale como si estuviera completo: la lista dice qué falta y Natalia lo ve en el mail (caso real, 15/12: confirmó
  // "Sí, enviar" con un remedio sin "2 por día" ni cajas, que había dicho antes)
  const lista = st.lista.map(function (it, i) { return (i + 1) + '. ' + rcTexto_(it) + rcFaltaTxt_(it); }).join('\n');
  // Sin atención con la Dra.: hasta 5 remedios (Nico, 16/12). Los que trae un informe, una epicrisis o una indicación (foto o PDF, foto_ind = si) no cuentan.
  // Se le pide elegir una vez, diciéndole lo de los informes; si insiste con más de 5, la solicitud sale igual con la etiqueta "Revisar Dra." (st.masDe5)
  const sinDoc5 = st.lista.filter(function (it) { return it.foto_ind !== 'si'; }).length;
  if (sinDoc5 > 5 && !rcAtendido_(ctx.c)) {
    if (!st.cincoN) {
      st.cincoN = 1; st.paso = 'corregir_lista';
      rcGuardar_(ctx.c, st);
      botText_(ctx, (prefijo ? prefijo + '\n\n' : '') + txt_('receta_cinco') + '\n\nAnoté estos ' + st.lista.length + ':\n' + lista + '\n\n¿Cuáles 5 necesita? Dígame cuáles saco.');
      return;
    }
    if (!st.masDe5) { st.masDe5 = 1; prefijo = (prefijo ? prefijo + '\n\n' : '') + txt_('receta_cinco_revisa'); try { logError_(ctx.c.wa_id, 'receta_mas_de_5', String(sinDoc5), 'insistió con más de 5 sin atención: lo revisa la Dra.'); } catch (e) {} }
  } else delete st.masDe5;
  // Lo que nombró y quedó afuera, una sola vez y en este mismo mensaje (no es otro mensaje cobrado): si también necesita esa receta, lo dice al corregir
  const exV = st.exclDicho ? [] : rcExclVigentes_(st);
  if (exV.length) st.exclDicho = true;
  const exTxt = exV.length ? '\n\nNo anoté ' + rcExclFrase_(exV) + '. Si también necesita la receta, dígamelo.' : '';
  rcGuardar_(ctx.c, st);
  botButtons_(ctx, (prefijo ? prefijo + '\n\n' : '') + 'Esta es su solicitud de recetas:\n' + lista + exTxt + '\n\n¿Está bien así?', [{ id: 'rc_env', title: 'Sí, enviar' }, { id: 'rc_corrl', title: 'Corregir' }]);
}
/** Remedios de la diabetes: PAMI pide el padrón de diabetes al día, con análisis de este año (glucemia y hemoglobina glicosilada). Se piden una vez. */
function rcPedirAnalisis_(ctx, st, pre) {
  if (st.analisis || !st.lista.some(function (it) { return RC_DIABETES.test(it.droga); })) { rcPedirDias_(ctx, st, pre); return; }
  st.paso = 'analisis'; rcGuardar_(ctx.c, st);
  botButtons_(ctx, (pre || '') + 'Para los remedios de la diabetes, PAMI pide tener el padrón de diabetes al día. Si tiene análisis de este año (glucemia y hemoglobina glicosilada), mándeme una foto o el PDF.', [{ id: 'rc_sinanal', title: 'No los tengo' }]);
}
function rcPedirDias_(ctx, st, pre) {
  if (!rcPideDias_() || (rcCorto_() && st.dias !== '' && st.dias != null)) { rcFinal_(ctx, st, pre); return; } // ya lo dijo, en el mensaje con los datos de los remedios
  st.paso = 'dias'; rcGuardar_(ctx.c, st);
  botText_(ctx, (pre || '') + '¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.');
}

/** Un mensaje del paciente mientras se arma la lista. foto: media_id si mandó una foto. Devuelve false si el mensaje no es para la lista (lo contesta la IA). */
const RC_INSUMO_RE = /\b(tiras?|lancetas?|agujas?|jeringas?|gluc[oó]metro|sensor(es)?|reactivos?|pa[ñn]ales?|ap[oó]sitos?)\b/i; // 1.9.515: lo que no es un remedio y va como nota
const RC_OTRA_RECETA_RE = /\b(era|es) (para )?(solicitar |pedir )?otr[ao] (receta|remedio|medicamento)|\bno (es|era) (la misma|esa|ese)\b|\bno (es|era|son|eran) (esos?|esas?) (remedios?|medicamentos?|recetas?)|necesito otr[ao] (receta|remedio|medicamento)|quer[ií]a (pedir |solicitar )?otr[ao] (receta|remedio|medicamento)|\botra receta distinta/i; // 1.9.516
function recetaChatPaso_(ctx, texto, foto) {
  const c = ctx.c;
  const st = rcEstado_(c);
  if (!st) return false;
  texto = String(texto || '').replace(/^\[[^\]]*\]\s*/, '').trim(); // "[envió una foto] ..." -> lo que escribió con la foto
  if (QUIERE_PERSONA_RE.test(texto) || /\bnatalia\b/i.test(texto)) return false;
  if (!foto && frustracionModo_() !== 'no' && confusaPedido_(c, texto)) { rcFrustrada_(ctx, st, texto); return true; }
  const nomFoto = function (n) { st.fotosNom = st.fotosNom || {}; st.fotosNom[foto] = n; };
  if (foto && st.paso === 'analisis') { st.analisis = 'si'; st.fotos = (st.fotos || []).concat([foto]).slice(-20); nomFoto('Análisis'); rcPedirDias_(ctx, st, 'Gracias, recibí los análisis.\n\n'); return true; }
  if (foto && st.paso === 'juntar') {
    const r = rcLeer_(c.wa_id, foto);
    if (r.tipo === 'analisis') { st.analisis = 'si'; st.fotos = (st.fotos || []).concat([foto]).slice(-20); nomFoto('Análisis'); st.nuevas = (st.nuevas || []).concat(['🧪 Análisis.']); }
    else {
      st.adjs = (st.adjs || []).concat([{ m: foto, tipo: r.tipo || 'caja', medico: r.medico || '', items: r.items || [] }]);
      st.fotos = (st.fotos || []).concat([foto]).slice(-20);
      nomFoto((r.tipo === 'indicacion' ? 'Indicación ' : r.tipo === 'receta' ? 'Receta ' : 'Caja ') + (r.items || []).filter(function (x) { return !x.suspender; }).map(rcNom_).join(', '));
      rcNuevaLinea_(st, r);
    }
    rcGuardar_(c, st);
    // Las fotos llegan de a varias: se contesta una sola vez, cuando deja de mandar (cada foto nueva reinicia la espera). Ahorra mensajes y se lee mejor.
    if (ctx.pendientes && ctx.mid) ctx.pendientes.push({ wa: String(c.wa_id), mid: ctx.mid, rcFotos: true });
    else rcAvisarFotos_(ctx, st);
    return true;
  }
  if (foto && rcCorto_()) { rcFotoCorta_(ctx, st, foto, nomFoto); return true; } // versión corta: la foto se anota y se contesta una vez por tanda
  if (foto && st.actual && st.paso === 'campo:foto_ind') {
    try { // lo que dice la indicación queda aparte: si después nombra otro remedio de esa misma indicación ("y el otro también"), ya se sabe quién lo indicó y los mg
      const enInd = rcFoto_(c.wa_id, foto).filter(function (x) { return !rcMismo_(x, st.actual) && norm_(x.droga).split(' ')[0] !== norm_(st.actual.droga).split(' ')[0]; });
      if (enInd.length) { st.indItems = enInd.map(function (x) { delete x.origen; delete x.x_caja; return x; }); st.indDe = st.actual.indico; }
    } catch (e) {}
    st.fotos = (st.fotos || []).concat([foto]).slice(-20); nomFoto('Indicación ' + rcNom_(st.actual)); st.actual.foto_ind = 'si'; rcSeguir_(ctx, st, 'Gracias, recibí la indicación.'); return true; } // la receta del otro médico: no se lee (podría tomar sus remedios como pedidos), se adjunta
  if (foto) {
    const its = rcFoto_(c.wa_id, foto);
    st.fotos = (st.fotos || []).concat([foto]).slice(-20);
    nomFoto(its.length ? 'Caja ' + its.map(rcNom_).join(', ') : st.actual ? 'Caja ' + rcNom_(st.actual) : 'Foto');
    if (!its.length && st.actual && st.paso === 'campo:foto') { st.actual.foto = 'si'; rcSeguir_(ctx, st, 'Recibí la foto, aunque no pude leer bien la caja.'); return true; } // la ve Natalia
    if (!its.length) { rcGuardar_(c, st); botText_(ctx, 'No pude leer bien el remedio en la foto. ¿Me manda otra más de cerca, o me escribe el nombre y los miligramos?'); return true; }
    if (st.actual) { // la foto completa el remedio en curso si es el mismo; si no, queda para después
      const palabras = function (n) { return norm_(n).split(' ').filter(function (w) { return w.length >= 4 && !/^\d/.test(w); }); }; // "Neuryl (clonazepam)" es el mismo que "Clonazepam": marca o droga
      const mias = palabras(st.actual.droga);
      const mismo = its.filter(function (x) { return palabras(x.droga).some(function (w) { return mias.indexOf(w) >= 0; }); })[0];
      if (mismo) { ['mg', 'forma', 'x_caja'].forEach(function (k) { if (!st.actual[k] || st.actual[k] === 'no sabe') st.actual[k] = mismo[k]; }); st.actual.origen = 'foto'; st.actual.foto = 'si'; its.splice(its.indexOf(mismo), 1); }
      its.forEach(function (x) { x.foto = 'si'; });
      st.cola = st.cola.concat(its);
      if (mismo && /\(/.test(mismo.droga) && !/\(/.test(st.actual.droga)) st.actual.droga = mismo.droga; // queda con marca y droga
      const otros = its.map(function (x) { return rcNom_(x); }).join(', ');
      rcSeguir_(ctx, st, mismo ? 'Gracias, en la foto veo ' + [rcNom_(mismo), mismo.mg, mismo.forma, mismo.x_caja ? 'x' + mismo.x_caja : ''].filter(String).join(' ') + '.' + (otros ? ' También veo ' + otros + ': lo anoto para después.' : '') : 'Gracias, en la foto veo ' + otros + '. Lo anoto y lo vemos cuando terminemos con ' + rcNom_(st.actual) + '.');
      return true;
    }
    its.forEach(function (x) { x.foto = 'si'; });
    const yaEsta = [], nuevos = [];
    its.forEach(function (x) { const y = st.lista.filter(function (z) { return rcMismo_(x, z); })[0]; if (y) { y.foto = 'si'; ['mg', 'forma', 'x_caja'].forEach(function (k) { if (!y[k] || y[k] === 'no sabe') y[k] = x[k]; }); yaEsta.push(y); } else nuevos.push(x); });
    if (st.paso === 'fotos') { // juntando las fotos de los que se repiten
      st.cola = st.cola.concat(nuevos);
      if (nuevos.length) { st.paso = 'item'; rcSeguir_(ctx, st, 'En la foto veo ' + nuevos.map(rcNom_).join(', ') + ', que no estaba en la lista. Lo agrego.'); return true; }
      rcPedirFotos_(ctx, st, 'Recibida' + (yaEsta.length ? ' la de ' + yaEsta.map(rcNom_).join(', ') : '') + '.\n\n', true);
      return true;
    }
    st.cola = st.cola.concat(nuevos);
    if (st.paso === 'dias' || st.paso === 'final') st.paso = 'item';
    const vi = nuevos.map(function (x) { return [rcNom_(x), x.mg, x.x_caja ? (RC_PASTILLA.test(x.forma || '') ? 'caja de ' + x.x_caja + ' ' + (/c[aá]psul/i.test(x.forma) ? 'cápsulas' : 'comprimidos') : x.x_caja) : ''].filter(String).join(', '); }).join('; ');
    if (!nuevos.length) { rcSeguir_(ctx, st, 'Gracias, ya tengo la foto de ' + yaEsta.map(rcNom_).join(', ') + '.'); return true; }
    rcSeguir_(ctx, st, 'En la foto veo: ' + vi + '.' + (nuevos.length > 1 ? ' Vamos de a uno.' : ''));
    return true;
  }
  if (!texto) return true;
  const paso = String(st.paso || 'item');
  // "El 3 y el 5 se repiten" con la lista ya armada, mientras pide la indicación, las fotos, los análisis o los días (1.9.470). Caso real (examen de
  // charlas, E12, 3 de 3): lo dijo cuando el bot pedía las fotos de las cajas; ese paso no lo atendía, contestaba la charla ("los anoto como dos remedios
  // distintos", "¿quiere la receta de los dos o de uno?") y la lista seguía igual. Ahora lo resuelve el código y repite la pregunta del paso.
  if (/^(ind|fotos|analisis|dias)$/.test(paso) && (st.lista || []).length && !(st.cola || []).length && !st.actual) {
    const seguirPaso = function (pre) { if (paso === 'ind') { if (!rcPedirInd_(ctx, st, pre)) rcPedirFotos_(ctx, st, pre); } else if (paso === 'fotos') rcPedirFotos_(ctx, st, pre, true); else if (paso === 'analisis') rcPedirAnalisis_(ctx, st, pre); else rcPedirDias_(ctx, st, pre); };
    if (rcRepetidosDijo_(ctx, st, texto, seguirPaso)) return true;
  }
  if (paso === 'juntar') {
    if (RC_LISTO_RE.test(texto) && !(st.adjs || []).length) { botText_(ctx, 'Todavía no recibí nada. Mándeme las fotos de las cajas o escríbame los nombres de los remedios.'); return true; }
    // "Losarcor 50 mg" y enseguida "Listo" llegan juntos (se contestan de a tanda): antes el "Listo" cerraba la lista y el remedio de la primera línea se perdía
    const lin = texto.split(/\n+/), ultL = String(lin[lin.length - 1] || '').trim();
    const listoAl = lin.length > 1 && ultL.length <= 30 && RC_LISTO_RE.test(ultL);
    if (!listoAl && RC_LISTO_RE.test(texto)) { st.nuevas = []; rcConsolidar_(ctx, st); return true; }
    const cuerpo = listoAl ? lin.slice(0, -1).join('\n') : texto;
    // 1.9.502: primera receta por el chat y todavía nada en la lista: "es repetir las que ya me emitió la Dra., ¿hace falta mandar fotos?". La IA
    // contestaba que no hacía falta y que Natalia le escribía, y no salía ninguna solicitud (caso real, 16/12). El código contesta que hace falta la lista.
    if (!(st.adjs || []).length && rcPrimeraVez_(c, st)) {
      if (st.primQ && soloCortesia_(texto, true)) { reaccionCortesia_(c); return true; } // "Ok gracias" después del aviso: ya se le pidió la lista, no hace falta otro mensaje
      if (RC_REPETIR_RE.test(norm_(cuerpo)) && !st.primQ) {
        st.primQ = 1; rcGuardar_(c, st);
        logError_(c.wa_id, 'receta_primera_lista', short_(cuerpo, 150), 'primera receta por el chat: se le pidió la lista o las fotos');
        botText_(ctx, txt_('receta_primera_lista')); return true;
      }
    }
    // "Ok" o "gracias" con la lista ya empezada: el mensaje anterior ya pidió las fotos o el *Listo*, con el botón. Antes iba a la charla y la IA
    // contestaba "Perfecto, sigo con lo que tengo…" (un mensaje cobrado que no agregaba nada). Se reacciona con 👍 (caso real, 4 de diciembre)
    if ((st.adjs || []).length && soloCortesia_(texto, true)) {
      // Con fotos que todavía no se le contestaron, el "gracias" es su "ya está": antes se reaccionaba con 👍 y la lista quedaba abierta
      // para siempre, sin mail a Natalia (caso real, 7 de diciembre: foto, audio y "Muchísimas gracias")
      if ((st.nuevas || []).length) { st.nuevas = []; rcConsolidar_(ctx, st); return true; }
      reaccionCortesia_(c); return true;
    }
    // "Solo la Quidex" con la lista ya juntada (1.9.486): queda solo lo nombrado; lo demás se anota afuera y se dice en el resumen
    if ((st.adjs || []).length && RC_SOLO_RE.test(cuerpo)) {
      RC_SOLO_RE.lastIndex = 0;
      const todosS = []; (st.adjs || []).forEach(function (a) { (a.items || []).forEach(function (x) { if (!x.suspender && !todosS.some(function (y) { return rcMismo_(x, y); })) todosS.push(x); }); });
      const subS = rcSoloEstos_(todosS, cuerpo);
      if (subS) {
        st.soloTxt = short_(cuerpo, 300);
        const fueraS = todosS.filter(function (x) { return subS.indexOf(x) < 0; });
        logError_(c.wa_id, 'receta_solo_estos', subS.map(rcNom_).join(', '), 'dijo que solo necesita esos; quedan afuera: ' + fueraS.map(rcNom_).join(', '));
        if (listoAl) { st.nuevas = []; rcConsolidar_(ctx, st); return true; }
        const antesS = rcFotosTxt_(st); st.nuevas = [];
        rcGuardar_(c, st);
        botButtons_(ctx, (antesS ? antesS + '\n' : '') + 'Bien, anoto solo ' + subS.map(rcNom_).join(' y ') + '.\n\nSi necesita otro, mándeme la foto o escríbame el nombre. Cuando termine, toque *Listo*.', [{ id: 'rc_listo', title: 'Listo, es todo' }]);
        return true;
      }
    }
    RC_SOLO_RE.lastIndex = 0;
    if (RC_SOLO_RE.test(cuerpo)) st.soloTxt = short_(cuerpo, 300); // nombra uno nuevo con "solo": al juntar se filtran las fotos de antes
    RC_SOLO_RE.lastIndex = 0;
    const r = rcIA_(c, 'item', cuerpo, null);
    const its = (r.items || []).map(function (x) { const iM = rcPresDicha_(rcConGenerico_(rcLimpio_(x), x.generico, cuerpo)); if (iM.x_caja && /\bmuestras?\b/.test(norm_(cuerpo))) iM.xMuestra = 1; return iM; }).filter(function (it) { return it.droga && !/^recetas?$|^remedios?$|^medicamentos?$/i.test(it.droga) && !rcYaNoToma_(it, cuerpo); });
    // 1.9.515: una lista escrita con algo que no es un remedio ("… - ASPIRINETA - TIRAS PARA MEDIR LA GLUCOSA - INSULINA") volvía con otra_cosa y se
    // tiraba entera: no quedó anotado ninguno de los 7 y la lista salió solo con la foto de la insulina (caso real, 16/12). Con dos remedios o más (o uno
    // con su dosis) son remedios: se anotan, y los insumos que nombra (tiras, lancetas, agujas) van como nota a Natalia.
    if (r.otra_cosa && its.length && (its.length >= 2 || its.some(function (x) { return String(x.mg || '').trim(); }))) {
      r.otra_cosa = false;
      const insR = String(cuerpo).split(/\s+-\s+|[,;\n]+/).map(function (x) { return x.trim(); }).filter(function (x) { return RC_INSUMO_RE.test(x); });
      if (insR.length) st.notas = (st.notas || []).concat(['También pidió: ' + short_(insR.join(', '), 150)]).slice(-5);
      logError_(c.wa_id, 'receta_lista_otra_cosa', its.map(rcNom_).join(', '), short_(cuerpo, 200));
    }
    if (!r.otra_cosa) rcExclAnotar_(st, r, its, cuerpo);
    if (r.termino || listoAl) {
      if (its.length && !r.otra_cosa) st.adjs = (st.adjs || []).concat([{ m: '', tipo: 'texto', medico: '', items: its }]); // lo que escribió junto con el "listo" también va
      if ((st.adjs || []).length) { st.nuevas = []; rcConsolidar_(ctx, st); return true; }
    }
    // "Necesito estas recetas" después de la lista es su "Listo": antes iba a la charla, que contestaba "Natalia le va a preparar las recetas" sin haber cerrado la lista
    if (!its.length && !r.otra_cosa && (st.adjs || []).length && RC_SON_ESAS.test(texto)) { st.nuevas = []; rcConsolidar_(ctx, st); return true; }
    // "Necesito las recetas para varios meses" con las fotos ya mandadas: es un pedido sobre la receta, no otro tema. Antes iba a la charla, la IA
    // contestaba "Natalia lo tendrá en cuenta" sin cerrar la lista y nunca salía el mail (caso real, 7 de diciembre). Ahora va como nota a Natalia y se arma la lista
    if (!its.length && (st.adjs || []).length && (RC_MESES_RE.test(texto) || (r.otra_cosa && RC_SON_ESAS.test(texto)))) {
      st.notas = (st.notas || []).concat([short_(texto, 200)]).slice(-5); st.nuevas = []; rcConsolidar_(ctx, st); return true;
    }
    if (!its.length || r.otra_cosa) return false;
    // "Las gotas del glaucoma se llaman Krytantek": le pone nombre a uno que ya escribió, no es otro remedio (antes quedaban los dos)
    if (its.length === 1 && /se llama|se llaman|el nombre|la marca|\bes (el|la)\b|\bson (las|los)\b|\bes\s*[.!]?\s*$|^\s*es\s|quise decir|se escribe|me equivoqu/i.test(texto)) {
      const VACIAS = ['para', 'como', 'unas', 'unos', 'esas', 'esos', 'estas', 'estos', 'tomo', 'todo', 'todos'];
      const pal = function (x) { return norm_(x).split(/[^a-z]+/).filter(function (w) { return w.length >= 4 && VACIAS.indexOf(w) < 0; }); }; // "Gotas para el glaucoma": cuentan gotas y glaucoma
      const tx = norm_(texto), nuevo = its[0], pN = pal(nuevo.droga);
      let previo = null;
      (st.adjs || []).forEach(function (a) { if (a.tipo === 'texto') a.items.forEach(function (x) { const pX = pal(x.droga); if (pX.length && pX.every(function (w) { return tx.indexOf(w) >= 0; }) && !pX.some(function (w) { return pN.indexOf(w) >= 0; })) previo = x; }); });
      // "Barex unipeg es" (1.9.474): un mensaje corto que corrige cómo se escribe el que acaba de anotar. Caso real (14/12): escribió "bares unipersonal",
      // después "Barex unipeg es", y quedaron los dos (uno con la caja de otro Barex del catálogo)
      if (!previo && norm_(texto).split(' ').length <= 5) (st.adjs || []).forEach(function (a) { if (a.tipo === 'texto') a.items.forEach(function (x) { if (x !== nuevo && rcNombreParecido_(nuevo, x)) previo = x; }); });
      if (previo) {
        const viejo = rcNom_(previo);
        previo.droga = nuevo.droga;
        ['mg', 'forma', 'x_caja', 'por_dia', 'cajas'].forEach(function (k) { if (!previo[k] && nuevo[k]) previo[k] = nuevo[k]; });
        const antesR = rcFotosTxt_(st); st.nuevas = [];
        rcGuardar_(c, st);
        botButtons_(ctx, (antesR ? antesR + '\n' : '') + 'Bien, cambié «' + viejo + '» por ' + rcNom_(previo) + '.\n\nSi tiene las fotos de las cajas o la indicación, mándelas también. Cuando termine, toque *Listo*.', [{ id: 'rc_listo', title: 'Listo, es todo' }]);
        return true;
      }
    }
    st.adjs = (st.adjs || []).concat([{ m: '', tipo: 'texto', medico: '', items: its }]);
    const antes = rcFotosTxt_(st); st.nuevas = []; // fotos que todavía no se le contestaron: van en este mismo mensaje
    rcGuardar_(c, st);
    botButtons_(ctx, (antes ? antes + '\n' : '') + 'Anotado: ' + its.map(function (x) { return [rcNom_(x), x.mg].filter(String).join(' '); }).join(', ') + '.\n\nSi tiene las fotos de las cajas o la indicación, mándelas también. Cuando termine, toque *Listo*.', [{ id: 'rc_listo', title: 'Listo, es todo' }]);
    return true;
  }
  const limpio = function (it) { const x = JSON.parse(JSON.stringify(it)); delete x.foto; delete x.foto_ind; delete x.nuevo; delete x.indico; delete x._pq; delete x._pxc; delete x._pmg; x.origen = 'anterior'; return x; };
  // 1.9.516: "Era para solicitar otra receta" después de elegir (o mientras se ofrece) la lista anterior: no es la misma. Se descarta la lista
  // anterior y se vuelve a juntar con lo que nombre ("Iruxol de 30 g para la escara del talón"). Antes la charla decía "le anoto también el Iruxol"
  // y la solicitud salía con la lista vieja sola (caso real, 17/12).
  if ((st.modo === 'repetir' || paso === 'repetir' || paso === 'cambios') && RC_OTRA_RECETA_RE.test(texto) && /^(repetir|cambios|fotos|ind|analisis|dias|final|corregir_lista)$/.test(paso)) {
    logError_(c.wa_id, 'receta_otra_no_la_misma', (st.lista || []).concat(paso === 'repetir' ? st.ant || [] : []).map(rcNom_).join(', '), short_(texto, 200));
    st.lista = []; st.cola = []; st.actual = null; st.modo = ''; st.adjs = []; st.nuevas = []; delete st.ant; delete st.antTs; delete st.antSolo; st.paso = 'juntar';
    const restoO = texto.split(/\n+|(?<=[.!?])\s+/).filter(function (x) { return x.trim() && !RC_OTRA_RECETA_RE.test(x); }).join('\n').trim();
    rcGuardar_(c, st);
    if (restoO && /[a-záéíóúñ]{4,}/i.test(restoO)) return recetaChatPaso_(ctx, restoO, '') || (botText_(ctx, txt_('receta_otra')), true);
    botText_(ctx, txt_('receta_otra')); return true;
  }
  if (paso === 'repetir') {
    if (/^\s*(s[ií]|la misma|misma|igual|sigo igual|s[ií],? la misma)\b/i.test(texto) && !/cambi/i.test(texto)) {
      st.modo = 'repetir'; st.lista = (st.ant || []).map(function (it) { const x = limpio(it); x.nuevo = false; return x; });
      rcPedirFotos_(ctx, st, 'Bien, la misma medicación.\n\n'); return true;
    }
    st.modo = 'cambios'; st.lista = (st.ant || []).map(function (it) { const x = limpio(it); x.nuevo = false; return x; }); st.paso = 'cambios';
    if (/^\s*(no|hubo cambios|cambi[oó]|tengo cambios|hay cambios)\s*[.!]?\s*$/i.test(texto)) { rcGuardar_(c, st); botText_(ctx, RC_QUE_CAMBIO); return true; }
    // ya contó el cambio en el mismo mensaje: sigue abajo como "cambios"
  }
  if (st.paso === 'cambios') {
    const r = rcIA_(c, 'lista', texto, st.lista);
    if (r.otra_cosa || !Array.isArray(r.items)) return false;
    const nueva = r.items.map(rcLimpio_).filter(function (it) { return it.droga; });
    st.quitados = (st.quitados || []).concat(st.lista.filter(function (v) { return !nueva.some(function (it) { return rcMismo_(it, v) || norm_(it.droga).split(' ')[0] === norm_(v.droga).split(' ')[0]; }); }).map(rcNom_));
    const quedan = [], cola = [];
    nueva.forEach(function (it) {
      const viejo = st.lista.filter(function (v) { return rcMismo_(it, v) && rcPorDiaNum_(it.por_dia || v.por_dia) === rcPorDiaNum_(v.por_dia) && (!it.cajas || String(it.cajas) === String(v.cajas)); })[0];
      if (viejo) { quedan.push(viejo); return; } // igual que antes
      const base = st.lista.filter(function (v) { return norm_(it.droga).split(' ')[0] === norm_(v.droga).split(' ')[0]; })[0]; // mismo remedio con otra dosis: se parte de lo que había
      const x = base ? Object.assign({}, base, it) : it;
      x.nuevo = true; delete x.foto; delete x.cajas_auto; if (base && it.por_dia && !it.cajas) delete x.cajas;
      cola.push(x);
    });
    st.lista = quedan; st.cola = cola.concat(st.cola || []); st.paso = 'item';
    rcSeguir_(ctx, st, st.quitados.length && !cola.length ? 'Saco ' + st.quitados.join(', ') + ' de la lista.' : '');
    return true;
  }
  if (paso === 'corto') { // contesta lo que faltaba de todos los remedios, en uno o varios mensajes seguidos
    if (/^\s*(no s[eé]|no lo s[eé]|no me acuerdo|ni idea)\s*[.!]*\s*$/i.test(texto)) { st.cortoN = 2; rcSeguir_(ctx, st, 'No hay problema, lo dejo anotado para que Natalia lo revise.'); return true; }
    if (rcSacarNoRemedio_(ctx, st, texto)) return true;
    // "El 3 y el 5 se repiten" con el bloque de preguntas (la lista numerada es st.cola): lo resuelve el código, sin leerlo como respuesta (1.9.471). Caso real
    // (examen de charlas, E12): la lectura del bloque dejó un dato sin completar, la receta seguía acá, se leyó como "otra cosa" y la lista no cambió
    if (rcRepetidosDijo_(ctx, st, texto, function (pre) { rcSeguir_(ctx, st, pre.trim()); }, 'cola')) return true;
    // "Solo necesito la Quidex" con el bloque de preguntas (1.9.486): la lista queda con lo nombrado y se sigue con lo que falte de esos
    const subK = rcSoloEstos_(st.cola, texto);
    if (subK) {
      const fueraK = rcSoloAplicar_(st, st.cola, subK, texto); st.cola = subK; st.exclDicho = true;
      logError_(c.wa_id, 'receta_solo_estos', subK.map(rcNom_).join(', '), 'en el bloque; quedan afuera: ' + fueraK.map(rcNom_).join(', '));
      rcSeguir_(ctx, st, 'Bien, dejo solo ' + subK.map(rcNom_).join(' y ') + '. ' + (rcSoloMotivo_(texto) === 'tiene_receta' ? 'Los demás no los anoto, porque ya tiene las recetas.' : 'Los demás no los anoto.'), true, 'solo esos');
      return true;
    }
    const preForma = rcFormaBloque_(c, st, texto); // 1.9.512: "pantoprazol en cápsulas, no inyectable" contestando el bloque
    let r = rcCortoLocal_(st.cola, texto);
    if (!r) {
      r = rcIA_(c, 'corto', texto, st.cola);
      if (!r.otra_cosa && !Array.isArray(r.items)) { logError_(c.wa_id, 'receta_ia_falla', short_(texto, 100), 'Falló la lectura de la respuesta: se repregunta'); rcSeguir_(ctx, st, 'Perdón, no le entendí bien.', true, 'respuesta no entendida'); return true; }
    }
    if (r.otra_cosa || !Array.isArray(r.items) || !r.items.length) {
      // El lector dijo "no contesta nada" pero el mensaje nombra remedios (1.9.449). Caso real: con la lista mal armada, escribió "Los remedios son:
      // Daflon: un comprimido diario / Ampliar 40: un comprimido diario", el lector lo tomó como otro tema, la charla le contestó "Anoto Daflon y
      // Ampliar 40" y no quedaron anotados. Se lee de nuevo como una lista de remedios y los que no estaban se agregan.
      if (RC_NOMBRA_RE.test(texto)) {
        const dN = datos_(c), tnN = texto;
        const nuevosN = ((rcIA_(c, 'item', texto, null) || {}).items || []).map(function (x) { return rcConGenerico_(rcLimpio_(x), x.generico, tnN); }).filter(function (it) {
          return it.droga && !/^recetas?$|^remedios?$|^medicamentos?$/i.test(it.droga) && !rcYaNoToma_(it, tnN) && !rcEsDatoDelChat_(it, dN) &&
            !(st.cola || []).concat(st.lista || []).some(function (y) { return rcMismo_(it, y) || norm_(it.droga).split(' ')[0] === norm_(y.droga).split(' ')[0] || rcNombreParecido_(it, y); });
        });
        nuevosN.splice.apply(nuevosN, [0, nuevosN.length].concat(rcUnirConLista_(c, nuevosN.slice(), (st.cola || []).concat(st.lista || []))));
        if (nuevosN.length) {
          st.cola = (st.cola || []).concat(nuevosN); st.otraN = 0;
          logError_(c.wa_id, 'receta_agregado_codigo', nuevosN.map(rcNom_).join(', '), 'el lector de respuestas lo tomó como otro tema: se agregan a la lista');
          rcSeguir_(ctx, st, 'Agregué ' + nuevosN.map(rcNom_).join(' y ') + ' a la lista.', true, 'nombró remedios nuevos');
          return true;
        }
      }
      return false; // una pregunta u otra cosa: contesta la IA y se repite la pregunta
    }
    st.otraN = 0; // contestó algo de la lista: la cuenta de "otra cosa" seguidas vuelve a cero
    const nF = function () { return (st.cola || []).reduce(function (a, it) { return a + rcFaltasCorto_(it).length; }, 0) + (st.modo === 'junto' && (st.dias === '' || st.dias == null) ? 1 : 0); };
    const antesF = nF(), antesIt = (st.cola || []).map(function (it) { return [it, rcFaltasCorto_(it).length]; });
    rcAplicarCorto_(st, r, texto);
    if ((st._parecidos || []).length) { logError_(c.wa_id, 'receta_parecido', st._parecidos.join('; '), short_(texto, 200)); delete st._parecidos; }
    if (st._indNum) { logError_(c.wa_id, 'receta_indico_numerado', st._indNum, short_(texto, 200)); delete st._indNum; } // 1.9.514
    try { rcNombradoFaltante_(c, st, texto); } catch (e) { console.error('nombrado faltante: ' + e); }
    antesIt.forEach(function (p) { if (rcFaltasCorto_(p[0]).length < p[1]) p[0]._toco = 1; }); // contestó algo de este remedio: lo que siga faltando de él no se repregunta
    // Si contestó algo (aunque sea de un solo remedio, como "Levotiroxina 1 por día" y después "Rivotril 1 por la noche"), se le sigue preguntando lo que falta.
    // Solo una respuesta que no completa nada gasta una de las dos vueltas.
    // 1.9.508: contestó el bloque y además preguntó otra cosa (caso real, 16/12: "tomo uno por día, me lo cambió la Dra. Angel… ¿cómo hago
    // para que PAMI me dé el 100%?"). Antes todo el audio contaba como "otra cosa": no se anotaba nada y el bloque salía otra vez. Ahora se anota lo
    // contestado y la pregunta va como nota a Natalia, que es quien la puede contestar.
    const pqC = String(r.pregunta || '').trim();
    let preC = preForma || '';
    if (pqC && nF() < antesF) { st.notas = (st.notas || []).concat(['Preguntó: ' + short_(pqC, 180)]).slice(-5); preC = (preC ? preC + ' ' : '') + txt_('receta_pregunta_nota'); logError_(c.wa_id, 'receta_pregunta_nota', short_(pqC, 150), short_(texto, 150)); }
    rcSeguir_(ctx, st, preC, nF() < antesF ? 'avance' : false);
    return true;
  }
  if (paso === 'ind') {
    if (rcValor_('foto_ind', texto, {}) === 'no sabe' || /no (la |las )?tengo/i.test(texto)) { rcFaltaInd_(st).forEach(function (it) { it.foto_ind = 'no sabe'; }); rcPedirFotos_(ctx, st, 'No hay problema, se lo aviso a la Dra.\n\n'); return true; }
    return false;
  }
  if (paso === 'analisis') {
    if (/no (los |las )?(tengo|tiene)|no tengo|despu[eé]s|m[aá]s tarde|no s[eé]/i.test(texto)) { st.analisis = 'no'; rcPedirDias_(ctx, st, 'No hay problema, se lo aviso a Natalia.\n\n'); return true; }
    return false;
  }
  if (paso === 'fotos') {
    if (rcValor_('foto', texto, {}) === 'no sabe' || /no las tengo/i.test(texto)) { rcFaltaFoto_(st).forEach(function (it) { it.foto = 'no sabe'; }); rcPedirAnalisis_(ctx, st, 'No hay problema, le aviso a Natalia que faltan las fotos.\n\n'); return true; }
    return false; // otra cosa: la contesta la IA
  }
  if (paso.indexOf('campo:') === 0) {
    const k = paso.slice(6);
    if (k === 'nombre') {
      const sug = st.actual.sugerido; delete st.actual.sugerido;
      if (rcSi_(texto) || norm_(texto).indexOf(norm_(sug)) >= 0) { st.actual.droga = sug; rcSeguir_(ctx, st); return true; }
      if (rcNo_(texto) || /^\s*no\s*$/i.test(texto)) { rcSeguir_(ctx, st, 'Bien, lo dejo como lo escribió. Si tiene la caja a mano, me puede mandar una foto así Natalia lo ve.'); return true; }
      st.actual.droga = texto.length <= 40 ? texto.charAt(0).toUpperCase() + texto.slice(1) : st.actual.droga; // escribió el nombre bien
      rcSeguir_(ctx, st); return true;
    }
    if (k === 'forma' && /otra cosa/i.test(texto)) { botText_(ctx, '¿Qué es? Por ejemplo gotas, jarabe, inhalador o crema.'); return true; }
    if (k === 'cajas' && /otra cantidad/i.test(texto)) { botText_(ctx, '¿Cuántas cajas necesita?'); return true; }
    // Corrige la forma en medio de otra pregunta ("son pastillas" cuando se le preguntaba por el envase): se cambia y se vuelve a preguntar bien
    const fC0 = k !== 'forma' && !/^\s*\d/.test(texto) && /pastill|compr|c[aá]psul|gota|jarabe|inhal|aerosol|spray|crema|pomada|parche|inyec|ampoll|tablet|gragea/i.test(texto) ? rcValor_('forma', texto, {}) : '';
    const fC = ['comprimidos', 'cápsulas', 'gotas', 'jarabe', 'inhalador', 'crema', 'parches', 'inyectable'].indexOf(fC0) >= 0 ? fC0 : '';
    if (fC && fC !== st.actual.forma) { st.actual.forma = fC; st.noEnt = 0; rcSeguir_(ctx, st, 'Bien, ' + ({ comprimidos: 'pastillas', 'cápsulas': 'cápsulas' }[fC] || fC) + '.'); return true; }
    const v = rcValor_(k, texto, st.actual);
    if (v) { st.actual[k] = v; st.noEnt = 0; if (st.uno) st.otraN = 1; rcSeguir_(ctx, st); return true; } // de a una: contestó, la cuenta de "otra cosa" vuelve a empezar
    if (/\?/.test(texto) || texto.length > 60) return false; // una pregunta u otra cosa: la contesta la IA
    const r = rcIA_(c, 'item', texto, st.actual); // "de 50", "la de la presión, 2 cajas": que lo entienda la IA
    const x = (r.items || [])[0];
    if (x) { const l = rcLimpio_(x); Object.keys(l).forEach(function (kk) { if (kk !== 'origen' && kk !== 'sugerido' && kk !== 'droga' && l[kk] && !st.actual[kk]) st.actual[kk] = l[kk]; }); if (st.actual[k]) { rcSeguir_(ctx, st); return true; } } // contestando un dato no se cambia el nombre ni se pregunta por él
    // Dos veces sin entender el mismo dato: no se traba, queda "no sabe" y Natalia lo ve (antes repetía la misma pregunta sin fin)
    if (st.uno) { st.otraN = (Number(st.otraN) || 0) + 1; if (st.otraN >= 3) { rcIncompleta_(ctx, st, ''); return true; } } // de a una y tampoco contesta: a la tercera seguida va a Natalia
    st.noEnt = (Number(st.noEnt) || 0) + 1;
    if (st.noEnt >= 2 && k !== 'cajas') { st.actual[k] = 'no sabe'; st.noEnt = 0; rcSeguir_(ctx, st, 'No hay problema, lo dejo anotado para que Natalia lo revise.'); return true; }
    rcGuardar_(c, st);
    const q = rcPregunta_(st.actual, k);
    if (q.b) botButtons_(ctx, 'Perdón, no lo entendí. ' + q.t, q.b); else botText_(ctx, 'Perdón, no lo entendí. ' + q.t);
    return true;
  }
  if (paso === 'confirmar') {
    if (rcSi_(texto)) {
      const iD = st.lista.findIndex(function (y) { return rcMismo_(st.actual, y); });
      if (iD >= 0) st.lista[iD] = st.actual; else st.lista.push(st.actual); // si ya estaba, queda el último (no se anota dos veces)
      st.actual = null;
      const resto = texto.replace(/^\s*(s[ií]|correcto|exacto|dale|ok|okey|perfecto|est[aá] bien|as[ií] es)[\s,.!]*(est[aá] bien[\s,.!]*)?/i, '').trim();
      if (resto.length > 2) { // "Sí y el otro también", "sí, y también el enalapril"
        if (/\b(el otro|la otra|los otros|las otras|lo dem[aá]s|tambi[eé]n)\b/i.test(resto) && (st.indItems || []).length && !/[a-záéíóú]{5,}/i.test(resto.replace(/\b(el|la|los|las|otro|otra|otros|otras|tambi[eé]n|dem[aá]s|y|lo)\b/gi, ''))) {
          st.cola = st.indItems.map(function (x) { return Object.assign({}, x, { nuevo: true, indico: st.indDe || '', foto_ind: 'si', origen: 'indicación' }); }).concat(st.cola || []);
          st.indItems = [];
          rcSeguir_(ctx, st, 'Sigamos con ' + st.cola.map(rcNom_).join(', ') + ', de la misma indicación.');
          return true;
        }
        const rI = rcIA_(c, 'item', resto, null), itsI = (rI.items || []).map(rcLimpio_).filter(function (it) { return it.droga; });
        if (itsI.length) { st.cola = (st.cola || []).concat(itsI); rcSeguir_(ctx, st, 'Sigamos con ' + itsI.map(rcNom_).join(', ') + '.'); return true; }
      }
      const sig = (st.cola || []).filter(function (x) { return !st.lista.some(function (y) { return rcMismo_(x, y); }); })[0];
      rcSeguir_(ctx, st, sig && st.modo !== 'junto' ? 'Sigamos con ' + [rcNom_(sig), sig.mg && sig.mg !== 'no sabe' ? sig.mg : ''].filter(String).join(' ') + '.' : '');
      return true;
    }
    if (/^\s*corregir\s*$/i.test(texto) || rcNo_(texto) && texto.length < 12) { st.paso = 'corregir'; rcGuardar_(c, st); botText_(ctx, '¿Qué hay que cambiar? Por ejemplo: "son de 5 mg" o "necesito 3 cajas".'); return true; }
    // escribió la corrección directo
  }
  if (paso === 'confirmar' || paso === 'corregir') {
    // Correcciones simples sin IA: "son 2 cajas", "de 10 mg", "tomo 3 por día"
    const tn = norm_(texto); let cambio = false;
    const mC = tn.match(/(\d+)\s*cajas?\b/), mM = tn.match(/(\d+(?:[.,]\d+)?)\s*(mg|mcg|ml)\b/), mD = tn.match(/(\d+)\s*(por dia|al dia|diarias?)\b/);
    if (mC) { st.actual.cajas = mC[1]; delete st.actual.cajas_auto; cambio = true; }
    if (mM) { st.actual.mg = mM[1].replace('.', ',') + ' ' + mM[2]; cambio = true; }
    if (mD) { st.actual.por_dia = mD[1]; if (st.actual.cajas_auto) delete st.actual.cajas; cambio = true; }
    if (cambio) { rcSeguir_(ctx, st); return true; }
    const r = rcIA_(c, 'item', texto, st.actual), x = (r.items || [])[0];
    if (r.otra_cosa || !x) return false;
    const l = rcLimpio_(x);
    Object.keys(l).forEach(function (kk) { if (kk !== 'origen' && kk !== 'sugerido' && l[kk] && (kk !== 'droga' || tn.indexOf(norm_(l[kk]).split(' ')[0]) >= 0)) st.actual[kk] = l[kk]; }); // el nombre solo si lo escribió (si no, la IA lo devolvía sin la marca)
    rcSeguir_(ctx, st);
    return true;
  }
  if (paso === 'otro' || paso === 'item') {
    if (paso === 'otro' && /^\s*no\b|eso es todo|nada m[aá]s|ninguno m[aá]s|es todo/i.test(texto)) { if (!st.lista.length) { botText_(ctx, 'Todavía no anotamos ningún remedio. Mándeme una foto de la caja o escríbame el nombre.'); return true; } rcPedirFotos_(ctx, st); return true; }
    if (paso === 'otro' && /^\s*s[ií](,? otro)?\s*[.!]?\s*$/i.test(texto)) { st.paso = 'item'; rcGuardar_(c, st); botText_(ctx, 'Mándeme la foto de la caja o escríbame el nombre del remedio.'); return true; }
    const r = rcIA_(c, 'item', texto, null);
    if (r.termino && st.lista.length) { rcPedirFotos_(ctx, st); return true; }
    const its = (r.items || []).map(rcLimpio_).filter(function (it) { return it.droga; });
    if (!its.length || r.otra_cosa) return false;
    st.cola = st.cola.concat(its);
    rcSeguir_(ctx, st, its.length > 1 ? 'Anoto ' + its.length + ' remedios. Vamos de a uno.' : '');
    return true;
  }
  if (paso === 'dias') {
    if (rcEsDosis_(st, texto)) {
      const tmp = { cola: st.lista.slice(), dias: 'x' };
      const r = rcIA_(c, 'corto', texto, tmp.cola);
      if (!r.otra_cosa && Array.isArray(r.items) && r.items.length) {
        const antes = st.lista.map(function (it) { return String(it.por_dia || ''); });
        rcAplicarCorto_(tmp, r, texto);
        const cambio = st.lista.filter(function (it, i) { return String(it.por_dia || '') !== antes[i]; });
        cambio.forEach(function (it) { if (!it.cajas || it.cajas === 'no sabe' || it.cajas_auto) { const cm = rcCajasMes_(it); if (cm) { it.cajas = cm; it.cajas_auto = true; } } });
        if (cambio.length) {
          rcGuardar_(c, st);
          botText_(ctx, 'Anoté: ' + cambio.map(function (it) { return rcNom_(it) + ', ' + it.por_dia + (/^\s*[\d.,]+\s*$/.test(it.por_dia) ? ' por día' : ''); }).join('; ') + '.\n\n¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.');
          return true;
        }
      }
    }
    const n = rcDias_(texto);
    if (n === '' && (st.repDias || 0) < 1 && !rcNoSabe_(texto)) { st.repDias = 1; rcGuardar_(c, st); botText_(ctx, '¿Más o menos cuántos días?'); return true; }
    st.dias = n === '' ? 'no sabe' : String(n); st.diasTxt = texto.slice(0, 120);
    rcFinal_(ctx, st, '');
    return true;
  }
  if (paso === 'final') {
    if (rcSi_(texto)) { rcEnviar_(ctx, st); return true; }
    // Tocó "Sí, enviar" después de otros mensajes (audios) que llegaron juntos: el último manda. Caso real (10/12): dos audios y el botón, la charla
    // contestó "Natalia le va a preparar las recetas" y la solicitud no salió. Lo de antes va como nota a Natalia.
    const lnF = texto.split(/\n+/).map(function (x) { return x.trim(); }).filter(String);
    if (lnF.length > 1 && /^s[ií],?\s*enviar[.!]?$/i.test(lnF[lnF.length - 1])) {
      st.notas = (st.notas || []).concat([short_(lnF.slice(0, -1).join(' / '), 200)]).slice(-5);
      logError_(c.wa_id, 'receta_enviar_junto', short_(texto, 150), 'el botón Enviar llegó con otros mensajes: se manda igual');
      rcEnviar_(ctx, st); return true;
    }
    if (/^\s*corregir\s*$/i.test(texto) || rcNo_(texto) && texto.length < 12) { st.paso = 'corregir_lista'; rcGuardar_(c, st); botText_(ctx, '¿Qué quiere cambiar? Por ejemplo: "sacar el losartán" o "del primero son 3 cajas".'); return true; }
  }
  if (paso === 'final' || paso === 'corregir_lista') {
    // Una pregunta sin pedido de cambio ("¿Qué es el Glucemix?", "¿Estoy hablando con una máquina?") la contesta la charla y después vuelve la lista.
    // Antes se leía como corrección y salía "No pude hacer ese cambio" con la lista entera.
    if (/\?\s*$/.test(texto) && !/\d/.test(texto) && !/\b(sac|saq|quit|borr|elimin|agreg|sum|cambi|corrij|correg|falta|no exist|repetid|repit|repet|sobra)/i.test(norm_(texto))) return false;
    if (rcRepetidosDijo_(ctx, st, texto)) return true;
    if (rcCambioForma_(ctx, st, texto)) return true;
    if (st.lista.length === 1) { // un solo remedio: "son 2 cajas", "de 10 mg", "tomo 3 por día" sin IA
      const tn1 = norm_(texto), it1 = st.lista[0]; let cb = false;
      const c1 = tn1.match(/(\d+)\s*cajas?\b/), m1 = tn1.match(/(\d+(?:[.,]\d+)?)\s*(mg|mcg|ml)\b/), d1 = tn1.match(/(\d+)\s*(por dia|al dia|diarias?)\b/);
      if (c1) { it1.cajas = c1[1]; delete it1.cajas_auto; cb = true; }
      if (m1) { it1.mg = m1[1].replace('.', ',') + ' ' + m1[2]; cb = true; }
      if (d1) { it1.por_dia = d1[1]; if (it1.cajas_auto || !c1) { const cm = rcCajasMes_(it1); if (cm && !c1) it1.cajas = cm; } cb = true; }
      if (cb) { rcResumen_(ctx, st); return true; }
    }
    const elige = paso === 'corregir_lista' && !!st.cincoN;
    const firma = function (l) { return (l || []).map(function (it) { return norm_(rcTexto_(it)); }).join('|'); }, antes = firma(st.lista);
    const r = rcIA_(c, 'lista', (elige ? RC_ELEGIR5 + '\n' : '') + texto, st.lista);
    if (r.otra_cosa || !Array.isArray(r.items)) return false;
    const nueva = r.items.map(rcLimpio_).filter(function (it) { return it.droga; });
    const usados = [];
    const mismoLargo = nueva.length === st.lista.length;
    nueva.forEach(function (it, i) { // lo que la IA no devuelve (foto, quién lo indicó, si es nuevo) se conserva: antes, corregir la lista volvía a preguntar todo
      if (typeof medCompletar_ === 'function') { try { medCompletar_(it); } catch (e) {} } // la droga del catálogo: "Entresto" es sacubitrilo + valsartán
      let viejo = rcViejoDe_(st.lista, it, usados), renombra = false;
      // Mismo largo y en el mismo lugar uno que no se parece a ninguno: le cambió el nombre ("el 1 es Salbutamol"), no es un remedio nuevo
      if (!viejo && mismoLargo && usados.indexOf(st.lista[i]) < 0 && !nueva.some(function (o, j) { return j !== i && rcViejoDe_([st.lista[i]], o, []); })) { viejo = st.lista[i]; renombra = true; }
      if (!viejo) return;
      usados.push(viejo); it._viejo = st.lista.indexOf(viejo);
      // Es uno de la lista: queda su nombre (el paciente escribe "Dapaglifosina" o la marca) y lo que ya se había preguntado no se vuelve a preguntar
      if (!renombra) it.droga = viejo.droga;
      ['_pq', '_pxc', '_pmg', 'cajas_auto', 'genFoto', 'mgDif', 'envase'].forEach(function (k) { if (viejo[k] != null && it[k] == null) it[k] = viejo[k]; });
      it.origen = viejo.origen;
      ['foto', 'foto_ind', 'indico'].forEach(function (k) { if (viejo[k] && !it[k]) it[k] = viejo[k]; });
      // Lo que ya estaba (aunque sea "no sabe") y la IA devolvió vacío se conserva: antes, "2 frascos de krytantek" volvía a preguntar cuántas pastillas trae la caja de otro
      ['mg', 'forma', 'x_caja', 'por_dia', 'cajas', 'unidad', 'presentacion', 'principio'].forEach(function (k) { if (viejo[k] != null && viejo[k] !== '' && (it[k] == null || it[k] === '')) it[k] = viejo[k]; });
      const igual = rcPorDiaNum_(it.por_dia) === rcPorDiaNum_(viejo.por_dia) && String(it.mg || '') === String(viejo.mg || '');
      if (viejo.nuevo != null) it.nuevo = igual ? viejo.nuevo : (viejo.nuevo === true ? true : null);
    });
    // La IA devuelve la lista entera: si se olvidó de alguno y el paciente no pidió sacar nada, ese queda (antes desaparecía sin que lo pidiera)
    if (!(paso === 'corregir_lista' && st.cincoN) && !/\b(sac|saq|quit|borr|elimin|dej[eoa]|ya no|no (lo|la|los|las) (necesito|tomo|uso|quiero)|sin el|sin la|no va|no van|no exist|repetid|repit|repet|duplicad|dos veces|de mas|sobra|no corresponde|no es (un )?remedio|\w+ no\s*$)/.test(norm_(texto))) {
      st.lista.forEach(function (v, i) { if (usados.indexOf(v) < 0 && !nueva.some(function (it) { return norm_(it.droga) === norm_(v.droga) || rcMismo_(v, it); })) nueva.splice(Math.min(i, nueva.length), 0, v); });
    }
    // Se vuelve a preguntar solo lo que falta y antes no faltaba (un remedio nuevo, o uno que cambió): elegir 5 de la lista preguntaba "cuántas
    // pastillas trae la caja" de los 6 que quedaban, cuando ya se había pasado por eso (caso real: "Ya se lo dije muchas veces")
    const nuevoFalta = function (it) { const v = it._viejo != null ? st.lista[it._viejo] : null, f = rcFaltas_(it); return v ? f.filter(function (k) { return rcFaltas_(v).indexOf(k) < 0; }) : f; };
    const incompleto = nueva.filter(function (it) { return nuevoFalta(it).length; });
    st.lista = nueva.filter(function (it) { return !nuevoFalta(it).length; });
    nueva.forEach(function (it) { delete it._viejo; });
    if (incompleto.length) { delete st.dudaN; st.cola = incompleto.concat(st.cola); st.paso = 'item'; rcSeguir_(ctx, st, 'Anoté el cambio.'); return true; }
    if (!st.lista.length) { st.paso = 'item'; rcGuardar_(c, st); botText_(ctx, 'La lista quedó vacía. Mándeme una foto de la caja o escríbame el nombre del remedio.'); return true; }
    // Pidió un cambio y la lista quedó igual: no se le reenvía la misma lista como si se hubiera cambiado algo (caso real: "El primer medicamento que me
    // anotó es Salbutamol en aerosol dos cajas" y volvió la lista idéntica). Se pregunta una vez; si sigue sin entenderse, va a Natalia como lo dijo.
    if (firma(st.lista) === antes) {
      if (!st.dudaN) {
        st.dudaN = 1; st.paso = 'corregir_lista'; rcGuardar_(c, st);
        const du = String(r.duda || '').trim();
        botText_(ctx, du && /\?\s*$/.test(du) ? sinVoseo_(du) : 'No entendí qué cambiar. Dígame el número del remedio en la lista y qué hay que hacer. Por ejemplo: "sacar el 1" o "del 3 son 2 cajas".');
        return true;
      }
      const yaNota = (st.notas || []).length > 0 && st.notaCorta;
      st.noPudoN = (Number(st.noPudoN) || 0) + 1;
      delete st.dudaN;
      if (rcTrabada_(st)) { rcFrustrada_(ctx, st, texto); return true; } // no se insiste más: pasa a Natalia
      st.notas = (st.notas || []).concat([texto.slice(0, 200)]).slice(-5);
      // Ya se le mostró la lista con "No pude hacer ese cambio": no se repite entera (caso real: la misma lista de 11 remedios salió 3 veces)
      if (yaNota) { st.paso = 'final'; rcGuardar_(c, st); botButtons_(ctx, 'Eso también se lo paso a Natalia tal como me lo dijo, y ella lo corrige. ¿Le mando la solicitud?', [{ id: 'rc_env', title: 'Sí, enviar' }, { id: 'rc_corrl', title: 'Corregir' }]); return true; }
      st.notaCorta = true;
      rcResumen_(ctx, st, 'No pude hacer ese cambio, pero se lo paso a Natalia tal como me lo dijo.');
      return true;
    }
    delete st.dudaN;
    rcResumen_(ctx, st);
    return true;
  }
  return false;
}

/** Confirmó la lista: se guarda la solicitud y va el mail de resumen. */
function rcEnviar_(ctx, st, pre) {
  const c = ctx.c, d = datos_(c);
  const n = st.dias === '' || st.dias === 'no sabe' ? null : Number(st.dias);
  const prioridad = n === null ? '' : n === 0 ? 'sin medicación' : n <= 7 ? 'alta' : 'normal';
  d.receta = d.receta || {};
  d.receta.medicamentos = st.lista.map(function (it, i) { return (i + 1) + '. ' + rcTexto_(it) + (it.origen === 'foto' ? ' [foto]' : ''); }).join('\n');
  if (st.dias === '' || st.dias == null) delete d.receta.dias_restantes; // no se preguntó y no lo dijo: en el mail no va "null días"
  else d.receta.dias_restantes = (st.dias === 'no sabe' ? 'no sabe' : n === 0 ? 'no le queda' : n === 1 ? '1 día' : n + ' días') + ' (dijo: "' + st.diasTxt + '")';
  d.receta.prioridad = prioridad;
  // Cambios (remedio nuevo, otra dosis, uno que dejó) o primera vez por el bot: la Dra. lo aprueba antes de que Natalia haga la receta
  const nuevos = st.lista.filter(function (it) { return it.nuevo === true; }), quitados = (st.quitados || []).concat(st.suspendidos || []);
  const aprobar = nuevos.length > 0 || quitados.length > 0;
  if (aprobar) d.receta.aprobacion_dra = 'pendiente: ' + nuevos.map(rcNom_).concat(quitados.map(function (q) { return 'dejó ' + q; })).join(', ');
  // Primera receta por el chat: todos cuentan como nuevos, pero no hay que decirle "remedios nuevos o cambios" (una paciente con la medicación de siempre contestó "no hay ningún remedio nuevo")
  const antPrev = d._receta_ant || null; // 1.9.514: la misma lista mandada de nuevo en pocas horas (caso real 16/12, segundo "Sí, enviar" con la lista ya enviada)
  const dobleMin = antPrev && Date.now() - (Number(antPrev.ts) || 0) < 6 * 3600 * 1000 && rcMismaLista_(antPrev.lista || [], st.lista) ? Math.round((Date.now() - Number(antPrev.ts)) / 60000) : -1;
  if (dobleMin >= 0) { try { logError_(c.wa_id, 'receta_doble_envio', 'hace ' + dobleMin + ' min', st.lista.map(rcNom_).join(', ')); } catch (e) {} }
  d._receta_ant = { ts: Date.now(), id: st.id || '', primera: !(st.ant || []).length, lista: st.lista.map(function (it) { const x = JSON.parse(JSON.stringify(it)); ['foto', 'foto_ind', 'nuevo', 'cajas_auto', 'sugerido', 'formas', 'ej_mg', '_pq', '_pxc', '_pmg', 'mgDif', 'xOpc', 'noCont'].forEach(function (k) { delete x[k]; }); return x; }) }; // la próxima vez: "¿Sigue con la misma medicación?"
  if (st.masDe5) { try { etiquetaBot_(c.wa_id, 'Revisar Dra.'); } catch (e) { console.error('etiqueta 5: ' + e); } } // 1.9.513: más de 5 sin atención
  delete d._receta; delete d._receta_pedida; // la receta se manda: lo que había nombrado al pedirla ya no hace falta
  c.datos = JSON.stringify(d); delete c._datos;
  const alertas = [];
  (st.notas || []).forEach(function (n) { alertas.push('El paciente pidió: "' + n + '"'); });
  const exM = rcExclVigentes_(st);
  if (exM.length) alertas.push('Nombró y no se pidió: ' + exM.map(function (e) { return e.droga + ' (' + (RC_EXCL_MAIL[e.motivo] || RC_EXCL_MAIL.no_pide) + ')'; }).join(', ') + '. Se le avisó en la lista.');
  if (prioridad === 'sin medicación') alertas.push('Sin medicación: dijo "' + st.diasTxt + '".');
  else if (prioridad === 'alta') alertas.push('Le quedan menos de 7 días: dijo "' + st.diasTxt + '".');
  if (dobleMin >= 0) alertas.unshift('Posible solicitud repetida: la misma lista ya se mandó hace ' + dobleMin + ' minutos. Revisar que no se hagan dos veces.');
  if (st.masDe5) alertas.unshift('Pidió más de 5 remedios sin haberse atendido con la Dra. y no tiene indicación de todos: lo revisa la Dra. antes de hacer las recetas (etiqueta Revisar Dra.).');
  else if (st.lista.length > 5 && !rcAtendido_(c)) alertas.push('Más de 5 remedios y todavía no se atendió con la Dra.: no eligió cuáles 5. Revisar con el paciente.');
  if (st.analisis === 'no') alertas.push('Diabetes: no mandó análisis de este año. Revisar el padrón de diabetes.');
  if (st.analisis === 'si') alertas.push('Diabetes: mandó análisis (adjuntos).');
  if (aprobar) alertas.unshift(rcMotivoAprobacion_(nuevos, st.quitados || [], st.suspendidos || [], !!st.ant));
  st.lista.forEach(function (it) {
    if (RC_PSICO.test(it.droga)) alertas.push(it.droga + ': psicotrópico (receta especial).' + (it.nuevo === true ? ' Es nuevo o cambió: en general lo receta el psiquiatra; la Dra. solo si hace falta o es urgente.' : ''));
    if (it.mgPami && it.foto !== 'si' && it.mg !== 'única') alertas.push(it.droga + ': la concentración (' + it.mg + ') salió del listado de PAMI (es la única que cubre), el paciente no la dijo. Revisar.');
    if (it.mgDif) alertas.push(it.droga + ': ' + it.mgDif + '. Se pidió con la concentración del paciente: revisar la dosis.');
    if (Array.isArray(it.xOpc) && it.xOpc.length && !String(it.x_caja || '').trim()) alertas.push(it.droga + ': se vende x' + it.xOpc.join(', x') + ' (hoja Medicamentos) y el paciente no dijo cuál usa' + (it.por_dia ? '; toma ' + it.por_dia + ' por día' : '') + '. Elegir la caja.');
    if (it.drogaConf) alertas.push(it.droga + ': la droga se leyó de la foto de la caja y no está en la hoja Medicamentos. A confirmar cómo se escribe.');
    if (it.mgIA && it.foto !== 'si') alertas.push(it.droga + ': la concentración (' + it.mg + ') la propuso la IA, el paciente no la dijo. Revisar (y confirmarla en la hoja Medicamentos).');
    // Foto de la caja, quién lo indicó y la indicación del médico ya se ven en la tabla (columnas Foto y Cambio, en rojo si faltan): no van como aviso, que con 7 remedios eran 12 cartelitos amarillos (Nico, 3 de diciembre)
    if (it.nuevo === true && it.foto_ind === 'no sabe' && RC_PSICO.test(it.droga)) alertas.push(it.droga + ': no mandó la indicación del médico. Se le recomendó sacar turno con su psiquiatra.');
    const NC = { forma: 'si son pastillas, gotas u otra cosa', mg: 'los miligramos', x_caja: 'cuántas trae la caja', por_dia: 'cuántas toma por día', cajas: 'cuántas cajas por mes', indico: 'quién se lo indicó' };
    if (Array.isArray(it.noCont) && it.noCont.length) { const nc = it.noCont.map(function (k) { return NC[k] || k; }); alertas.push(it.droga + ': no contestó ' + (nc.length > 1 ? nc.slice(0, -1).join(', ') + ' ni ' + nc[nc.length - 1] : nc[0]) + ' (se le preguntó y contestó otra cosa). Completar con el paciente.'); }
    const noSabe = ['forma', 'mg', 'x_caja', 'por_dia', 'cajas'].filter(function (k) { return it[k] === 'no sabe' && (it.noCont || []).indexOf(k) < 0; }).map(function (k) { return k === 'forma' ? 'si son pastillas, gotas u otra cosa' : k === 'mg' ? 'los miligramos' : k === 'x_caja' ? 'cuántas trae la caja' : k === 'cajas' ? 'cuántas cajas necesita por mes' : 'cuántas toma por día'; });
    if (noSabe.length) alertas.push(it.droga + ': no sabe ' + (noSabe.length > 1 ? noSabe.slice(0, -1).join(', ') + ' ni ' + noSabe[noSabe.length - 1] : noSabe[0]) + '.'); // un aviso por remedio, no uno por dato
    if (Number(it.cajas) > 3) alertas.push(it.droga + ': ' + it.cajas + ' ' + rcUnidad_(it, it.cajas) + ' por mes.');
  });
  c._mailReceta = {
    adjuntos: (st.fotos || []).map(function (m) { return { m: m, n: (st.fotosNom || {})[m] || 'Foto' }; }),
    prefijo: (st.masDe5 ? 'Revisar Dra. - ' : '') + (st.frustrada ? 'Paciente confundida - ' : '') + (st.incompleta ? 'Receta incompleta - ' : '') + (aprobar ? 'Revisar cambios - ' : '') + (prioridad === 'sin medicación' ? 'Sin medicación - ' : prioridad === 'alta' ? 'Le quedan menos de 7 días - ' : ''),
    aprobar: aprobar,
    urgente: prioridad === 'sin medicación',
    alertas: alertas,
    filas: st.lista.map(function (it, i) { return [String(i + 1), [rcNom_(it), it.mg && it.mg !== 'no sabe' ? it.mg : ''].filter(String).join(' '), (it.presentacion && !RC_PASTILLA.test(String(it.forma || '')) ? it.presentacion : [it.forma, it.x_caja && it.x_caja !== 'no sabe' ? (RC_PASTILLA.test(it.forma) ? 'x' + it.x_caja : it.x_caja) : ''].filter(String).join(' ')), it.cajas && it.cajas !== 'no sabe' ? it.cajas + ' ' + rcUnidad_(it, it.cajas) : (it.cajas || ''), it.por_dia && it.por_dia !== 'no sabe' ? it.por_dia : '', it.foto === 'si' ? 'sí' : 'falta', it.nuevo === true ? 'nuevo' + (it.indico ? ' (' + (it.indico === 'no sabe' ? 'no dijo quién lo indicó' : it.indico) + (it.indico !== 'Dra. Angel' ? (it.foto_ind === 'si' ? ', con indicación' : ', sin indicación') : '') + ')' : '') : 'igual que antes']; })
  };
  cerrarTramite_(ctx, 'receta', (pre ? pre + '\n\n' : '') + (st.frustrada ? txt_('receta_frustrada') : st.incompleta ? txt_('receta_incompleta') : aprobar && !(st.ant || []).length ? 'Listo, le pasé su solicitud a Natalia. Como es la primera vez que pide recetas por este chat, revisa cada remedio en el sistema antes de hacerlas. Le escribimos por este chat cuando estén las recetas.' : aprobar ? 'Listo, le pasé su solicitud a Natalia. Como hay remedios nuevos o cambios, los revisa y, si hace falta, los consulta con la Dra. Le escribimos por este chat cuando estén las recetas.' : 'Listo, le pasé su solicitud a Natalia. Le escribimos por este chat cuando estén las recetas.'));
}

function cerrarTramite_(ctx, t, respuesta) {
  const c = ctx.c;
  const cat = catalogo_();
  guardarSolicitud_(c, t, ctx._sinMail ? 'presencial en pausa: tiene que volver a escribir' : 'nueva', '');
  if (t === 'primera_vez') { const idP = (datos_(c)[ID_TRAMITE] = datos_(c)[ID_TRAMITE] || {}); if (!/^si/i.test(String(idP.ficha_clinica || ''))) { idP.ficha_clinica = 'si (bot ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy') + ')'; if (idP.nombre_apellido) guardarPaciente_(c, idP); } }
  // El pedido ya se mandó: el cierre confirma, no pregunta ("¿Quiere que le avisemos a Natalia?"). Si la IA cerró con una pregunta (salvo "¿algo más?"), va el cierre fijo.
  if (t === 'derivacion_especialista') respuesta = txt_('cierre_derivacion'); // cierre fijo (antes ofrecía también una orden de estudios: se sacó, confundía)
  else if (respuesta && (/\?/.test(respuesta) && !/algo m[aá]s\s*[^?]{0,20}\?\s*$/i.test(respuesta))) {
    const dst = String((cat[t] || {}).destino || 'Pablo');
    respuesta = txt_(dst === 'Natalia' ? 'cierre_natalia' : dst === 'Adriana' ? 'cierre_adriana' : 'cierre_pablo');
  }
  if (respuesta) botText_(ctx, respuesta);
  const id = datos_(c)[ID_TRAMITE] || {};
  if (!ctx._sinMail) mailSolicitud_(ctx, t, cat[t].destino === 'Natalia' ? '' : cat[t].destino); // el mail completo (pedido, resumen, paciente) también para Pablo y la Dra.: antes les llegaba solo "los datos están en la hoja S_"
  const d = datos_(c);
  if (!ctx._sinMail) { try { turnoFaltaMarcar_(c, t, d, id); } catch (e) { console.error('turno falta: ' + e); } }
  // Registro corto del pedido: el trámite se borra del chat, pero si otro día pregunta por él ("Pablo no me escribió") el bot tiene que saber que ya lo pidió
  try {
    const val = d[t] || {};
    const res = Object.keys(val).filter(function (k) { const v = String(val[k] || '').trim(); return v && v.length <= 60; }).slice(0, 3).map(function (k) { return k + ': ' + val[k]; }).join(', ');
    const lim = Date.now() - 60 * 86400000;
    const ped = (Array.isArray(d._pedidos) ? d._pedidos : []).filter(function (x) { return Number(x.ts) > lim; });
    if (!ctx._sinMail) ped.push({ t: t, ts: Date.now(), a: cat[t].destino, r: res }); // sin mail no quedó pedido: si vuelve a escribir, el bot no le tiene que decir que ya lo pidió
    d._pedidos = ped.slice(-5);
  } catch (e) { console.error('pedidos: ' + e); }
  if (t === 'primera_vez' || t === FICHA_T) delete d._notas; // la ficha ya está: las notas no hacen falta
  if (d._instr && d._instr.tr === t) delete d._instr; // la instrucción del hub era para esta gestión: ya terminó
  delete d[t]; // queda en la hoja de solicitudes; el chat se libera para otro pedido
  if (d._junto) delete d._junto[t];
  c.datos = JSON.stringify(d); delete c._datos;
  // Solicitudes por gestionar: si pidió varias cosas, al cerrar una se le ofrece seguir con la siguiente (por la prioridad que mostró)
  // Un turno ya pedido no deja otro turno en la cola: primera vez y control son el mismo turno visto de dos lados (un familiar aclaró
  // "es el mismo turno presencial" y el bot igual le ofreció "el turno de control").
  const cola = pendientesList_(c).map(function (x) { return turnoCorrecto_(c, x); }).filter(function (x, i, v) { return x !== t && cat[x] && x !== FICHA_T && v.indexOf(x) === i && !(esTurno_(t) && esTurno_(x)); });
  c.tramite = ''; c.pendientes = cola.length ? JSON.stringify(cola) : '';
  c.ia_turnos = 0;
  c.nota = 'cerrado:' + t; // para que la IA no lo vuelva a empezar si después dice "gracias"
  // Sigue directo con el próximo pedido, sin "¿Seguimos con eso ahora?" (un mensaje cobrado por pedido, Nico 2 de diciembre). Solo desde la charla
  // del bot (no desde el hub) y una vez por ejecución; PEDIDO_ENCADENAR = no vuelve a preguntar con botones.
  if (cola.length && ctx._enPaso && !ctx._encadeno && !/^no/i.test(prop_('PEDIDO_ENCADENAR'))) {
    ctx._encadeno = true;
    const sigT = cola.shift();
    c.pendientes = cola.length ? JSON.stringify(cola) : '';
    c.tramite = sigT; c.nota = ''; c.ia_turnos = 1; c._sigueAuto = sigT;
    c.datos = JSON.stringify(d); delete c._datos;
    try { pasoIA_(ctx); } catch (e) { console.error('encadenar: ' + e); logError_(c.wa_id, 'encadenar', sigT, String(e)); }
    delete c._sigueAuto;
  } else if (cola.length) {
    d._sig = { t: cola[0], ts: Date.now() }; c.datos = JSON.stringify(d); delete c._datos;
    botButtons_(ctx, txt_('seguir_pedido').replace('{tramite}', etiquetaPedido_(cola[0])), [{ id: 'sig_si', title: 'Sí, sigamos' }, { id: 'sig_no', title: 'Ahora no' }]);
  }
  pruebaAviso_(ctx);
}
/** Si ya se sabe que se atendió con la Dra., un "turno de primera vez" es de control (caso Mirian: pidió turno al principio, después dijo que sí se atendió,
 *  y al retomar la cola el bot siguió con la primera vez). */
function esTurno_(t) { return t === 'primera_vez' || t === 'control'; }
/** TURNOS_PRESENCIALES = no: por ahora no se dan turnos presenciales (diciembre 2026, la agenda 2027 de la Dra. se está armando). Lo maneja el equipo desde Config. */
function presencialPausa_() { return /^no/i.test(String(prop_('TURNOS_PRESENCIALES') || '').trim()); }
/** Eligió presencial con los presenciales en pausa: se guarda lo que dio (en primera vez, la ficha), no le llega nada a Pablo, el chat queda con la
 *  etiqueta "Presencial 2027" para ubicarlo después, y se le pide que escriba más adelante (un solo mensaje). */
/** 1.9.491: "¿Antes no hay?", "¿no hay nada antes?", "¿y para enero?": pregunta por un turno presencial más cercano. */
function presencialPreguntaAntes_(t) {
  const s = String(t || '').trim(); if (!s) return false;
  return /\?\s*$/.test(s) || /^¿/.test(s) || /^(?:y )?(?:antes|no hay|hay (?:algo|alg[uú]n)|para cu[aá]ndo|cu[aá]ndo)\b/i.test(s);
}
function turnoPresencialEspera_(ctx, t) {
  const c = ctx.c;
  logError_(c.wa_id, 'presencial_pausa', t, String(((datos_(c)[t]) || {}).modalidad || ''));
  try { etiquetaBot_(c.wa_id, 'Presencial 2027'); } catch (e) { console.error('etiqueta presencial: ' + e); }
  ctx._sinMail = true;
  try { cerrarTramite_(ctx, t, [txt_('turno_presencial_espera'), t === 'primera_vez' ? txt_('turno_presencial_espera_ficha') : ''].filter(String).join(' ')); }
  finally { ctx._sinMail = false; }
}
/** El bot pone una etiqueta en el chat (una sola celda, como hubSetEtiqueta). Solo si el chat no tiene otra: no pisa lo que puso el equipo. */
function etiquetaBot_(wa, etiqueta) {
  if (typeof EX_SIN_ESCRIBIR !== 'undefined' && EX_SIN_ESCRIBIR) return;
  const f = chatRow_(wa); if (!f) return;
  const col = COL_ETIQ + 1;
  if (f.sh.getMaxColumns() < col || f.sh.getLastColumn() < col) return;
  if (String(f.sh.getRange(f.row, col).getValue() || '').trim()) return;
  f.sh.getRange(f.row, col).setValue(etiqueta);
  try { bump_(); } catch (e) {}
}
function turnoCorrecto_(c, t) {
  if (t !== 'primera_vez') return t;
  const at = String(((datos_(c)[ID_TRAMITE]) || {}).atendido_dra || '');
  return /^si/i.test(at) ? 'control' : t;
}
/** Pasa lo cargado del turno de primera vez al de control (modalidad, días...) y cambia el trámite. */
function pasarAControl_(c, cat) {
  const d = datos_(c), pv = d.primera_vez || {}, campos = ((cat.control || {}).campos || []).map(function (f) { return f.campo; });
  d.control = d.control || {};
  Object.keys(pv).forEach(function (k) { if (campos.indexOf(k) >= 0 && !String(d.control[k] || '').trim()) d.control[k] = pv[k]; });
  // Lo de la ficha que ya contestó (peso, estado civil...) pasa a la ficha: antes se borraba con el turno de primera vez
  const cF = ((cat[FICHA_T] || {}).campos || []).map(function (f) { return f.campo; });
  if (cF.length) Object.keys(pv).forEach(function (k) { if (cF.indexOf(k) >= 0 && String(pv[k] || '').trim()) { d[FICHA_T] = d[FICHA_T] || {}; if (!String(d[FICHA_T][k] || '').trim()) d[FICHA_T][k] = pv[k]; } });
  delete d.primera_vez;
  c.tramite = 'control'; c.datos = JSON.stringify(d); delete c._datos;
  logError_(c.wa_id, 'primera_vez_a_control', '', 'Ya se atendió con la Dra.: el turno pasa a control');
}
/** "la solicitud de recetas", "el turno de primera vez": para la pregunta de seguir con lo siguiente. */
function etiquetaPedido_(t) {
  const M = { receta: 'la solicitud de recetas', primera_vez: 'el turno de primera vez', control: 'el turno de control', estudios: 'la orden de estudios', derivacion_especialista: 'la derivación al especialista', otra_orden: 'la otra orden que pidió', insumos: 'la solicitud de pañales o apósitos', traslado: 'la solicitud de traslado' };
  return M[t] || 'lo de ' + etiquetaTramite_(t).toLowerCase();
}
/** Arma la cola de solicitudes por gestionar con lo que la IA leyó en la charla: en el orden de prioridad que mostró el paciente,
 *  sin la que está en curso ni la que espera la ficha. Lo que ya estaba en la cola y la IA no nombró queda al final. */
/** Las recetas van siempre al final: es lo más largo (remedios, cajas, fotos) y si se traba, lo demás ya le llegó a Natalia. */
function recetaAlFinal_(arr) { const a = (arr || []).filter(function (x) { return x !== 'receta'; }); if ((arr || []).indexOf('receta') >= 0) a.push('receta'); return a; }
/** Pidió varias cosas juntas y la IA eligió empezar por la receta: ¿por cuál otra se empieza? '' si no corresponde (la receta ya estaba en curso, o no pidió otra cosa). */
function otroAntesDeReceta_(c, d, cat, r) {
  if (String(r.tramite || '').trim() !== 'receta' || c.tramite === 'receta' || !cat.receta) return '';
  try { if (rcEstado_(c)) return ''; } catch (e) {} // ya mandó la lista o las fotos de la receta: se sigue con eso
  if (c.tramite === FICHA_T && d._espera && d._espera !== 'receta') return '';
  const hoy = Date.now() - 12 * 3600000, hechos = (Array.isArray(d._pedidos) ? d._pedidos : []).filter(function (x) { return Number(x.ts) > hoy; }).map(function (x) { return x.t; });
  const ped = (Array.isArray(r.pedidos) ? r.pedidos : []).map(String);
  return ped.filter(function (x) { return x !== 'receta' && cat[x] && x !== ID_TRAMITE && !(cat[x] || {}).ficha && hechos.indexOf(x) < 0; })[0] || '';
}
/** 1.9.499: "necesito una receta" y "necesito un turno con la dra" en dos mensajes seguidos: la IA tomó la receta y el turno no quedó en ningún lado
 *  (caso real, 16/12). Si lo que escribió desde el último mensaje del bot pide un turno (no con otra entidad) y no hay ningún turno en curso, en la cola,
 *  esperando la ficha ni en lo que devolvió la IA, se suma a los pedidos: control si ya se sabe que se atendió con la Dra., si no primera vez (cuando se
 *  sepa que sí, pasa a control). Registro turno_encolado_codigo. */
function turnoSinCola_(c, d, cat, r, msgs) {
  const ms = msgs || []; const us = [];
  for (let i = ms.length - 1; i >= 0 && ms[i].role === 'user'; i--) if (typeof ms[i].content === 'string') us.unshift(ms[i].content);
  const frase = us.map(function (u) { return norm_(u); }).filter(function (t) { return /\bturnos?\b/.test(t) && RE_PIDE_TURNO.test(t) && !turnoDeOtro_(t) && !/\b(cancelar|suspender|no puedo ir)\b/.test(t); })[0];
  if (!frase) return false;
  const ped = Array.isArray(r.pedidos) ? r.pedidos.map(String) : [];
  const hay = [String(r.tramite || ''), String(c.tramite || ''), String(d._espera || '')].concat(ped, pendientesList_(c)).some(esTurno_);
  if (hay) return false;
  const at = String(((d[ID_TRAMITE] || {}).atendido_dra) || '');
  const t = /^s/i.test(at) ? 'control' : 'primera_vez';
  if (!cat[t]) return false;
  const act = String(r.tramite || c.tramite || '');
  r.pedidos = (act && ped.indexOf(act) < 0 ? [act] : []).concat(ped, [t]);
  logError_(c.wa_id, 'turno_encolado_codigo', t, short_(frase, 120));
  return true;
}
function colaPedidos_(c, d, cat, r) {
  const ped = (Array.isArray(r.pedidos) ? r.pedidos : []).map(String).filter(function (x, i, a) { return cat[x] && x !== ID_TRAMITE && !(cat[x] || {}).ficha && a.indexOf(x) === i; });
  // Un solo pedido distinto del trámite en curso también va a la cola: "necesito recetas" en medio de la ficha llegaba como pedidos = [receta] y se perdía
  if (ped.length < 2 && !pendientesList_(c).length && !(c.tramite && ped.length === 1 && ped[0] !== c.tramite)) return;
  const hoy = Date.now() - 12 * 3600000, hechos = (Array.isArray(d._pedidos) ? d._pedidos : []).filter(function (x) { return Number(x.ts) > hoy; }).map(function (x) { return x.t; });
  const actual = String(r.tramite || c.tramite || ''), espera = String(d._espera || '');
  const conTurno = [actual, espera, String(c.tramite || '')].concat(hechos).some(esTurno_); // ya hay un turno en curso o pedido hoy: no se encola el otro tipo
  const fuera = function (x) { return x === actual || x === espera || x === c.tramite || hechos.indexOf(x) >= 0 || (conTurno && esTurno_(x)); };
  const cola = ped.filter(function (x) { return !fuera(x); });
  pendientesList_(c).forEach(function (x) { if (cola.indexOf(x) < 0 && !fuera(x) && cat[x]) cola.push(x); });
  const colaF = recetaAlFinal_(cola);
  c.pendientes = colaF.length ? JSON.stringify(colaF) : '';
}

/** La IA, sin nada que resumir, a veces devuelve un relleno ("<UNKNOWN>", "N/A", "desconocido"): eso no es un resumen y llegó así al mail. */
function resumenVacio_(t) { return /^[<\[(]?\s*(unknown|n\/?a|none|null|undefined|sin (datos|informaci[oó]n)|desconocido|no hay (datos|informaci[oó]n))\s*[>\])]?\.?$/i.test(String(t || '').trim()) || /^<[^<>]{0,40}>$/.test(String(t || '').trim()); }
/** Resumen de una o dos líneas de lo que pide el paciente, para el mail y el mensaje a la Dra. Si la IA falla, los datos sueltos. */
function resumenSolicitud_(c, t, val) {
  const crudo = Object.keys(val).filter(function (k) { return String(val[k] || '').trim(); }).map(function (k) { return k.replace(/_/g, ' ') + ': ' + val[k]; }).join('; ');
  try {
    const msgs = iaHistorial_(c.wa_id, Number(c.sesion_ts) || 0, 30);
    const charla = msgs.map(function (m) { return (m.role === 'user' ? 'Paciente o familiar: ' : 'Asistente: ') + (typeof m.content === 'string' ? m.content : ''); }).join('\n').slice(-6000);
    const herr = { name: 'resumen', description: 'Resumen para el equipo.', input_schema: { type: 'object', properties: { resumen: { type: 'string' } }, required: ['resumen'] } };
    const sistema = 'Sos parte del equipo de un consultorio médico. Escribí en una o dos oraciones, en tercera persona y sin datos de identificación, qué pide el paciente y por qué, con los detalles útiles para gestionarlo (por ejemplo: "Necesita kinesiología cerca de su casa por una operación de cadera; no puede trasladarse lejos"). Solo lo que se dijo, sin inventar. Resumí solo el pedido: no incluyas datos de la ficha clínica (antecedentes, vacunas, hábitos, alimentación, autonomía, caídas, con quién vive) aunque aparezcan en la charla. Si el trámite es la primera vez, sí podés mencionar el motivo de la consulta.';
    const r = iaLlamar_(c.wa_id, iaModelo_(), sistema, [herr], [{ role: 'user', content: 'Trámite: ' + t + '\nDatos: ' + crudo + '\n\nCharla:\n' + charla }], 'resumen');
    const rs = String((r && r.resumen) || '').trim();
    if (rs && !resumenVacio_(rs)) return rs;
  } catch (e) { console.error('resumen: ' + e); }
  return crudo || 'Sin datos cargados.';
}

/** Mail a Natalia con la solicitud completa: datos con los nombres del formulario, resumen, y links para consultar a la Dra. y para pedirle al paciente lo que falte. */
/** Turno de primera vez o control: los datos que Pablo carga en su sistema para dar el turno, en el orden de su formulario. Lo que la charla
 *  no trae (sexo, estado civil, escolaridad, domicilio) sale de la ficha: la que completó el bot o la de la hoja Fichas. Lo que falta se ve
 *  en rojo. [etiqueta, valor, resaltado]. null para los demás trámites. */
function turnoDatos_(c, t, d, id, val) {
  if (t !== 'primera_vez' && t !== 'control') return null;
  const fc = d[FICHA_T] || {};
  let fh = null;
  const deFicha = function (k) {
    const v = String(val[k] || fc[k] || (d.primera_vez || {})[k] || '').trim();
    if (v) return v;
    if (fh === null) { fh = {}; try { const ff = id.nro_afiliado ? fichaFila_(id, Number(d._frow) || 0) : null; if (ff) fh = ff.o; } catch (e) {} }
    return String(fh[k] || '').trim();
  };
  const afil = id.nro_afiliado ? id.nro_afiliado + (id.par ? '/' + id.par : '') : '';
  const tel = deFicha('telefono'), wa = telChat_(c.wa_id);
  return [
    // sin DNI (fuera de cápita) Pablo carga 111111: no hace falta pedirlo
    ['Nombre y apellido', id.nombre_apellido || ''], ['DNI', id.dni || deFicha('dni') || '111111 (Sin DNI - extra cápita)'], ['Fecha de nacimiento', id.fecha_nacimiento || deFicha('fecha_nacimiento')],
    ['Sexo', deFicha('sexo')], ['Estado civil', deFicha('estado_civil')], ['Escolaridad', deFicha('escolaridad')],
    ['Teléfono', tel && tel.replace(/\D/g, '').slice(-8) !== String(c.wa_id).slice(-8) ? tel + ' (WhatsApp: ' + wa + ')' : wa],
    ['Domicilio', deFicha('direccion')], ['Afiliado PAMI', afil],
    // Pablo carga el correo del paciente y, por las dudas, el del referente (Nico, 4 de diciembre). Ya se piden: el del paciente al identificarse y el del referente en la ficha
    ['Correo', String(id.mail || '').trim() || deFicha('mail')], ['Referente', [deFicha('referente'), deFicha('referente_tel')].filter(String).join(', ')], ['Correo del referente', deFicha('referente_mail')],
    ['Modalidad', String(val.modalidad || '').trim(), true], ['Disponibilidad', String(val.disponibilidad || '').trim(), true]
  ];
}
/** Datos de la tarjeta del turno que salen de la ficha. Si al mandar el turno faltaban, se anotan: un caso real (control con dos derivaciones en cola)
 *  mandó el mail a Pablo con sexo, estado civil, escolaridad y domicilio en "falta", y la ficha se completó después, para las derivaciones. */
const TURNO_DE_FICHA = [['sexo', 'Sexo'], ['estado_civil', 'Estado civil'], ['escolaridad', 'Escolaridad'], ['direccion', 'Domicilio'], ['referente_mail', 'Correo del referente']];
function turnoFaltaMarcar_(c, t, d, id) {
  if (t !== 'primera_vez' && t !== 'control') return;
  const val = d[t] || {}, filas = turnoDatos_(c, t, d, id, val) || [];
  const f = TURNO_DE_FICHA.filter(function (x) { return filas.some(function (r) { return r[0] === x[1] && !String(r[1] || '').trim(); }); }).map(function (x) { return x[0]; });
  if (f.length) d._turnoFalta = { t: t, ts: Date.now(), f: f, mod: String(val.modalidad || ''), disp: String(val.disponibilidad || '') };
  else delete d._turnoFalta;
}
/** Lo que faltaba ya está (en la charla o en la hoja Fichas): un mail corto a Pablo con eso, sin escribirle al paciente. Sale cuando está todo,
 *  o con lo que haya cuando se cierra el pedido que se está haciendo. Pasados 7 días se olvida. Solo mail (Brevo): no suma mensajes de WhatsApp. */
function turnoFaltaCompletar_(ctx, d, id, cierra) {
  const tf = d._turnoFalta, c = ctx.c;
  if (!tf || Date.now() - Number(tf.ts || 0) > 7 * 86400000) { delete d._turnoFalta; return ''; }
  if (c.tramite !== FICHA_T && FICHA_PARA.indexOf(c.tramite) < 0 && !cierra) return ''; // la ficha se llena en estos trámites: en los demás no se lee la hoja
  const filas = turnoDatos_(c, tf.t, d, id, { modalidad: tf.mod, disponibilidad: tf.disp }) || [];
  const hay = TURNO_DE_FICHA.filter(function (x) { return tf.f.indexOf(x[0]) >= 0; }).map(function (x) { const r = filas.filter(function (y) { return y[0] === x[1]; })[0]; return [x[1], r ? String(r[1] || '').trim() : '']; });
  const ya = hay.filter(function (x) { return x[1]; });
  if (!ya.length || (ya.length < hay.length && !cierra)) return '';
  const resto = hay.filter(function (x) { return !x[1]; }).map(function (x) { return x[0].toLowerCase(); });
  const tipo = tf.t === 'primera_vez' ? 'primera vez' : 'control';
  const extra = ['Lo que faltaba en el mail del turno (' + tipo + '), ya completado en la ficha:'].concat(ya.map(function (x) { return x[0] + ': ' + x[1]; }))
    .concat(resto.length ? ['Sigue faltando: ' + resto.join(', ') + '.'] : []).join('\n');
  delete d._turnoFalta;
  if (typeof EX_SIN_ESCRIBIR !== 'undefined' && EX_SIN_ESCRIBIR) return extra; // en un examen no sale nada
  notify_(ctx, 'Datos para el turno', 'Pablo', extra);
  return extra;
}
/** Título de un campo en el mail cuando el nombre interno no se entiende (Nico: "incontinencia" en los pañales es la cantidad por día).
 *  Solo cambia lo que se ve: la columna de la hoja sigue igual. */
const TITULO_MAIL = { incontinencia: 'Cantidad' };
function mailSolicitud_(ctx, t, destino) { // destino: Natalia (por defecto), Adriana o Pablo (desde el hub)
  const c = ctx.c;
  try {
    const cat = catalogo_();
    const d = datos_(c), id = d[ID_TRAMITE] || {}, val = d[t] || {};
    const nombreT = t === 'otra_orden' && String(val.que_necesita || '').trim() ? String(val.que_necesita).trim() : etiquetaTramite_(t); // "otra orden" no le dice nada a nadie: va lo que pidió
    const resumen = c._solTexto ? String(c._solTexto) : c._sinResumen ? '' : resumenSolicitud_(c, t, val);
    const limTxt = /^\d{4}-\d{2}-\d{2}$/.test(String(c._solLimite || '')) ? String(c._solLimite).split('-').reverse().join('/') : '';
    const solNum = String(c._solId || '').trim();
    const turno = turnoDatos_(c, t, d, id, val); // primera vez y control: todo lo que Pablo carga para dar el turno, sin escribirle al paciente
    const enTurno = turno ? { modalidad: 1, disponibilidad: 1 } : {};
    const lineas = camposPedido_(cat, t).filter(function (f) { return String(val[f.campo] || '').trim() && !enTurno[f.campo]; }).map(function (f) { return '- ' + (TITULO_MAIL[f.campo] || f.campo.replace(/_/g, ' ')).toLowerCase() + ': ' + val[f.campo]; });
    if (String(val._sintomas || '').trim()) lineas.push('- contó: ' + val._sintomas); // síntomas que contó al pedir el turno (sintomasTurno_) o cualquier otro pedido (sintomasPedido_, 1.9.514)
    if (t === 'primera_vez') lineas.push('- ficha clínica: ' + (/^si/i.test(String(id.ficha_clinica || '')) ? 'completa (en la hoja Fichas)' : 'incompleta'));
    const extrasR = c._soloArmar && t !== 'primera_vez' ? Object.keys(val).filter(function (k) { return !/^(solicitud|fecha_limite)$/.test(k) && k.charAt(0) !== '_' && String(val[k] || '').trim() && !cat[t].campos.some(function (f) { return f.campo === k; }); }) : []; // reenvío armado con la fila: también las columnas que no están en la hoja Trámites
    extrasR.forEach(function (k) { lineas.push('- ' + k.replace(/_/g, ' ') + ': ' + val[k]); });
    if (c._mailReceta) ['medicamentos', 'dias_restantes', 'prioridad', 'aprobacion_dra'].forEach(function (k) { if (String(val[k] || '').trim()) lineas.push('- ' + k.replace(/_/g, ' ') + ': ' + val[k]); }); // recetas por chat: la lista no es un campo de la hoja
    const afil = id.nro_afiliado ? id.nro_afiliado + (id.par ? '/' + id.par : '') : '';
    const hub = prop_('HUB_URL');
    const telDra = String(prop_('TEL_DRA') || '').replace(/\D/g, '');
    const txtDra = 'Dra., tengo este caso.\nPaciente: ' + (id.nombre_apellido || '(sin nombre)') + (afil ? ' (afiliado ' + afil + ')' : '') + '\nSolicita: ' + nombreT + '\nDetalle: ' + resumen + '\n\nFalta / consulta: ';
    const txtPac = 'Hola, le escribe ' + (destino === 'Pablo' ? 'Pablo' : destino === 'Adriana' ? 'el equipo' : 'Natalia') + ' del consultorio de la Dra. Angel por su solicitud de ' + nombreT + '. Para completarla necesitamos: ';
    const cuerpo = [
      'Solicita: ' + nombreT + (solNum ? ' (pedido #' + solNum + ')' : ''),
      turno ? '\nPARA DAR EL TURNO\n' + turno.map(function (x) { return '- ' + x[0] + ': ' + (x[1] || '(falta)'); }).join('\n') + '\n' : '',
      limTxt ? 'Fecha límite: ' + limTxt : '',
      resumen ? (c._solTexto ? 'Solicitud: ' : 'Resumen: ') + resumen : '',
      '',
      'PACIENTE',
      '- Nombre y apellido: ' + (id.nombre_apellido || ''),
      '- DNI: ' + (id.dni || ''),
      '- Fecha de nacimiento: ' + (id.fecha_nacimiento || ''),
      '- Número de afiliado PAMI: ' + afil,
      '- Teléfono de contacto: ' + telChat_(c.wa_id),
      '- Correo electrónico: ' + (id.mail || ''),
      id.quien_escribe && !/^paciente/i.test(id.quien_escribe) ? '- Escribe: ' + id.quien_escribe : '',
      id.ficha_similar ? '- Ojo: ' + id.ficha_similar + '. Revisar si es la misma persona.' : '',
      id.verif_afiliado === 'FUERA_PADRON' ? '- Extra cápita: el afiliado no figura en el padrón de cápita.' : id.verif_afiliado === 'NOMBRE_DISTINTO' ? '- Ojo: el número de afiliado no coincide con el nombre en el padrón.' : '',
      c._fichaCompletada ? '- Ficha clínica: la teníamos y el bot completó lo que faltaba (hoja Fichas).' : c._fichaNueva ? '- Ficha clínica: la completó por el bot recién (hoja S_' + FICHA_T + ').' : /^si/i.test(String(id.ficha_clinica || '')) ? '- Ficha clínica: ' + (/planilla/.test(id.ficha_clinica) ? 'ya la tenemos (hoja Fichas)' : 'completada por el bot ' + String(id.ficha_clinica).replace(/^si\s*\(bot\s*|\)$/g, '')) : '',
      '',
      'PEDIDO'
    ].concat(lineas).concat([
      '',
      hub ? 'Ver el chat (fotos incluidas): ' + linkHub_(hub, c.wa_id, 'Natalia') : 'Chat: https://wa.me/' + c.wa_id,
      telDra ? 'Consultar a la Dra.: https://wa.me/' + telDra + '?text=' + encodeURIComponent(txtDra) : '',
      'Pedirle al paciente lo que falta: ' + (hub ? linkHub_(hub, c.wa_id, 'Natalia', txtPac) : 'https://wa.me/' + c.wa_id + '?text=' + encodeURIComponent(txtPac))
    ]).filter(function (x, i, a) { return x !== '' || (a[i - 1] !== '' && i > 0); }).join('\n');
    const mr = c._mailReceta || null; // recetas por chat: prioridad, alertas y la lista como tabla
    // Asunto corto, primero lo que es: "Receta - Mirian Benitez #REC-3 (le quedan menos de 7 días)"
    const modA = turno ? String(val.modalidad || '').trim().toLowerCase() : '';
    const marcas = [modA, c._solActualiza ? 'actualización' : '', mr ? String(mr.prefijo || '').replace(/\s*-\s*$/, '').split(/\s+-\s+/).join(', ').toLowerCase() : '', limTxt ? 'antes del ' + limTxt.slice(0, 5) : ''].filter(String);
    const asunto = (TEST_CHAT ? '[TEST] ' : '') + mayus_(nombreT) + ' - ' + (id.nombre_apellido || '+' + c.wa_id) + (solNum ? ' #' + solNum : '') + (marcas.length ? ' (' + marcas.join(', ') + ')' : '');
    let html = '';
    try {
      const E = function (x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
      const fila = function (k, v) { return String(v || '').trim() ? '<tr><td style="padding:3px 12px 3px 0;color:#6b7280;vertical-align:top;white-space:nowrap">' + E(k) + '</td><td style="padding:3px 0;color:#111827">' + E(v) + '</td></tr>' : ''; };
      const aviso = function (txt) { return /^(REQUIERE APROBACI|REVISAR EN EL SISTEMA)/.test(txt) ? '<div style="margin:0 0 10px;padding:10px 12px;background:#fdecec;border-left:4px solid #b42318;border-radius:4px;color:#7a1610;font-size:14px;line-height:1.45"><b>' + E(txt.split('\n')[0]) + '</b>' + txt.split('\n').slice(1).map(function (l) { return '<br>' + E(l).replace(/^(Motivos?:)/, '<b>$1</b>'); }).join('') + '</div>' : '<div style="margin:0 0 10px;padding:8px 12px;background:#fff7e0;border-left:3px solid #e0a800;border-radius:4px;color:#7a5b00;font-size:13px">' + E(txt) + '</div>'; };
      const linkChat = hub ? linkHub_(hub, c.wa_id, 'Natalia') : 'https://wa.me/' + c.wa_id;
      const linkDra = telDra ? 'https://wa.me/' + telDra + '?text=' + encodeURIComponent(txtDra) : '';
      const linkPac = hub ? linkHub_(hub, c.wa_id, 'Natalia', txtPac) : 'https://wa.me/' + c.wa_id + '?text=' + encodeURIComponent(txtPac);
      const boton = function (href, txt, relleno) { return href ? '<a href="' + E(href) + '" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600;text-decoration:none;' + (relleno ? 'background:#0f5c4d;color:#ffffff;border:1px solid #0f5c4d' : 'background:#ffffff;color:#0f5c4d;border:1px solid #0f5c4d') + '">' + E(txt) + '</a>' : ''; };
      const tarjeta = function (titulo, cont) { return '<div style="margin:0 0 14px;padding:14px 16px;border:1px solid #e5e7eb;border-radius:10px;background:#ffffff"><div style="margin:0 0 8px;font-size:11px;letter-spacing:.08em;font-weight:700;color:#0f5c4d;text-transform:uppercase">' + titulo + '</div>' + cont + '</div>'; };
      const alertas = [];
      if (mr) alertas.push.apply(alertas, mr.alertas || []);
      if (limTxt) alertas.unshift('Fecha límite: ' + limTxt + '.');
      if (id.ficha_similar) alertas.push('Ojo: ' + id.ficha_similar + '. Revisar si es la misma persona.');
      if (id.verif_afiliado === 'FUERA_PADRON') alertas.push('Extra cápita: el afiliado no figura en el padrón de cápita.');
      if (id.control) alertas.push('Control del afiliado: ' + id.control);
      else if (id.verif_afiliado === 'NOMBRE_DISTINTO') alertas.push('Ojo: el número de afiliado no coincide con el nombre en el padrón.');
      const fichaTxt = c._fichaCompletada ? 'La teníamos y el bot completó lo que faltaba (hoja Fichas)' : c._fichaNueva ? 'La completó por el bot recién (hoja S_' + FICHA_T + ')' : /^si/i.test(String(id.ficha_clinica || '')) ? (/planilla/.test(id.ficha_clinica) ? 'Ya la tenemos (hoja Fichas)' : 'Completada por el bot ' + String(id.ficha_clinica).replace(/^si\s*\(bot\s*|\)$/g, '')) : '';
      let pedido = camposPedido_(cat, t).filter(function (f) { return String(val[f.campo] || '').trim() && !enTurno[f.campo]; }).map(function (f) { const k = TITULO_MAIL[f.campo] || f.campo.replace(/_/g, ' '); return fila(k.charAt(0).toUpperCase() + k.slice(1), val[f.campo]); }).join('');
      if (t === 'primera_vez') pedido += fila('Ficha clínica', /^si/i.test(String(id.ficha_clinica || '')) ? 'Completa (en la hoja Fichas)' : 'Incompleta');
      pedido += extrasR.map(function (k) { const kk = k.replace(/_/g, ' '); return fila(kk.charAt(0).toUpperCase() + kk.slice(1), val[k]); }).join('');
      if (mr && (mr.filas || []).length) {
        const th = function (x) { return '<td style="padding:4px 10px 4px 0;color:#6b7280;font-size:12px;border-bottom:1px solid #e5e7eb">' + E(x) + '</td>'; };
        const td = function (x) { const falta = /^falta$|sin indicación|no dijo quién/.test(String(x)); return '<td style="padding:5px 10px 5px 0;color:' + (falta ? '#b42318' : '#111827') + ';vertical-align:top;border-bottom:1px solid #f3f4f6">' + E(x) + '</td>'; }; // lo que falta, en rojo: reemplaza los avisos amarillos de cada remedio
        pedido = '<tr>' + ['#', 'Medicamento', 'Presentación', 'Por mes', 'Por día', 'Foto', 'Cambio'].map(th).join('') + '</tr>' + mr.filas.map(function (f) { return '<tr>' + f.map(td).join('') + '</tr>'; }).join('') +
          '</table><table style="border-collapse:collapse;font-size:14px;margin-top:10px">' + fila('Le quedan', val.dias_restantes) + fila('Prioridad', val.prioridad);
      }
      html = '<div style="background:#f3f4f6;padding:16px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.45">' +
        '<div style="max-width:560px;margin:0 auto">' +
        '<div style="margin:0 0 14px;padding:16px 18px;border-radius:10px;background:' + (mr && mr.urgente ? '#9b1c1c' : '#0f5c4d') + ';color:#ffffff"><div style="font-size:12px;opacity:.8">Nueva solicitud</div><div style="font-size:19px;font-weight:700;margin-top:2px">' + E(nombreT) + '</div><div style="font-size:14px;margin-top:4px;opacity:.95">' + E(id.nombre_apellido || '(sin nombre)') + (afil ? ' · afiliado ' + E(afil) : '') + '</div></div>' +
        '<div style="margin:0 0 6px">' + boton(linkChat, 'Ver el chat', true) + boton(linkDra, 'Consultar a la Dra.', false) + boton(linkPac, 'Pedirle al paciente lo que falta', false) + '</div>' +
        alertas.map(aviso).join('') +
        (turno ? tarjeta('Para dar el turno', '<table style="border-collapse:collapse;font-size:14px">' + turno.map(function (x) {
          return '<tr><td style="padding:3px 12px 3px 0;color:#6b7280;vertical-align:top;white-space:nowrap">' + E(x[0]) + '</td><td style="padding:3px 0;' + (x[1] ? 'color:#111827' + (x[2] ? ';font-weight:700' : '') : 'color:#b42318') + '">' + E(x[1] || 'falta') + '</td></tr>';
        }).join('') + '</table>') : '') +
        (resumen ? tarjeta(c._solTexto ? 'Solicitud' : 'Resumen', '<div style="color:#111827;white-space:pre-wrap">' + E(resumen) + '</div>') : '') +
        tarjeta('Paciente', '<table style="border-collapse:collapse;font-size:14px">' + fila('Nombre y apellido', id.nombre_apellido) + fila('DNI', id.dni) + fila('Fecha de nacimiento', id.fecha_nacimiento) + fila('Afiliado PAMI', afil) + fila('Teléfono', telChat_(c.wa_id)) + fila('Correo', id.mail) + (id.quien_escribe && !/^paciente/i.test(id.quien_escribe) ? fila('Escribe', id.quien_escribe) : '') + fila('Ficha clínica', fichaTxt) + '</table>') +
        (pedido ? tarjeta('Pedido', '<table style="border-collapse:collapse;font-size:14px">' + pedido + '</table>') : '') +
        '</div></div>';
    } catch (eh) { console.error('mail html: ' + eh); logError_(c.wa_id, 'mail_html', '', eh + ' ' + String(eh && eh.stack || '').slice(0, 300)); html = ''; }
    const adjR = adjuntosMail_(c, mr); // las fotos y archivos que mandó al chat desde que empezó la gestión (y las de las cajas de la receta)
    const paraR = destino && destino !== 'Natalia' ? mailDestino_(destino) : mr && mr.aprobar && /^s[ií]/i.test(prop_('RECETA_MAIL_DRA')) ? [mailDestino_('Natalia'), mailDestino_('Adriana')].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(',') : mailDestino_('Natalia'); // con cambios, a la Dra. solo con RECETA_MAIL_DRA=si: Natalia revisa en el sistema y le consulta lo que no se pueda
    if (c._soloArmar) { c._mailArmado = { to: paraR, subject: asunto, body: cuerpo, htmlBody: html }; return; } // reenvío de una solicitud vieja: solo se arma, no se manda
    mailLog_(c.wa_id, t, { to: paraR, subject: asunto, body: cuerpo, htmlBody: html, _adj: adjR }); // para poder reenviarlo desde el hub
    if (html) {
      try { mail_({ to: paraR, subject: asunto, body: cuerpo, htmlBody: html, _adj: adjR }); }
      catch (em) { logError_(c.wa_id, 'mail_html_envio', '', String(em)); mail_(paraR, asunto, cuerpo); }
    } else mail_(paraR, asunto, cuerpo);
    copiaTodo_(paraR, quienDestino_(destino || 'Natalia'), asunto, cuerpo, html, adjR); // la copia dice a quién fue de verdad (desde el hub puede ir a Pablo o a la Dra.)
    c.ultima_notif_ts = Date.now();
    if (!destino || destino === 'Natalia') encuestaProgramar_(ctx, t); // las que arma el bot (y las del hub para Natalia)
  } catch (e) {
    console.error('mailSolicitud: ' + e);
    notify_(ctx, 'Nueva solicitud: ' + t.replace(/_/g, ' '), 'Natalia', 'Los datos están en la hoja S_' + t + '. (No se pudo armar el mail completo: ' + e + ')');
  }
}

/** El aviso rojo del mail de receta: qué pide y, en otra línea, por qué ("Motivo:", o "Motivos:" con uno por línea). */
function rcMotivoAprobacion_(nuevos, quitados, suspendidos, hayAnterior) {
  const quien = function (it) { return rcNom_(it) + (rcVentaLibre_(it) && !it.indico ? ', de venta libre (no se le preguntó quién lo indicó)' : it.indico === 'no sabe' ? ', sin decir quién lo indicó' : it.indico ? ', indicado por ' + (/^dra\b/i.test(it.indico) ? 'la ' + it.indico : /^(dr\b|m[eé]dico)/i.test(it.indico) ? 'el ' + it.indico : it.indico) : ''); };
  const mot = [];
  if (nuevos.length) mot.push((hayAnterior ? 'Remedio nuevo o con cambios respecto de la receta anterior: ' : 'Es su primera receta por el bot, así que todos los remedios cuentan como nuevos: ') + nuevos.map(quien).join('; ') + '.');
  if (quitados.length) mot.push('Dice que dejó de tomar: ' + quitados.join(', ') + '.');
  if (suspendidos.length) mot.push('La indicación del médico dice suspender: ' + suspendidos.join(', ') + '.');
  return 'REVISAR EN EL SISTEMA antes de hacer la receta. Si no se puede, consultar a la Dra.\n' + (mot.length === 1 ? 'Motivo: ' + mot[0] : 'Motivos:\n' + mot.map(function (m) { return '- ' + m; }).join('\n'));
}

/* ===================== Mails de solicitudes: registro y reenvío desde el hub ===================== */

const H_MAILLOG = ['ts', 'fecha', 'wa_id', 'tramite', 'para', 'asunto', 'mail', 'ref'];
/** Guarda el mail de una solicitud tal cual se armó (con los adjuntos), para poder reenviarlo desde el hub. ref: hoja#fila si es un reenvío. */
function mailLog_(wa, t, opt, ref) {
  try {
    let j = ref ? '' : JSON.stringify(opt);
    if (j.length > 48000) { const o2 = JSON.parse(j); delete o2.htmlBody; j = JSON.stringify(o2); } // una celda llega a 50.000 letras: si no entra, queda el texto
    hoja_(ss_(), 'MailsSolicitudes', H_MAILLOG, ['TODO']).appendRow([Date.now(), Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), String(wa), t, String(opt.to || ''), String(opt.subject || ''), j, ref || '']);
  } catch (e) { console.error('mailLog: ' + e); }
}
/** "2026-11-28 13:14" -> minutos (para comparar fechas de la misma hoja sin depender de la zona horaria). */
function minutosDe_(f) {
  if (f instanceof Date) f = Utilities.formatDate(f, TZ, 'yyyy-MM-dd HH:mm');
  const m = String(f || '').match(/(\d{4})-(\d{2})-(\d{2})\D+(\d{1,2}):(\d{2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000 : 0;
}
/** Los mails guardados de un chat. La columna del mail (hasta 50.000 letras por fila) se lee solo en las filas de este chat. */
function mailLogLeer_(wa) {
  const sh = ss_().getSheetByName('MailsSolicitudes');
  if (!sh || sh.getLastRow() < 2) return [];
  const n = sh.getLastRow() - 1, a = sh.getRange(2, 1, n, 6).getValues(), refs = sh.getRange(2, 8, n, 1).getValues();
  const out = [];
  a.forEach(function (r, i) {
    if (String(r[2]) !== String(wa)) return;
    out.push({ fila: i + 2, ts: Number(r[0]) || 0, min: minutosDe_(r[1]), fecha: String(r[1]), wa: String(r[2]), t: String(r[3]), para: String(r[4]), asunto: String(r[5]), json: '', ref: String(refs[i][0] || '') });
  });
  out.forEach(function (x) { if (!x.ref) x.json = String(sh.getRange(x.fila, 7, 1, 1).getValues()[0][0] || ''); }); // los reenvíos no guardan el mail
  return out;
}
/** El mail original de una solicitud: el del mismo trámite y chat, mandado hasta 15 minutos después de guardarla. */
function mailDeSolicitud_(log, t, fecha) {
  const m = minutosDe_(fecha);
  // hasta 3 horas después: si la solicitud se actualizó (misma fila, mail "Actualización"), se reenvía el último mail, el que tiene todo
  return log.filter(function (x) { return !x.ref && x.t === t && x.json && x.min >= m - 2 && x.min <= m + 185; }).pop() || null;
}

/** Solicitudes de este chat (hojas S_), las más nuevas primero, con el estado de su mail. */
function hubSolicitudes(wa) {
  assertOwner_();
  wa = String(wa || '').replace(/\D/g, '');
  const ss = ss_(), cat = catalogo_(), out = [];
  let log = []; try { log = mailLogLeer_(wa); } catch (e) {}
  let cola = [];
  try { const shC = ss.getSheetByName('ColaMails'); if (shC && shC.getLastRow() >= 2) cola = shC.getRange(2, 2, shC.getLastRow() - 1, 1).getValues().map(function (r) { try { return JSON.parse(r[0]).subject || ''; } catch (e) { return ''; } }); } catch (e) {}
  ss.getSheets().forEach(function (sh) {
    const n = sh.getName();
    if (!/^S_/.test(n) || sh.getLastRow() < 2) return;
    const t = n.slice(2), v = sh.getDataRange().getValues(), hd = v[0].map(String);
    const ix = function (k) { return hd.indexOf(k); };
    const iW = ix('wa_id'), iF = ix('fecha'), iE = ix('estado'), iN = ix('nombre_apellido'), iI = ix('id');
    if (iW < 0) return;
    for (let r = 1; r < v.length; r++) {
      if (String(v[r][iW]).replace(/\D/g, '') !== wa) continue;
      const fecha = iF >= 0 ? (v[r][iF] instanceof Date ? Utilities.formatDate(v[r][iF], TZ, 'yyyy-MM-dd HH:mm') : String(v[r][iF])) : '';
      const resumen = hd.map(function (h, j) { return COLS_FIJAS_SOLICITUD.indexOf(h) < 0 && h && String(v[r][j]).trim() ? h.replace(/_/g, ' ') + ': ' + String(v[r][j]).replace(/\s+/g, ' ').slice(0, 80) : ''; }).filter(String).slice(0, 3).join(' · ');
      const m = mailDeSolicitud_(log, t, fecha), ref = n + '#' + (r + 1);
      const re = log.filter(function (x) { return x.ref === ref; });
      out.push({ hoja: n, fila: r + 1, id: iI >= 0 ? String(v[r][iI] || '') : '', tramite: t, etiqueta: etiquetaTramite_(t), fecha: fecha, min: minutosDe_(fecha), estado: iE >= 0 ? String(v[r][iE]) : '', nombre: iN >= 0 ? String(v[r][iN]) : '', resumen: resumen,
        destino: (cat[t] || {}).destino || '', mail: m ? { para: m.para, enCola: cola.indexOf(m.asunto) >= 0 } : null, reenvios: re.length, ultimoReenvio: re.length ? re[re.length - 1].fecha + ' a ' + re[re.length - 1].para : '' });
    }
  });
  out.sort(function (a, b) { return b.min - a.min; });
  return { ok: true, items: out.slice(0, 40) };
}

/** Reenvía (o manda por primera vez) el mail de una solicitud: a = 'Natalia' | 'Adriana' | 'Pablo' | 'yo'. Sale ya, desde la cuenta de quien usa el hub (no pasa por la cola).
 *  Si hay mail guardado se manda igual, con sus adjuntos; si no (solicitudes viejas o cargadas por el equipo), se arma con los datos de la fila. Una solicitud de prueba va solo al mail de avisos. */
/** Hub, "Ver solicitudes": borra una solicitud de su hoja S_ (cargada por error, repetida o de prueba). Solo si es de este chat. */
function hubEliminarSolicitud(wa, hoja, fila) {
  assertOwner_();
  wa = String(wa || '').replace(/\D/g, '');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ss_().getSheetByName(String(hoja || ''));
    fila = Number(fila);
    if (!/^S_/.test(String(hoja)) || !sh || !(fila >= 2 && fila <= sh.getLastRow())) return { ok: false, error: 'No encontré esa solicitud.' };
    const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), iW = hd.indexOf('wa_id');
    if (iW < 0 || String(sh.getRange(fila, iW + 1).getValue()).replace(/\D/g, '') !== wa) return { ok: false, error: 'Esa solicitud no es de este chat (puede que la lista esté vieja: cerrala y abrila de nuevo).' };
    sh.deleteRow(fila);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function hubReenviarSolicitud(wa, hoja, fila, a, nota) {
  assertOwner_();
  wa = String(wa || '').replace(/\D/g, '');
  const sh = ss_().getSheetByName(String(hoja || ''));
  fila = Number(fila);
  if (!/^S_/.test(String(hoja)) || !sh || !(fila >= 2 && fila <= sh.getLastRow())) return { ok: false, error: 'No encontré esa solicitud.' };
  const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), row = sh.getRange(fila, 1, 1, hd.length).getValues()[0];
  const o = {}; hd.forEach(function (h, i) { if (h) o[h] = row[i] instanceof Date ? Utilities.formatDate(row[i], TZ, 'yyyy-MM-dd HH:mm') : String(row[i] == null ? '' : row[i]).trim(); });
  if (String(o.wa_id || '').replace(/\D/g, '') !== wa) return { ok: false, error: 'Esa solicitud no es de este chat.' };
  const t = String(hoja).slice(2), test = o.estado === 'test';
  const yo = function () { let m = ''; try { m = Session.getActiveUser().getEmail(); } catch (e) {} return m || notifyTo_(); };
  const para = test ? notifyTo_() : a === 'yo' ? yo() : a === 'Natalia' ? (prop_('MAIL_NATALIA') || prop_('MAIL_PABLO') || notifyTo_()) : a === 'Adriana' ? (prop_('MAIL_ADRIANA') || notifyTo_()) : (prop_('MAIL_PABLO') || notifyTo_());
  let opt = null;
  try { const m = mailDeSolicitud_(mailLogLeer_(wa), t, o.fecha); if (m) opt = JSON.parse(m.json); } catch (e) { opt = null; }
  const E = function (x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  if (!opt) { // no hay mail guardado (solicitudes de antes del mail completo): se arma el mismo mail completo con los datos de la fila
    try {
      const cat0 = catalogo_();
      if (cat0[t]) {
        const idR = {}, valR = {};
        hd.forEach(function (h) { if (!h || !String(o[h] || '').trim() || /^(fecha|id|estado|wa_id|motivo)$/.test(h)) return; if (COLS_FIJAS_SOLICITUD.indexOf(h) >= 0) idR[h] = o[h]; else valR[h] = o[h]; });
        if (idR.fecha_nacimiento) idR.fecha_nacimiento = String(idR.fecha_nacimiento).replace(/\s+00:00$/, '');
        const dR = {}; dR[ID_TRAMITE] = idR; dR[t] = valR;
        const cR = { wa_id: wa, datos: JSON.stringify(dR), _soloArmar: true, _solId: String(o.id || ''), _sinResumen: !String(valR.solicitud || '').trim(), _solTexto: String(valR.solicitud || '').trim(), _solLimite: String(valR.fecha_limite || '') };
        const destR = String((cat0[t] || {}).destino || 'Natalia');
        const testAntes = TEST_CHAT; TEST_CHAT = test;
        try { mailSolicitud_({ c: cR }, t, destR === 'Natalia' ? '' : destR); } finally { TEST_CHAT = testAntes; }
        if (cR._mailArmado) opt = cR._mailArmado;
      }
    } catch (e) { console.error('reenvío armado: ' + e); }
  }
  if (!opt) { // último recurso: la fila tal cual
    const hub = prop_('HUB_URL');
    const lineas = hd.filter(function (h) { return h && h !== 'wa_id' && String(o[h] || '').trim(); }).map(function (h) { return [h.replace(/_/g, ' '), o[h]]; });
    const link = hub ? linkHub_(hub, wa, firmaDe_(a === 'yo' ? 'Natalia' : a)) : 'https://wa.me/' + wa;
    opt = { subject: (test ? '[TEST] ' : '') + mayus_(etiquetaTramite_(t)) + ' - ' + (o.nombre_apellido || '+' + wa),
      body: lineas.map(function (x) { return x[0] + ': ' + x[1]; }).join('\n') + '\nWhatsApp: +' + wa + '\n\nAbrir el chat: ' + link,
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#111827"><table style="border-collapse:collapse">' + lineas.map(function (x) { return '<tr><td style="padding:3px 12px 3px 0;color:#6b7280;vertical-align:top;white-space:nowrap">' + E(x[0]) + '</td><td style="padding:3px 0">' + E(x[1]).replace(/\n/g, '<br>') + '</td></tr>'; }).join('') +
        '<tr><td style="padding:3px 12px 3px 0;color:#6b7280">WhatsApp</td><td>+' + E(wa) + '</td></tr></table><p><a href="' + E(link) + '">Abrir el chat</a></p></div>' };
  }
  nota = String(nota || '').trim().slice(0, 1000);
  const pre = nota ? 'Nota del equipo: ' + nota : 'Recordatorio de esta solicitud (' + (o.fecha || '') + ').';
  opt.subject = (test || /^\[TEST\]/.test(opt.subject) ? '[TEST] ' : '') + 'Recordatorio: ' + String(opt.subject || '').replace(/^(\[TEST\]\s*)?(Recordatorio:\s*)?(\[TEST\]\s*)?/, '');
  opt.body = pre + '\n\n' + String(opt.body || '');
  if (opt.htmlBody) opt.htmlBody = '<div style="margin:0 0 12px;padding:10px 12px;background:#fff7e0;border-left:4px solid #e0a800;border-radius:4px;color:#5c4400;font-family:Arial,sans-serif;font-size:14px;font-weight:600">' + E(pre).replace(/\n/g, '<br>') + '</div>' + opt.htmlBody;
  opt.to = para; delete opt.cc; delete opt.bcc; delete opt.attachments;
  opt.name = String(prop_('MAIL_NOMBRE') || 'Consultorio Dra. Angel');
  const resp = String(prop_('MAIL_RESPONDER') || '').trim(); if (resp) opt.replyTo = resp; else delete opt.replyTo;
  const nAdj = (opt._adj || []).length, adjCopia = (opt._adj || []).slice(); // conAdjuntos_ borra _adj al mandar: la copia usa los que había
  const copia = function () { if (a !== 'yo' && !test) try { copiaTodo_(para, quienDestino_(a), opt.subject, opt.body, opt.htmlBody, adjCopia); } catch (e) { console.error('copia reenvío: ' + e); } }; // la copia a MAIL_TODO también en los reenvíos
  if (!mailCuentaOk_() && colaViva_()) { // la cuenta del consultorio vacía la cola cada minuto: que salga desde ella
    try { colaMailAgregar_(JSON.stringify(opt)); mailLog_(wa, t, { to: para, subject: opt.subject }, hoja + '#' + fila); copia(); return { ok: true, para: para, desde: mailCuenta_(), cola: true, test: test, adjuntos: nAdj, adjFaltan: 0 }; }
    catch (e) { console.error('cola reenvío: ' + e); }
  }
  try {
    const listo = conAdjuntos_(opt);
    mandarMail_(listo);
    mailLog_(wa, t, { to: para, subject: opt.subject }, hoja + '#' + fila);
    copia();
    let desde = ''; try { desde = Session.getEffectiveUser().getEmail(); } catch (e) {}
    const faltan = nAdj - ((listo.attachments || []).length);
    return { ok: true, para: para, desde: desde, test: test, adjuntos: nAdj, adjFaltan: faltan > 0 ? faltan : 0 };
  } catch (e) { return { ok: false, error: 'No se pudo mandar: ' + e }; }
}

/* ===================== Solicitudes, pacientes y adjuntos ===================== */

/** Una hoja por trámite (S_primera_vez, S_insumos...): una fila por pedido, una columna por campo. */
/** Número de pedido: prefijo del trámite y el siguiente número de esa hoja ("REC-15"). Va en el asunto del mail para que cada pedido sea su propia
 *  conversación en Gmail (antes todos los "Nueva solicitud: primera vez" se apilaban en una sola). */
const SOL_PREFIJO = { receta: 'REC', primera_vez: 'PV', control: 'CTL', estudios: 'EST', derivacion_especialista: 'DER', otra_orden: 'ORD', insumos: 'INS', traslado: 'TRA', ficha_clinica: 'FIC' };
function solicitudId_(sh, hd, t) {
  const pre = SOL_PREFIJO[t] || String(t).replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase();
  const cI = hd.indexOf('id'), n = sh.getLastRow();
  let max = 0;
  if (cI >= 0 && n >= 2) sh.getRange(2, cI + 1, n - 1, 1).getValues().forEach(function (r) { const m = String(r[0] || '').match(/-(\d+)$/); if (m && Number(m[1]) > max) max = Number(m[1]); });
  return pre + '-' + (max + 1);
}
/** Con el candado general si corre en un turno con candado por paciente (escribe en una hoja compartida). */
function guardarSolicitud_() { const a = arguments; try { paso_('guardar la solicitud'); } catch (x) {} return conCandado_(function () { return guardarSolicitud__sinCandado.apply(null, a); }); }
function guardarSolicitud__sinCandado(c, t, estado, motivo) {
  try {
    const cat = catalogo_();
    if (!cat[t]) return;
    const d = datos_(c);
    const id = d[ID_TRAMITE] || {}, val = d[t] || {};
    const campos = cat[t].campos.map(function (f) { return f.campo; });
    Object.keys(val).forEach(function (k) { if (k.charAt(0) !== '_' && campos.indexOf(k) < 0 && String(val[k] || '').trim()) campos.push(k); }); // datos que arma el código (por ejemplo la lista de recetas)
    const headers = COLS_FIJAS_SOLICITUD.concat(campos);
    const sh = hoja_(ss_(), 'S_' + t, null, ['TODO']);
    const actual = sh.getLastRow() >= 1 ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String) : [];
    headers.forEach(function (h) { if (actual.indexOf(h) < 0) actual.push(h); });
    sh.getRange(1, 1, 1, actual.length).setValues([actual]).setFontWeight('bold');
    const fila = actual.map(function (h) {
      if (h === 'fecha') return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
      if (h === 'id') return ''; // se completa abajo (nuevo o el de la fila que se actualiza)
      if (h === 'estado') return TEST_CHAT ? 'test' : estado; // modo test: que el equipo no la tome como real
      if (h === 'wa_id') return String(c.wa_id);
      if (h === 'motivo') return motivo || '';
      if (h === 'en_padron') return id.en_padron || '' ;
      if (id[h] !== undefined && COLS_FIJAS_SOLICITUD.indexOf(h) >= 0) return String(id[h]);
      return val[h] !== undefined ? String(val[h]) : '';
    });
    // La misma persona y el mismo trámite en las últimas 3 horas (contestó algo después del cierre y se volvió a cerrar, o se derivó lo que ya
    // estaba anotado): se actualiza esa fila en vez de agregar otra. Antes quedaban repetidas.
    const ultima = sh.getLastRow(), cW = actual.indexOf('wa_id'), cF = actual.indexOf('fecha'), cE = actual.indexOf('estado'), cM = actual.indexOf('motivo');
    let previa = 0;
    if (ultima >= 2 && cW >= 0 && cF >= 0) {
      const desde = Math.max(2, ultima - 49), vals = sh.getRange(desde, 1, ultima - desde + 1, actual.length).getValues(), lim = Date.now() - 3 * 3600000;
      for (let i = vals.length - 1; i >= 0 && !previa; i--) {
        if (String(vals[i][cW]) !== String(c.wa_id)) continue;
        const f = vals[i][cF] instanceof Date ? vals[i][cF].getTime() : Date.parse(String(vals[i][cF]).replace(' ', 'T') + ':00-03:00');
        if (f >= lim && !/^(cerrada|resuelta|hecha|lista)$/i.test(String(vals[i][cE]))) { previa = desde + i; c._solFila = vals[i]; }
      }
    }
    const cI = actual.indexOf('id');
    if (previa) {
      const vieja = c._solFila; delete c._solFila;
      if (cI >= 0 && !String(vieja[cI] || '').trim()) vieja[cI] = solicitudId_(sh, actual, t);
      c._solId = cI >= 0 ? String(vieja[cI]) : '';
      const nueva = fila.map(function (v, k) {
        if (k === cF) return vieja[k] || v; // la fecha queda la del primer pedido
        if (k === cE) return estado === 'derivada' || String(vieja[k]) === 'derivada' ? (TEST_CHAT ? 'test' : 'derivada') : (String(vieja[k]) || v);
        if (k === cM) return [String(vieja[k] || ''), String(v || '')].filter(String).filter(function (x, n, a) { return a.indexOf(x) === n; }).join(' | ');
        return String(v || '').trim() ? v : vieja[k]; // lo nuevo completa o corrige; lo que no vino se mantiene
      });
      sh.getRange(previa, 1, 1, nueva.length).setValues([nueva]);
      pintarVerif_(sh.getRange(previa, 1, 1, nueva.length), id.verif_afiliado);
      c._solActualiza = true;
      return { fila: previa, actualizada: true };
    }
    if (cI >= 0) fila[cI] = solicitudId_(sh, actual, t);
    c._solId = cI >= 0 ? String(fila[cI]) : '';
    sh.appendRow(fila);
    pintarVerif_(sh.getRange(sh.getLastRow(), 1, 1, fila.length), id.verif_afiliado);
    delete c._solActualiza;
    return { fila: sh.getLastRow(), actualizada: false };
  } catch (e) { logError_(c.wa_id, 'solicitud', '', String(e)); }
}

/** Con el candado general si corre en un turno con candado por paciente (escribe en una hoja compartida). */
function guardarPaciente_() { const a = arguments; return conCandado_(function () { return guardarPaciente__sinCandado.apply(null, a); }); }
function guardarPaciente__sinCandado(c, id) {
  try {
    const sh = sheet_('Pacientes');
    const n = sh.getLastRow();
    const fila = [String(c.wa_id), id.nombre_apellido || '', id.fecha_nacimiento || '', id.nro_afiliado || '', id.par || '', id.dni || '', id.cuit || '', id.en_padron || '', id.mail || '', id.quien_escribe || '', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), id.verif_afiliado || '', id.atendido_dra || '', id.ficha_clinica || ''];
    if (sh.getLastColumn() < H_PAC.length) sh.getRange(1, 1, 1, H_PAC.length).setValues([H_PAC]).setFontWeight('bold');
    const pintar = function (row) { pintarVerif_(sh.getRange(row, 1, 1, fila.length), id.verif_afiliado); };
    if (n >= 2) {
      const v = sh.getRange(2, 1, n - 1, 5).getValues();
      const afil = String(id.nro_afiliado || ''), nom = norm_(id.nombre_apellido), parN = String(id.par || '').replace(/\D/g, '');
      // Misma persona: mismo WhatsApp y mismo afiliado (con el mismo par, si los dos lo tienen: titular y pareja comparten los 12 dígitos), o mismo nombre con el afiliado vacío o igual
      const iguales = [];
      v.forEach(function (r, i) {
        if (String(r[0]) !== String(c.wa_id)) return;
        const a = String(r[3] || ''), parR = String(r[4] || '').replace(/\D/g, '');
        const nomR = norm_(r[1]), mismoNom = !!nom && nomR === nom, nomDistintos = !!nom && !!nomR && nomR !== nom;
        const mismoPar = !!parN && !!parR && Number(parN) === Number(parR);
        // mismo número con otro nombre: es la misma persona solo si el par coincide; si no se sabe el par, es otra (titular y pareja)
        if ((afil && a === afil && (mismoNom || !nomDistintos || mismoPar)) || (mismoNom && (!a || !afil || a === afil))) iguales.push(i + 2);
      });
      if (iguales.length) {
        sh.getRange(iguales[0], 1, 1, fila.length).setValues([fila]);
        pintar(iguales[0]);
        for (let k = iguales.length - 1; k >= 1; k--) sh.deleteRow(iguales[k]); // duplicados que quedaron de antes
        return;
      }
    }
    sh.appendRow(fila);
    pintar(sh.getLastRow());
  } catch (e) { logError_(c.wa_id, 'pacientes', '', String(e)); }
}

/** Naranja si el afiliado no coincide o no figura en el padrón; se limpia cuando queda OK. Sin verificación, no toca el color. */
function pintarVerif_(rango, verif) {
  const v = String(verif || '');
  if (v === 'NOMBRE_DISTINTO' || v === 'FUERA_PADRON') rango.setBackground(NARANJA);
  else if (v === 'OK') rango.setBackground(null);
}

function carpetaAdjuntos_() {
  const id = prop_('ADJ_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder('Adjuntos pacientes (bot consultorio)');
  propSet_('ADJ_FOLDER_ID', f.getId());
  return f;
}

/** Estudios, fotos de cajas o documentos: se guardan en Drive para el equipo. No pasan por ninguna IA. */
function guardarAdjunto_(c, p) {
  try {
    const d = bajarMedia_(p.media_id);
    if (!d.ok) return;
    const ext = (String(d.mime).split('/')[1] || 'bin').split(';')[0];
    const nombre = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd_HHmm') + '_' + c.wa_id + '.' + ext;
    carpetaAdjuntos_().createFile(Utilities.newBlob(d.bytes, d.mime, nombre));
  } catch (e) { logError_(c.wa_id, 'adjunto', '', String(e)); }
}

/* ===================== Gemini: audios y credencial ===================== */

const AUDIO_MODELO = 'gemini-3.5-transcribe';
/** Tope de tamaño de un audio para transcribirlo (propiedad AUDIO_MAX_KB, 1500 KB si no está: un audio de WhatsApp pesa 1 o 2 KB por segundo, unos 15 minutos). */
function audioMaxBytes_() { const n = Number(prop_('AUDIO_MAX_KB') || 1500); return (isNaN(n) || n < 100 ? 1500 : Math.min(n, 8000)) * 1024; }
const AUDIO_USD_IN = 2, AUDIO_USD_OUT = 12;
const VISION_MODELO_DEFAULT = 'gemini-3.8-flash'; // propiedad GEMINI_VISION_MODELO para cambiarlo

/** Configuración para respuestas cortas de Gemini. Los modelos 2.5 "piensan" antes de responder y ese pensamiento
 *  se descuenta de maxOutputTokens: con un tope chico se quedaban sin respuesta. Se apaga y se deja margen. */
function geminiCorto_(modelo) {
  const cfg = { temperature: 0, maxOutputTokens: 1024 };
  if (/2\.5-flash/.test(modelo)) cfg.thinkingConfig = { thinkingBudget: 0 };
  return cfg;
}

function registrarGemini_(wa, modelo, body, ok, rol, texto, res) {
  const u = (body && body.usageMetadata) || {};
  const tin = Number(u.promptTokenCount) || 0, tout = Number(u.candidatesTokenCount) || 0;
  const usd = (tin * AUDIO_USD_IN + tout * AUDIO_USD_OUT) / 1e6;
  try {
    PropertiesService.getScriptProperties().setProperty(gastoKey_(), String(gastoMes_() + usd));
    sheet_('IA').appendRow([Date.now(), String(wa), tin, tout, usd, ok ? 'ok' : 'error', ok ? '' : short_('HTTP ' + (res ? res.getResponseCode() + ' ' + res.getContentText() : '?'), 300), modelo, modelo, '', '', rol, fechaIA_(), rol === 'credencial' ? '(número de afiliado)' : short_(texto, 120)].map(sinFormula_));
  } catch (e) {}
}

/** Se llama antes de tomar el candado (doPost) y de nuevo al procesar el mensaje: la segunda vez sale de la caché.
 *  Así un audio largo (Gemini tarda más) no frena a los demás pacientes. */
function transcribirAudio_(wa, mediaId) {
  if (!prop_('GEMINI_KEY') || !mediaId) return { ok: false };
  const cache = CacheService.getScriptCache();
  try { const hit = cache.get('aud_' + mediaId); if (hit) return JSON.parse(hit); } catch (e) {}
  let r = { ok: false };
  try {
    const d = bajarMedia_(mediaId);
    if (!d.ok) return { ok: false };
    if (d.bytes.length > audioMaxBytes_()) { r = { ok: false, largo: true }; logError_(wa, 'audio', 'largo', Math.round(d.bytes.length / 1024) + ' KB: más que el tope (AUDIO_MAX_KB). Se le pidió en audios más cortos; escuchalo desde el hub.'); }
    else r = transcribirBytes_(wa, d.bytes, d.mime, 'audio');
  } catch (err) { console.error('Transcripción: ' + err); return { ok: false }; }
  if (r.ok || r.vacio || r.largo) { try { cache.put('aud_' + mediaId, JSON.stringify(r).slice(0, 90000), 3600); } catch (e) {} }
  return r;
}

/** Transcribe audio ya descargado (de WhatsApp o grabado en el hub). */
function transcribirBytes_(wa, bytes, mimeOrig, rol) {
  try { paso_('audio: Gemini'); } catch (x) {} 
  const key = prop_('GEMINI_KEY');
  if (!key) return { ok: false, error: 'Falta GEMINI_KEY.' };
  try {
    const d = { bytes: bytes };
    const mime = String(mimeOrig || '').split(';')[0].trim() || 'audio/ogg';
    const cfg = { audioTranscriptionConfig: { mode: 'SMART', customVocabulary: ['PAMI', 'Pablo', 'Natalia', 'Dra. Angel', 'receta', 'beneficio', 'afiliado', 'pañales', 'apósitos', 'derivación', 'Belgrano'] } };
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + AUDIO_MODELO + ':generateContent';
    const pedir = function (parte) {
      return UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-goog-api-key': key }, payload: JSON.stringify({ contents: [{ parts: [parte] }], generationConfig: cfg }) });
    };
    let res = pedir({ inlineData: { mimeType: mime, data: Utilities.base64Encode(d.bytes) } });
    if (res.getResponseCode() === 400) { const uri = subirAGemini_(key, d.bytes, mime); if (uri) res = pedir({ fileData: { fileUri: uri, mimeType: mime } }); }
    let body = {};
    try { body = JSON.parse(res.getContentText()); } catch (e) {}
    const partes = (((body.candidates || [])[0] || {}).content || {}).parts || [];
    const texto = partes.map(function (pt) {
      if (pt.text) return pt.text;
      if (pt.audioTranscription && pt.audioTranscription.text) return pt.audioTranscription.text;
      const w = pt.audioTranscription && pt.audioTranscription.words;
      return w ? w.map(function (x) { return x.word; }).join(' ') : '';
    }).join(' ').replace(/\s+/g, ' ').trim();
    registrarGemini_(wa, AUDIO_MODELO, body, !!texto, rol || 'audio', texto, res);
    // Audio sin nada (se tocó el micrófono sin querer, 1 o 2 segundos de silencio): Gemini contesta bien pero sin texto. No es una falla.
    if (!texto && res.getResponseCode() === 200 && (((body.candidates || [])[0] || {}).finishReason) === 'STOP') return { ok: false, vacio: true, error: 'audio sin palabras' };
    if (!texto) { alerta_('gemini_error', 'No se pudo transcribir un audio', short_(res.getContentText(), 300), 3600); return { ok: false, error: 'Gemini no devolvió texto (HTTP ' + res.getResponseCode() + ').' }; }
    return { ok: true, texto: texto };
  } catch (err) { console.error('Transcripción: ' + err); return { ok: false, error: String(err) }; }
}

const FOTO_ETIQ = {
  credencial: 'una foto de su credencial', medicamento: 'una foto de un remedio o una receta', captura_pantalla: 'una captura de pantalla',
  orden_medica: 'una orden médica', estudio: 'un estudio o informe médico', documento: 'un documento personal', otra: 'una foto'
};

/**
 * Una sola descarga y una sola llamada a Gemini por foto: dice qué tipo de imagen o PDF es (una palabra) y, si es una credencial
 * de PAMI, lee solo el número de afiliado. No extrae otros datos y la foto no se guarda. El resultado queda en caché una hora
 * (clave foto_<id>), así que doPost la analiza ANTES de tomar el candado y el resto del flujo solo lo lee.
 * Devuelve { tipo: clave de FOTO_ETIQ o '', afiliado: número o '' }.
 */
function analizarFoto_(wa, mediaId, reintentar) {
  const vacio = { tipo: '', afiliado: '' };
  const key = prop_('GEMINI_KEY');
  if (!key || !mediaId) return vacio;
  const cache = CacheService.getScriptCache();
  try { const hit = cache.get('foto_' + mediaId); if (hit) return JSON.parse(hit); } catch (e) {}
  try { paso_('foto: leer (sin caché)'); } catch (x) {} 
  // Ya se intentó antes de tomar el candado y falló: no se repite con el candado tomado (Gemini tarda 15 a 60 s y frenaba a todos los demás). Solo la credencial se reintenta.
  try { if (!reintentar && cache.get('fotofallo_' + mediaId)) return vacio; } catch (e) {}
  let out = vacio;
  try {
    paso_('foto: descargar');
    const d = bajarMedia_(mediaId);
    if (!d.ok) return vacio;
    const parte = geminiParte_(key, d);
    if (!parte) { logError_(wa, 'archivo_pesado', Math.round(d.bytes.length / 1048576) + ' MB', 'Muy pesado para leerlo (más de 40 MB): queda en el chat para el equipo.'); return vacio; }
    const modelo = prop_('GEMINI_VISION_MODELO') || VISION_MODELO_DEFAULT;
    const prompt = 'Mirá esta imagen o documento que mandó un paciente a un consultorio médico y respondé en dos líneas, sin nada más. ' +
      'Línea 1: UNA de estas palabras: credencial (credencial o carnet de PAMI u obra social), medicamento (caja, blíster, frasco o envase de un remedio, o una receta), ' +
      'captura_pantalla (captura de pantalla de un celular o una computadora, por ejemplo de un formulario), orden_medica (orden médica, pedido de estudio, turno o derivación), ' +
      'estudio (resultado de análisis, informe o imagen médica), documento (DNI u otro documento personal), otra. ' +
      'Línea 2: solo si es una credencial de PAMI, el número que figura como "N° AFILIADO" o "N° AFILIACIÓN": 12 dígitos más los 2 de parentesco (00, 01...), por ejemplo 15086247860500. ' +
      'Ojo: NO es el número grande de arriba de la tarjeta de plástico (ese es el número de la credencial). Solo dígitos, sin espacios ni barras. ' +
      'Si hay más de una credencial, un número por línea. No escribas ningún otro dato de la imagen. Si no es una credencial o no ves claramente ese número, la línea 2 es NADA.';
    paso_('foto: Gemini');
    const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }, parte] }], generationConfig: geminiCorto_(modelo) })
    });
    let body = {};
    try { body = JSON.parse(res.getContentText()); } catch (e) {}
    const txt = ((((body.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('');
    const lineas = String(txt).split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    const t1 = norm_(lineas[0] || '').replace(/ /g, '_');
    const tipo = Object.keys(FOTO_ETIQ).filter(function (k) { return t1.indexOf(k) >= 0; })[0] || '';
    // Un número por línea; si hay dos credenciales (por ejemplo la de plástico y la de papel) se toma el primero válido
    const nums = lineas.map(normAfiliado_).filter(function (x) { return x.ok; });
    const a = nums[0] || { ok: false };
    const afiliado = a.ok ? a.afiliado + (a.par || '') : '';
    registrarGemini_(wa, modelo, body, !!tipo, 'tipo de foto', tipo, res);
    if (a.ok) registrarGemini_(wa, modelo, {}, true, 'credencial', '', res);
    if (tipo === 'credencial' && !a.ok) console.log('Credencial sin número válido. HTTP ' + res.getResponseCode() + ', motivo: ' + ((((body.candidates || [])[0]) || {}).finishReason || (body.error && body.error.message) || '?'));
    out = { tipo: tipo, afiliado: afiliado };
    if (res.getResponseCode() === 200) { try { cache.put('foto_' + mediaId, JSON.stringify(out), 3600); } catch (e) {} }
    else { try { cache.put('fotofallo_' + mediaId, '1', 900); } catch (e) {} }
  } catch (e) { console.error('Analizar foto: ' + e); try { cache.put('fotofallo_' + mediaId, '1', 900); } catch (x) {} }
  return out;
}

/** Qué tipo de imagen o PDF mandó el paciente (clave de FOTO_ETIQ) o ''. */
function clasificarFoto_(wa, mediaId) { return analizarFoto_(wa, mediaId).tipo; }

/** El número de afiliado de una foto de la credencial de PAMI, o ''. */
function leerAfiliadoFoto_(wa, mediaId) { return analizarFoto_(wa, mediaId, true).afiliado; }

/** La parte del archivo para Gemini: hasta 4 MB va adentro del pedido; más grande (un PDF escaneado, una foto mandada como documento), se sube
 *  primero a Gemini (hasta 40 MB). null si no se puede. */
function geminiParte_(key, d) {
  const mime = String(d.mime).split(';')[0];
  if (d.bytes.length <= 4 * 1024 * 1024) return { inlineData: { mimeType: mime, data: Utilities.base64Encode(d.bytes) } };
  if (d.bytes.length > 40 * 1024 * 1024) return null;
  const uri = subirAGemini_(key, d.bytes, mime, 'archivo-whatsapp');
  return uri ? { fileData: { mimeType: mime, fileUri: uri } } : null;
}
function subirAGemini_(key, bytes, mime, nombre) {
  try {
    const ini = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/upload/v1beta/files', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-goog-api-key': key, 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(bytes.length), 'X-Goog-Upload-Header-Content-Type': mime },
      payload: JSON.stringify({ file: { display_name: nombre || 'audio-whatsapp' } })
    });
    const hs = ini.getHeaders() || {};
    let up = '';
    Object.keys(hs).forEach(function (k) { if (k.toLowerCase() === 'x-goog-upload-url') up = hs[k]; });
    if (!up) return '';
    const fin = UrlFetchApp.fetch(up, { method: 'post', muteHttpExceptions: true, contentType: mime,
      headers: { 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' }, payload: bytes });
    const j = JSON.parse(fin.getContentText());
    return (j.file && j.file.uri) || '';
  } catch (e) { console.error('Subida a Gemini: ' + e); return ''; }
}

/* ===================== Recordatorios y limpieza (disparadores) ===================== */

/** Cada 10 minutos, una sola lectura de la hoja Chats para todo lo que depende del tiempo: el mail de "sin respuesta" (chat del equipo),
 *  la pausa de la ficha (30 min sin respuesta) y, una vez por hora entre las 9 y las 20, los recordatorios (antes eran otro disparador
 *  que volvía a leer toda la hoja). Mira primero sin el candado: casi siempre no hay nada que hacer y así no frena a los mensajes que entran.
 *  Solo si algún chat necesita algo toma el candado y relee esas filas antes de actuar. */
function pausaFicha() { vueltaChats_(false); }
/** Ya no tiene disparador propio (lo hace pausaFicha una vez por hora). Queda por si sigue instalado el disparador viejo y para correrlo a mano. */
function recordatorios() { vueltaChats_(true); }

/** Las filas de Chats sin la columna datos (el JSON de cada chat, lo más pesado de la hoja): la vuelta de cada 10 minutos solo mira estados y horas. */
function chatsLivianos_(sh, n) {
  const iD = H_CHAT.indexOf('datos'), resto = H_CHAT.length - iD - 1;
  if (iD < 1) return sh.getRange(2, 1, n - 1, H_CHAT.length).getValues();
  const a = sh.getRange(2, 1, n - 1, iD).getValues(), b = resto > 0 ? sh.getRange(2, iD + 2, n - 1, resto).getValues() : null;
  return a.map(function (r, i) { return r.concat([''], b ? b[i] : []); });
}
function vueltaChats_(soloRecordatorios) {
  const sh = sheet_('Chats');
  const n = sh.getLastRow();
  if (n < 2) return;
  const now = Date.now(), hora = Number(Utilities.formatDate(new Date(), TZ, 'H'));
  const cache = CacheService.getScriptCache();
  let rec = hora >= 9 && hora < 20;
  if (rec && !soloRecordatorios) { try { rec = !cache.get('rec_vuelta'); } catch (e) {} }
  if (soloRecordatorios && !rec) return;
  const mira = function (c, row, soloMirar) {
    if (!soloRecordatorios && sinRespuesta_(c, row, sh, now, soloMirar)) return true;
    if (!soloRecordatorios && pausaChat_(c, row, sh, now, soloMirar)) return true;
    if (!soloRecordatorios && encuestaChat_(c, row, sh, now, soloMirar)) return true;
    return rec && recordatorioChat_(c, row, sh, now, soloMirar);
  };
  const cand = [];
  chatsLivianos_(sh, n).forEach(function (v, i) { if (mira(chatDeValores_(v), i + 2, true)) cand.push(i + 2); }); // sin la columna datos: es lo que más pesa y para mirar no hace falta
  if (rec && !soloRecordatorios) { try { cache.put('rec_vuelta', '1', 3000); } catch (e) {} } // la próxima vuelta de recordatorios, en unos 50 minutos
  if (!cand.length) return;
  ETAPA_ = 'recordatorio'; // todo lo que sale de acá es recordatorio
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    cand.forEach(function (row) { mira(readChat_(sh, row), row, false); }); // releída con el candado: pudo cambiar desde la primera mirada
    bump_();
  } finally { lock.releaseLock(); }
}

/** Recordatorios de un chat: el de un trámite a medias (entre 20 y 23,5 h;
 *  en la ficha, con los botones para seguir) y, con PLANTILLA_RECORDATORIO, la plantilla pasadas las 24 h. soloMirar: no manda nada, dice si mandaría. */
function recordatorioChat_(c, row, sh, now, soloMirar) {
  // Sin el permiso aceptado no se le escribe más: el recordatorio de la hora siguiente se sacó. Si vuelve a escribir, le contesta consRecordar_.
  if (c.estado !== 'bot' || !c.consentimiento || c.baja === 'si' || !c.tramite) return false; // solo lo que quedó a medias: las solicitudes por gestionar que dijo "ahora no" no se recuerdan
  if (!String(c.ultimo_texto || '').startsWith('Bot: ')) return false; // la última palabra la tiene el paciente
  const inTs = Number(c.ultimo_in_ts) || 0, recTs = Number(c.recordatorio_ts) || 0, gap = now - inTs;
  const plantilla = prop_('PLANTILLA_RECORDATORIO');
  const hora = Number(Utilities.formatDate(new Date(now), TZ, 'H'));
  // Receta esperando datos: a las 2 h, un recordatorio corto (de 9 a 20). Muchos creían que la solicitud ya estaba hecha y no contestaban.
  let rcEsp = false; try { rcEsp = c.tramite === 'receta' && /^(corto|dias|item|ind|fotos)$/.test(String(((JSON.parse(c.datos || '{}'))._receta || {}).paso || '')); } catch (e) {}
  if (rcEsp && recTs < inTs && gap >= 2 * 3600 * 1000 && gap < 20 * 3600 * 1000 && hora >= 9 && hora < 20) {
    if (soloMirar) return true;
    botText_({ c: c, row: row, sh: sh }, txt_('recordatorio_receta'));
    c.recordatorio_ts = now; writeChat_(sh, row, c);
    return true;
  }
  const texto = recTs < inTs && gap >= 20 * 3600 * 1000 && gap < 23.5 * 3600 * 1000;
  const tpl = !texto && !!plantilla && recTs < inTs + VENTANA_MS && gap >= VENTANA_MS && gap < 72 * 3600 * 1000;
  if (!texto && !tpl) return false;
  // Sin nada preguntado no hay "datos pendientes": el bot se había despedido ("Le paso la foto a Pablo") y el recordatorio confundió a la paciente (7/12). Se mira el mensaje entero en Mensajes: ultimo_texto viene cortado
  if (!soloMirar && !ultimoBotPregunta_(c)) return false;
  if (soloMirar) return true;
  const ctx = { c: c, row: row, sh: sh };
  if (texto) {
    if (c.tramite === FICHA_T) { botButtons_(ctx, txt_('seguir_ficha'), BOTONES_SEGUIR_FICHA); marcarSeguirFicha_(c); } // la ficha a medias: que es un requisito de la Dra.
    else botText_(ctx, txt_('recordatorio'));
  } else {
    const r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'template', template: { name: plantilla, language: { code: prop_('PLANTILLA_IDIOMA') || 'es_AR' } } });
    out_(ctx, 'template', '[plantilla ' + plantilla + ']', r, 'bot');
  }
  c.recordatorio_ts = now;
  writeChat_(sh, row, c);
  return true;
}

/* ===================== Encuesta de conformidad =====================
 * A los 30 minutos de mandar una solicitud, el bot pregunta qué tan fácil le resultó hacer el pedido por el chat (mide al bot, no lo que viene después).
 * Si contesta Difícil o Muy difícil, le pregunta qué le costó (una vez, escrito o en audio) y lo anota en Conformidad.
 * Columna "encuesta" de Chats: "p:<ts>:<trámite>" programada, "s:<ts>:<trámite>" enviada esperando respuesta, "c:<ts>:<trámite>" esperando el comentario,
 * "u:<ts>:<trámite>" la última que se mandó (para no repetirla). Una por paciente cada ENCUESTA_DIAS días (por defecto 30). ENCUESTA=no la apaga.
 */
const H_CONF = ['fecha', 'wa_id', 'nombre_apellido', 'nro_afiliado', 'tramite', 'respuesta', 'puntaje', 'minutos', 'solicitud', 'prueba', 'pregunta', 'comentario'];
const ENC_OPC = [{ id: 'enc_4', title: 'Muy fácil' }, { id: 'enc_3', title: 'Fácil' }, { id: 'enc_2', title: 'Difícil' }, { id: 'enc_1', title: 'Muy difícil' }];
const ENC_ESPERA_MS = 30 * 60000, ENC_VENCE_MS = 20 * 3600000, ENC_COMENTARIO_MS = 6 * 3600000;
function encuestaOn_() { return !/^no/i.test(String(prop_('ENCUESTA') || '')); }
function encuestaDiasMs_() { const n = Number(prop_('ENCUESTA_DIAS')); return (n >= 0 && String(prop_('ENCUESTA_DIAS') || '') !== '' ? n : 30) * 86400000; }
function encuestaLeer_(c) { const m = String(c.encuesta || '').match(/^([pscu]):(\d+):([^:]*)(?::(\d+))?(:test)?$/); return m ? { est: m[1], ts: Number(m[2]), t: m[3], fila: Number(m[4]) || 0, test: !!m[5] } : null; }
function encuestaProgramar_(ctx, t) {
  if (!encuestaOn_()) return;
  const c = ctx.c, e = encuestaLeer_(c), now = Date.now();
  if (e && e.est === 'p') return; // ya hay una programada: va una sola
  const cada = TEST_CHAT ? 24 * 3600000 : encuestaDiasMs_(); // en las pruebas, una por día
  if (e && /^[scu]$/.test(e.est) && now - e.ts < cada) return; // ya se le preguntó hace poco: los pacientes piden todos los meses y se cansan
  c.encuesta = 'p:' + now + ':' + t + (TEST_CHAT ? ':test' : '');
  try { if (ctx.sh) { const col = H_CHAT.indexOf('encuesta') + 1; if (!String(ctx.sh.getRange(1, col).getValue() || '')) ctx.sh.getRange(1, col).setValue('encuesta').setFontWeight('bold'); } } catch (er) {}
}
/** La vuelta de cada 10 minutos: manda la encuesta programada si ya pasaron 30 minutos y el chat está tranquilo (con el bot, sin otro trámite en curso
 *  y sin un mensaje del paciente sin contestar; un "gracias" u "ok" del final no cuenta, quien sea que haya escrito último). Si en 20 h no se dio, o se cerró la ventana de 24 h, se descarta. */
function encuestaChat_(c, row, sh, now, soloMirar) {
  const e = encuestaLeer_(c);
  if (!e || e.est !== 'p') return false;
  const inTs = Number(c.ultimo_in_ts) || 0;
  const vencida = now - e.ts > ENC_VENCE_MS || now - inTs > 23 * 3600000 || c.baja === 'si' || !encuestaOn_();
  if (!vencida) {
    const hora = Number(Utilities.formatDate(new Date(now), TZ, 'H'));
    if (now - e.ts < ENC_ESPERA_MS || hora < 8 || hora >= 21) return false;
    // Está en otra cosa: espera. Lo último puede ser del bot, del equipo o un "gracias / ok" del paciente que quedó sin contestar a propósito
    const ult = String(c.ultimo_texto || '');
    if (c.estado !== 'bot' || String(c.tramite || '') || !(/^(Bot|Equipo): /.test(ult) || soloCortesia_(ult, true))) return false;
  }
  if (soloMirar) return true;
  if (vencida) { c.encuesta = ''; writeChat_(sh, row, c); return true; }
  const ctx = { c: c, row: row, sh: sh };
  const ok = botLista_(ctx, txt_('encuesta_facil'), ENC_OPC, 'Responder');
  c.encuesta = ok ? 's:' + now + ':' + e.t + (e.test ? ':test' : '') : '';
  writeChat_(sh, row, c);
  return true;
}
function encuestaHoja_() {
  const sh = hoja_(ss_(), 'Conformidad', null, ['B:B', 'D:D']);
  if (sh.getLastRow() < 1 || String(sh.getRange(1, 1).getValue()) !== H_CONF[0]) sh.getRange(1, 1, 1, H_CONF.length).setValues([H_CONF]).setFontWeight('bold');
  else if (String(sh.getRange(1, H_CONF.length).getValue() || '') !== 'comentario') sh.getRange(1, 1, 1, H_CONF.length).setValues([H_CONF]).setFontWeight('bold'); // columnas nuevas
  return sh;
}
/** Respuesta a la encuesta: el botón de la lista o, con la encuesta recién enviada, la palabra sola ("fácil", "muy difícil"). También el comentario
 *  de por qué le costó. true si era eso (y ya se contestó). */
function encuestaRespuesta_(ctx, p) {
  const c = ctx.c, e = encuestaLeer_(c);
  // El comentario después de un "Difícil": el mensaje siguiente, escrito o en audio
  if (e && e.est === 'c' && !p.btn && (p.tipo === 'text' || (p.tipo === 'audio' && p.transcripto)) && String(p.texto || '').trim()) {
    if (Date.now() - e.ts > ENC_COMENTARIO_MS) { c.encuesta = 'u:' + e.ts + ':' + e.t; return false; }
    const tx = String(p.texto || '').replace(/^🎤\s*/, '').trim();
    try { if (e.fila) encuestaHoja_().getRange(e.fila, H_CONF.indexOf('comentario') + 1).setValue(sinFormula_(tx)); } catch (er) { logError_(c.wa_id, 'encuesta', 'comentario', String(er)); }
    c.encuesta = 'u:' + e.ts + ':' + e.t;
    // Si además pide algo ("necesito un turno"), queda anotado igual y sigue el camino de siempre
    if (/\b(receta|recetas|turno|orden|estudio|estudios|necesito|quiero|pedir|pido|pañales|derivaci)/i.test(norm_(tx))) return false;
    if (c.estado === 'bot') botText_(ctx, txt_('encuesta_costo_gracias'));
    return true;
  }
  let op = null;
  if (/^enc_[1-4]$/.test(String(p.btn || ''))) op = ENC_OPC.filter(function (x) { return x.id === p.btn; })[0];
  else if (e && e.est === 's' && Date.now() - e.ts < 24 * 3600000 && p.tipo === 'text' && !p.btn) {
    const tx = norm_(String(p.texto || '')).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s*gracias$/, '').trim();
    const mapa = { 'muy facil': 'enc_4', 'facilisimo': 'enc_4', 'facil': 'enc_3', 'dificil': 'enc_2', 'muy dificil': 'enc_1', 'excelente': 'enc_4', 'muy bien': 'enc_4', 'bien': 'enc_3', 'mal': 'enc_2', 'muy mal': 'enc_1', 'pesimo': 'enc_1' };
    if (mapa[tx]) op = ENC_OPC.filter(function (x) { return x.id === mapa[tx]; })[0];
  }
  if (!op) return false;
  if (!e || e.est !== 's') { // un botón viejo (ya respondió o se descartó): se agradece sin anotar de nuevo
    if (c.estado === 'bot') botText_(ctx, txt_('encuesta_gracias'));
    return true;
  }
  const id = datos_(c)[ID_TRAMITE] || {}, puntaje = Number(op.id.slice(-1));
  let fila = 0;
  try {
    const sh = encuestaHoja_();
    sh.appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), String(c.wa_id), id.nombre_apellido || c.nombre || '', id.nro_afiliado ? id.nro_afiliado + (id.par ? '/' + id.par : '') : '',
      e.t ? etiquetaTramite_(e.t) : '', op.title, puntaje, Math.round((Date.now() - e.ts) / 60000), Utilities.formatDate(new Date(e.ts), TZ, 'yyyy-MM-dd HH:mm'), e.test ? 'si' : '', 'esfuerzo', ''].map(sinFormula_));
    fila = sh.getLastRow();
  } catch (er) { logError_(c.wa_id, 'encuesta', 'hoja', String(er)); }
  if (puntaje <= 2 && c.estado === 'bot' && fila) { // le costó: se pregunta qué, una sola vez
    c.encuesta = 'c:' + Date.now() + ':' + e.t + ':' + fila + (e.test ? ':test' : '');
    botText_(ctx, txt_('encuesta_costo'));
    return true;
  }
  c.encuesta = 'u:' + e.ts + ':' + e.t;
  if (c.estado === 'bot') botText_(ctx, txt_('encuesta_gracias'));
  return true;
}

/** La ficha de primera vez quedó sin respuesta hace 30 minutos o más (hasta 23 h): un único mensaje tranquilizador. Después ya no se insiste (el recordatorio de 20 h tampoco). */
function pausaChat_(c, row, sh, now, soloMirar) {
  if (c.estado !== 'bot' || !c.consentimiento || c.baja === 'si' || c.tramite !== 'primera_vez') return false;
  if (!String(c.ultimo_texto || '').startsWith('Bot: ')) return false; // la última palabra la tiene el paciente
  const inTs = Number(c.ultimo_in_ts) || 0, recTs = Number(c.recordatorio_ts) || 0, gap = now - inTs;
  if (!inTs || recTs >= inTs || gap < 30 * 60 * 1000 || gap > 23 * 3600 * 1000) return false;
  // Con la ficha completa solo falta el turno: "puede seguir completando la ficha" no tenía sentido (caso real, después de la pregunta de la modalidad)
  try { const catP = catalogo_(), fF = catP.primera_vez ? faltantes_(catP, datos_(c), 'primera_vez')[0] : null; if (catP.primera_vez && (!fF || /turno/i.test(String(fF.f.tramo || '')))) return false; } catch (e) {}
  if (soloMirar) return true;
  // Antes mandaba pausa_ficha, que es la respuesta a una queja ("Entiendo que sean muchas preguntas... Ya tomé los datos hasta ahora"): salía sin que
  // nadie se hubiera quejado y aunque no hubiera ningún dato (caso real, 11/12 10:26). Ahora un recordatorio neutro, y "quedó guardado" solo si hay algo (1.9.482)
  let hay = false;
  try { const catQ = catalogo_(), dQ = datos_(c), pv = dQ.primera_vez || {}; hay = (catQ.primera_vez ? catQ.primera_vez.campos : []).some(function (f) { return !/turno/i.test(String(f.tramo || '')) && String(pv[f.campo] == null ? '' : pv[f.campo]).trim(); }); } catch (e) {}
  if (!botText_({ c: c, row: row, sh: sh }, txt_(hay ? 'pausa_ficha_recordatorio' : 'pausa_ficha_recordatorio_vacia'))) return true;
  c.recordatorio_ts = now;
  writeChat_(sh, row, c);
  return true;
}

/** 1.9.493: "me quedo sin medicación", "se me terminan las pastillas", "estoy sin insulina". */
const SIN_MED_RE = /\b(?:me (?:quedo|estoy quedando|qued[eé]|voy a quedar)|estoy|qued[eé]|quedarme)\s+sin\s+(?:la |los |las |mis |el |mi )?(?:medicaci[oó]n|medicamentos?|remedios?|pastillas?|comprimidos|insulina)\b|\bse me (?:est[aá]n? )?(?:termin|acab)\w*\s+(?:la |los |las |mis |el |mi )?(?:medicaci[oó]n|medicamentos?|remedios?|pastillas?|comprimidos|insulina)\b/i;
/** 1.9.493: el paciente avisa que se queda sin medicación. Caso real (15/12): lo escribió con una foto, el chat estaba en manos del equipo,
 *  el bot no contesta en ese estado y el aviso de "sin respuesta" salía recién a las 3 h. Ahora le llega un mail a Natalia en el momento, con la frase
 *  tal cual (aunque la foto no se lea), una vez cada 6 h por chat. Con el chat en humano el paciente recibe una frase corta (sin_medicacion);
 *  con el bot, sin pedido en curso, sigue la charla (la IA abre la receta). Con una receta ya en curso no avisa: Natalia la recibe igual. */
function sinMedicacion_(ctx, p) {
  const c = ctx.c, t = String((p && p.texto) || '');
  if (!t || !SIN_MED_RE.test(t) || c.baja === 'si' || !c.consentimiento) return false;
  if (c.estado !== 'humano' && c.tramite === 'receta') return false;
  const cache = CacheService.getScriptCache(), k = 'sinmed_' + c.wa_id;
  try { if (cache.get(k)) return false; } catch (e) {}
  if (typeof EX_SIN_ESCRIBIR === 'undefined' || !EX_SIN_ESCRIBIR) { try { cache.put(k, '1', 21600); } catch (e) {} }
  logError_(c.wa_id, 'sin_medicacion', c.estado, short_(t, 200));
  notify_(ctx, 'Urgente: se queda sin medicación', 'Natalia', 'Escribió: "' + short_(t, 400) + '".' + (c.estado === 'humano' ? ' El chat lo tiene el equipo: el bot no sigue solo.' : ' El bot sigue con el pedido de receta.'));
  if (c.estado === 'humano') botText_(ctx, txt_('sin_medicacion'));
  return true;
}
/** Chat en manos del equipo con un mensaje del paciente sin leer hace más de 3 h (SIN_RESPUESTA_HS): un mail, una vez por mensaje.
 *  1.9.493: si el mensaje dice que se queda sin medicación, a los 30 minutos (SIN_RESPUESTA_URG_MIN). */
function sinRespuesta_(c, row, sh, now, soloMirar) {
  const inTs = Number(c.ultimo_in_ts) || 0, urg = SIN_MED_RE.test(String(c.ultimo_texto || '')), hs = urg ? (Number(prop_('SIN_RESPUESTA_URG_MIN') || 30) || 30) / 60 : Number(prop_('SIN_RESPUESTA_HS') || 3) || 3;
  if (c.estado !== 'humano' || c.baja === 'si' || !(Number(c.no_leidos) > 0) || !inTs) return false;
  if (now - inTs < hs * 3600000 || now - inTs > 48 * 3600000 || (Number(c.ultima_notif_ts) || 0) >= inTs) return false;
  if (soloMirar) return true;
  TEST_CHAT = testActivo_(c);
  const ctx = { c: c, row: row, sh: sh };
  notify_(ctx, (urg ? 'Urgente, se queda sin medicación: sin respuesta hace ' + Math.floor((now - inTs) / 60000) + ' min' : 'Sin respuesta hace ' + Math.floor((now - inTs) / 3600000) + ' h'), destinoActual_(c), 'El paciente escribió y nadie lo leyó todavía. Último mensaje: ' + short_(String(c.ultimo_texto || ''), 200));
  writeChat_(sh, row, c);
  TEST_CHAT = false;
  return true;
}

/** Prueba manual: simula 31 minutos de silencio en el chat de primera vez más reciente y corre pausaFicha. Se ejecuta desde el editor. */
function probarPausa() {
  const sh = sheet_('Chats');
  const n = sh.getLastRow();
  if (n < 2) { console.log('No hay chats.'); return; }
  let mejor = null;
  sh.getRange(2, 1, n - 1, H_CHAT.length).getValues().forEach(function (v, i) {
    const c = chatDeValores_(v);
    if (c.tramite !== 'primera_vez') return;
    const t = Number(c.ultimo_in_ts) || 0;
    if (!mejor || t > mejor.t) mejor = { t: t, row: i + 2, c: c };
  });
  if (!mejor) { console.log('No hay ningún chat en trámite primera_vez.'); return; }
  const c = mejor.c;
  const motivos = [];
  if (c.estado !== 'bot') motivos.push('estado=' + c.estado + ' (tiene que ser bot)');
  if (!c.consentimiento) motivos.push('sin consentimiento');
  if (c.baja === 'si') motivos.push('dado de baja');
  if (!String(c.ultimo_texto || '').startsWith('Bot: ')) motivos.push('el último mensaje es del paciente: tiene que ser del bot');
  if (motivos.length) { console.log('Chat ' + c.wa_id + ' no cumple: ' + motivos.join('; ')); return; }
  c.ultimo_in_ts = Date.now() - 31 * 60 * 1000;
  c.recordatorio_ts = 0;
  writeChat_(sh, mejor.row, c);
  pausaFicha();
  console.log('Simulado en ' + c.wa_id + '. Mirá el WhatsApp: debería llegar el mensaje de pausa. Después escribí "retomemos".');
}

/** Cada día: borra lo que tenga más de 12 meses, como promete la política de privacidad. */
function tsDe_(x) {
  if (x instanceof Date) return x.getTime();
  if (typeof x === 'number') return x;
  const t = new Date(String(x).replace(' ', 'T')).getTime();
  return isNaN(t) ? 0 : t;
}

function limpiezaDiaria() {
  const lim = new Date();
  lim.setMonth(lim.getMonth() - RETENCION_MESES);
  const corte = lim.getTime();
  const ss = ss_();
  const borrarViejas = function (sh, colTs, hasta) {
    if (!sh) return 0;
    const tope = hasta || corte;
    const n = sh.getLastRow();
    if (n < 2) return 0;
    const v = sh.getRange(2, colTs, n - 1, 1).getValues();
    let k = 0;
    while (k < v.length) {
      const x = v[k][0];
      const t = tsDe_(x);
      if (!t || t >= tope) break;
      k++;
    }
    if (k > 0) sh.deleteRows(2, k);
    return k;
  };
  let total = borrarViejas(ss.getSheetByName('Mensajes'), 1);
  total += borrarViejas(ss.getSheetByName('IA'), 1, Date.now() - (Number(prop_('IA_DIAS')) || 120) * 86400000); // el registro de cada llamada a la IA: el gasto del mes va aparte
  ss.getSheets().forEach(function (sh) { if (/^S_/.test(sh.getName())) total += borrarViejas(sh, 1); });
  // Registros de trabajo, con un plazo más corto: el mail guardado de cada solicitud (solo sirve para reenviarlo desde el hub, y pesa) y los errores
  total += borrarViejas(ss.getSheetByName('MailsSolicitudes'), 1, Date.now() - (Number(prop_('MAILLOG_DIAS')) || 60) * 86400000);
  total += borrarViejas(ss.getSheetByName('Errores'), 1, Date.now() - 90 * 86400000);
  // Hojas auxiliares que también guardan datos de pacientes (antes no se limpiaban): misma regla de 12 meses para la encuesta y los respaldos de datos,
  // y las colas no deberían tener nada viejo (si algo quedó trabado más de unos días, ya no sirve y solo guarda datos)
  total += borrarViejas(ss.getSheetByName('Conformidad'), 1);
  total += borrarViejas(ss.getSheetByName('R_datos'), 1);
  total += borrarViejas(ss.getSheetByName(COLA_HOJA), 1, Date.now() - 2 * 86400000);
  try { const nCm = borrarViejas(ss.getSheetByName('ColaMails'), 1, Date.now() - 7 * 86400000); total += nCm; if (nCm) alerta_('colamails_vieja', 'Se descartaron mails trabados en la cola', nCm + ' mails llevaban más de 7 días en ColaMails sin salir y se borraron. Revisá que la cuenta del consultorio tenga el disparador colaWebhook.', 86400); } catch (e) {}
  try { // mensajes programados ya enviados o cancelados, de hace más de 90 días (las filas no van en orden: se miran todas, de abajo hacia arriba)
    const shP = ss.getSheetByName('Programados');
    if (shP && shP.getLastRow() >= 2) {
      const hP = shP.getRange(1, 1, 1, shP.getLastColumn()).getValues()[0].map(String), iTs = hP.indexOf('cuando_ts'), iEs = hP.indexOf('estado');
      if (iTs >= 0 && iEs >= 0) {
        const vP = shP.getRange(2, 1, shP.getLastRow() - 1, hP.length).getValues(), limP = Date.now() - 90 * 86400000;
        for (let i = vP.length - 1; i >= 0; i--) if (!/^pendiente/i.test(String(vP[i][iEs])) && Number(vP[i][iTs]) && Number(vP[i][iTs]) < limP) { shP.deleteRow(i + 2); total++; }
      }
    }
  } catch (e) { console.error('limpieza programados: ' + e); }
  ['Chats', 'Pacientes'].forEach(function (nombre) { // filas sueltas: se revisan de abajo hacia arriba
    const sh = ss.getSheetByName(nombre);
    const n = sh.getLastRow();
    if (n < 2) return;
    const col = nombre === 'Chats' ? 4 : 11;
    const v = sh.getRange(2, col, n - 1, 1).getValues();
    for (let i = v.length - 1; i >= 0; i--) {
      const t = tsDe_(v[i][0]);
      if (t && t < corte) { sh.deleteRow(i + 2); total++; }
    }
  });
  // Fotos y archivos de pacientes en Drive: misma regla de 12 meses (van a la papelera de Drive, que se vacía sola a los 30 días)
  try {
    // Solo los viejos: recorrer toda la carpeta cada día se vuelve lento con miles de fotos (los adjuntos no se modifican después de guardarse)
    const it = carpetaAdjuntos_().searchFiles('modifiedDate < "' + Utilities.formatDate(lim, 'UTC', "yyyy-MM-dd'T'HH:mm:ss") + '" and trashed = false');
    while (it.hasNext()) {
      const f = it.next();
      if (f.getDateCreated().getTime() < corte) { f.setTrashed(true); total++; }
    }
  } catch (e) { console.error('Limpieza de adjuntos: ' + e); }
  if (total) console.log('Limpieza: ' + total + ' filas o archivos borrados');
}

/* ===================== Envíos de WhatsApp ===================== */

function api_(payload) {
  const r = api1_(payload);
  // Argentina: WhatsApp informa el número como 549 + área + número, pero los destinatarios de prueba
  // (y algunas cuentas) solo aceptan 54 + área + número, sin el 9. Si Meta rechaza por eso, se reintenta sin el 9.
  const to = String(payload.to || '');
  if (!r.ok && /^549\d{10}$/.test(to) && (r.waCode === 131030 || /allowed list|lista de permitidos/i.test(String(r.error)))) {
    const p2 = JSON.parse(JSON.stringify(payload));
    p2.to = '54' + to.slice(3);
    const r2 = api1_(p2);
    if (r2.ok) return r2;
  }
  return r;
}

function api1_(payload) {
  paso_('enviar a WhatsApp');
  const res = UrlFetchApp.fetch('https://graph.facebook.com/' + API_VERSION + '/' + prop_('PHONE_ID') + '/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + prop_('WA_TOKEN') }, payload: JSON.stringify(payload)
  });
  const code = res.getResponseCode(), txt = res.getContentText();
  let j = {};
  try { j = JSON.parse(txt); } catch (e) {}
  if (code >= 300) {
    console.error('WhatsApp API ' + code + ': ' + txt);
    if (code === 401 || (j.error && j.error.code === 190)) alerta_('token', 'El token de WhatsApp venció o es inválido', 'Generá un token permanente y actualizá WA_TOKEN.', 3600);
    return { ok: false, error: (j.error && j.error.message) || txt, code: (j.error && j.error.code) || code, waCode: j.error && j.error.code };
  }
  return { ok: true, id: j.messages && j.messages[0] && j.messages[0].id };
}

/** Reacción con un emoji a un mensaje del paciente (emoji vacío = la saca). Según Kommo, WhatsApp no la cobra como mensaje ni la cuenta en los
 *  1000 gratis: alcanza para un "gracias", un "ok" o un "listo". Queda anotada en la fila del mensaje, en la columna estado
 *  (en los mensajes del paciente no se usa), como "reac:👍", para que el hub la muestre debajo del mensaje. */
function reaccionar_(wa, msgId, emoji) {
  if (!msgId) return { ok: false, error: 'Falta el mensaje.' };
  emoji = String(emoji || '');
  const r = api_({ messaging_product: 'whatsapp', recipient_type: 'individual', to: String(wa), type: 'reaction', reaction: { message_id: String(msgId), emoji: emoji } });
  if (r.ok) anotarReaccion_(msgId, emoji);
  else logError_(String(wa), 'reacción', r.code, r.error);
  return r;
}
function anotarReaccion_(msgId, emoji) {
  try {
    const sh = sheet_('Mensajes'), last = sh.getLastRow();
    if (last < 2) return;
    const from = Math.max(2, last - MAX_FILAS_LECTURA + 1);
    const f = sh.getRange(from, 7, last - from + 1, 1).createTextFinder(String(msgId)).matchEntireCell(true).findNext();
    if (!f || String(sh.getRange(f.getRow(), 3).getValue()) !== 'in') return;
    sh.getRange(f.getRow(), 8).setValue(emoji ? 'reac:' + emoji : '');
  } catch (e) { console.error('anotarReaccion_: ' + e); }
}

/** Partes de una respuesta separada con "||": las cortas se juntan en un solo mensaje (con un renglón en blanco); si juntas quedarían largas
 *  (más de PARTIR_MAX letras, 400 si no está), van en mensajes separados para que no sea un choclo. Cada mensaje cuesta. */
function juntarPartes_(partes) {
  const max = Number(prop_('PARTIR_MAX')) || 400, out = []; // desde octubre de 2026 cada mensaje de servicio se paga (US$ 0,026 en Argentina): 400 letras siguen siendo fáciles de leer en el celular
  partes.forEach(function (x) {
    const u = out.length - 1;
    if (u >= 0 && (out[u] + '\n\n' + x).length <= max) out[u] = out[u] + '\n\n' + x;
    else out.push(x);
  });
  return out;
}
/** Un aviso que tiene que salir antes del próximo mensaje (hoy, el de la ficha clínica al empezar un pedido): si entra, va pegado adelante de ese
 *  mensaje (hasta PARTIR_BOTONES letras, 1000); si no entra, sale antes, aparte, como hasta ahora. Cada mensaje se cobra. */
function previoJuntar_(ctx, texto) {
  const pv = String(ctx._previo || ''); ctx._previo = '';
  if (!pv) return texto;
  if (String(texto || '').trim() && (pv + '\n\n' + texto).length <= (Number(prop_('PARTIR_BOTONES')) || 1000) && !/\|\|/.test(String(texto))) return pv + '\n\n' + texto;
  botText_(ctx, pv);
  return texto;
}
/** Al terminar el turno: si el aviso no encontró un mensaje al que pegarse (el turno no mandó nada más), sale solo. Nunca se pierde. */
function previoSuelto_(ctx) { try { if (ctx && ctx._previo) { const pv = ctx._previo; ctx._previo = ''; botText_(ctx, pv); } } catch (e) { console.error('previo suelto: ' + e); } }
function botText_(ctx, texto) {
  if (ctx && ctx._previo) texto = previoJuntar_(ctx, texto);
  // Si la respuesta trae "||", son varios mensajes seguidos (por ejemplo una aclaración y después otra para otro tema); los cortos van juntos
  const partes = juntarPartes_(String(texto || '').split(/\s*\|\|?\s*/).map(function (x) { return x.trim(); }).filter(Boolean));
  if (partes.length > 1) { let ok = true; partes.forEach(function (x, i) { PARTE_ = i > 0; ok = botText_(ctx, x) && ok; }); PARTE_ = false; return ok; }
  if (partes.length === 1) texto = partes[0]; // cortas y juntas en uno: va lo juntado. Antes salía el texto original y el paciente veía "...2186.||Si su turno..." (pasaba al derivar a Pablo)
  const r = api_({ messaging_product: 'whatsapp', to: ctx.c.wa_id, type: 'text', text: { body: texto, preview_url: /https?:\/\//.test(texto) } });
  out_(ctx, 'text', texto, r, 'bot');
  return r.ok;
}

/** 1.9.490: si el texto ya trae las opciones de los botones ("¿Cuál es su sexo? [Femenino Masculino Otro]", una lista con guiones al final), se sacan: el paciente las ve dos veces. Solo un tramo al final donde TODAS las palabras son títulos de botones. */
function sinOpcionesBotones_(texto, botones) {
  const t = String(texto || ''); if (!botones || !botones.length) return t;
  const tit = {}; botones.forEach(function (b) { norm_(b.title).split(' ').forEach(function (w) { if (w) tit[w] = 1; }); });
  const soloTitulos = function (frag) { const ws = norm_(frag).split(' ').filter(function (w) { return w && ['o', 'u', 'y', 'opciones'].indexOf(w) < 0; }); return ws.length >= 2 && ws.every(function (w) { return tit[w]; }); };
  let m = t.match(/\s*[\[(]([^\[\]()]{3,120})[\])]\s*$/);
  if (m && soloTitulos(m[1])) return t.slice(0, m.index).replace(/\s+$/, '');
  m = t.match(/(\n\s*(?:[-•*]|\d+[.)])\s*[^\n]+){2,}\s*$/);
  if (m && soloTitulos(m[0].replace(/[-•*]|\d+[.)]/g, ' '))) return t.slice(0, m.index).replace(/\s+$/, '');
  return t;
}
function botButtons_(ctx, texto, botones) {
  if (ctx && ctx._previo) texto = previoJuntar_(ctx, texto);
  { const t0 = sinOpcionesBotones_(texto, botones); if (t0 && t0 !== texto) texto = t0; }
  const r = api_({
    messaging_product: 'whatsapp', to: ctx.c.wa_id, type: 'interactive',
    interactive: { type: 'button', body: { text: String(texto || '').slice(0, 1024) }, action: { buttons: botones.map(function (b) { return { type: 'reply', reply: { id: b.id, title: short_(b.title, 20) } }; }) } }
  });
  out_(ctx, 'interactive', texto + ' [' + botones.map(function (b) { return b.title; }).join(' | ') + ']', r, 'bot');
  if (r.ok) return true;
  // Sin botones solo tiene sentido si Meta rechazó el formato. Si el problema es el destinatario, el token o la ventana de 24 h, el texto también fallaría.
  if ([131030, 190, 131047, 131026, 130429, 131031, 368].indexOf(Number(r.waCode)) >= 0 || r.code === 401) return false;
  return botText_(ctx, texto);
}

var ETAPA_ = '', PARTE_ = false; // ETAPA_: la pone quien manda algo fuera de la charla (recordatorios); PARTE_: segunda parte o más de una respuesta partida con "||"
/** En qué parte de la charla va un mensaje que sale: para saber dónde se gastan los mensajes. */
function etapaMsg_(ctx, tipo, texto, autor) {
  const t = String(texto || '');
  if (/^⏳ Sale cuando/.test(t)) return 'en_espera'; // quedó guardado, todavía no salió (no se cobra)
  if (autor === 'equipo') return tipo === 'template' ? 'equipo_aviso24' : 'equipo';
  if (tipo === 'template') return ETAPA_ || 'plantilla';
  if (ETAPA_) return ETAPA_;
  if (t === txt_('escuchando')) return 'escuchando';
  if (t.indexOf(txt_('bienvenida').slice(0, 40)) === 0 || t.indexOf(txt_('consentimiento_pendiente').slice(0, 40)) === 0 || t.indexOf(txt_('consentimiento_recordatorio').slice(0, 40)) === 0) return 'permiso';
  if (/^Modo test|^Prueba:/.test(t)) return 'prueba';
  if (PARTE_) return 'partido';
  if (/^cerrado:/.test(String(ctx.c.nota || ''))) return 'cierre';
  return 'charla';
}
/** Qué parte del código mandó el mensaje (las dos funciones de más arriba que no son las de enviar): para saber por qué salió más de uno seguido. */
function origenMsg_() {
  try {
    const st = String(new Error().stack || '').split('\n'), out = [];
    const saltar = /^(origenMsg_|out_|botText_|botButtons_|botLista_|api_|Array\.|forEach|map|filter|anonymous|<anonymous>|Object\.|evalmachine|Script\.|__GS|.*\.gs)/;
    st.forEach(function (l) { const m = l.match(/at\s+([\w$.<>]+)/); if (m && !saltar.test(m[1]) && out.length < 2 && out.indexOf(m[1]) < 0) out.push(m[1]); });
    return out.join(' < ');
  } catch (e) { return ''; }
}
/** Número del mensaje dentro del turno: 1 el primero que sale después de que escribió el paciente, 2 el siguiente, etc. */
function nTurnoMsg_(wa) {
  try { const ca = CacheService.getScriptCache(), n = (Number(ca.get('nout_' + wa)) || 0) + 1; ca.put('nout_' + wa, String(n), 21600); return n; } catch (e) { return ''; }
}
function out_(ctx, tipo, texto, resp, autor) {
  const ts = Date.now();
  let etapa = ''; try { etapa = etapaMsg_(ctx, tipo, texto, autor); } catch (e) {}
  logMsg_({ ts: ts, wa_id: ctx.c.wa_id, dir: 'out', autor: autor, tipo: tipo, texto: texto, msg_id: resp.id, estado: resp.ok ? 'sent' : 'failed', tramite: String(ctx.c.tramite || (String(ctx.c.nota || '').match(/^cerrado:(.+)/) || [])[1] || ''), etapa: etapa, test: TEST_CHAT || (function () { try { return testActivo_(ctx.c); } catch (e) { return false; } })(), origen: autor === 'equipo' && ctx._quien ? 'quien:' + ctx._quien : origenMsg_(), n_turno: resp.ok && autor === 'bot' && etapa !== 'en_espera' ? nTurnoMsg_(ctx.c.wa_id) : '' });
  if (!resp.ok) {
    logError_(ctx.c.wa_id, 'envío (' + tipo + ')', resp.code, resp.error);
    if (resp.code !== 401 && resp.code !== 190) alerta_('envio', 'No se pudo enviar un mensaje de WhatsApp', 'Paciente +' + ctx.c.wa_id + '\nError ' + (resp.code || '') + ': ' + short_(resp.error, 300), 3600);
  }
  ctx.c.ultimo_ts = ts;
  ctx.c.ultimo_texto = (autor === 'bot' ? 'Bot: ' : 'Equipo: ') + short_(texto);
  if (autor === 'bot' && resp.ok) { try { tasa_('tasab_' + ctx.c.wa_id, true); } catch (e) {} }
  if (autor === 'bot') { try { CacheService.getScriptCache().put('ultbot_' + ctx.c.wa_id, String(texto || '').slice(-250), 21600); } catch (e) {} } // el final del último mensaje del bot (la pregunta y sus botones)
}

/** Cuántos van en la última hora (ventana fija desde el primero). sumar: cuenta uno más. */
function tasa_(k, sumar) {
  const cache = CacheService.getScriptCache(), now = Date.now();
  let st = null;
  try { st = JSON.parse(cache.get(k) || 'null'); } catch (e) {}
  if (!st || now - st.t > 3600 * 1000) st = { n: 0, t: now };
  if (sumar) { st.n++; try { cache.put(k, JSON.stringify(st), 3600); } catch (e) {} }
  return st;
}
/** Freno por hora. Lo que importa son las respuestas del bot (LIMITE_BOT_HORA, 60): si se pasa, puede ser un lazo y el chat pasa al equipo.
 *  Lo del paciente es solo antispam (LIMITE_MSG_HORA, 150) y sin contar fotos ni archivos: con recetas mandan muchas (antes 40 con todo, cortaba recetas normales). */
function excedeMensajes_(ctx, p) {
  if (pruebaActiva_()) return false;
  try { if (testActivo_(ctx.c) || sinLimite_(ctx.c.wa_id)) return false; } catch (e) {} // en modo test o un número del equipo se prueba mucho: sin límite por hora
  const wa = ctx.c.wa_id, media = !!p && ['image', 'document', 'video', 'sticker'].indexOf(p.tipo) >= 0;
  const tin = tasa_('tasa_' + wa, !media), tbot = tasa_('tasab_' + wa, false);
  const topeIn = Number(prop_('LIMITE_MSG_HORA')) || LIMITE_MSG_HORA, topeBot = Number(prop_('LIMITE_BOT_HORA')) || LIMITE_BOT_HORA;
  if (tbot.n >= topeBot) {
    alerta_('spam_' + wa, 'El bot le escribió demasiados mensajes a un paciente', 'El bot le mandó ' + tbot.n + ' mensajes en la última hora a +' + wa + ' (el paciente mandó ' + tin.n + ', sin contar fotos). Para cortar un posible lazo, el chat pasó al equipo: revisalo en el hub y, si está todo bien, devolvelo al bot.\n\nMás detalle en las hojas IA y Errores.', 3600);
    return true;
  }
  if (tin.n > topeIn) {
    alerta_('spam_' + wa, 'Un número está mandando demasiados mensajes', 'Paciente +' + wa + ': ' + tin.n + ' mensajes en una hora (sin contar fotos). El bot le mandó ' + tbot.n + '. El chat pasó al equipo.\n\nMás detalle en las hojas IA y Errores.', 3600);
    return true;
  }
  return false;
}

/** Números sin límites (gasto diario de IA y mensajes por hora): los del equipo que prueban el bot. Propiedad SIN_LIMITE, separados por coma
 *  (con o sin +54 9, se comparan los últimos 10 dígitos). TEL_DRA también entra. */
function sinLimite_(wa) {
  const w = String(wa || '').replace(/\D/g, '').slice(-10);
  if (!w) return false;
  return String(prop_('SIN_LIMITE') || '').concat(',', prop_('TEL_DRA') || '').split(/[,;\n]+/).some(function (x) { const d = String(x).replace(/\D/g, ''); return d.length >= 8 && d.slice(-10) === w; });
}
function iaLimiteDia_(wa) {
  if (pruebaActiva_() || TEST_CHAT || sinLimite_(wa)) return false; // en modo test o un número del equipo, sin límite diario
  const sh = sheet_('IA');
  const last = sh.getLastRow();
  if (last < 2) return false;
  const desde = Date.now() - 24 * 3600 * 1000;
  let n = 0, usd = 0;
  sh.getRange(Math.max(2, last - 1500 + 1), 1, Math.min(last - 1, 1500), 6).getValues().forEach(function (r) {
    if (String(r[1]) === String(wa) && Number(r[0]) >= desde && (r[5] === 'ok' || r[5] === 'error')) { n++; usd += Number(r[4]) || 0; }
  });
  return n >= (Number(prop_('LIMITE_IA_DIA')) || LIMITE_IA_DIA) || usd >= (Number(prop_('LIMITE_USD_CLIENTE_DIA')) || LIMITE_USD_CLIENTE_DIA);
}

function pruebaActiva_() { return String(prop_('MODO_PRUEBA')).toLowerCase() === 'si'; }
function pruebaAviso_(ctx) {
  if (pruebaActiva_()) botButtons_(ctx, 'Versión de prueba:', [{ id: 'prueba_reiniciar', title: 'Reiniciar todo' }, { id: 'prueba_reiniciar_charla', title: 'Reiniciar sin borrar' }]);
}

/** Texto de la hoja Textos; {POLITICA} se reemplaza por el link de la política. */
function txt_(k) {
  const cache = CacheService.getScriptCache();
  let m = null;
  try { m = JSON.parse(cache.get('textos') || 'null'); } catch (e) {}
  if (!m) {
    m = {};
    const sh = sheet_('Textos');
    const n = sh.getLastRow();
    if (n >= 2) sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (r) { if (r[0] && String(r[1]).trim()) m[String(r[0]).trim()] = String(r[1]); });
    try { cache.put('textos', JSON.stringify(m), 300); } catch (e) {}
  }
  let t = m[k] || TXT[k];
  if (!t) { alerta_('txt_' + k, 'Falta un texto en la hoja Textos', 'Clave: ' + k, 21600); t = TXT_RESPALDO; }
  return t.replace('{POLITICA}', prop_('POLITICA_URL') || 'https://adriangelcardio.com.ar/privacidad');
}

/** Texto de la hoja Textos (o el de fábrica) o '' si no existe, sin avisar. Sirve para funciones que se activan al tener el texto (por ejemplo junto_insumos). */
function txtOpt_(k) {
  try {
    const cache = CacheService.getScriptCache();
    let m = null;
    try { m = JSON.parse(cache.get('textos') || 'null'); } catch (e) {}
    if (!m) { txt_('bienvenida'); try { m = JSON.parse(cache.get('textos') || 'null'); } catch (e) {} }
    return String((m && m[k]) || TXT[k] || '').replace('{POLITICA}', prop_('POLITICA_URL') || '');
  } catch (e) { return String(TXT[k] || ''); }
}

/* ===================== Hoja: chats y mensajes ===================== */

function short_(s, n) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  n = n || 90;
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function bump_() { CacheService.getScriptCache().put('v', String(Date.now()), 21600); }

function chatRow_(wa) {
  paso_('leer Chats');
  const sh = sheet_('Chats');
  const last = sh.getLastRow();
  if (last < 2) return null;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(wa)) return { row: i + 2, sh: sh };
  return null;
}

function readChat_(sh, row) { return chatDeValores_(sh.getRange(row, 1, 1, H_CHAT.length).getValues()[0]); }
/** Una fila de la hoja Chats (los valores, en el orden de H_CHAT) como objeto. */
function chatDeValores_(v) {
  const o = {};
  H_CHAT.forEach(function (k, i) { o[k] = v[i]; });
  o.wa_id = String(o.wa_id);
  return o;
}

/** Escribe la fila del chat. La etiqueta (columna revisar_dra) NO se toca: la cambia solo hubSetEtiqueta, en su celda. Antes cada escritura
 *  (el bot, la vuelta de cada 10 minutos, la encuesta) reescribía la fila entera con lo que había leído antes, y una etiqueta recién puesta "rebotaba". */
const COL_ETIQ = H_CHAT.indexOf('revisar_dra');
/** Un texto que empieza con = + - o @ Sheets lo toma como fórmula: un paciente (su mensaje o su nombre de perfil de WhatsApp) podía meter una fórmula
 *  en la planilla (=IMAGE(...) saca datos de otras celdas), y un "=)" o un "+54 11..." dejaban #ERROR! o un número en la lista del hub.
 *  Con el apóstrofo adelante queda como texto; Sheets no lo muestra ni lo devuelve al leer. */
function sinFormula_(x) { return typeof x === 'string' && /^[=+\-@]/.test(x) ? "'" + x : x; }
function writeChat_(sh, row, o) {
  if (o._datos) { o.datos = JSON.stringify(o._datos); }
  const v = H_CHAT.map(function (k) { return sinFormula_(o[k] === undefined ? '' : o[k]); });
  if (COL_ETIQ < 0) { sh.getRange(row, 1, 1, H_CHAT.length).setValues([v]); return; }
  sh.getRange(row, 1, 1, COL_ETIQ).setValues([v.slice(0, COL_ETIQ)]);
  if (COL_ETIQ + 1 < H_CHAT.length) sh.getRange(row, COL_ETIQ + 2, 1, H_CHAT.length - COL_ETIQ - 1).setValues([v.slice(COL_ETIQ + 1)]);
}

function upsertChat_(wa, nombre) {
  const f = chatRow_(wa);
  if (f) {
    const c = readChat_(f.sh, f.row), base = chatCopia_(c);
    if (nombre && !c.nombre) c.nombre = nombre;
    return { c: c, row: f.row, sh: f.sh, _base: base };
  }
  const sh = sheet_('Chats');
  const c = { wa_id: String(wa), nombre: nombre || '', estado: 'bot', ultimo_ts: 0, no_leidos: 0, ia_turnos: 0, sesion_ts: 0 };
  const row = sh.getLastRow() + 1;
  writeChat_(sh, row, c);
  return { c: c, row: row, sh: sh };
}

function chatCopia_(c) { const o = {}; H_CHAT.forEach(function (k) { o[k] = c[k]; }); if (c._datos) o.datos = JSON.stringify(c._datos); return o; }
/** Guarda el chat. Si se sabe cómo estaba al leerlo (_base), mezcla: lo que cambió otro desde entonces (el hub tomó el chat, llegó un mensaje)
 *  y este turno no tocó, queda como lo dejó el otro; en datos, lo mismo clave por clave. Busca la fila por número (por si se movió). */
function saveChat_(ctx) {
  paso_('guardar el chat');
  return conCandado_(function () {
    const c = ctx.c;
    if (c._datos) c.datos = JSON.stringify(c._datos);
    const base = ctx._base;
    if (!base) { writeChat_(ctx.sh, ctx.row, c); return; }
    const f = chatRow_(c.wa_id);
    if (!f) { writeChat_(ctx.sh, ctx.row, c); ctx._base = chatCopia_(c); return; }
    ctx.row = f.row; ctx.sh = f.sh;
    const cur = readChat_(f.sh, f.row), S = function (v) { return v === undefined || v === null ? '' : String(v); }, out = {};
    H_CHAT.forEach(function (k) {
      if (k === 'datos') { out[k] = mezclarDatos_(base.datos, c.datos, cur.datos); return; }
      out[k] = S(cur[k]) !== S(base[k]) && S(c[k]) === S(base[k]) ? cur[k] : c[k];
    });
    writeChat_(f.sh, f.row, out);
    H_CHAT.forEach(function (k) { c[k] = out[k]; });
    delete c._datos;
    ctx._base = chatCopia_(out);
  });
}
/** datos (JSON) con tres versiones: base (al leer), mío (este turno), actual (en la hoja). Gana lo mío salvo en las claves que solo cambió el otro. */
function mezclarDatos_(b, m, t) {
  if (String(b || '') === String(t || '')) return m;
  if (String(b || '') === String(m || '')) return t;
  let B, M, T;
  try { B = JSON.parse(b || '{}'); M = JSON.parse(m || '{}'); T = JSON.parse(t || '{}'); } catch (e) { return m; }
  const J = function (x) { return JSON.stringify(x === undefined ? null : x); }, out = {};
  Object.keys(Object.assign({}, B, M, T)).forEach(function (k) {
    const v = J(T[k]) !== J(B[k]) && J(M[k]) === J(B[k]) ? T[k] : M[k];
    if (v !== undefined) out[k] = v;
  });
  return JSON.stringify(out);
}

/**
 * La planilla está en formato de EE. UU.: si se escribe "09/04/1945" en una celda, Sheets lo convierte en 4 de septiembre.
 * Por eso los textos de los mensajes y las fichas se guardan como texto plano. Esto lo aplica una sola vez a las hojas existentes.
 */
function formatoTexto_() {
  if (prop_('FMT_TEXTO') === '1') return;
  try {
    const ss = ss_();
    const msg = ss.getSheetByName('Mensajes'); if (msg) msg.getRange('F:F').setNumberFormat('@');
    ss.getSheets().forEach(function (sh) {
      if (sh.getName() === 'Pacientes' || /^S_/.test(sh.getName())) sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');
    });
    PropertiesService.getScriptProperties().setProperty('FMT_TEXTO', '1');
  } catch (e) { console.error('formatoTexto_: ' + e); }
}

/** Texto de una celda de mensaje. Si Sheets ya la había convertido en fecha, devuelve lo que escribió la persona. */
function textoCelda_(v) {
  if (v instanceof Date && !isNaN(v)) {
    if (v.getFullYear() < 1901) return Utilities.formatDate(v, TZ, 'H:mm'); // una hora suelta, como "9:30"
    return Utilities.formatDate(v, TZ, 'MM/dd/yyyy'); // la planilla lo leyó como mes/día: así queda igual a lo que escribió
  }
  return String(v == null ? '' : v);
}

var MSG_HDR_OK = false;
function logMsg_(o) {
  paso_('anotar en Mensajes');
  formatoTexto_();
  const sh = sheet_('Mensajes');
  if (!MSG_HDR_OK) { try { if (sh.getLastColumn() < H_MSG.length) sh.getRange(1, 1, 1, H_MSG.length).setValues([H_MSG]).setFontWeight('bold'); } catch (e) {} MSG_HDR_OK = true; } // hoja vieja: suma las columnas nuevas
  sh.appendRow([o.ts, String(o.wa_id), o.dir, o.autor || '', o.tipo || 'text', o.texto || '', o.msg_id || '', o.estado || '', o.media_id || '',
    Utilities.formatDate(new Date(o.ts), TZ, 'yyyy-MM-dd HH:mm:ss'), o.tramite || '', o.etapa || '', o.test ? 'si' : '', o.origen || '', o.n_turno || ''].map(sinFormula_)); // el formato de texto de la columna F no alcanza: un "=1+1" de un paciente quedó como fórmula (se veía 2)
  if (o.dir === 'in') { try { CacheService.getScriptCache().put('nout_' + o.wa_id, '0', 21600); } catch (e) {} } // escribió el paciente: empieza otro turno
}

/** Reemplaza el texto de un mensaje ya guardado (por ejemplo, el audio cuando llega la transcripción). */
function actualizarTextoMsg_(msgId, texto) {
  try {
    const sh = sheet_('Mensajes');
    const last = sh.getLastRow();
    if (last < 2 || !msgId) return;
    const from = Math.max(2, last - 200 + 1);
    const f = sh.getRange(from, 7, last - from + 1, 1).createTextFinder(String(msgId)).matchEntireCell(true).findNext();
    if (f) sh.getRange(f.getRow(), 6).setNumberFormat('@').setValue(sinFormula_(texto));
  } catch (e) { console.error('actualizarTextoMsg_: ' + e); }
}

function actualizarEstado_(s) {
  const sh = sheet_('Mensajes');
  const last = sh.getLastRow();
  if (last < 2 || !s.id) return;
  const from = Math.max(2, last - MAX_FILAS_LECTURA + 1);
  const f = sh.getRange(from, 7, last - from + 1, 1).createTextFinder(String(s.id)).matchEntireCell(true).findNext();
  if (!f) return;
  const row = f.getRow();
  const cur = String(sh.getRange(row, 8).getValue());
  const rank = { sent: 1, delivered: 2, read: 3, failed: 4 };
  if ((rank[s.status] || 0) >= (rank[cur] || 0)) sh.getRange(row, 8).setValue(s.status);
}

/* ===================== API del hub (dueño + HUB_USERS) ===================== */

/** Entra solo quien figura en HUB_USERS (Propiedades) o es la cuenta del consultorio (MAIL_CUENTA). Antes (hasta la 1.9.416) también entraba quien
 *  fuera "el dueño", comparando el usuario activo con el efectivo: pero el hub corre como "usuario que accede" y ahí los dos son siempre el mismo,
 *  así que pasaba cualquier cuenta de Google que tuviera la URL (lo único que la frenaba era no tener la planilla compartida). */
function autorizado_() {
  try {
    const a = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    if (!a) return false;
    if (a === mailCuenta_()) return true;
    return String(prop_('HUB_USERS')).toLowerCase().split(/[,;\s]+/).indexOf(a) >= 0;
  } catch (e) { return false; }
}
function assertOwner_() { if (!autorizado_()) throw new Error('No autorizado'); }

function hubVersion() { assertOwner_(); return CacheService.getScriptCache().get('v') || '0'; }
/** Los disparadores corren siempre el código guardado; el hub (y el webhook) corren la versión de su implementación. Cada minuto colaWebhook anota
 *  la versión guardada y el hub avisa si su implementación quedó atrás (lo que se arreglaba en el código no llegaba a lo que se hace desde el hub). */
function marcarVersion_() { const p = PropertiesService.getScriptProperties(); if (p.getProperty('VERSION_GUARDADA') !== BOT_VERSION) p.setProperty('VERSION_GUARDADA', BOT_VERSION); }
function versionNum_(v) { return String(v || '').split('.').reduce(function (a, x) { return a * 1000 + (Number(x) || 0); }, 0); }
function hubVersiones() { assertOwner_(); const g = String(prop_('VERSION_GUARDADA') || ''); return { hub: BOT_VERSION, guardada: g, vieja: !!g && versionNum_(g) > versionNum_(BOT_VERSION) }; }

/** Cómo se ve el trámite en el hub: la primera vez es "la ficha" para el equipo (se busca escribiendo ficha o primera vez). */
/** ¿La Dra. ya tiene la ficha clínica? Marcada en la ficha del chat (la vinculó fichaVincular_ desde la hoja Fichas, o la completó por el bot). */
/** ¿Hay que completar la ficha antes de cerrar un pedido? null si no. { pre: datos que ya había en la hoja Fichas, planilla: true si es una ficha vieja a la que le faltan datos }. */
function fichaPendiente_(c, cat) {
  const id = datos_(c)[ID_TRAMITE] || {};
  const fc = String(id.ficha_clinica || '');
  if (/^si/i.test(fc) && !/planilla/.test(fc)) return null; // la completó por el bot
  if (/planilla/.test(fc) || !fc) {
    const fila = fichaFila_(id, Number(datos_(c)._frow) || 0); // la ficha vive en la hoja Fichas: si ya hay una fila de este paciente (aunque la haya empezado el bot), se completa esa
    if (fila) {
      const pre = {};
      cat[FICHA_T].campos.forEach(function (f) { const v = String(fila.o[f.campo] || '').trim(); if (v) pre[f.campo] = v; });
      const falta = cat[FICHA_T].campos.some(function (f) { return f.obl && !pre[f.campo]; });
      const fw = datos_(c)._fw || {}; // lo que escribió el propio bot en esta charla (peso del pedido, por ejemplo) no cuenta como ficha que ya teníamos
      return falta ? { pre: pre, planilla: Object.keys(pre).some(function (k) { return fw[k] !== pre[k]; }) } : null; // fila vacía (solo identificación): es una ficha nueva
    }
    if (/planilla/.test(fc)) return null; // vinculada pero no se pudo leer la fila: se da por existente, no se le hace repetir la ficha
  }
  return { pre: {}, planilla: false };
}
/** La fila de la hoja Fichas de este paciente (mismo afiliado y nombre que coincide): { row, hd, o: {campo: valor} } o null. */
function fichaFila_(id, hint) {
  try { paso_('buscar la ficha (Fichas)'); } catch (x) {} 
  try {
    const sh = ss_().getSheetByName('Fichas');
    if (!sh || sh.getLastRow() < 2) return null;
    const afil = String(id.nro_afiliado || '').replace(/\D/g, '').slice(0, 12);
    const aObj = function (hd, fila, nro) {
      const o = {};
      hd.forEach(function (h, i) { if (h) o[h] = fila[i] instanceof Date ? Utilities.formatDate(fila[i], TZ, 'dd/MM/yyyy') : String(fila[i] == null ? '' : fila[i]); });
      return { row: nro, hd: hd, o: o, sh: sh };
    };
    if (hint > 1 && hint <= sh.getLastRow()) { // la fila que ya se encontró en esta charla: se lee solo esa, no toda la hoja
      const w = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
      const fila = sh.getRange(hint, 1, 1, w.length).getValues()[0];
      const i1 = w.indexOf('nro_afiliado'), i2 = w.indexOf('nombre_apellido');
      if (i1 >= 0 && String(fila[i1]).replace(/\D/g, '').slice(0, 12) === afil) {
        const m = nombreFicha_(id.nombre_apellido, i2 >= 0 ? fila[i2] : '');
        if (m.n > 0 && m.n >= Math.min(2, m.total)) return aObj(w, fila, hint);
      }
    }
    const v = sh.getDataRange().getValues(), hd = v[0].map(function (x) { return String(x).trim(); });
    const ia = hd.indexOf('nro_afiliado'), inom = hd.indexOf('nombre_apellido');
    if (ia < 0) return null;
    for (let r = 1; r < v.length; r++) {
      if (String(v[r][ia]).replace(/\D/g, '').slice(0, 12) !== afil) continue;
      const m = nombreFicha_(id.nombre_apellido, inom >= 0 ? v[r][inom] : '');
      if (m.n > 0 && m.n >= Math.min(2, m.total)) return aObj(hd, v[r], r + 1);
    }
  } catch (e) { console.error('fichaFila: ' + e); }
  return null;
}
/** FICHA_OBSERVACIONES = no: cuando la ficha se hace por un pedido concreto (una receta, una orden: datos._espera), no se hace la última pregunta
 *  "¿Quiere agregar alguna otra observación para su ficha?" (campo observaciones_form, opcional). Devuelve el catálogo sin ese campo, solo para este
 *  turno; la hoja Fichas y el PDF no cambian. Por defecto ("si") se pregunta como siempre: falta que Nico confirme si la Dra. usa ese campo. */
function fichaSinObservaciones_(c, cat) {
  try {
    if (!/^no/i.test(String(prop_('FICHA_OBSERVACIONES') || '')) || c.tramite !== FICHA_T || !cat[FICHA_T] || !String(datos_(c)._espera || '')) return cat;
    const copia = Object.assign({}, cat);
    copia[FICHA_T] = Object.assign({}, cat[FICHA_T], { campos: cat[FICHA_T].campos.filter(function (f) { return f.campo !== 'observaciones_form'; }) });
    return copia;
  } catch (e) { return cat; }
}
/** Aviso previo al empezar un pedido que necesita ficha (orden, receta, insumos): sin ficha completa no se manda nada. Una sola vez por charla; '' si la ficha ya está completa. */
/** 1.9.514: con el aviso fijo de la ficha en el mismo mensaje, se sacan las frases de la IA que hablan de la ficha sin preguntar nada (caso real 16/12:
 *  "Antes de empezar: … Ya tenemos parte…" y, pegado, "Como ya la completó antes, le pido solo unos pocos datos que faltan…"). Las preguntas quedan. */
const FICHA_IA_RE = /\bficha\b|complet[oó] (antes|anteriormente)|ya la (complet|hizo|llen)|(unos )?pocos datos|datos que faltan|lo que falta|le voy a (preguntar|pedir) (algunos|unos)|algunos datos (m[aá]s|por partes)/i;
function sinFichaIA_(t) {
  const partes = String(t || '').split(/\s*\|\|\s*/), out = [];
  partes.forEach(function (p) {
    const fr = p.split(/(?<=[.!])\s+/).filter(function (f) { return /\?/.test(f) || !FICHA_IA_RE.test(f); });
    const x = fr.join(' ').trim(); if (x) out.push(x);
  });
  const r = out.join(' || ');
  return /\?/.test(r) || !/\?/.test(t) ? r || String(t || '') : String(t || '');
}
function fichaAvisoPrevio_(c, cat, d, id) {
  const t = c.tramite;
  if (FICHA_PARA.indexOf(t) < 0 || !cat[FICHA_T] || id.ficha_conflicto) return '';
  if (String(id.nro_afiliado || '').replace(/\D/g, '').length < 12 || !String(id.nombre_apellido || '').trim()) return '';
  const ses = String(c.sesion_ts || '1');
  if (d._ficha_aviso === ses) return '';
  const fp = fichaPendiente_(c, cat);
  if (!fp) return '';
  d._ficha_aviso = ses;
  const pedido = t === 'receta' ? 'su receta' : t === 'otra_orden' ? 'su solicitud' : 'su solicitud de ' + etiquetaTramite_(t);
  if (t === 'receta') { const dem = recetaDemoraTxt_(c, d); if (dem) return dem + '\n\n' + (fp.planilla ? txt_('ficha_previa_parcial').replace('{PEDIDO}', pedido) : txt_('ficha_previa_receta')); } // la demora antes de la ficha (1.9.487)
  if (t === 'receta' && !fp.planilla) return txt_('ficha_previa_receta'); // "primero tomo su pedido" hacía que la IA preguntara los remedios
  return txt_(fp.planilla ? 'ficha_previa_parcial' : 'ficha_previa').replace('{PEDIDO}', pedido);
}
/** Pasa a la ficha clínica lo que el paciente ya contestó en el pedido (o en la ficha de primera vez) con el mismo dato: peso, y "dónde vive" (vive_en = tipo_domicilio). */
function fichaDePedido_(d, cat) {
  const ALIAS = { vive_en: 'tipo_domicilio', domicilio_entrega: 'direccion' };
  const dst = d[FICHA_T] = d[FICHA_T] || {};
  [d._espera, 'primera_vez'].forEach(function (k) {
    const src = k && d[k];
    if (!src || typeof src !== 'object') return;
    Object.keys(src).forEach(function (f) {
      const dest = ALIAS[f] || f;
      if (!cat[FICHA_T].campos.some(function (x) { return x.campo === dest; })) return;
      const v = String(src[f] || '').trim();
      if (v && !String(dst[dest] || '').trim()) dst[dest] = (dest === 'tipo_domicilio' && /^en residencia$/i.test(v)) ? 'En residencia de adultos PAMI' : v;
    });
  });
  const ins = d.insumos; // si vino por un pedido de pañales, ya sabemos que los usa, de qué tipo y si es crónico o transitorio
  if (d._espera === 'insumos' && ins && /pa[ñn]al/i.test(String(ins.tipo_insumo || '')) && !String(dst.usa_panales || '').trim() && cat[FICHA_T].campos.some(function (x) { return x.campo === 'usa_panales'; })) {
    const det = String(ins.descripcion || '').trim(), sit = String(ins.situacion || '').trim().toLowerCase();
    dst.usa_panales = 'Sí' + (det ? ': ' + det : '') + (sit ? ' (' + sit + ')' : '');
  }
  fichaDeducir_(dst);
}
/** Datos de la ficha que se deducen de otros ya cargados: si vive solo en su domicilio, convive solo/a; si está en una residencia, en institución. */
function fichaDeducir_(o) {
  if (!o) return;
  const td = String(o.tipo_domicilio || '').trim(), cv = String(o.convivencia || '').trim();
  // Las dos preguntas dicen casi lo mismo: con una se completa la otra (no se pregunta dos veces)
  if (td && !cv) {
    if (/vive solo/i.test(td)) o.convivencia = 'Solo/a';
    else if (/con familia/i.test(td)) o.convivencia = 'Con familia';
    else if (/al cuidado/i.test(td)) o.convivencia = 'Con cuidador';
    else if (/residencia/i.test(td)) o.convivencia = 'En institución';
  }
  if (cv && !td) {
    if (/^solo/i.test(cv)) o.tipo_domicilio = 'En domicilio vive solo';
    else if (/familia/i.test(cv)) o.tipo_domicilio = 'En domicilio con familia';
    else if (/cuidador/i.test(cv)) o.tipo_domicilio = 'En domicilio al cuidado de otra persona';
  }
}
/** La hoja Fichas es LA ficha del paciente. Durante la ficha de primera vez o la ficha clínica:
 *  1) si el paciente ya tiene fila (mismo afiliado y nombre), se precargan sus datos una sola vez: no se le vuelve a preguntar lo que ya está, y se le avisa;
 *  2) lo que va contestando se guarda en esa fila al momento (si no tiene, se crea). Devuelve { aviso, nuevos } (nuevos: campos precargados). */
/** Con el candado general si corre en un turno con candado por paciente (escribe en una hoja compartida). */
function fichaSync_() { const a = arguments; return conCandado_(function () { return fichaSync__sinCandado.apply(null, a); }); }
function fichaSync__sinCandado(c, cat, d, id) {
  const out = { aviso: '', nuevos: [] };
  // En el turno de control no se pide la ficha, pero si el paciente la completa igual (mergeDatos_ lo anota en la ficha), se guarda en la hoja Fichas (1.9.478)
  const t = c.tramite === 'control' && cat[FICHA_T] && Object.keys(d[FICHA_T] || {}).some(function (k) { return k.charAt(0) !== '_' && String(d[FICHA_T][k] || '').trim(); }) ? FICHA_T : c.tramite;
  d._wa = String(c.wa_id || '');
  const esPedido = FICHA_PARA.indexOf(t) >= 0 && !!cat[t]; // pañales, receta u orden: se precargan los datos que ya están en su ficha (peso, por ejemplo) y no se le vuelven a preguntar
  const afil = String(id.nro_afiliado || '').replace(/\D/g, '').slice(0, 12);
  // Apenas se identifica (cualquier trámite, también turnos o sin trámite): si ya tiene ficha, este teléfono queda anotado en ella. Antes solo pasaba en la ficha o en un pedido
  try {
    const kTel = afil + '|' + String(c.sesion_ts || '1');
    if (cat[FICHA_T] && !id.ficha_conflicto && afil.length === 12 && String(id.nombre_apellido || '').trim() && d._ftel !== kTel) {
      d._ftel = kTel;
      const fT = fichaFila_(id, Number(d._frow) || 0);
      if (fT) { const tT = String(fT.o.telefonos || '').split(/[\s,;]+/).filter(Boolean); if (tT.indexOf(d._wa) < 0) { fichaUpsert_(fT, id, afil, {}, cat[FICHA_T].campos, d, false); } d._frow = fT.row; }
    }
  } catch (e) { console.error('ficha teléfono: ' + e); }
  if ((t !== 'primera_vez' && t !== FICHA_T && !esPedido) || !cat[FICHA_T] || id.ficha_conflicto) return out;
  if (afil.length !== 12 || !String(id.nombre_apellido || '').trim()) return out;
  const idDeFila = function (fr) { // correo, DNI y fecha de nacimiento que ya figuran en su ficha: no se preguntan
    if (!fr) return;
    const idd = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
    ['mail', 'dni', 'fecha_nacimiento'].forEach(function (k) { const v = String(fr.o[k] || '').trim(); if (v && !String(idd[k] || '').trim()) idd[k] = v; });
  };
  if (esPedido) { // la fila de su ficha se arma desde que empieza el pedido: identificación primero, y los datos en común (peso, por ejemplo) a medida que los contesta
    const clave = String(c.sesion_ts || '1') + '|' + t;
    const f0 = fichaFila_(id, Number(d._frow) || 0);
    idDeFila(f0);
    const comunes = cat[t].campos.filter(function (x) { return cat[FICHA_T].campos.some(function (y) { return y.campo === x.campo; }); });
    d[t] = d[t] || {};
    if (f0 && d._fpre_ped !== clave) comunes.forEach(function (x) { const v = String(f0.o[x.campo] || '').trim(); if (v && !String(d[t][x.campo] || '').trim()) { d[t][x.campo] = v; out.nuevos.push(x.campo); } });
    d._fpre_ped = clave;
    const fv = {};
    comunes.forEach(function (x) { const v = String(d[t][x.campo] || '').trim(); if (v) fv[x.campo] = v; });
    const rowP = fichaUpsert_(f0, id, afil, fv, cat[FICHA_T].campos, d, true);
    if (rowP) d._frow = rowP;
    return out;
  }
  const campos = cat[FICHA_T].campos;
  d[t] = d[t] || {};
  if (t === FICHA_T) fichaDePedido_(d, cat); // lo que ya contestó en el pedido no se vuelve a preguntar
  const vacio = function (k) { return !String(d[t][k] || '').trim(); };
  let f = fichaFila_(id, Number(d._frow) || 0);
  idDeFila(f);
  const kp = String(c.sesion_ts || '1') + '|' + t; // se precarga una vez por charla y trámite (si no, en una charla nueva con datos conservados no se volvía a leer la ficha)
  if (f) campos.forEach(function (x) { const v = String(f.o[x.campo] || '').trim(); if (v && vacio(x.campo)) { d[t][x.campo] = v; out.nuevos.push(x.campo); } }); // en cada turno: lo que la hoja ya tiene no se pregunta nunca (antes solo una vez por charla, y si esa vez fallaba se preguntaba todo)
  if (f && d._fprecarga !== kp) {
    d._fprecarga = kp;
    if (t === 'primera_vez') out.aviso = txt_(campos.some(function (x) { return x.obl && vacio(x.campo); }) ? 'ficha_encontrada' : 'ficha_completa');
  }
  if (t === FICHA_T || t === 'primera_vez') fichaDeducir_(d[t]);
  const val = {};
  campos.forEach(function (x) { const v = String(d[t][x.campo] || '').trim(); if (v) val[x.campo] = v; });
  const row = fichaUpsert_(f, id, afil, val, campos, d, true);
  if (row) { d._frow = row; if (!d._fprecarga) d._fprecarga = kp; }
  return out;
}
/** Edad en años (texto) a partir de dd/mm/aaaa; '' si no es una fecha. */
function edadDe_(fecha) {
  const m = String(fecha || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '';
  const hoy = new Date(), nac = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  let e = hoy.getFullYear() - nac.getFullYear();
  if (hoy.getMonth() < nac.getMonth() || (hoy.getMonth() === nac.getMonth() && hoy.getDate() < nac.getDate())) e--;
  return e >= 0 && e < 125 ? String(e) : '';
}
/** Escribe en la hoja Fichas lo que contestó (celdas vacías, o las que escribió el propio bot antes en esta charla) y recalcula "faltan". Si no hay fila, la crea. Devuelve el número de fila. */
function fichaUpsert_(f, id, afil, val, campos, d, crear) {
  const cache = CacheService.getScriptCache();
  const falta = function (o) { return campos.filter(function (x) { return x.obl && !String(o[x.campo] || '').trim(); }).map(function (x) { return x.campo; }).join(', '); };
  d._fw = d._fw || {};
  if (f) {
    const cambios = [];
    Object.keys(val).forEach(function (k) { // columna nueva (un campo que la hoja todavía no tenía)
      if (f.hd.indexOf(k) < 0) { f.hd.push(k); f.sh.getRange(1, f.hd.length).setValue(k).setFontWeight('bold'); }
    });
    const extra = { par: id.par, dni: id.dni, fecha_nacimiento: id.fecha_nacimiento, mail: id.mail, edad: edadDe_(id.fecha_nacimiento) };
    f.hd.forEach(function (h, i) {
      if (!h || h === 'faltan') return;
      const nuevo = String(val[h] !== undefined ? val[h] : (extra[h] || '')).trim();
      const actual = String(f.o[h] || '').trim();
      if (nuevo && nuevo !== actual && (!actual || d._fw[h] === actual)) { cambios.push([i, nuevo]); f.o[h] = nuevo; d._fw[h] = nuevo; }
    });
    if (d._wa) { // a qué teléfonos pertenece esta ficha (un teléfono puede manejar varias, y una ficha puede tener más de un teléfono)
      let iT = f.hd.indexOf('telefonos');
      if (iT < 0) { f.hd.push('telefonos'); iT = f.hd.length - 1; f.sh.getRange(1, iT + 1).setValue('telefonos').setFontWeight('bold'); }
      const tels = String(f.o.telefonos || '').split(/[\s,;]+/).filter(Boolean);
      if (tels.indexOf(d._wa) < 0) { tels.push(d._wa); f.sh.getRange(f.row, iT + 1).setNumberFormat('@'); cambios.push([iT, tels.join(', ')]); f.o.telefonos = tels.join(', '); }
    }
    const iF = f.hd.indexOf('faltan'), fl = falta(f.o);
    if (iF >= 0 && fl !== String(f.o.faltan || '')) cambios.push([iF, fl]);
    cambios.forEach(function (x) { f.sh.getRange(f.row, x[0] + 1).setValue(sinFormula_(x[1])); });
    return f.row;
  }
  if (!crear && !campos.some(function (x) { return val[x.campo]; })) return 0;
  const ss = ss_();
  const sh = ss.getSheetByName('Fichas') || ss.insertSheet('Fichas');
  let hd = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); }) : [];
  if (!hd.length || !hd[0]) {
    hd = ['nro_afiliado', 'par', 'nombre_apellido', 'dni', 'fecha_nacimiento', 'fecha_ficha', 'faltan', 'revisar', 'cobertura', 'info'].concat(campos.map(function (x) { return x.campo; }));
    sh.getRange(1, 1, 1, hd.length).setValues([hd]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  Object.keys(val).concat(d._wa ? ['telefonos'] : []).forEach(function (k) { if (hd.indexOf(k) < 0) { hd.push(k); sh.getRange(1, hd.length).setValue(k).setFontWeight('bold'); } });
  const base = { nro_afiliado: afil, par: id.par || '', nombre_apellido: id.nombre_apellido || '', dni: id.dni || '', fecha_nacimiento: id.fecha_nacimiento || '', mail: id.mail || '', edad: edadDe_(id.fecha_nacimiento), telefonos: d._wa || '', fecha_ficha: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'),
    faltan: falta(val), revisar: '', cobertura: id.en_padron === 'si' ? 'cápita' : id.en_padron === 'no' ? 'extra cápita' : '', info: 'cargada por el bot' };
  const fila = hd.map(function (h) { return String(val[h] !== undefined ? val[h] : (base[h] || '')); });
  Object.keys(val).forEach(function (k) { d._fw[k] = val[k]; });
  const row = Math.max(sh.getLastRow(), 1) + 1;
  sh.getRange(row, 1, 1, 4).setNumberFormat('@'); // afiliado, par, nombre y dni como texto (si no, "00" queda en 0)
  sh.getRange(row, 1, 1, hd.length).setValues([fila.map(sinFormula_)]);
  try { cache.remove('fichas3'); } catch (e) {}
  return row;
}
/** Guarda en la fila de la hoja Fichas lo que el bot completó (solo celdas vacías), y recalcula "faltan". */
/** Con el candado general si corre en un turno con candado por paciente (escribe en una hoja compartida). */
function fichaGuardarFila_() { const a = arguments; return conCandado_(function () { return fichaGuardarFila__sinCandado.apply(null, a); }); }
function fichaGuardarFila__sinCandado(id, val, cat) {
  const f = fichaFila_(id);
  if (!f) return;
  const fila = f.hd.map(function (h) { return f.o[h] || ''; });
  f.hd.forEach(function (h, i) { if (h && !String(fila[i]).trim() && String(val[h] || '').trim()) fila[i] = String(val[h]); });
  const iF = f.hd.indexOf('faltan');
  if (iF >= 0) fila[iF] = cat[FICHA_T].campos.filter(function (x) { const i = f.hd.indexOf(x.campo); return x.obl && (i < 0 || !String(fila[i]).trim()); }).map(function (x) { return x.campo; }).join(', ');
  f.sh.getRange(f.row, 1, 1, fila.length).setValues([fila.map(sinFormula_)]);
}
/** Palabras del nombre (sin tildes, más de 2 letras) que también están en el otro nombre; acepta una letra de diferencia en palabras largas. */
function nombreFicha_(dicho, ficha) {
  const x = norm_(dicho).split(' ').filter(function (w) { return w.length > 2; });
  const y = norm_(ficha).split(' ').filter(function (w) { return w.length > 2; });
  const casi = function (a, b) {
    if (a === b) return true;
    if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, dif = 0;
    while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++dif > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    return dif + (a.length - i) + (b.length - j) <= 1;
  };
  return { n: x.filter(function (w) { return y.some(function (v) { return casi(w, v); }); }).length, total: x.length };
}
/** Índice de la hoja Fichas (las fichas que ya tenía el consultorio): [[afiliado 12 dígitos, nombre]]. Detecta las columnas por el encabezado. Caché 5 min. */
function fichasIndice_() {
  const cache = CacheService.getScriptCache();
  try { const hit = cache.get('fichas3'); if (hit) return JSON.parse(hit); } catch (e) {}
  const out = [];
  try {
    const sh = ss_().getSheetByName('Fichas');
    if (sh && sh.getLastRow() >= 2) {
      const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return norm_(x); });
      const col = function (re, no) { for (let i = 0; i < hd.length; i++) if (re.test(hd[i]) && !(no && no.test(hd[i]))) return i; return -1; };
      const ia = col(/afiliad|pami|beneficio/), inom = col(/nombre/), iap = col(/apellido/, /nombre/), idni = col(/^dni$|documento/), ipar = col(/^par$|parentesco/);
      sh.getRange(2, 1, sh.getLastRow() - 1, hd.length).getValues().forEach(function (r) {
        const a = ia >= 0 ? String(r[ia]).replace(/\D/g, '').slice(0, 12) : '';
        const n = [inom >= 0 ? r[inom] : '', iap >= 0 ? r[iap] : ''].join(' ').trim();
        if (a || n) out.push([a, norm_(n), idni >= 0 ? String(r[idni]).replace(/\D/g, '').replace(/^0+/, '') : '', ipar >= 0 ? String(r[ipar]).replace(/\D/g, '') : '']); // [afiliado, nombre, DNI, PAR]
      });
    }
  } catch (e) { console.error('Fichas: ' + e); }
  try { cache.put('fichas3', JSON.stringify(out), 300); } catch (e) {}
  return out;
}
/** Se corrigió el número de afiliado: la ficha que quedó con el número viejo pasa al nuevo. Si con el número nuevo ya había
 *  una ficha (por ejemplo, la del formulario, incompleta), se unen en esa: lo que cargó el bot pisa lo vacío y lo viejo, y la del número viejo se borra.
 *  Antes quedaban dos: la completa con el número equivocado y la incompleta con el correcto (el hub mostraba "ficha incompleta"). */
/** Con el candado general si corre en un turno con candado por paciente (escribe en una hoja compartida). */
function moverFicha_() { const a = arguments; return conCandado_(function () { return moverFicha__sinCandado.apply(null, a); }); }
function moverFicha__sinCandado(afilViejo, afilNuevo) {
  afilViejo = String(afilViejo || '').replace(/\D/g, '').slice(0, 12); afilNuevo = String(afilNuevo || '').replace(/\D/g, '').slice(0, 12);
  if (afilViejo.length !== 12 || afilNuevo.length !== 12 || afilViejo === afilNuevo) return '';
  const sh = ss_().getSheetByName('Fichas');
  if (!sh || sh.getLastRow() < 2) return '';
  const v = sh.getDataRange().getValues(), hd = v[0].map(function (x) { return String(x).trim(); }), iA = hd.indexOf('nro_afiliado');
  if (iA < 0) return '';
  const num = function (x) { return String(x || '').replace(/\D/g, '').padStart(12, '0').slice(-12); };
  let rV = -1, rN = -1;
  for (let i = 1; i < v.length; i++) { const a = num(v[i][iA]); if (a === afilViejo && rV < 0) rV = i; else if (a === afilNuevo && rN < 0) rN = i; }
  if (rV < 0) return '';
  if (rN < 0) { sh.getRange(rV + 1, iA + 1).setNumberFormat('@').setValue(afilNuevo); try { CacheService.getScriptCache().remove('fichas3'); } catch (e) {} return 'movida'; }
  const viejo = v[rV], nueva = v[rN].slice(), no = ['nro_afiliado', 'par', 'faltan', 'revisar', 'cobertura', 'info', 'telefonos'];
  hd.forEach(function (h, j) { if (h && no.indexOf(h) < 0 && String(viejo[j] || '').trim()) nueva[j] = viejo[j]; });
  const iT = hd.indexOf('telefonos');
  if (iT >= 0) nueva[iT] = String(nueva[iT] || '').split(/[\s,;]+/).concat(String(viejo[iT] || '').split(/[\s,;]+/)).filter(function (x, k, a) { return x && a.indexOf(x) === k; }).join(', ');
  const iI = hd.indexOf('info'); if (iI >= 0) nueva[iI] = [String(nueva[iI] || ''), 'unida con la ficha del número ' + afilViejo].filter(String).join(' | ');
  const iF = hd.indexOf('faltan');
  try { const cat = catalogo_(); if (iF >= 0 && cat[FICHA_T]) nueva[iF] = cat[FICHA_T].campos.filter(function (x) { const j = hd.indexOf(x.campo); return x.obl && j >= 0 && !String(nueva[j] || '').trim(); }).map(function (x) { return x.campo; }).join(', '); } catch (e) {}
  sh.getRange(rN + 1, 1, 1, 4).setNumberFormat('@');
  sh.getRange(rN + 1, 1, 1, hd.length).setValues([nueva.map(sinFormula_)]);
  sh.deleteRow(rV + 1);
  try { CacheService.getScriptCache().remove('fichas3'); } catch (e) {}
  return 'unida';
}
/** Ejecutar a mano para una ficha que quedó con un número de afiliado equivocado, ej. unirFicha('014079112902', '140791122902'). */
function unirFicha(viejo, nuevo) { const r = moverFicha_(viejo, nuevo); console.log(r ? 'Listo: ficha ' + r + '.' : 'No encontré una ficha con el número ' + viejo + '.'); return r; }

/** La ficha de este afiliado la creó el propio bot en esta charla con un nombre que después se corrigió (d._nomPrevio): se le pone el nombre
 *  nuevo en vez de tomarlo como conflicto y derivar a Soporte. Solo si la fila es del bot, tiene este teléfono, el nombre es el anterior y el
 *  parentesco no es otro (titular y pareja comparten los 12 números). true si la corrigió. */
function fichaPropiaRenombrar_(c, id, afil) {
  try {
    const d = datos_(c), row = Number(d._frow) || 0, prev = String(d._nomPrevio || '').trim();
    if (row < 2 || !prev || !String(id.nombre_apellido || '').trim()) return false;
    const sh = ss_().getSheetByName('Fichas'); if (!sh || row > sh.getLastRow()) return false;
    const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
    const fila = sh.getRange(row, 1, 1, hd.length).getValues()[0], g = function (k) { const i = hd.indexOf(k); return i < 0 ? '' : String(fila[i] == null ? '' : fila[i]); };
    if (g('nro_afiliado').replace(/\D/g, '').slice(0, 12) !== afil || !/cargada por el bot/i.test(g('info'))) return false;
    if (g('telefonos').split(/[\s,;]+/).indexOf(String(c.wa_id)) < 0) return false;
    const parF = g('par').replace(/\D/g, ''), parI = String(id.par || '').replace(/\D/g, '');
    if (parF && parI && Number(parF) !== Number(parI)) return false;
    const m = nombreFicha_(prev, g('nombre_apellido')); if (!(m.n > 0 && m.n >= Math.min(2, m.total))) return false;
    sh.getRange(row, hd.indexOf('nombre_apellido') + 1).setValue(id.nombre_apellido);
    const iI = hd.indexOf('info'); if (iI >= 0) sh.getRange(row, iI + 1).setValue([g('info'), 'nombre corregido en el chat (antes: ' + prev + ')'].filter(String).join(' | '));
    try { CacheService.getScriptCache().remove('fichas3'); } catch (e) {}
    delete d._nomPrevio;
    logError_(c.wa_id, 'ficha_renombrada', afil, 'La ficha que creó el bot tenía el nombre ' + prev + ': ahora ' + id.nombre_apellido);
    return true;
  } catch (e) { console.error('ficha propia: ' + e); return false; }
}
/** Vincula al paciente con su ficha de la hoja Fichas: tienen que coincidir el número de afiliado Y el nombre.
 *  Devuelve '' (vinculada, o no tiene ficha previa: la completa el bot), 'preguntar' (no coinciden: se le pide confirmar una vez) o 'soporte' (siguen sin coincidir). */
function fichaVincular_(c, id) {
  const afil = String(id.nro_afiliado || '').replace(/\D/g, '').slice(0, 12), nom = String(id.nombre_apellido || '').trim();
  if (afil.length !== 12 || !nom) return '';
  const clave = afil + '|' + norm_(nom);
  if (id.ficha_chk === clave && !id.ficha_conflicto) return '';
  if (/planilla/.test(String(id.ficha_clinica || ''))) delete id.ficha_clinica; // cambió el nombre o el número: se vuelve a buscar
  const idx = fichasIndice_();
  // Titular (00) y pareja (01) comparten los 12 números: la ficha de otro parentesco es de otra persona, no un conflicto (1.9.459). Caso real: la
  // esposa (01) tenía ficha, él escribió su número con 00 y el bot lo derivó a Soporte porque "el número tiene ficha a nombre de otra persona"
  const parI = String(id.par || '').replace(/\D/g, '');
  // Una ficha sin parentesco anotado: si el padrón tiene a esa persona (por el nombre) con otro parentesco, también es otra persona (1.9.460)
  let padF = []; try { padF = parI ? (padron_()[afil] || []) : []; } catch (e) {}
  const parDe = function (f) { if (f[3]) return f[3]; const p = padF.filter(function (x) { const m = nombreFicha_(x.nombre, f[1]); return m.n > 0 && m.n >= Math.min(2, m.total); })[0]; return p ? p.par : ''; };
  const porAfil = idx.filter(function (f) { const pf = f[0] === afil && parI ? parDe(f) : ''; return f[0] === afil && !(parI && pf && Number(pf) !== Number(parI)); });
  const ok = porAfil.some(function (f) { const m = nombreFicha_(nom, f[1]); return m.n >= Math.min(2, m.total) && m.n > 0; });
  if (ok) { id.ficha_clinica = 'si (planilla)'; id.ficha_chk = clave; delete id.ficha_preg; delete id.ficha_conflicto; delete id.ficha_similar; return ''; } // el aviso de "ficha parecida" era por el número viejo
  // Sin ficha propia (tampoco una de otro parentesco que haga conflicto): la completa el bot. Va antes de "ya se derivó": un chat que quedó en conflicto
  // por la ficha de su pareja (mismos 12 números) no guardaba nada de lo que contestaba en la ficha (fichaSync_ no escribe con conflicto). Caso real, 11/12
  if (!porAfil.length && id.ficha_conflicto) { logError_(c.wa_id, 'ficha_conflicto_resuelto', afil, String(id.ficha_conflicto).slice(0, 150)); delete id.ficha_conflicto; id.ficha_chk = ''; }
  if (id.ficha_chk === clave) return ''; // ya se derivó a Soporte: se vuelve a mirar la planilla en cada mensaje (por si se corrigió), pero no se pregunta ni se deriva de nuevo
  const porNombre = idx.filter(function (f) { if (f[0] === afil) return false; const m = nombreFicha_(nom, f[1]); return m.total >= 2 && m.n >= 2; });
  if (!porAfil.length) { // el afiliado no tiene ficha: la completa el bot. Si hay una con nombre parecido y otro afiliado no se le pregunta nada ni se lo deriva (ya había dado nombre y número): queda un aviso para el equipo
    id.ficha_chk = clave; delete id.ficha_preg;
    if (porNombre.length) id.ficha_similar = 'hay una ficha con nombre parecido y otro afiliado (' + porNombre.slice(0, 2).map(function (f) { return f[1] + ' / ' + f[0]; }).join('; ') + ')'; else delete id.ficha_similar;
    return '';
  }
  if (porAfil.length && fichaPropiaRenombrar_(c, id, afil)) { id.ficha_clinica = 'si (planilla)'; id.ficha_chk = clave; delete id.ficha_preg; delete id.ficha_conflicto; delete id.ficha_similar; return ''; }
  if (!id.ficha_preg) { id.ficha_preg = 'si'; return 'preguntar'; }
  id.ficha_chk = clave;
  id.ficha_conflicto = porAfil.length ? 'el número de afiliado tiene ficha a nombre de otra persona (' + porAfil.map(function (f) { return f[1]; }).join(' / ') + ')' : 'hay ficha con un nombre parecido y otro afiliado (' + porNombre.slice(0, 3).map(function (f) { return f[1] + ', afiliado ' + (f[0] || 'sin número'); }).join(' / ') + ')';
  return 'soporte';
}
/** La demora de las recetas (hoy hasta 48 horas), una vez por charla y apenas pide la receta, antes de la ficha (1.9.487). Nico: "así no llena la ficha
 *  por algo que pide urgente". Va pegada al primer mensaje del pedido (el aviso de la ficha o el pedido de las fotos), no suma mensajes. '' si ya se dijo
 *  o si RECETA_DEMORA = no. El texto se cambia en la hoja Textos (receta_demora). */
function recetaDemoraTxt_(c, d) {
  if (/^no/i.test(String(prop_('RECETA_DEMORA') || ''))) return '';
  const ses = String(c.sesion_ts || '1');
  if (!d || d._demoraRc === ses) return '';
  d._demoraRc = ses;
  return String(txt_('receta_demora') || '').trim();
}
/** El aviso de los tres meses para quien todavía no se atendió con la Dra. (durante los primeros tres meses las recetas se hacen igual), si corresponde
 *  decirlo ahora: el texto, o '' si no. Queda marcado como dicho. Va en el mismo mensaje que el pedido de las fotos al empezar la lista. */
function recetaPlazoTxt_(ctx, d, yaLoDijo) {
  const pc = String(((d || {}).receta || {}).primera_consulta || '').trim(), at = String((((d || {})[ID_TRAMITE]) || {}).atendido_dra || '');
  if (/^s[ií]/i.test(pc) || /^si/.test(at)) return '';
  if (!/^no/i.test(pc) && !/^no/.test(at)) return '';
  // Una vez por charla, cuando se sabe que no se atendió. Antes también salía al terminar la ficha, muchas preguntas después ("No se preocupe..." fuera de lugar)
  const c = ctx.c, ses = String(c.sesion_ts || '1');
  if (d._plazo_ses === ses) return '';
  let dicho = !!yaLoDijo;
  if (!dicho) { try { dicho = iaHistorial_(c.wa_id, Number(c.sesion_ts) || 0, 80).some(function (x) { return x.role === 'assistant' && /tres meses|3 meses/i.test(String(x.content || '')); }); } catch (e) {} }
  d._plazo_ses = ses;
  if (datos_(c) === d) c.datos = JSON.stringify(d);
  return dicho ? '' : txt_('receta_plazo');
}
/** Terminó la ficha clínica: se guarda (hoja S_ficha_clinica), queda marcada en la ficha del paciente y se cierra el pedido que esperaba. */
function cerrarFicha_(ctx, respuesta) {
  const c = ctx.c;
  guardarSolicitud_(c, FICHA_T, 'nueva', '');
  const d = datos_(c), id = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
  id.ficha_clinica = 'si (bot ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy') + ')';
  const esp = String(d._espera || '');
  if (d._ficha_planilla) {
    try { fichaGuardarFila_(id, d[FICHA_T] || {}, catalogo_()); } catch (e) { console.error('ficha fila: ' + e); }
    id.ficha_clinica = 'si (planilla, completada por el bot ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy') + ')';
    c._fichaCompletada = true;
  }
  delete d[FICHA_T]; delete d._espera; delete d._ficha_planilla;
  c.datos = JSON.stringify(d); delete c._datos;
  if (id.nombre_apellido) guardarPaciente_(c, id);
  c._fichaNueva = true;
  const cat = catalogo_();
  if (!esp || !cat[esp]) { c.tramite = ''; botText_(ctx, txt_(d._turno_dado ? 'ficha_lista_turno' : 'ficha_lista')); return; } // ficha sola, sin pedido esperando: el cierre fijo (la IA decía "Natalia va a gestionar su pedido" sin que hubiera pedido)
  c.tramite = esp;
  if (esp === 'receta') { recetaChatInicio_(ctx, ['Muchas gracias, ya completamos su ficha.', recetaPlazoTxt_(ctx, d)].filter(String).join('\n\n')); return; } // recetas por chat: el cierre de la ficha, el plazo y el pedido de las fotos en un solo mensaje (antes eran tres)
  cerrarTramite_(ctx, esp, esp === 'derivacion_especialista' ? '' : txt_('cierre_natalia'));
}

const ZANAHORIA_RE = /Pablo le (?:va a )?(?:asign|dar|confirm)|para que (?:Pablo|Natalia|la (?:Dra|doctora))|(?:la Dra\.?|la doctora|Natalia|Pablo)[^.?!]{0,30}\b(?:tiene|tenga|tener|pueda|puede|necesita|prepar)|\bcon esto\b|\bya casi\b|Natalia (?:le )?(?:va a )?(?:gestion|tramit|pid|pedir|arm|hac)|(?:la Dra\.?|la doctora) (?:Angel )?(?:lo |la )?(?:va a )?(?:ver|evalu|revis)/i;
const ZANAHORIA_CADA = 3, ZANAHORIA_CADA_FICHA = 6; // la ficha son muchas preguntas seguidas: recordarlo cada 3 era insistente ("Es para que la doctora...")
/** Línea de contexto para la zanahoria: cuándo recordarle al paciente para qué son los datos, y con qué. '' si no corresponde. */
function zanahoria_(c, cat, msgs) {
  const t = c.tramite;
  if (!t || !cat[t] || t === ID_TRAMITE || !faltantes_(cat, datos_(c), t).length) return '';
  let desde = 0, hubo = false;
  (msgs || []).forEach(function (x) { if (x.role !== 'assistant') return; desde++; if (ZANAHORIA_RE.test(String(x.content || ''))) { desde = 0; hubo = true; } });
  if (hubo && desde < (t === FICHA_T || t === 'primera_vez' ? ZANAHORIA_CADA_FICHA : ZANAHORIA_CADA)) return '- Hace poco le recordaste quién sigue con su solicitud: no lo repitas en este mensaje, seguí directo con la pregunta.';
  if (!hubo && desde < 1) return '';
  const dest = cat[t].destino, et = etiquetaTramite_(t);
  if (t === FICHA_T) {
    const esp = String(datos_(c)._espera || '');
    const para0 = 'para qué le sirve la ficha a él. Elegí UNO de estos, distinto del que usaste antes: es por única vez y después solo se actualiza; así la doctora conoce su historia antes de atenderlo y la consulta rinde más; en la consulta no le tiene que preguntar todo de nuevo; las preguntas de vacunas, caídas y del día a día son para cuidarlo y prevenir a tiempo; es lo que la doctora necesita para hacerle ' + (esp === 'receta' ? 'las recetas' : 'la orden') + '. Que "es un requisito" ya se lo dijiste al empezar: no lo repitas';
    const nF = faltantes_(cat, datos_(c), t).length;
    return '- En este mensaje, en el MISMO mensaje y antes de la pregunta, recordale en una frase corta y cálida para qué son los datos: ' + para0 + '. Variá la frase, no repitas la misma de antes. ' +
      'Nunca digas que con esto ya alcanza o que la doctora ya tiene lo necesario: todavía faltan ' + nF + ' datos.' + (nF <= 3 ? ' Ya casi terminan: decilo ("ya casi terminamos").' : '');
  }
  const para = dest === 'Natalia' ? 'Natalia gestiona su solicitud de ' + et + ' (por ejemplo: "Con esto Natalia ya puede gestionar su solicitud.", "Es para que Natalia pueda tramitarla.")'
    : dest === 'Adriana' ? 'la Dra. Angel lo va a ver (por ejemplo: "Es para que la doctora lo tenga todo a mano.")'
    : t === 'primera_vez' && faltantes_(cat, datos_(c), t).some(function (x) { return !/turno/i.test(String(x.f.tramo || '')); }) ? 'para qué le sirve la ficha a él. Elegí UNO de estos, distinto del que usaste antes: es por única vez; así en el turno la doctora ya conoce su historia y la consulta rinde más; en la consulta no le tiene que preguntar todo de nuevo; las preguntas de vacunas, caídas y del día a día son para cuidarlo y prevenir a tiempo. Que es un requisito del consultorio se dice como mucho una vez en toda la charla: no lo repitas'
    : (t === 'primera_vez' || t === 'control' ? 'Pablo le asigna el turno' : 'Pablo le da una respuesta') + ' (por ejemplo: "Con esto Pablo le asigna el turno.", "Ya casi está, es para que Pablo le dé el turno.")';
  return '- En este mensaje, en el MISMO mensaje y antes de la pregunta, recordale en una frase corta y cálida para qué son los datos: ' + para + '. Variá la frase, no repitas la misma de antes. Si ya estás por terminar, decilo ("ya casi terminamos"); pero si con lo que acaba de contestar ya no falta ningún dato, no digas "ya casi": marcá listo.';
}

/** Los datos del pedido que le importan a quien lo gestiona. La primera vez lleva toda la ficha clínica adentro, pero a Pablo le sirve lo del turno
 *  (modalidad, disponibilidad, observaciones), como en el control: la ficha queda en la hoja Fichas. */
function camposPedido_(cat, t) {
  const cs = (cat[t] || {}).campos || [];
  if (t !== 'primera_vez') return cs;
  const tu = cs.filter(function (f) { return /turno/i.test(String(f.tramo || '')); });
  return tu.length ? tu : cs;
}
function etiquetaTramite_(t) {
  const x = String(t || '');
  const E = { primera_vez: 'turno de primera vez', derivacion_especialista: 'derivación a especialista', estudios: 'estudios complementarios', otra_orden: 'otra orden', insumos: 'pañales o apósitos', ficha_clinica: 'ficha clínica' };
  return E[x] || x.replace(/_/g, ' ');
}

/** Teléfono con dos o más personas en la hoja Fichas (columna telefonos): al empezar una charla se pregunta por quién escribe hoy (solo nombres). Devuelve true si atendió el mensaje. */
function quienHoy_(ctx, p) {
  const c = ctx.c, d = datos_(c), wa = String(c.wa_id);
  const bonito = function (n) { return String(n || '').toLowerCase().replace(/(^|\s)\S/g, function (x) { return x.toUpperCase(); }); };
  const respaldo = function () {
    try {
      const shR = hoja_(ss_(), 'R_datos', null, ['TODO']);
      if (shR.getLastRow() < 1) shR.getRange(1, 1, 1, 4).setValues([['fecha', 'wa_id', 'trámite', 'datos']]).setFontWeight('bold');
      shR.appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), wa, String(c.tramite || ''), JSON.stringify(d)]);
    } catch (e) { console.error('respaldo datos: ' + e); }
  };
  const limpiar = function () { // queda solo quién escribe; lo demás es de la otra persona
    const qe = (d[ID_TRAMITE] || {}).quien_escribe || '';
    Object.keys(d).forEach(function (k) { if (k !== '_wa' && k !== '_quien') delete d[k]; });
    if (qe) d[ID_TRAMITE] = { quien_escribe: qe };
    c.tramite = ''; c.pendientes = ''; c.nota = '';
  };
  const guardar = function () { c.datos = JSON.stringify(d); delete c._datos; };
  if (String(p.btn || '').indexOf('quien:') === 0) {
    const cual = String(p.btn).slice(6);
    const actual = String((d[ID_TRAMITE] || {}).nro_afiliado || '').replace(/\D/g, '').slice(0, 12);
    if (cual === 'otra') {
      respaldo(); limpiar(); guardar();
      botText_(ctx, 'Entendido. ¿Cómo se llama la persona por la que consulta hoy?');
      return true;
    }
    const f = hubFichasIdx_().filter(function (x) { return x.afil === cual && x.tels.indexOf(wa) >= 0; })[0];
    if (!f) return false;
    const fila = fichaFila_({ nro_afiliado: f.afil, nombre_apellido: f.nombre }, 0);
    if (actual === f.afil) { // misma persona: solo se corrige quién escribe si quedó mal (Nora figuraba como "esposa" de sí misma)
      const idA = d[ID_TRAMITE] || {}, qeA = String(idA.quien_escribe || '');
      const escA = qeA.replace(/^[^:]*:\s*/, '').split(',')[0].trim(), mA = nombreFicha_(escA, f.nombre);
      if (!/^paciente/i.test(qeA) && escA && mA.n > 0 && mA.n >= Math.min(2, mA.total)) idA.quien_escribe = 'paciente';
    }
    if (actual !== f.afil) {
      if (actual) respaldo();
      // Quién escribe: si la persona elegida es la misma que venía escribiendo (Nora escribía por su esposo y ahora consulta por ella), pasa a "paciente".
      // Si es otra, quien escribe sigue siendo la misma persona pero el vínculo anterior ya no vale ("esposa" de otro): queda sin vínculo.
      const id0 = d[ID_TRAMITE] || {}, qe0 = String(id0.quien_escribe || '');
      const escritor = /^paciente/i.test(qe0) ? String(id0.nombre_apellido || '') : qe0.replace(/^[^:]*:\s*/, '').split(',')[0].trim();
      const rol0 = /^cuidador/i.test(qe0) ? 'cuidador' : 'familiar';
      limpiar();
      const mE = nombreFicha_(escritor, f.nombre), esElla = !!escritor && mE.n > 0 && mE.n >= Math.min(2, mE.total);
      d[ID_TRAMITE] = esElla ? { quien_escribe: 'paciente' } : (escritor ? { quien_escribe: rol0 + ': ' + bonito(escritor) } : {});
      const o = fila ? fila.o : {};
      d[ID_TRAMITE] = Object.assign(d[ID_TRAMITE] || {}, { nro_afiliado: f.afil, nombre_apellido: bonito(f.nombre) });
      ['par', 'dni', 'fecha_nacimiento', 'mail'].forEach(function (k) { if (o[k]) d[ID_TRAMITE][k] = String(o[k]); });
    }
    c.nota = '';
    guardar();
    botText_(ctx, 'Perfecto, con ' + bonito(f.nombre.split(/\s+/).slice(0, 3).join(' ')) + '. ¿En qué le puedo ayudar?');
    return true;
  }
  if (c.tramite || Number(c.ia_turnos) > 0 || d._quien === String(c.sesion_ts || '1')) return false;
  const fx = hubFichasIdx_().filter(function (x) { return x.tels.indexOf(wa) >= 0 && x.nombre && x.afil.length === 12; });
  if (fx.length < 2) return false;
  d._quien = String(c.sesion_ts || '1'); guardar();
  const filas = fx.slice(0, 9).map(function (x) { return { id: 'quien:' + x.afil, title: short_(bonito(x.nombre.split(/\s+/).slice(0, 2).join(' ')), 20) }; }).concat([{ id: 'quien:otra', title: 'Otra persona' }]);
  const txt = 'Hola, ¿por quién nos escribe hoy?';
  if (filas.length <= 3) botButtons_(ctx, txt, filas); else botLista_(ctx, txt, filas);
  return true;
}
/** Prueba ("Reiniciar todo"): saca este número de la columna telefonos de todas las fichas. Devuelve cuántas tocó. */
/** Con el candado general si corre en un turno con candado por paciente (escribe en una hoja compartida). */
function quitarTelFichas_() { const a = arguments; return conCandado_(function () { return quitarTelFichas__sinCandado.apply(null, a); }); }
function quitarTelFichas__sinCandado(wa) {
  try {
    const sh = ss_().getSheetByName('Fichas');
    if (!sh || sh.getLastRow() < 2) return 0;
    const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
    const i = hd.indexOf('telefonos');
    if (i < 0) return 0;
    const rg = sh.getRange(2, i + 1, sh.getLastRow() - 1, 1), v = rg.getValues();
    let n = 0;
    v.forEach(function (r) {
      const t = String(r[0] || '').split(/[\s,;]+/).filter(Boolean);
      const q = t.filter(function (x) { return x !== String(wa); });
      if (q.length !== t.length) { r[0] = q.join(', '); n++; }
    });
    if (n) { rg.setNumberFormat('@'); rg.setValues(v); }
    return n;
  } catch (e) { console.error('quitarTelFichas: ' + e); return 0; }
}
/** Fichas de la hoja Fichas (solo las columnas que usa el hub): afiliado, nombre, faltan y teléfonos. */
function hubFichasIdx_() {
  try {
    const sh = ss_().getSheetByName('Fichas');
    if (!sh || sh.getLastRow() < 2) return [];
    const n = sh.getLastRow() - 1, hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
    const col = function (k) { const i = hd.indexOf(k); return i < 0 ? [] : sh.getRange(2, i + 1, n, 1).getValues().map(function (r) { return String(r[0]); }); };
    const af = col('nro_afiliado'), no = col('nombre_apellido'), fa = col('faltan'), te = col('telefonos');
    return af.map(function (a, i) { return { afil: String(a).replace(/\D/g, '').slice(0, 12), nombre: no[i] || '', faltan: String(fa[i] || '').trim(), tels: String(te[i] || '').split(/[\s,;]+/).filter(Boolean) }; });
  } catch (e) { return []; }
}
/** Estado de la ficha de esta persona según la hoja Fichas, y si este teléfono maneja más de una. */
function hubFichaTxt_(fx, wa, id) {
  const afil = String(id.nro_afiliado || '').replace(/\D/g, '').slice(0, 12);
  const mia = afil.length === 12 ? fx.filter(function (f) { // nombreFicha_ devuelve { n, total }: hay que comparar, si no titular y pareja (mismo afiliado) se confundían
    if (f.afil !== afil) return false;
    const m = nombreFicha_(id.nombre_apellido, f.nombre);
    return m.n > 0 && m.n >= Math.min(2, m.total);
  })[0] : null;
  const del = fx.filter(function (f) { return f.tels.indexOf(wa) >= 0; });
  const partes = [];
  if (mia) partes.push(mia.faltan ? 'ficha incompleta (faltan ' + mia.faltan.split(',').length + ')' : 'ficha completa');
  else if (afil.length === 12) partes.push('sin ficha en la hoja');
  if (del.length > 1) partes.push('este teléfono tiene ' + del.length + ' fichas: ' + del.map(function (f) { return f.nombre; }).join(', '));
  return partes.join(' | ');
}
/** Mismo formato que el hub de LubriMóvil: "zona" muestra el trámite y "ficha" el resumen del paciente. */
function hubChats() {
  assertOwner_();
  const sh = sheet_('Chats');
  const last = sh.getLastRow();
  if (last < 2) return [];
  const now = Date.now();
  const fx = hubFichasIdx_();
  return sh.getRange(2, 1, last - 1, H_CHAT.length).getValues().map(function (r) {
    const o = {};
    H_CHAT.forEach(function (k, i) { o[k] = r[i]; });
    let id = {}, cola = false;
    try { const dd = JSON.parse(o.datos || '{}'); id = dd[ID_TRAMITE] || {}; cola = !!(dd._cola && String(dd._cola.texto || '').trim()); } catch (e) {}
    return {
      tramite: String(o.tramite || ''), cola: cola,
      wa_id: String(o.wa_id), nombre: String(id.nombre_apellido || o.nombre || ''), estado: o.estado,
      ultimo_ts: Number(o.ultimo_ts) || 0, ultimo_texto: String(o.ultimo_texto || ''), no_leidos: Number(o.no_leidos) || 0,
      ultimo_in_ts: Number(o.ultimo_in_ts) || 0, ventana_ms: Math.max(0, (Number(o.ultimo_in_ts) || 0) + VENTANA_MS - now),
      origen: id.en_padron === 'si' ? 'en padrón' : id.en_padron === 'no' ? 'fuera de cápita' : '',
      zona: etiquetaTramite_(o.tramite),
      etiqueta: etiquetaChat_(o.revisar_dra),
      revisar_dra: etiquetaChat_(o.revisar_dra) === 'Revisar Dra.',
      consentimiento: !!String(o.consentimiento || '').trim(),
      escribe: escribeTxt_(id.quien_escribe), // va aparte, como etiqueta al lado del teléfono (antes "escribe familiar" se perdía en la línea gris)
      ficha: [id.nro_afiliado ? 'afiliado ' + id.nro_afiliado + (id.par ? '/' + id.par : '') : '', o.pendientes ? 'pendiente: ' + String(o.pendientes).replace(/[\[\]"]/g, '') : '', /^si/.test(String(id.atendido_dra || '')) ? 'ya se atendió con la Dra.' : /^no/.test(String(id.atendido_dra || '')) ? 'sin primera consulta' + String(id.atendido_dra).slice(2) : '', hubFichaTxt_(fx, String(o.wa_id), id), id.control || ''].filter(Boolean).join(' | ')
    };
  }).sort(function (a, b) { return b.ultimo_ts - a.ultimo_ts; });
}

function hubMessages(wa, sinLeer) { // sinLeer: el hub lo marca leído aparte (hubMarcarLeido), así abrir el chat no espera ese paso ni el aviso de leído a WhatsApp
  assertOwner_();
  wa = String(wa);
  const sh = sheet_('Mensajes');
  const last = sh.getLastRow();
  const msgs = [];
  if (last >= 2) {
    const from = Math.max(2, last - MAX_FILAS_LECTURA + 1);
    sh.getRange(from, 1, last - from + 1, 9).getValues().forEach(function (r) {
      if (String(r[1]) === wa) msgs.push({ ts: Number(r[0]), dir: r[2], autor: r[3], tipo: r[4], texto: textoCelda_(r[5]), id: String(r[6]), estado: String(r[7]), media_id: String(r[8]) });
    });
  }
  if (!sinLeer) marcarLeido_(wa);
  return { msgs: msgs, desde: last >= 2 ? Math.max(2, last - MAX_FILAS_LECTURA + 1) : 2 };
}
/** "Cargar mensajes anteriores": los de este chat antes de la fila antesDe. Busca hacia atrás de a bloques (hasta 5) hasta encontrar alguno.
 *  Devuelve { msgs, desde }: desde = la primera fila leída (2 = no hay más). */
function hubMessagesAntes(wa, antesDe) {
  assertOwner_();
  wa = String(wa);
  const sh = sheet_('Mensajes');
  let hasta = Math.min(Number(antesDe) || 2, sh.getLastRow() + 1) - 1, msgs = [], vueltas = 0;
  while (hasta >= 2 && !msgs.length && vueltas < 5) {
    const from = Math.max(2, hasta - MAX_FILAS_LECTURA + 1);
    sh.getRange(from, 1, hasta - from + 1, 9).getValues().forEach(function (r) {
      if (String(r[1]) === wa) msgs.push({ ts: Number(r[0]), dir: r[2], autor: r[3], tipo: r[4], texto: textoCelda_(r[5]), id: String(r[6]), estado: String(r[7]), media_id: String(r[8]) });
    });
    hasta = from - 1; vueltas++;
  }
  return { msgs: msgs, desde: hasta + 1 };
}
const REACCIONES_HUB = ['👍', '❤️', '🙏', '😊'];
/** Hub: reaccionar a un mensaje del paciente en vez de contestar "de nada" o "listo" (no se cobra como mensaje). emoji vacío = sacarla. */
function hubReaccionar(wa, msgId, emoji) {
  assertOwner_();
  emoji = String(emoji || '');
  if (emoji && REACCIONES_HUB.indexOf(emoji) < 0) emoji = '👍';
  const r = reaccionar_(String(wa), String(msgId || ''), emoji);
  bump_();
  return { ok: r.ok, error: r.ok ? '' : 'WhatsApp no aceptó la reacción: ' + r.error };
}
/** Devuelve ok: false con reintentar: true si el bot estaba ocupado y no se pudo anotar: el hub vuelve a probar solo.
 *  Antes respondía ok aunque no hubiera anotado nada: con el bot contestando a otro paciente (5 a 30 s con el candado tomado) el chat
 *  quedaba sin leer y el punto verde volvía en la lista aunque se hubiera abierto y cerrado. */
function hubMarcarLeido(wa) { assertOwner_(); const r = marcarLeido_(String(wa)); return r === 'ocupado' ? { ok: false, reintentar: true, error: 'El bot está ocupado.' } : { ok: true }; }

function marcarLeido_(wa) {
  // Sin candado primero: si no hay nada sin leer (lo más común) se vuelve enseguida y abrir un chat no espera al bot
  const f0 = chatRow_(wa);
  if (!f0 || !(Number(readChat_(f0.sh, f0.row).no_leidos) > 0)) return 'ya';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return 'ocupado'; // el hub lo pide de fondo: puede esperar más, y si igual no se pudo, reintenta
  let leidoId = '';
  try {
    const f = chatRow_(wa);
    if (!f) return 'ya';
    const c = readChat_(f.sh, f.row);
    if (!(Number(c.no_leidos) > 0)) return 'ya';
    c.no_leidos = 0;
    writeChat_(f.sh, f.row, c);
    leidoId = c.ultimo_in_id || '';
  } finally { lock.releaseLock(); }
  if (leidoId) { try { api_({ messaging_product: 'whatsapp', status: 'read', message_id: leidoId }); } catch (e) {} } // fuera del candado: no frena al bot
  return 'ok';
}

function enviarTextoEquipo_(wa, texto) {
  texto = String(texto || '').trim();
  if (!texto) return { ok: false, error: 'El mensaje está vacío.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row);
    if (Date.now() - (Number(c.ultimo_in_ts) || 0) > VENTANA_MS) {
      return { ok: false, error: 'Pasaron más de 24 h desde el último mensaje del paciente. WhatsApp solo deja escribir con una plantilla aprobada.' };
    }
    const ctx = { c: c, row: f.row, sh: f.sh };
    const r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'text', text: { body: texto, preview_url: true } });
    out_(ctx, 'text', texto, r, 'equipo');
    if (r.ok) c.estado = 'humano';
    saveChat_(ctx);
    bump_();
    return { ok: r.ok, error: r.ok ? '' : 'WhatsApp rechazó el mensaje: ' + r.error };
  } finally { lock.releaseLock(); }
}

/** Solo para probar: corre esto desde el editor para que el chat de prueba figure con la ventana de 24 h cerrada (último mensaje del paciente hace 25 h). El hub entonces muestra el aviso y manda con la plantilla.
 *  Chat: la propiedad WA_PRUEBA (si existe) o, si no, el chat con el mensaje del paciente más reciente. Cuando el paciente vuelve a escribir, la ventana se reabre sola. */
function probarVentanaCerrada() { return ponerVentanaPrueba_(25 * 3600 * 1000); }
/** Deja la ventana abierta de nuevo (último mensaje del paciente "ahora"). */
function probarVentanaAbierta() { return ponerVentanaPrueba_(0); }
function ponerVentanaPrueba_(haceMs) {
  const sh = sheet_('Chats');
  const last = sh.getLastRow();
  if (last < 2) { console.log('No hay chats.'); return; }
  const props = PropertiesService.getScriptProperties();
  // Abrir: el mismo chat que se cerró (al cerrarlo deja de ser el "más reciente" y se tocaba otro)
  let wa = (haceMs ? '' : prop_('WA_VENTANA_PRUEBA')) || prop_('WA_PRUEBA'), f = wa ? chatRow_(wa) : null;
  if (!f) {
    const v = sh.getRange(2, 1, last - 1, H_CHAT.length).getValues();
    const iIn = H_CHAT.indexOf('ultimo_in_ts');
    let mejor = -1, t = -1;
    v.forEach(function (r, i) { if ((Number(r[iIn]) || 0) > t) { t = Number(r[iIn]) || 0; mejor = i; } });
    if (mejor < 0) { console.log('No encontré un chat con mensajes del paciente.'); return; }
    f = { row: mejor + 2, sh: sh };
  }
  const c = readChat_(f.sh, f.row);
  c.ultimo_in_ts = Date.now() - haceMs;
  writeChat_(f.sh, f.row, c);
  if (haceMs) props.setProperty('WA_VENTANA_PRUEBA', String(c.wa_id)); else props.deleteProperty('WA_VENTANA_PRUEBA');
  bump_();
  console.log('Chat ' + c.wa_id + (c.nombre ? ' (' + c.nombre + ')' : '') + ': ventana ' + (haceMs ? 'CERRADA (último mensaje del paciente hace 25 h)' : 'abierta') + '. Recargá el hub.');
}

/** Hub: pasadas las 24 h, el mensaje del equipo sale dentro de la plantilla PLANTILLA_EQUIPO (variable {{1}} = el texto, en una sola línea). */
function hubSendPlantilla(wa, texto, pedido, quien) {
  assertOwner_();
  return enviarConAvisoEquipo_(wa, texto, pedido, '', quien);
}
/** plantillaPed: plantilla con {{1}} para usar en lugar de PLANTILLA_PEDIDO (los mensajes programados usan PLANTILLA_PROGRAMADO si existe). */
function enviarConAvisoEquipo_(wa, texto, pedido, plantillaPed, quien) { // quien: el que escribió de verdad si firma con otro nombre ("Pablo (Nico)")
  const plantilla = prop_('PLANTILLA_CONTINUAR') || 'aviso_consultorio';
  texto = String(texto || '').trim().slice(0, 3500);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row);
    const ctx = { c: c, row: f.row, sh: f.sh, _quien: String(quien || '').replace(/[^\wÁÉÍÓÚáéíóúñÑ .-]/g, '').slice(0, 20) };
    const d = datos_(c);
    const yaHabia = !!(d._cola && String(d._cola.texto || '').trim());
    if (!texto && yaHabia) return { ok: false, error: 'El aviso ya se mandó y el paciente todavía no respondió.' }; // si ya se mandó el aviso y el paciente todavía no respondió, el mensaje nuevo se suma a la cola sin mandar otro aviso
    let r = { ok: true };
    let queDice = AVISO_CONTINUAR_TXT;
    if (!yaHabia) {
      const quePedido = pedido === undefined || pedido === null ? avisoPedido_(c.tramite) : String(pedido).replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, 60); // viene del hub (texto ya armado); '' = aviso genérico
      const idioma = { code: prop_('PLANTILLA_IDIOMA') || 'es_AR' };
      const boton = { type: 'button', sub_type: 'quick_reply', index: '0', parameters: [{ type: 'payload', payload: 'aviso_continuar' }] };
      r = { ok: false, error: '' };
      if (quePedido) { // plantilla con el nombre del pedido adentro; si Meta no la tiene aprobada, cae a la genérica
        r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'template', template: { name: plantillaPed || prop_('PLANTILLA_PEDIDO') || 'aviso_continuar_pedido', language: idioma, components: [{ type: 'body', parameters: [{ type: 'text', text: quePedido }] }, boton] } });
        if (!r.ok && plantillaPed) r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'template', template: { name: prop_('PLANTILLA_PEDIDO') || 'aviso_continuar_pedido', language: idioma, components: [{ type: 'body', parameters: [{ type: 'text', text: quePedido }] }, boton] } }); // la plantilla de programados todavía no está aprobada
        if (r.ok) queDice = (plantillaPed && prop_('PLANTILLA_PROGRAMADO_TXT') ? prop_('PLANTILLA_PROGRAMADO_TXT') : AVISO_PEDIDO_TXT).replace('{{1}}', quePedido);
      }
      if (!r.ok) r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'template', template: { name: plantilla, language: idioma, components: [boton] } });
    }
    if (r.ok) {
      if (texto) {
        d._cola = { texto: yaHabia ? String(d._cola.texto).trim() + '\n\n' + texto : texto, ts: Date.now() };
        c.datos = JSON.stringify(d); delete c._datos;
      }
      c.estado = 'humano'; // sin mensaje en cola, la respuesta del paciente le llega al equipo (no al bot)
    }
    out_(ctx, yaHabia ? 'text' : 'template', (yaHabia ? '' : queDice + '\n') + (texto ? '⏳ Sale cuando el paciente responda: ' + short_(texto, 400) : '(sin mensaje en cola)'), r, 'equipo');
    saveChat_(ctx);
    bump_();
    return { ok: r.ok, error: r.ok ? '' : 'WhatsApp rechazó la plantilla: ' + r.error };
  } finally { lock.releaseLock(); }
}
/** "Ya está hecho" pasadas las 24 h: en lugar del aviso con «Sí, continuar» y el mensaje que sale después (dos mensajes cobrados y el
 *  paciente tiene que tocar el botón), un solo mensaje con la plantilla PLANTILLA_LISTO (gestion_lista), que ya dice lo que está listo.
 *  Plantilla de Meta, categoría Utilidad, idioma PLANTILLA_IDIOMA, cuerpo = AVISO_LISTO_TXT, sin botones. {{1}} = el pedido, {{2}} = el mensaje.
 *  No espera respuesta: si el paciente después pregunta algo, lo atiende quien tenga el chat. */
const AVISO_LISTO_TXT = 'Hola, le escribimos del consultorio de la Dra. Angel por {{1}}. {{2}}\n\nSi tiene alguna duda, puede responder este mensaje.';
function listoParam_(t, max) { return String(t || '').replace(/\s*[\r\n\t]+\s*/g, ' ').replace(/\*/g, '').replace(/ {2,}/g, ' ').trim().slice(0, max); } // Meta no acepta saltos de línea ni más de 4 espacios seguidos en una variable
/* Recetas y órdenes emitidas: plantillas fijas (receta_emitida, orden_emitida), un solo mensaje que no espera respuesta.
 * Salen IGUAL con la ventana de 24 h abierta o cerrada: así el paciente siempre recibe el mismo aviso y Natalia ve antes exactamente lo que
 * le va a llegar. Antes, un programado con la ventana cerrada salía como aviso "Tenemos un mensaje para usted, toque el botón" y el mensaje
 * de verdad recién llegaba si lo tocaba: dos mensajes cobrados, y si no tocaba nada se quedaba sin saber que la receta estaba.
 * Con texto fijo Meta las aprueba como Utilidad (con todo el texto en una variable puede pasarlas a Marketing, que sale más del doble). */
const AVISO_RECETA_TXT = 'Hola, le escribe {{1}} del consultorio de la Dra. Angel. Ya se emitieron sus recetas. Las puede retirar en cualquier farmacia de la red PAMI. Si tiene alguna duda, puede responder este mensaje.';
// Recetas por 3 meses, diferidas mes a mes (Natalia, 6 de diciembre). El texto es el que se mandó a aprobar en Meta
const AVISO_RECETA3_TXT = 'Hola, le escribe {{1}} del consultorio de la Dra. Angel. Ya se emitieron sus recetas por un periodo de 3 meses. Se encuentran en todas las farmacias de la red PAMI. Si tiene alguna duda, puede responder este mensaje.';
const AVISO_ORDEN_TXT = 'Hola, le escribe {{1}} del consultorio de la Dra. Angel. Ya se emitió su orden de {{2}}. Para usarla, pida un turno con el prestador que elija de su cartilla de PAMI. Si tiene alguna duda, puede responder este mensaje.';
const TIPO_LISTO = /^(receta|receta3|orden)$/; // las plantillas de texto fijo con quién firma en {{1}}
/** tipo: receta | receta3 | orden | (otro = gestion_lista). Devuelve el nombre de la plantilla y su texto con {{1}} y {{2}}. */
function plantillaListo_(tipo) {
  if (tipo === 'receta') return { nombre: prop_('PLANTILLA_RECETA') || 'receta_emitida', txt: prop_('PLANTILLA_RECETA_TXT') || AVISO_RECETA_TXT };
  if (tipo === 'receta3') return { nombre: prop_('PLANTILLA_RECETA3') || 'receta_emitida_3meses', txt: prop_('PLANTILLA_RECETA3_TXT') || AVISO_RECETA3_TXT };
  if (tipo === 'orden') return { nombre: prop_('PLANTILLA_ORDEN') || 'orden_emitida', txt: prop_('PLANTILLA_ORDEN_TXT') || AVISO_ORDEN_TXT };
  return { nombre: prop_('PLANTILLA_LISTO') || 'gestion_lista', txt: AVISO_LISTO_TXT };
}
/** Quién firma, para el {{1}} de receta_emitida y orden_emitida: "*Natalia:*\n\n" o "Pablo (Nico)" quedan "Natalia" o "Pablo". Sin firma: "el equipo". */
function firmaListo_(f) { const n = listoParam_(String(f || '').replace(/\s*\([^)]*\)\s*$/, '').replace(/[*:]/g, ''), 30); return n && !/^sin firma$/i.test(n) ? n : 'el equipo'; }
/** ¿La plantilla lleva {{2}}? La de recetas ya no (desde la 1.9.370): a veces son 10 remedios y nadie los va a enumerar; dice "sus recetas" y listo. */
function listoConDetalle_(tipo) { return !tipo || /\{\{2\}\}/.test(plantillaListo_(tipo).txt); }
/** Los dos parámetros de la plantilla. receta/orden: [firma, detalle]; la otra (gestion_lista): [pedido, texto]. */
function paramsListo_(tipo, texto, pedido, firma) {
  if (TIPO_LISTO.test(tipo || '')) return [firmaListo_(firma), listoParam_(texto, 200) || 'su solicitud'];
  return [listoParam_(pedido, 60) || 'su solicitud', listoParam_(texto, 800)];
}
/** El texto tal como le llega al paciente (para la vista previa del hub y el registro de Mensajes). */
function textoListo_(tipo, texto, pedido, firma) { const p = paramsListo_(tipo, texto, pedido, firma); return plantillaListo_(tipo).txt.replace('{{1}}', p[0]).replace('{{2}}', p[1]); }
function hubSendListo(wa, texto, pedido, quien, tipo, firma) {
  assertOwner_();
  return enviarListo_(wa, tipo, texto, pedido, firma, quien);
}
/** Manda la plantilla de "ya está hecho" (la usan el hub y los programados). Con o sin ventana abierta: es una plantilla. */
function enviarListo_(wa, tipo, texto, pedido, firma, quien) {
  tipo = TIPO_LISTO.test(tipo || '') ? tipo : '';
  if (!listoParam_(texto, 800) && listoConDetalle_(tipo)) return { ok: false, error: tipo ? 'Completá de qué son.' : 'Escribí qué está listo.' };
  const pl = plantillaListo_(tipo), p = paramsListo_(tipo, texto, pedido, firma), np = listoConDetalle_(tipo) ? 2 : 1; // Meta rechaza la plantilla si se mandan más parámetros de los que tiene
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row);
    const ctx = { c: c, row: f.row, sh: f.sh, _quien: String(quien || '').replace(/[^\wÁÉÍÓÚáéíóúñÑ .-]/g, '').slice(0, 20) };
    const r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'template', template: { name: pl.nombre, language: { code: prop_('PLANTILLA_IDIOMA') || 'es_AR' },
      components: [{ type: 'body', parameters: p.slice(0, np).map(function (x) { return { type: 'text', text: x }; }) }] } });
    out_(ctx, 'template', pl.txt.replace('{{1}}', p[0]).replace('{{2}}', p[1]), r, 'equipo');
    saveChat_(ctx);
    bump_();
    return { ok: r.ok, error: r.ok ? '' : 'WhatsApp rechazó la plantilla ' + pl.nombre + ' (¿ya está aprobada en Meta, en Spanish (ARG)?): ' + r.error };
  } finally { lock.releaseLock(); }
}
/* ---------- Mensajes programados ----------
 * El equipo deja un mensaje para que salga solo en un día y hora. A esa hora:
 *  - si el paciente escribió en las últimas 24 h, sale como texto normal;
 *  - si no, sale el aviso con plantilla (PLANTILLA_PROGRAMADO si está aprobada, si no la de siempre) con "sobre qué es" en {{1}},
 *    y el mensaje queda en cola: le llega apenas el paciente toca el botón o responde.
 * Los manda el disparador colaWebhook (cada minuto). Hoja: Programados. */
const H_PROG = ['id', 'wa_id', 'cuando_ts', 'cuando', 'texto', 'sobre', 'creado_por', 'creado_ts', 'estado', 'detalle', 'tipo']; // tipo: vacío = mensaje; receta u orden = plantilla de "ya está hecho" (texto = de qué son, sobre = quién firma)
function progHoja_() {
  const ss = ss_(), sh = ss.getSheetByName('Programados');
  if (!sh) return hoja_(ss, 'Programados', H_PROG, ['A:B', 'E:E']);
  try { if (sh.getLastColumn() < H_PROG.length) sh.getRange(1, H_PROG.length).setValue(H_PROG[H_PROG.length - 1]).setFontWeight('bold'); } catch (e) {} // la hoja vieja no tenía la columna tipo
  return sh;
}
function hubProgramar(wa, texto, sobre, cuandoTs, tipo) { // tipo receta u orden: texto = de qué son, sobre = quién firma
  assertOwner_();
  tipo = TIPO_LISTO.test(tipo || '') ? tipo : '';
  texto = String(texto || '').trim().slice(0, tipo ? 200 : 3500); sobre = String(sobre || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const ts = Number(cuandoTs) || 0;
  if (!texto && !(tipo && !listoConDetalle_(tipo))) return { ok: false, error: 'El mensaje está vacío.' };
  if (ts < Date.now() + 60000) return { ok: false, error: 'Elegí un día y hora a partir de dentro de un minuto.' };
  if (ts > Date.now() + 90 * 86400000) return { ok: false, error: 'Se puede programar hasta 90 días para adelante.' };
  if (!chatRow_(wa)) return { ok: false, error: 'No encontré ese chat.' };
  let quien = ''; try { quien = Session.getActiveUser().getEmail(); } catch (e) {}
  const id = 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  progHoja_().appendRow([id, String(wa), ts, "'" + Utilities.formatDate(new Date(ts), TZ, 'dd/MM/yyyy HH:mm'), texto, sobre, quien, Date.now(), 'pendiente', '', tipo]);
  try { const ca = CacheService.getScriptCache(), prox = Number(ca.get('prog_prox')) || 0; if (!prox || ts < prox) ca.put('prog_prox', String(ts), 21600); } catch (e) {}
  return { ok: true, id: id };
}
function hubProgramados(wa) {
  assertOwner_();
  const aviso = prop_('PLANTILLA_PROGRAMADO') && prop_('PLANTILLA_PROGRAMADO_TXT') ? prop_('PLANTILLA_PROGRAMADO_TXT') : AVISO_PEDIDO_TXT; // para la vista previa
  const sh = progHoja_(); if (sh.getLastRow() < 2) return { ok: true, items: [], aviso: aviso, avisoGen: AVISO_CONTINUAR_TXT, listos: hubListosTxt_() };
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, H_PROG.length).getValues();
  return { ok: true, aviso: aviso, avisoGen: AVISO_CONTINUAR_TXT, listos: hubListosTxt_(), items: v.filter(function (r) { return String(r[1]) === String(wa) && (r[8] === 'pendiente' || (r[8] !== 'cancelado' && Date.now() - Number(r[2]) < 7 * 86400000)); })
    .map(function (r) { const tipo = String(r[10] || ''); return { id: String(r[0]), ts: Number(r[2]), cuando: Utilities.formatDate(new Date(Number(r[2])), TZ, 'dd/MM/yyyy HH:mm'), texto: tipo ? textoListo_(tipo, r[4], '', r[5]) : String(r[4]), sobre: tipo ? LISTO_SOBRE[tipo] || tipo : String(r[5]), tipo: tipo, estado: String(r[8]), detalle: String(r[9]) }; })
    .sort(function (a, b) { return a.ts - b.ts; }) };
}
/** Textos de los avisos de 24 h, para la vista previa del hub. */
function hubAvisoTxt() { assertOwner_(); return { pedido: AVISO_PEDIDO_TXT, gen: AVISO_CONTINUAR_TXT, listo: AVISO_LISTO_TXT, listos: hubListosTxt_() }; }
const LISTO_SOBRE = { receta: 'recetas emitidas', receta3: 'recetas por 3 meses', orden: 'orden emitida' };
function hubListosTxt_() { return { receta: plantillaListo_('receta').txt, receta3: plantillaListo_('receta3').txt, orden: plantillaListo_('orden').txt }; }
function hubCancelarProgramado(id) {
  assertOwner_();
  const sh = progHoja_(); if (sh.getLastRow() < 2) return { ok: false, error: 'No lo encontré.' };
  const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) {
    const est = sh.getRange(i + 2, 9).getValue();
    if (est !== 'pendiente') return { ok: false, error: 'Ya no está pendiente (' + est + ').' };
    sh.getRange(i + 2, 9).setValue('cancelado'); return { ok: true };
  }
  return { ok: false, error: 'No lo encontré.' };
}
/** Corre en colaWebhook: manda los programados que ya llegaron a su hora. */
function enviarProgramados_() {
  const ca = CacheService.getScriptCache(), prox = Number(ca.get('prog_prox')) || 0;
  if (prox && Date.now() < prox) return; // el próximo todavía no llegó (se vuelve a mirar la hoja como mucho cada 15 min)
  const sh = ss_().getSheetByName('Programados');
  const ahora = Date.now();
  let sig = ahora + 15 * 60000;
  if (sh && sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, H_PROG.length).getValues().forEach(function (r) { if (r[8] === 'pendiente' && Number(r[2]) > ahora) sig = Math.min(sig, Number(r[2])); });
  try { ca.put('prog_prox', String(sig), 21600); } catch (e) {}
  if (!sh || sh.getLastRow() < 2) return;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, H_PROG.length).getValues();
  v.forEach(function (r, i) {
    if (r[8] !== 'pendiente' || Number(r[2]) > ahora) return;
    sh.getRange(i + 2, 9).setValue('enviando'); // que otra ejecución no lo mande dos veces
    let res;
    try {
      const f = chatRow_(String(r[1]));
      if (!f) res = { ok: false, error: 'no encontré el chat' };
      else {
        const c = readChat_(f.sh, f.row), tipo = String(r[10] || '');
        const abierta = Date.now() - (Number(c.ultimo_in_ts) || 0) < VENTANA_MS - 5 * 60000; // con margen: si está por cerrarse, va con aviso
        if (tipo) { res = enviarListo_(String(r[1]), tipo, r[4], '', r[5], ''); if (res.ok) res.detalle = 'plantilla ' + plantillaListo_(tipo).nombre; } // recetas u orden emitidas: la plantilla, haya o no ventana
        else {
          res = abierta ? enviarTextoEquipo_(r[1], r[4]) : enviarConAvisoEquipo_(r[1], r[4], String(r[5] || '') || null, prop_('PLANTILLA_PROGRAMADO'));
          if (res.ok) res.detalle = abierta ? 'texto' : 'con aviso: sale cuando responda';
        }
      }
    } catch (e) { res = { ok: false, error: String(e) }; }
    sh.getRange(i + 2, 9, 1, 2).setValues([[res.ok ? 'enviado' : 'error', res.ok ? res.detalle : String(res.error || '').slice(0, 200)]]);
    if (!res.ok) logError_(String(r[1]), 'programado', String(r[0]), String(res.error || '').slice(0, 200));
  });
}

const AVISO_PEDIDO_TXT = 'Hola, le escribimos del consultorio de la Dra. Angel. Para avanzar con {{1}} necesitamos que nos confirme o complete algunos datos. ¿Podemos continuar por este chat? [Sí, continuar]';
/** Cómo se nombra el pedido dentro del aviso (va en {{1}} de la plantilla aviso_continuar_pedido). Vacío = usa la genérica. */
function avisoPedido_(t) {
  const M = { receta: 'su solicitud de receta', derivacion_especialista: 'su derivación a especialista', estudios: 'su solicitud de estudios', otra_orden: 'su solicitud de orden', insumos: 'su solicitud de pañales o insumos', traslado: 'su solicitud de traslado', primera_vez: 'su turno de primera vez', control: 'su turno de control', ficha_clinica: 'su ficha médica', padron_diabeticos: 'su inscripción de diabetes', otra_consulta: 'su consulta' };
  return M[String(t || '')] || '';
}
const AVISO_CONTINUAR_TXT = 'Hola, le escribimos del consultorio de la Dra. Angel. Para avanzar con su solicitud necesitamos que nos confirme o complete algunos datos. ¿Podemos continuar por este chat? [Sí, continuar]';

/** Hub: varios mensajes seguidos en un solo viaje (un lock, en orden). Devuelve un resultado por mensaje con su id de WhatsApp. */
function hubSendLote(wa, textos, quien) { // quien: quién escribió de verdad cuando firma con otro nombre ("Pablo (Nico)"): queda en el registro, no en el mensaje
  assertOwner_();
  textos = (textos || []).map(function (t) { return String(t || '').trim(); });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const f = chatRow_(wa);
    if (!f) return { error: 'No encontré ese chat.', res: textos.map(function () { return { ok: false, error: 'No encontré ese chat.' }; }) };
    const c = readChat_(f.sh, f.row);
    if (Date.now() - (Number(c.ultimo_in_ts) || 0) > VENTANA_MS) {
      const e = 'Pasaron más de 24 h desde el último mensaje del paciente. WhatsApp solo deja escribir con una plantilla aprobada.';
      return { error: e, res: textos.map(function () { return { ok: false, error: e }; }) };
    }
    const ctx = { c: c, row: f.row, sh: f.sh, _quien: String(quien || '').replace(/[^\wÁÉÍÓÚáéíóúñÑ .-]/g, '').slice(0, 20) };
    let algunoOk = false;
    const res = textos.map(function (texto) {
      if (!texto) return { ok: false, error: 'El mensaje está vacío.' };
      const r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'text', text: { body: texto, preview_url: true } });
      out_(ctx, 'text', texto, r, 'equipo');
      if (r.ok) algunoOk = true;
      return { ok: r.ok, id: r.id || '', error: r.ok ? '' : 'WhatsApp rechazó el mensaje: ' + r.error };
    });
    if (algunoOk) c.estado = 'humano';
    saveChat_(ctx);
    bump_();
    return { res: res };
  } finally { lock.releaseLock(); }
}

/* ---------- Hub: datos del paciente (formulario + relleno con IA) ---------- */

/** Ficha para el panel del hub: catálogo de trámites, datos cargados y trámite activo. */
function hubFicha(wa, afilSel) {
  assertOwner_();
  const f = chatRow_(wa);
  if (!f) return { ok: false, error: 'No encontré ese chat.' };
  const c = readChat_(f.sh, f.row);
  const cat = catalogo_();
  const n12 = function (x) { return String(x || '').replace(/\D/g, '').slice(0, 12); };
  const dChat = datos_(c), idC = dChat[ID_TRAMITE] || {}, afilC = n12(idC.nro_afiliado);
  // Pacientes de este teléfono (columna telefonos de Fichas). Con más de uno, el hub pide elegir de quién se muestran los datos (y el informe)
  let del = [];
  try { del = hubFichasIdx_().filter(function (x) { return x.tels.indexOf(String(wa)) >= 0; }); } catch (e) {}
  const pacientes = del.map(function (x) { return { afil: x.afil, nombre: x.nombre, actual: !!afilC && x.afil === afilC }; });
  if (pacientes.length && afilC && !pacientes.some(function (x) { return x.actual; })) pacientes.unshift({ afil: afilC, nombre: idC.nombre_apellido || '', actual: true });
  const sel = n12(afilSel) || afilC;
  const otro = !!sel && sel !== afilC;
  let datos = dChat, tramite = String(c.tramite || ''), pendientes = pendientesList_(c);
  let idF = idC;
  if (otro) { // otra persona del mismo teléfono: lo último que el chat guardó de ella (hoja R_datos) más los datos de su ficha
    datos = {};
    try {
      const shR = ss_().getSheetByName('R_datos');
      if (shR && shR.getLastRow() >= 2) {
        const v = shR.getDataRange().getValues();
        for (let i = v.length - 1; i >= 1; i--) {
          if (String(v[i][1]) !== String(wa)) continue;
          let dj = null; try { dj = JSON.parse(v[i][3]); } catch (e) {}
          if (dj && n12((dj[ID_TRAMITE] || {}).nro_afiliado) === sel) { datos = dj; break; }
        }
      }
    } catch (e) {}
    const x = del.filter(function (p) { return p.afil === sel; })[0] || {};
    idF = Object.assign({ nro_afiliado: sel, nombre_apellido: x.nombre || '' }, datos[ID_TRAMITE] || {});
    datos[ID_TRAMITE] = idF;
    tramite = ''; pendientes = [];
  }
  let fichaHoja = null; // la ficha del paciente en la hoja Fichas (la fuente), no solo lo que quedó en el chat
  try {
    const fila = fichaFila_(idF, 0);
    fichaHoja = { fila: 0, campos: {}, del: del.map(function (x) { return x.nombre; }) };
    if (fila) {
      fichaHoja.fila = fila.row; Object.keys(fila.o).forEach(function (k) { if (String(fila.o[k]).trim()) fichaHoja.campos[k] = String(fila.o[k]); });
      if (otro) ['par', 'dni', 'fecha_nacimiento', 'mail'].forEach(function (k) { if (!String(idF[k] || '').trim() && String(fila.o[k] || '').trim()) idF[k] = fila.o[k] instanceof Date ? fechaNorm_(fila.o[k]) : String(fila.o[k]); });
    }
  } catch (e) { fichaHoja = null; }
  return { ok: true, catalogo: cat, datos: datos, tramite: tramite, pendientes: pendientes, fichaHoja: fichaHoja, pacientes: pacientes.length > 1 ? pacientes : [], afilSel: sel, otro: otro };
}

/* ===================== Hub: vincular un chat con una ficha a mano ===================== */

/** El equipo vincula el chat con una ficha de la hoja Fichas cuando el bot no lo hizo solo (dio el DNI pero no el afiliado, escribió mal el número…).
 *  Pasa al chat la identificación de la ficha, anota el teléfono en la ficha y suma lo que el paciente ya contestó por chat (solo en celdas vacías).
 *  Si la ficha queda completa, el bot deja de pedírsela: si había una solicitud esperando la ficha, queda esa en curso. */
function hubVincularFicha(wa, fila) {
  assertOwner_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const cat = catalogo_();
    if (!cat[FICHA_T]) return { ok: false, error: 'No está configurada la ficha clínica en la hoja Trámites.' };
    const sh = ss_().getSheetByName('Fichas');
    fila = Number(fila);
    if (!sh || !(fila >= 2 && fila <= sh.getLastRow())) return { ok: false, error: 'No encontré esa ficha. Volvé a buscarla.' };
    const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
    const fv = sh.getRange(fila, 1, 1, hd.length).getValues()[0], o = {};
    hd.forEach(function (h, i) { if (h) o[h] = fv[i] instanceof Date ? Utilities.formatDate(fv[i], TZ, 'dd/MM/yyyy') : String(fv[i] == null ? '' : fv[i]).trim(); });
    const afil = String(o.nro_afiliado || '').replace(/\D/g, '').slice(0, 12);
    if (afil.length !== 12) return { ok: false, error: 'Esa ficha no tiene un número de afiliado de 12 dígitos. Cargalo en la hoja Fichas y volvé a vincular.' };
    if (!o.nombre_apellido) return { ok: false, error: 'Esa ficha no tiene nombre. Cargalo en la hoja Fichas y volvé a vincular.' };
    const c = readChat_(f.sh, f.row), d = datos_(c), id = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
    id.nro_afiliado = afil;
    if (o.par) { id.par = ('0' + o.par.replace(/\D/g, '')).slice(-2); delete id._parDicho; } // la ficha que vincula el equipo manda
    const m = nombreFicha_(id.nombre_apellido, o.nombre_apellido);
    if (!(m.n > 0 && m.n >= Math.min(2, m.total))) id.nombre_apellido = o.nombre_apellido; // si el nombre del chat no coincide con el de la ficha, vale el de la ficha
    ['dni', 'fecha_nacimiento', 'mail'].forEach(function (k) { if (o[k] && !String(id[k] || '').trim()) id[k] = o[k]; });
    try { validarAfiliado_(id); } catch (e) {}
    id.nro_afiliado = afil;
    delete id.ficha_preg; delete id.ficha_conflicto; delete id.ficha_similar;
    id.ficha_clinica = 'si (planilla)'; id.ficha_chk = afil + '|' + norm_(id.nombre_apellido); id.ficha_vinculada = 'a mano ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy');
    // Lo que ya contestó por chat va a la ficha (solo celdas vacías), junto con su teléfono
    d._wa = String(c.wa_id || '');
    const campos = cat[FICHA_T].campos, val = {};
    [FICHA_T, 'primera_vez'].forEach(function (t) { const x = d[t] || {}; campos.forEach(function (y) { const v = String(x[y.campo] || '').trim(); if (v && !val[y.campo]) val[y.campo] = v; }); });
    const fr = { row: fila, hd: hd, o: o, sh: sh };
    fichaUpsert_(fr, id, afil, val, campos, d, false);
    d._frow = fila; delete d._ftel; delete d._fprecarga;
    const faltan = campos.filter(function (x) { return x.obl && !String(fr.o[x.campo] || '').trim(); }).map(function (x) { return x.campo; });
    let espera = '';
    if (!faltan.length) { // ficha completa: no se le pide más
      let pend = pendientesList_(c).filter(function (x) { return x !== FICHA_T; });
      if (c.tramite === FICHA_T) {
        espera = String(d._espera || '');
        delete d[FICHA_T]; delete d._espera; delete d._ficha_planilla;
        c.tramite = espera && cat[espera] ? espera : (pend.length ? pend.shift() : '');
      }
      c.pendientes = pend.length ? JSON.stringify(pend) : '';
    }
    c.datos = JSON.stringify(d); delete c._datos;
    try { guardarPaciente_(c, id); } catch (e) {}
    writeChat_(f.sh, f.row, c);
    try { CacheService.getScriptCache().remove('fichas3'); } catch (e) {}
    bump_();
    return { ok: true, nombre: o.nombre_apellido, afil: afil, faltan: faltan, tramite: String(c.tramite || ''), tramiteTxt: c.tramite ? etiquetaTramite_(c.tramite) : '', espera: espera };
  } finally { lock.releaseLock(); }
}

/* ===================== Hub: buscador de fichas ===================== */

/** Busca en la hoja Fichas por nombre y apellido en cualquier orden ("angel adriana" encuentra a "Adriana Angel"), con tildes o sin ellas,
 *  por el comienzo de una palabra ("adri ang"), con una o dos letras de diferencia ("Adrina"), o por números (DNI, afiliado, teléfono).
 *  Devuelve hasta 30 fichas, las más parecidas primero. */
function hubBuscarFichas(q) {
  assertOwner_();
  q = String(q || '').trim();
  if (q.replace(/\s/g, '').length < 2) return { ok: true, items: [] };
  const sh = ss_().getSheetByName('Fichas');
  if (!sh || sh.getLastRow() < 2) return { ok: true, items: [] };
  const v = sh.getDataRange().getDisplayValues(), hd = v[0].map(function (h) { return String(h).trim(); });
  const ix = function (k) { return hd.indexOf(k); };
  const iA = ix('nro_afiliado'), iP = ix('par'), iN = ix('nombre_apellido'), iD = ix('dni'), iF = ix('fecha_nacimiento'), iT = ix('telefono'), iTs = ix('telefonos'), iFal = ix('faltan');
  const cel = function (r, i) { return i < 0 ? '' : String(v[r][i] || '').trim(); };
  const palabras = norm_(q).split(' ').filter(function (w) { return w && !/^\d+$/.test(w); });
  const numeros = (q.match(/\d[\d.\-\s]*\d/g) || []).map(function (x) { return x.replace(/\D/g, ''); }).filter(function (x) { return x.length >= 4; });
  const dist = function (a, b) { // letras de diferencia, cortado en 3
    if (Math.abs(a.length - b.length) > 2) return 3;
    let prev = []; for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let min = i;
      for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (cur[j] < min) min = cur[j]; }
      if (min > 2) return 3;
      prev = cur;
    }
    return prev[b.length];
  };
  const puntaje = function (w, toks) { // 3 igual, 2 empieza igual, 1 parecido
    let best = 0;
    toks.forEach(function (t) {
      if (t === w) best = Math.max(best, 3);
      else if (w.length >= 2 && t.indexOf(w) === 0) best = Math.max(best, 2);
      else if (w.length >= 4 && dist(w, t) <= (w.length >= 7 ? 2 : 1)) best = Math.max(best, 1);
    });
    return best;
  };
  const items = [];
  for (let r = 1; r < v.length; r++) {
    const nombre = cel(r, iN);
    if (!nombre && !cel(r, iA)) continue;
    const toks = norm_(nombre).split(' ').filter(String);
    let pts = 0, todas = true;
    palabras.forEach(function (w) { const p = puntaje(w, toks); if (!p) todas = false; pts += p; });
    const nums = [cel(r, iD), cel(r, iA), cel(r, iT), cel(r, iTs)].map(function (x) { return x.replace(/\D/g, ''); }).join(' ');
    numeros.forEach(function (n) { if (nums.indexOf(n) >= 0) pts += 4; else todas = false; });
    if (!pts) continue;
    items.push({ fila: r + 1, afil: cel(r, iA).replace(/\D/g, ''), par: cel(r, iP), nombre: nombre, dni: cel(r, iD), nac: cel(r, iF), faltan: cel(r, iFal), pts: pts + (todas ? 100 : 0) });
  }
  const conTodas = items.filter(function (x) { return x.pts >= 100; });
  const lista = (conTodas.length ? conTodas : items).sort(function (a, b) { return b.pts - a.pts || a.nombre.localeCompare(b.nombre); }).slice(0, 30);
  return { ok: true, items: lista, aproximado: !conTodas.length && items.length > 0 };
}

/** Una ficha de la hoja Fichas sin chat (la que se eligió en el buscador), en el mismo formato que hubFicha: se ve en el panel y se arma el informe. No se edita desde acá. */
function hubFichaSola(fila) {
  assertOwner_();
  const sh = ss_().getSheetByName('Fichas');
  fila = Number(fila);
  if (!sh || !(fila >= 2 && fila <= sh.getLastRow())) return { ok: false, error: 'No encontré esa ficha. Volvé a buscarla.' };
  const hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
  const fv = sh.getRange(fila, 1, 1, hd.length).getValues()[0];
  const o = {};
  hd.forEach(function (h, i) { if (h && String(fv[i]).trim()) o[h] = fv[i] instanceof Date ? fechaNorm_(fv[i]) : String(fv[i]).trim(); });
  const cat = catalogo_();
  const id = {};
  ['nro_afiliado', 'par', 'nombre_apellido', 'dni', 'fecha_nacimiento', 'mail'].forEach(function (k) { if (o[k]) id[k] = o[k]; });
  if (id.nro_afiliado) id.nro_afiliado = id.nro_afiliado.replace(/\D/g, '').slice(0, 12);
  const datos = {}; datos[ID_TRAMITE] = id;
  return { ok: true, catalogo: cat, datos: datos, tramite: cat.primera_vez ? 'primera_vez' : '', pendientes: [], fichaHoja: { fila: fila, campos: o, del: [] }, pacientes: [], afilSel: id.nro_afiliado || '', otro: true, sinChat: true };
}

/**
 * Guarda lo que cargó Pablo. datos = { campo: valor } del trámite elegido (y de identificación).
 * Un valor vacío borra el dato. Con cerrar = true, si están los obligatorios, crea la fila en S_<trámite>.
 */
/** Guarda los datos del panel. cerrar: guarda la solicitud y, con para (Natalia, Adriana o Pablo), manda el mail como lo hace el bot.
 *  forzar: la cierra aunque falten datos obligatorios (el equipo ya lo sabe). */
function hubGuardarDatos(wa, tramite, datos, cerrar, para, forzar, extra) {
  assertOwner_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row);
    const cat = catalogo_();
    if (!cat[tramite] || tramite === ID_TRAMITE) return { ok: false, error: 'Elegí un trámite.' };
    const d = datos_(c);
    const permitidos = {};
    [ID_TRAMITE, tramite].forEach(function (t) { cat[t].campos.forEach(function (x) { permitidos[x.campo] = t; }); });
    permitidos.dni = ID_TRAMITE; // Pablo puede cargar el DNI a mano (por ejemplo, fuera de cápita)
    permitidos.par = ID_TRAMITE; // parentesco del afiliado (00 titular, 01, 02…), va en su propia casilla
    if (datos && datos.par != null && String(datos.par).trim() !== '') {
      const pr = String(datos.par).replace(/\D/g, '');
      if (!pr || pr.length > 2) return { ok: false, error: 'El parentesco son 2 números: 00 si es titular, 01, 02… si es familiar.' };
      datos.par = ('0' + pr).slice(-2);
    }
    let cambioAfiliado = false;
    const afilAntes = String((d[ID_TRAMITE] || {}).nro_afiliado || '');
    Object.keys(datos || {}).forEach(function (campo) {
      const t = permitidos[campo];
      if (!t) return;
      const v = String(datos[campo] === null || datos[campo] === undefined ? '' : datos[campo]).trim().slice(0, 1500);
      d[t] = d[t] || {};
      const antes = String(d[t][campo] || '');
      if (v) d[t][campo] = v; else delete d[t][campo];
      if ((campo === 'nro_afiliado' || campo === 'par') && v !== antes) cambioAfiliado = true;
    });
    const id = d[ID_TRAMITE] = d[ID_TRAMITE] || {};
    if (cambioAfiliado && id.nro_afiliado) {
      delete id._parDicho; // lo que cargó el equipo manda sobre el parentesco que había escrito el paciente
      if (String(id.nro_afiliado).replace(/\D/g, '').length && validarAfiliado_(id) === 'invalido') return { ok: false, error: 'El número de afiliado tiene que tener 12 dígitos más el PAR (00 o 01).' };
      try { if (moverFicha_(afilAntes, id.nro_afiliado)) { delete d._frow; delete d._ftel; } } catch (e) { console.error('mover ficha: ' + e); } // la ficha del número viejo pasa al nuevo
      try { fichaVincular_(c, id); } catch (e) {} // con el número corregido se vuelve a buscar su ficha (y se borra el aviso de la ficha "parecida")
    }
    // El trámite queda en curso para que el bot lo retome si el chat vuelve al bot
    if (!c.tramite) c.tramite = tramite;
    else if (c.tramite !== tramite) {
      const pend = pendientesList_(c);
      if (pend.indexOf(tramite) < 0) { pend.push(tramite); c.pendientes = JSON.stringify(pend); }
    }
    c.datos = JSON.stringify(d); delete c._datos;
    if (id.nombre_apellido) guardarPaciente_(c, id);
    let cerrado = false, mailA = '';
    if (cerrar) {
      // Una solicitud sin ningún dato no se manda, ni forzada: llegó a Pablo un "turno de primera vez" con "(sin nombre)", el resumen
      // "<UNKNOWN>" y nada más, cerrado desde "Cerrar y mandar a" en un chat que todavía no había contestado nada. Con texto del popup sí.
      const conDatos = [ID_TRAMITE, tramite].some(function (t) { const o = d[t] || {}; return Object.keys(o).some(function (k) { return k.charAt(0) !== '_' && String(o[k] || '').trim(); }); });
      if (!conDatos && !(extra && extra.texto)) { writeChat_(f.sh, f.row, c); return { ok: false, guardado: true, error: 'No hay ningún dato del paciente ni del pedido: no se manda una solicitud vacía.' }; }
      const delPedido = camposPedido_(cat, tramite).map(function (x) { return x.campo; });
      const falt = faltantes_(cat, datos_(c), tramite).filter(function (x) { return x.tramite !== tramite || delPedido.indexOf(x.f.campo) >= 0; }); // en primera vez, lo de la ficha no cuenta (se completa por el bot)
      if (falt.length && !forzar) {
        writeChat_(f.sh, f.row, c);
        return { ok: false, guardado: true, faltan: falt.map(function (x) { return x.f.campo.replace(/_/g, ' '); }), error: 'Se guardó, pero para cerrar faltan: ' + falt.map(function (x) { return x.f.campo; }).join(', ') + '.' };
      }
      TEST_CHAT = testActivo_(c);
      if (extra && extra.texto) { // popup "Generar solicitud": el texto que escribió o revisó el equipo y la fecha límite van a la hoja y al mail
        const dX = datos_(c); dX[tramite] = dX[tramite] || {};
        dX[tramite].solicitud = extra.texto; if (extra.limite) dX[tramite].fecha_limite = extra.limite;
        c.datos = JSON.stringify(dX); delete c._datos;
        c._solTexto = extra.texto; c._solLimite = extra.limite || '';
      }
      guardarSolicitud_(c, tramite, 'cargada por el equipo', falt.length ? 'faltan: ' + falt.map(function (x) { return x.f.campo; }).join(', ') : '');
      if (para) { try { mailSolicitud_({ c: c, row: f.row, sh: f.sh }, tramite, para); mailA = TEST_CHAT ? 'tu mail de avisos (prueba)' : quienDestino_(para); } catch (e) { logError_(c.wa_id, 'hub_solicitud', tramite, String(e)); } }
      TEST_CHAT = false;
      const d2 = datos_(c); delete d2[tramite];
      c.datos = JSON.stringify(d2); delete c._datos;
      const pend = pendientesList_(c).filter(function (x) { return x !== tramite; });
      if (c.tramite === tramite) c.tramite = pend.length ? pend.shift() : '';
      c.pendientes = pend.length ? JSON.stringify(pend) : '';
      cerrado = true;
    }
    writeChat_(f.sh, f.row, c);
    bump_();
    return { ok: true, cerrado: cerrado, mailA: mailA, ficha: { catalogo: cat, datos: datos_(c), tramite: String(c.tramite || ''), pendientes: pendientesList_(c) } };
  } finally { lock.releaseLock(); }
}

/** Teléfono del chat con el formato de WhatsApp: 5491100000000 -> +54 9 11 0000-0000. */
function telChat_(wa) {
  const w = String(wa).replace(/\D/g, '');
  return /^5491\d{9}$/.test(w) ? '+54 9 ' + w.slice(3, 5) + ' ' + w.slice(5, 9) + '-' + w.slice(9) : '+' + w;
}

/** HTML del PDF de la ficha: encabezado, identificación en una franja compacta y el resto en bloques de dos columnas, con Sí/No en verde y rojo con tilde o cruz. */
function informeHtml_(nombre, ahora, etiqueta, secciones) {
  const esc = function (x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  const OK = '<svg width="9" height="9" viewBox="0 0 12 12"><path d="M2 6.5l2.6 2.6L10 3.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const NO = '<svg width="9" height="9" viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const sinTilde = function (x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); };
  // Semáforo: g verde (lo mejor), y amarillo, r rojo, n neutro. Según cada dato, porque "Sí" es bueno en vacunas y malo en caídas.
  const SI_NO = function (si, no, nr) { return { 'si': si, 'no': no, 'no recuerdo': nr || 'n' }; };
  const BUENA = { 'diario': 'g', '3 o mas veces': 'g', '2 veces por semana': 'y', '1 vez por semana': 'y', 'nunca': 'r' }; // "2 veces por semana" desde la 1.9.394: regular, igual que 1 vez
  const MALA = { 'diario': 'r', '3 o mas veces': 'y', '2 veces por semana': 'y', '1 vez por semana': 'g', 'nunca': 'g' };
  const REGLA = function (campo) {
    if (campo === 'alim_sal') return Object.assign({ 'bajo': 'g', 'normal': 'y', 'elevado': 'r' }, MALA); // la sal en escala (bajo, normal, elevado); las fichas viejas con frecuencia siguen con sus colores
    if (campo === 'alim_carne_roja') return MALA;
    if (/^alim_/.test(campo)) return BUENA;
    if (/^puede_/.test(campo)) return SI_NO('g', 'r');
    if (/^vac_/.test(campo)) return SI_NO('g', 'r', 'y');
    if (/^fam_/.test(campo)) return SI_NO('y', 'g');
    return { tabaquismo: { 'nunca': 'g', 'ex fumador': 'y', 'fumador': 'r' }, alcohol: { 'no': 'g', 'ocasional': 'y', 'frecuente': 'r' },
      actividad_fisica: { 'intensa': 'g', 'moderada': 'g', 'leve': 'y', 'sedentario': 'r' }, caida_ultimo_anio: SI_NO('r', 'g'), baston_andador: SI_NO('y', 'g'),
      mareos: SI_NO('r', 'g'), alteraciones_visuales: SI_NO('y', 'g'), internacion_domiciliaria: SI_NO('y', 'g'), usa_panales: SI_NO('y', 'g'),
      convivencia: { 'solo/a': 'y', 'con familia': 'g', 'con cuidador': 'g', 'en institucion': 'n' } }[campo] || null;
  };
  const TXT = { 'bajo': 'Bajo', 'normal': 'Normal', 'elevado': 'Elevado', 'diario': 'Diario', '3 o mas veces': '3 o más veces', '2 veces por semana': '2 veces por semana', '1 vez por semana': '1 vez por semana', 'nunca': 'Nunca', 'no recuerdo': 'No recuerdo' };
  const valor = function (v, campo) {
    const x = String(v || '').trim();
    if (!x) return '<span class="vacio">Sin dato</span>';
    const regla = REGLA(campo);
    // La aclaración puede venir con ":", "-", "," o entre paréntesis: "No (lo usó durante la fractura)" salía como texto suelto, sin la etiqueta
    const m = /^(s[ií]|no)\s*(?:[:\-,]\s*([\s\S]+)|\(([\s\S]+?)\)\s*)?$/i.exec(x);
    if (m) {
      const si = /^s/i.test(m[1]), det = m[2] || m[3] || '';
      const niv = (regla && regla[si ? 'si' : 'no']) || 'n';
      return '<span class="chip ' + niv + '">' + (si ? OK + 'Sí' : NO + 'No') + '</span>' + (det ? ' <span class="det">' + esc(det).replace(/\n/g, '<br>') + '</span>' : '');
    }
    const chip = function (k, det) { return '<span class="chip ' + regla[k] + '">' + esc(TXT[k] || k.charAt(0).toUpperCase() + k.slice(1)) + '</span>' + (det ? ' <span class="det">' + esc(det).replace(/\n/g, '<br>') + '</span>' : ''); };
    const k = sinTilde(x);
    if (regla && regla[k]) return chip(k);
    if (regla) { // "1 VEZ POR SEMANA (2 veces por semana, porciones chicas)": la etiqueta y, al lado, la aclaración
      const mm = /^([^(:,]+?)\s*(?:\(([\s\S]*?)\)|[:,]\s*([\s\S]*))\s*$/.exec(x), k2 = mm ? sinTilde(mm[1]) : '';
      if (k2 && regla[k2]) return chip(k2, mm[2] || mm[3] || '');
      if (campo === 'alim_sal') { // la sal anotada con palabras ("Poca, por los cálculos"): a la escala, con lo que dijo al lado
        const n = /^(poc[ao]|baj[ao]|casi (nada|no)|nada|sin sal|no (usa|consume|le pone))/.test(k) ? 'bajo' : /^(normal|moderad[ao]|lo normal|comun)/.test(k) ? 'normal' : /^(much[ao]|bastante|elevad[ao]|alt[ao]|le gusta salad)/.test(k) ? 'elevado' : '';
        if (n) return chip(n, x);
      }
    }
    return esc(x).replace(/\n/g, '<br>');
  };
  // Si todas las etiquetas de un bloque empiezan igual ("Puede solo/a: dinero", "Come verdura"), eso pasa al título y en cada fila queda solo lo que cambia.
  const factorizar = function (g) {
    const et = g.filas.map(function (r) { return String(r.etiqueta || '').trim().split(/\s+/); });
    if (et.length < 3) return g;
    let n = 0;
    while (et.every(function (w) { return w.length > n + 1 && sinTilde(w[n]) === sinTilde(et[0][n]); })) n++;
    if (!n) return g;
    const pref = et[0].slice(0, n).join(' ').replace(/[:\s]+$/, '');
    const cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
    const filas = g.filas.map(function (r, i) { return { campo: r.campo, etiqueta: cap(et[i].slice(n).join(' ')), valor: r.valor }; });
    const yaEsta = g.titulo && sinTilde(g.titulo).indexOf(sinTilde(pref).replace(/s$/, '')) >= 0;
    return { titulo: yaEsta || !g.titulo ? g.titulo : g.titulo + ' (' + pref.charAt(0).toLowerCase() + pref.slice(1) + ')', filas: filas };
  };
  const filas = function (g) {
    return g.filas.map(function (r) { return '<div class="fila"><div class="et">' + esc(r.etiqueta) + '</div><div class="va">' + valor(r.valor, r.campo) + '</div></div>'; }).join('');
  };
  let cuerpo = '';
  secciones.forEach(function (sec, k) {
    if (k === 0) { // identificación: una franja de datos en tres columnas
      const todas = [];
      sec.grupos.forEach(function (g) { g.filas.forEach(function (r) { if (r.campo !== 'nombre_apellido') todas.push(r); }); });
      cuerpo += '<div class="ident">' + todas.map(function (r) { return '<div class="ii"><div class="et">' + esc(r.etiqueta) + '</div><div class="va">' + valor(r.valor, r.campo) + '</div></div>'; }).join('') + '</div>';
      return;
    }
    cuerpo += '<div class="sec">' + esc(sec.titulo) + '</div><div class="cols">';
    sec.grupos.map(factorizar).forEach(function (g) {
      cuerpo += '<div class="card">' + (g.titulo ? '<div class="ct">' + esc(g.titulo) + '</div>' : '') + filas(g) + '</div>';
    });
    cuerpo += '</div>';
  });
  const css = NUNITO_CSS + '@page{size:A4;margin:10mm 9mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    'body{font-family:Nunito,Arial,sans-serif;font-size:8.8pt;color:#1f2d2a;margin:0}' +
    '.top{display:flex;justify-content:space-between;align-items:flex-end;background:#1b6e5a;color:#fff;border-radius:8px;padding:8px 12px}' +
    '.top .t{font-size:16pt;font-weight:800;line-height:1.1}.top .s{font-size:8.5pt;opacity:.9}.top .d{text-align:right;font-size:8.5pt;opacity:.95}' +
    '.nom{font-size:14pt;font-weight:800;margin:9px 2px 5px;color:#16342d}' +
    '.ident{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 10px;background:#f1f7f5;border:1px solid #d5e5e0;border-radius:8px;padding:6px 10px;margin-bottom:6px}' +
    '.ii .et{font-size:7.2pt;color:#5b6f69;font-weight:700;text-transform:uppercase;letter-spacing:.03em}.ii .va{font-weight:700}' +
    '.sec{font-size:10.5pt;font-weight:800;color:#1b6e5a;border-bottom:2px solid #1b6e5a;margin:8px 0 6px;padding-bottom:2px}' +
    '.cols{column-count:2;column-gap:8px}' +
    '.card{break-inside:avoid;border:1px solid #d5e5e0;border-radius:8px;margin:0 0 8px;overflow:hidden}' +
    '.ct{background:#dff0ea;color:#14574a;font-weight:800;padding:3px 9px;font-size:9pt}' +
    '.fila{display:flex;gap:6px;padding:2.5px 9px;border-top:1px solid #edf3f1}.fila:first-of-type{border-top:0}' +
    '.fila .et{width:43%;color:#4f625c;font-weight:700;font-size:8.3pt}.fila .va{width:57%;font-weight:600}' +
    '.vacio{color:#a3b1ad;font-weight:400;font-style:italic}.det{font-weight:600}' +
    '.chip{display:inline-flex;align-items:center;gap:3px;border-radius:10px;padding:0 7px;font-weight:800;font-size:8.2pt;line-height:1.5}' +
    '.chip.g{background:#d3f0e0;color:#14724a}.chip.y{background:#fdf0cf;color:#8a6200}.chip.r{background:#fbe0dd;color:#b03a2e}.chip.n{background:#ebeeed;color:#5b6a66}' +
    '.pie{margin-top:8px;font-size:7.5pt;color:#7a8a86;border-top:1px solid #d9e2df;padding-top:4px}';
  return '<html><head><meta charset="UTF-8"><style>' + css + '</style></head><body>' +
    '<div class="top"><div><div class="t">Ficha del paciente</div><div class="s">Dra. Adriana Alejandra Angel · Médica de cabecera PAMI</div></div>' +
    '<div class="d">Generada el ' + esc(ahora) + '<br>' + esc(etiqueta) + '</div></div>' +
    '<div class="nom">' + esc(nombre || 'Paciente sin nombre cargado') + '</div>' + cuerpo +
    '<div class="pie">Documento confidencial. Los datos fueron informados por el paciente o su familiar a través del asistente de WhatsApp del consultorio y los revisó el equipo; la doctora los confirma en la consulta.</div></body></html>';
}

/**
 * Informe en PDF de la ficha del paciente, para descargar y mandar a la doctora.
 * El hub manda lo que se ve en el panel (secciones y valores); acá se completan los vacíos con lo guardado en el chat o en la última solicitud cargada
 * del trámite y se arma el PDF con el modelo de abajo. Devuelve { ok, nombre, b64 }.
 */
function hubInforme(wa, p) {
  assertOwner_();
  try {
    const f = wa ? chatRow_(wa) : null; // sin wa: ficha buscada en el hub, sin chat
    if (wa && !f) return { ok: false, error: 'No encontré ese chat.' };
    const c = f ? readChat_(f.sh, f.row) : null;
    const d = c ? datos_(c) : {};
    const t = String((p && p.tramite) || '');
    const afilP = String((p && p.afil) || '').replace(/\D/g, '').slice(0, 12);
    const otroP = !f || (!!afilP && afilP !== String((d[ID_TRAMITE] || {}).nro_afiliado || '').replace(/\D/g, '').slice(0, 12)); // informe de otra persona del mismo teléfono, o de una ficha sin chat
    const ult = {}; // última solicitud cargada de ese trámite para este chat: si ya se cerró, los datos viven ahí
    try {
      const sh = t ? ss_().getSheetByName('S_' + t) : null;
      if (sh && sh.getLastRow() >= 2) {
        const vals = sh.getDataRange().getValues(), hd = vals[0].map(String), iw = hd.indexOf('wa_id'), ia = hd.indexOf('nro_afiliado');
        const esDe = function (row) { return otroP ? ia >= 0 && String(row[ia]).replace(/\D/g, '').slice(0, 12) === afilP : String(row[iw]) === String(wa); };
        for (let i = vals.length - 1; i >= 1; i--) if (esDe(vals[i])) { hd.forEach(function (h, j) { ult[h] = vals[i][j] instanceof Date ? fechaNorm_(vals[i][j]) : String(vals[i][j]); }); break; }
      }
    } catch (e) {}
    const id = otroP ? {} : (d[ID_TRAMITE] || {}), dt = otroP ? {} : (d[t] || {}); // de otra persona no se mezclan los datos del chat actual
    const telChat = wa ? telChat_(wa) : '';
    const esc = function (x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    const valorDe = function (campo, v) {
      let x = String(v == null ? '' : v).trim();
      if (!x) x = String(id[campo] || dt[campo] || ult[campo] || '').trim();
      if (campo === 'nro_afiliado' && x && !/par/i.test(x) && (id.par || ult.par)) x += ' (par ' + (id.par || ult.par) + ')';
      if (campo === 'fecha_nacimiento' && x) x = fechaNorm_(x) || x;
      // "este mismo número" no le sirve a la doctora: se muestra el teléfono real del chat. Y si no hay otro teléfono cargado, el del WhatsApp
      if (telChat && campo === 'referente_tel' && /\beste\b.*\bn[uú]mero\b|\bmismo\b/i.test(x)) x = telChat + ' (WhatsApp de este chat)';
      if (telChat && campo === 'telefono' && !x) x = telChat + ' (WhatsApp de este chat)';
      return x;
    };
    const secciones = ((p && p.secciones) || []).map(function (sec) {
      return { titulo: sec.titulo, grupos: (sec.grupos || []).map(function (g) {
        return { titulo: g.titulo, filas: (g.filas || []).map(function (r) { return { campo: r.campo, etiqueta: r.etiqueta, valor: valorDe(r.campo, r.valor) }; }) };
      }) };
    });
    let nombre = '';
    secciones.forEach(function (sec) { sec.grupos.forEach(function (g) { g.filas.forEach(function (r) { if (r.campo === 'nombre_apellido' && r.valor) nombre = r.valor; }); }); });
    if (!nombre) nombre = String(id.nombre_apellido || ult.nombre_apellido || '').trim();
    const ahora = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    const html = informeHtml_(nombre, ahora, String((p && p.tramiteEtiqueta) || ''), secciones);
    const pdf = Utilities.newBlob(html, 'text/html', 'ficha.html').getAs('application/pdf');
    const limpio = (nombre || 'paciente').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'paciente';
    return { ok: true, nombre: 'Ficha_' + limpio + '_' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') + '.pdf', b64: Utilities.base64Encode(pdf.getBytes()) };
  } catch (e) {
    logError_(wa, 'informe', '', String(e));
    return { ok: false, error: 'No se pudo generar el informe: ' + e };
  }
}

/** Lee el texto libre de Pablo y propone valores para el formulario. No guarda nada: Pablo revisa y guarda. */
function hubExtraerDatos(wa, tramite, texto) {
  assertOwner_();
  texto = String(texto || '').trim();
  if (!texto) return { ok: false, error: 'Escribí o pegá los datos.' };
  return extraerDatos_(wa, tramite, texto, false);
}

/* ===================== Instrucción al bot (hub) =====================
 * El equipo le explica al bot qué tiene que hacer o responder en un chat ("explicale cómo pedir las recetas de 3 meses...").
 * La IA arma el mensaje con las reglas y el conocimiento del consultorio; el equipo lo revisa y lo manda como bot.
 * La instrucción queda en el chat (datos._instr) para las respuestas que siguen: hasta que se cierra el trámite elegido, se quita o pasan 3 días.
 */
const INSTR_DIAS = 3;
const INICIAR_TXT = { receta: 'Iniciar solicitud de recetas', primera_vez: 'Iniciar turno de primera vez', control: 'Iniciar turno de control', estudios: 'Iniciar orden de estudios', derivacion_especialista: 'Iniciar derivación a especialista', otra_orden: 'Iniciar otra orden', insumos: 'Iniciar pedido de pañales o apósitos', traslado: 'Iniciar pedido de traslado' };
function iniciarTxt_(k) { return INICIAR_TXT[k] || 'Iniciar ' + etiquetaTramite_(k); }
/** Lo que se guarda y ve la IA: la gestión elegida y, si hay, el contexto que escribió el equipo. */
function instrTexto_(contexto, tr) { contexto = String(contexto || '').trim(); return tr ? iniciarTxt_(tr) + ' (' + tr + ').' + (contexto ? ' Tener en cuenta: ' + contexto : '') : contexto; }
/** Lo que el equipo escribe en "Iniciar gestión" y el bot pregunta igual (1.9.475). Caso real (14/12): Nico escribió que ya se había atendido con la
 *  Dra. y la receta se lo volvió a preguntar: la nota solo iba al prompt, y la receta mira el dato guardado. Hoy: si ya se atendió o no. Lo que dice
 *  el equipo manda sobre lo anotado antes. Devuelve qué anotó ('' si nada). */
function instrDatos_(d, contexto, tr) {
  const t = norm_(contexto);
  if (!t) return '';
  const no = /\b(no|nunca|todavia no|aun no) (se )?(atendio|atendi|tuvo (la |su )?primera|es paciente|fue a (la )?consulta)/.test(t);
  const si = !no && /\b(ya )?(se atendio|tuvo (la |su )?(primera )?consulta|es paciente|ya la vio|ya fue a (la )?consulta|se atiende con)/.test(t) && /\bya\b|paciente|se atiende|tuvo/.test(t);
  if (!no && !si) return '';
  d[ID_TRAMITE] = d[ID_TRAMITE] || {};
  d[ID_TRAMITE].atendido_dra = si ? 'si' : 'no (' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy') + ')';
  if (tr === 'receta' || d.receta) { d.receta = d.receta || {}; d.receta.primera_consulta = si ? 'Si' : 'No'; }
  return si ? 'atendido_dra=si' : 'atendido_dra=no';
}
function instruccionActiva_(d) { const x = d && d._instr; return x && String(x.t || '').trim() && Date.now() - (Number(x.ts) || 0) < INSTR_DIAS * 86400000 ? x : null; }
function hubInstruccionVer(wa) {
  assertOwner_();
  const f = chatRow_(wa);
  if (!f) return { ok: false, error: 'No encontré ese chat.' };
  const c = readChat_(f.sh, f.row), ins = instruccionActiva_(datos_(c));
  return { ok: true, activa: ins ? { t: ins.t, ts: ins.ts, tr: ins.tr || '', quien: ins.quien || '' } : null, tramite: String(c.tramite || ''), ventana: Date.now() - (Number(c.ultimo_in_ts) || 0) < VENTANA_MS, consentimiento: !!c.consentimiento, tipos: tiposSolicitud_(catalogo_()).map(function (k) { return { k: k, t: iniciarTxt_(k) }; }) };
}
/** Arma el mensaje que mandaría el bot siguiendo la instrucción. No guarda ni manda nada. */
function hubInstruccionBorrador(wa, instr, tramite) {
  assertOwner_();
  const contexto = String(instr || '').slice(0, 2000);
  const cat = catalogo_();
  const tr = tramite && tiposSolicitud_(cat).indexOf(tramite) >= 0 ? tramite : '';
  instr = instrTexto_(String(instr || '').slice(0, 2000), tr);
  if (!instr) return { ok: false, error: 'Elegí qué gestión iniciar o escribí qué tiene que responder el bot.' };
  if (!prop_('ANTHROPIC_KEY')) return { ok: false, error: 'Falta ANTHROPIC_KEY.' };
  const f = chatRow_(wa);
  if (!f) return { ok: false, error: 'No encontré ese chat.' };
  const c = readChat_(f.sh, f.row);
  const d = datos_(c);
  d._instr = { t: instr, ts: Date.now(), tr: tr, quien: hubQuien_() }; // solo para armar el prompt: no se guarda
  instrDatos_(d, contexto, tr); // lo que dice el equipo ("ya se atendió con la Dra.") ya vale para el borrador
  if (tr && !c.tramite) c.tramite = tr;
  c.datos = JSON.stringify(d); delete c._datos;
  const sys = sysMas_(systemIA_(c, cat), 'IMPORTANTE: el equipo del consultorio te pide, desde el hub, que le escribas ahora al paciente: "' + instr + '". ' +
    'Leé la charla para entender en qué quedó. Escribí UN mensaje para mandarle ya, siguiendo esa instrucción y las reglas y el conocimiento del consultorio (lo que no figure ahí no lo inventes). ' +
    'No saludes de nuevo si ya hubo charla, no digas que te lo pidió el equipo ni que sos un bot que recibió una instrucción. Si para seguir hace falta que conteste algo, terminá con una sola pregunta. listo=false y derivar=false.' +
    (tr ? ' La gestión que empieza con este mensaje es: ' + tr + ' (' + etiquetaTramite_(tr) + '). Poné tramite=' + tr + '.' : ''));
  let msgs = iaHistorial_(wa, Math.max(0, Date.now() - 3 * 86400000), 30);
  const nota = '[NOTA INTERNA DEL EQUIPO, el paciente no la escribió] ' + instr;
  if (msgs.length && msgs[msgs.length - 1].role === 'user') msgs[msgs.length - 1] = { role: 'user', content: msgs[msgs.length - 1].content + '\n\n' + nota };
  else msgs = msgs.concat([{ role: 'user', content: nota }]);
  const mod = IA_MODELOS[String(prop_('PULIR_MODELO') || 'sonnet').toLowerCase()] || IA_MODELOS.sonnet; // se usa poco y tiene que salir bien
  const r = iaLlamar_(wa, mod, sys, [toolFicha_(cat)], msgs, 'instrucción');
  if (!r || !String(r.respuesta || '').trim()) return { ok: false, error: 'La IA no respondió. Probá de nuevo.' };
  return { ok: true, texto: String(r.respuesta).split(/\s*\|\|?\s*/).map(function (x) { return x.trim(); }).filter(String).join('\n\n').replace(/\s*[—–]\s*/g, ', ').trim() };
}
/** Manda el mensaje como bot, deja el chat con el bot y guarda la instrucción para las respuestas que siguen. */
function hubInstruccionEnviar(wa, instr, tramite, texto) {
  assertOwner_();
  texto = String(texto || '').trim().slice(0, 4000);
  const contexto = String(instr || '').slice(0, 2000);
  const tr0 = tramite && tiposSolicitud_(catalogo_()).indexOf(tramite) >= 0 ? tramite : '';
  instr = instrTexto_(String(instr || '').slice(0, 2000), tr0);
  if (!instr) return { ok: false, error: 'Elegí qué gestión iniciar o escribí qué tiene que responder el bot.' };
  if (!texto) return { ok: false, error: 'Falta el mensaje para el paciente: tocá "Armar mensaje" o escribilo.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    TEST_CHAT = false;
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row), ctx = { c: c, row: f.row, sh: f.sh }, cat = catalogo_();
    if (!c.consentimiento) return { ok: false, error: 'El paciente todavía no aceptó el uso de sus datos: el bot no puede seguir esta charla. Escribile desde el hub.' };
    if (Date.now() - (Number(c.ultimo_in_ts) || 0) > VENTANA_MS) return { ok: false, error: 'Pasaron más de 24 h desde el último mensaje del paciente: el bot ya no le puede escribir. Mandale un mensaje desde el hub (sale el aviso) y cuando conteste, probá de nuevo.' };
    const tr = tr0;
    const d = datos_(c);
    d._instr = { t: instr, ts: Date.now(), tr: tr, quien: hubQuien_() };
    const anoto = instrDatos_(d, contexto, tr);
    if (anoto) logError_(c.wa_id, 'instruccion_dato', anoto, short_(contexto, 200));
    // Los remedios que escribe el equipo ("flocur rapid, ya se atendió...") quedan como lo pedido (1.9.476): la receta arranca con "Anoté: …". Caso real
    // (14/12): el bot propuso el Flocur Rapid, el paciente dijo "Sí por favor" y después le pidió "mándeme todo junto: fotos de las cajas…"
    if (tr === 'receta') { try { recetaPedidaGuardar_(c, d, contexto); if (d._receta_pedida) logError_(c.wa_id, 'instruccion_dato', 'receta_pedida', (d._receta_pedida.items || []).map(rcNom_).join(', ')); } catch (e) { console.error('instrucción receta: ' + e); } }
    if (tr) {
      if (!c.tramite) c.tramite = tr;
      else if (c.tramite !== tr) { const pend = pendientesList_(c).filter(function (x) { return x !== tr; }); pend.unshift(c.tramite); c.pendientes = JSON.stringify(pend); c.tramite = tr; } // lo que estaba en curso queda pendiente
    }
    c.datos = JSON.stringify(d); delete c._datos;
    c.estado = 'bot'; c.ia_turnos = Math.max(1, Number(c.ia_turnos) || 0); c.nota = ''; // sin "cerrado:": que la IA siga la gestión nueva
    if (Date.now() - (Number(c.sesion_ts) || 0) > VENTANA_MS) c.sesion_ts = Date.now() - 1; // la charla del bot arranca acá si era vieja
    const ok = botText_(ctx, texto);
    if (!ok) { saveChat_(ctx); return { ok: false, error: 'WhatsApp rechazó el mensaje (mirá la hoja Errores).' }; }
    logError_(c.wa_id, 'instruccion', tr, short_(instr, 300));
    saveChat_(ctx);
    bump_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function hubInstruccionQuitar(wa) {
  assertOwner_();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row), d = datos_(c);
    delete d._instr; c.datos = JSON.stringify(d); delete c._datos;
    writeChat_(f.sh, f.row, c);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
/** Quién usa el hub (para anotar quién dio la instrucción). */
function hubQuien_() { try { return String(Session.getActiveUser().getEmail() || '').split('@')[0] || 'el equipo'; } catch (e) { return 'el equipo'; } }

/** Hub, popup "Generar solicitud": la IA lee el chat y propone el tipo de solicitud, el texto que se manda al equipo y una fecha límite
 *  si en la charla surge una. Con tramite elegido, el texto se arma para ese tipo. No guarda nada. */
function hubBorradorSolicitud(wa, tramite) {
  assertOwner_();
  if (!prop_('ANTHROPIC_KEY')) return { ok: false, error: 'Falta ANTHROPIC_KEY.' };
  const ult = ultimosMsgs_(wa, 60);
  if (!ult.some(function (m) { return m.dir === 'in'; })) return { ok: false, error: 'Todavía no hay mensajes del paciente en este chat.' };
  const f = chatRow_(wa);
  const c = f ? readChat_(f.sh, f.row) : { wa_id: wa };
  const cat = catalogo_();
  const ts = tiposSolicitud_(cat);
  const d = datos_(c), id = d[ID_TRAMITE] || {};
  const fijo = tramite && ts.indexOf(tramite) >= 0 ? tramite : '';
  const sug = fijo || (ts.indexOf(String(d._espera || '')) >= 0 ? d._espera : ts.indexOf(String(c.tramite || '')) >= 0 ? c.tramite : '');
  const val = sug ? (d[sug] || {}) : {};
  const cargados = Object.keys(val).filter(function (k) { return k.charAt(0) !== '_' && String(val[k] || '').trim(); }).map(function (k) { return k.replace(/_/g, ' ') + ': ' + short_(String(val[k]), 300); }).join('; ');
  const charla = ult.map(function (m) { return (m.dir === 'in' ? 'Paciente o familiar: ' : m.autor === 'bot' ? 'Asistente: ' : 'Equipo: ') + short_(m.texto, 600); }).join('\n').slice(-12000);
  const system = 'Armás solicitudes internas del consultorio de la Dra. Adriana Angel (médica de cabecera de PAMI). Las recetas, órdenes, derivaciones e insumos los gestiona Natalia; los turnos, Pablo; los traslados, la Dra. ' +
    'Te pasan la charla de WhatsApp con el paciente o su familiar.\n' +
    (fijo ? 'El tipo de solicitud ya está elegido: ' + fijo + ' (' + etiquetaTramite_(fijo) + '). Devolvé ese mismo en tramite.\n' : 'Elegí el tipo de solicitud que corresponde a lo que pide' + (sug ? ' (el sistema cree que es ' + sug + ', cambialo solo si la charla dice claramente otra cosa)' : '') + ', uno de estos:\n' + ts.map(function (k) { return '- ' + k + ': ' + etiquetaTramite_(k); }).join('\n') + '\n') +
    'texto: lo que se le pide al equipo, en 2 a 5 líneas, en tercera persona y sin datos de identificación (nombre, DNI y afiliado ya van aparte). Primero qué pide; después los detalles concretos que dijo ' +
    '(remedios con dosis, qué estudio, qué especialista, para qué, quién lo indicó, para cuándo lo necesita) y, al final, lo que falta o hay que revisar. Solo lo que dijo o confirmó la persona: no inventes ni supongas datos clínicos. ' +
    'Sin saludo ni firma, sin guiones largos.\n' +
    'Es para que el equipo haga el trámite: escribí SOLO lo que necesita para hacerlo. NO pongas lo que el bot le explicó o recomendó al paciente (reglas del consultorio, ' +
    'lo de los tres meses sin primera consulta, que saque turno, cuánto demora), nada del formulario, ni las opciones de las preguntas del bot (por ejemplo "(Dra. Angel, médico de cabecera anterior u otro médico)"). ' +
    'Los remedios, en una sola línea: nombre y dosis ("Gliclazida 60 mg, Carvedilol 12,5 mg, ..."), y la presentación o cuántas toma solo si lo dijo. ' +
    'Lo que falta, corto y al final: "Falta: cuántas toma por día de cada uno y quién los indicó; cuántas trae la caja de Gliclazida."\n' +
    'datos: completá los datos del pedido del tipo elegido con lo que dijo en la charla (solo esos campos; si un campo tiene opciones, usá exactamente una de ellas; lo que no dijo, no lo pongas). Campos de cada tipo: ' +
    (fijo ? [fijo] : ts).map(function (k) { return k + ' = ' + camposPedido_(cat, k).map(function (f) { return f.campo + (f.opciones ? ' [' + f.opciones + ']' : ''); }).join(', '); }).join('; ') + '.\n' +
    'limite: fecha límite en formato AAAA-MM-DD solo si en la charla surge una (por ejemplo, le quedan 5 días de remedio, tiene turno o viaja tal día). Si no surge, vacío. Hoy es ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') + '.';
  const tool = { name: 'solicitud', description: 'Borrador de la solicitud.', input_schema: { type: 'object', properties: {
    tramite: { type: 'string', enum: ts }, texto: { type: 'string' }, limite: { type: 'string' }, datos: { type: 'object', additionalProperties: { type: 'string' } } }, required: ['tramite', 'texto'] } };
  const r = iaLlamar_(wa, iaModelo_(), [{ type: 'text', text: system }], [tool],
    [{ role: 'user', content: (cargados ? 'DATOS QUE YA CARGÓ EL SISTEMA (' + sug + '): ' + cargados + '\n' : '') + (id.quien_escribe && !/^paciente/i.test(id.quien_escribe) ? 'Escribe: ' + id.quien_escribe + '\n' : '') + '\nCHARLA:\n' + charla }], 'solicitud');
  if (!r || !String(r.texto || '').trim()) return { ok: false, error: 'La IA no respondió. Escribí la solicitud a mano o probá de nuevo.', tramite: sug };
  const t = fijo || (ts.indexOf(String(r.tramite || '')) >= 0 ? String(r.tramite) : sug);
  let lim = /^\d{4}-\d{2}-\d{2}$/.test(String(r.limite || '').trim()) ? String(r.limite).trim() : '';
  const hoyL = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (lim && lim < hoyL) { const sig = (Number(lim.slice(0, 4)) + 1) + lim.slice(4); lim = sig >= hoyL ? sig : ''; } // "para marzo" en diciembre es el marzo que viene (la IA ponía el que ya pasó)
  // Los datos del pedido: solo los campos de ese tipo; con opciones, una de ellas (la que coincide sin importar mayúsculas)
  const datosOk = {};
  camposPedido_(cat, t).forEach(function (f) {
    let v = String(((r.datos || {})[f.campo]) || '').trim();
    if (!v || /^(no (lo )?dijo|sin dato|desconocido|-)$/i.test(v)) return;
    if (f.opciones) { const op = f.opciones.split('|').map(function (o) { return o.trim(); }).filter(function (o) { return norm_(o) === norm_(v); })[0]; if (!op) return; v = op; }
    datosOk[f.campo] = v.replace(/\s*[—–]\s*/g, ', ').slice(0, 500);
  });
  return { ok: true, tramite: t, texto: String(r.texto).replace(/\s*[—–]\s*/g, ', ').trim(), limite: lim, datos: datosOk };
}
/** Los tipos que se pueden pedir desde el popup: todos los trámites menos la identificación y la ficha clínica. */
function tiposSolicitud_(cat) { return Object.keys(cat).filter(function (k) { return k !== ID_TRAMITE && k !== FICHA_T && !(cat[k] || {}).ficha; }); }
/** Hub, popup "Generar solicitud": guarda los datos del pedido, deja la solicitud en la hoja S_ con el texto y la fecha límite y manda el mail. */
function hubEnviarSolicitud(wa, tramite, texto, limite, para, datos) {
  assertOwner_();
  texto = String(texto || '').trim().slice(0, 3000);
  if (!texto) return { ok: false, error: 'Escribí el texto de la solicitud.' };
  if (tiposSolicitud_(catalogo_()).indexOf(tramite) < 0) return { ok: false, error: 'Elegí el tipo de solicitud.' };
  limite = /^\d{4}-\d{2}-\d{2}$/.test(String(limite || '')) ? String(limite) : '';
  return hubGuardarDatos(wa, tramite, datos || {}, true, /^(Natalia|Adriana|Pablo)$/.test(String(para)) ? para : 'Natalia', true, { texto: texto, limite: limite });
}

/** Lee la conversación con el paciente y propone los datos que surgieron ahí. No guarda nada. */
function hubRevisarChat(wa, tramite) {
  assertOwner_();
  const msgs = ultimosMsgs_(wa, 80);
  if (!msgs.some(function (m) { return m.dir === 'in'; })) return { ok: false, error: 'Todavía no hay mensajes del paciente en este chat.' };
  const texto = msgs.map(function (m) { return (m.dir === 'in' ? 'PACIENTE: ' : m.autor === 'bot' ? 'ASISTENTE: ' : 'PABLO: ') + m.texto; }).join('\n');
  return extraerDatos_(wa, tramite, texto.slice(-12000), true);
}

function extraerDatos_(wa, tramite, texto, esChat) {
  if (!prop_('ANTHROPIC_KEY')) return { ok: false, error: 'Falta ANTHROPIC_KEY.' };
  const cat = catalogo_();
  if (!cat[tramite]) return { ok: false, error: 'Elegí un trámite.' };
  const sub = {};
  sub[ID_TRAMITE] = cat[ID_TRAMITE];
  sub[tramite] = cat[tramite];
  const system = 'Sos un asistente administrativo de un consultorio médico. ' +
    (esChat ? 'Te pasan una conversación de WhatsApp entre un paciente (o su familiar), el asistente automático y Pablo, de la secretaría. ' +
      'Tomá solo lo que dijo o confirmó el PACIENTE (o quien escribe por él). Ignorá preguntas que nadie respondió y lo que el asistente o Pablo supusieron sin confirmación. Si un dato cambió durante la charla, usá el último. Los mensajes con 🎤 son audios transcriptos. '
      : 'Te pasan un texto que escribió la secretaría sobre un paciente. ') +
    'Extraé solo los datos que figuren de forma explícita, usando el nombre exacto de cada campo del catálogo. ' +
    'Si un campo tiene opciones, usá una de ellas. Si un dato no está, no lo pongas. No inventes, no completes por suposición y no corrijas nombres de medicamentos. ' +
    'El DNI va en el campo dni.\n\nCATÁLOGO:\n' + catalogoTexto_(sub);
  const tool = { name: 'extraer', description: 'Datos encontrados en el texto.', input_schema: { type: 'object', properties: {
    datos: { type: 'object', additionalProperties: { type: 'string' } },
    dudas: { type: 'string', description: 'algo del texto que no supiste dónde poner, en pocas palabras' } }, required: ['datos'] } };
  const r = iaLlamar_(wa, iaModelo_(), [{ type: 'text', text: system }], [tool], [{ role: 'user', content: esChat ? texto : texto.slice(0, 6000) }], esChat ? 'revisar chat' : 'hub');
  if (!r) return { ok: false, error: 'La IA no respondió. Probá de nuevo o cargalo a mano.' };
  const datos = r.datos || {};
  if (datos.nro_afiliado) { // en la ficha van separados: 12 números del beneficio y 2 de parentesco
    const a = normAfiliado_(datos.nro_afiliado);
    if (a.ok) { datos.nro_afiliado = a.afiliado; if (a.par) datos.par = a.par; }
  }
  if (datos.par) datos.par = ('0' + String(datos.par).replace(/\D/g, '')).slice(-2);
  return { ok: true, datos: datos, dudas: r.dudas || '' };
}

/** ¿Ya mandó su solicitud de recetas por chat en las últimas 24 h? Entonces un "Gracias" no arranca otra lista. */
/** Algo que llega con la receta ya mandada (hasta 24 h): un solo aviso a Natalia y una sola respuesta cada 15 minutos; lo demás, con una reacción (no se cobra).
 *  conIA = la respuesta ya la escribe la IA: solo el aviso. */
function rcDespuesDeEnviada_(ctx, extra, conIA) {
  const c = ctx.c; let cache = null, ya = false;
  try { cache = CacheService.getScriptCache(); ya = !!cache.get('rcpost_' + c.wa_id); } catch (e) {}
  // Lo que escribe (conIA) va siempre a Natalia, hasta 6 avisos cada 6 h: antes, dentro de los 15 minutos se perdía, y la IA le decía "le aviso a Natalia"
  // sin que le llegara nada (caso real, 7 de diciembre: "que sean al 100 por ciento, como eran antes" no le llegó)
  if (ya && conIA) { let n = 0; try { n = Number(cache.get('rcpostN_' + c.wa_id)) || 0; cache.put('rcpostN_' + c.wa_id, String(n + 1), 21600); } catch (e) {} if (n < 6 && !EX_SIN_ESCRIBIR) notify_(ctx, 'Mandó algo más para la receta', 'Natalia', extra); return; }
  if (ya) { reaccionCortesia_(c); return; }
  try { if (cache) cache.put('rcpost_' + c.wa_id, '1', 900); } catch (e) {}
  if (!EX_SIN_ESCRIBIR) notify_(ctx, 'Mandó algo más para la receta', 'Natalia', extra);
  if (!conIA) botText_(ctx, txt_('receta_post_envio'));
}
/** Lo que manda después de cerrar una solicitud, o lo que la IA promete pasar sin que se cierre nada. Caso real (7/12): a las 20:40 se cerró
 *  "quiere mandar sus controles de presión"; a las 22:24 mandó la foto con un comentario importante (la presión le bajaba y partió la dosis), la IA le
 *  contestó "Le paso la foto y su comentario a Pablo" y no le llegó nada a nadie: no había trámite que cerrar. Llegó 20 h después, de casualidad.
 *  1) Hasta 24 h después de cerrar un pedido (no receta: esa tiene rcDespuesDeEnviada_), una foto o un texto con contenido, sin otro trámite empezado
 *     y sin pregunta del bot, le llega por mail a la misma persona ("Mandó algo más"). No se abre otro trámite.
 *  2) Si no, y la IA dice "le paso / le hago llegar / se lo paso" sin preguntar nada, se le avisa igual a quien nombró (Natalia, o si no Pablo).
 *  Hasta 4 avisos cada 6 h por chat. Devuelve true si avisó. */
const PROMESA_RE = /\b(le|se (lo|la|los|las)) (paso|pasamos|hago llegar|hacemos llegar|reenvio|transmito|acerco)\b|\b(ya )?(le )?(dejo|queda) (anotad[oa] |registrad[oa] )?(para|con) (pablo|natalia|la doctora|la dra)\b/;
/** La ficha es obligatoria para cualquier pedido (Nico, 15/12): sin terminarla no sale nada. Con un pedido esperando la ficha (datos._espera), si pide
 *  dejarla para después y que le manden lo pedido, o si la IA promete mandarlo ("le envío las órdenes a Natalia"), se le dice la verdad con
 *  ficha_requisito. Caso real (15/12): "me gustaría completar la ficha en otro momento y que me envíen las órdenes", la IA contestó "Le envío las
 *  órdenes que ya pidió a Natalia" y no salió nada. Devuelve el texto o ''. */
const FICHA_POSTERGA_RE = /(?:^|[^a-záéíóúñ])(en otro momento|m[aá]s tarde|m[aá]s adelante|despu[eé]s(?! de)|luego|otro d[ií]a|ma[ñn]ana|ahora no|no tengo tiempo|en otra ocasi[oó]n)(?![a-záéíóúñ])/i;
const FICHA_PIDE_ENVIO_RE = /\b(env[ií](e|en|ar|ame|enme)|mand(e|en|ar|ame|enme)|pas(e|en|ar)|gestion(e|en|ar)|hag(a|an))\b[^.!?\n]{0,40}\b(ordene?s?|recetas?|pedidos?|solicitud|derivaci[oó]n|derivaciones|estudios?|lo que (ped[ií]|solicit[eé]))\b/i;
const FICHA_PROMETE_RE = /\b(le|se (las?|los?)) (env[ií]o|mando|paso|hago llegar|reenv[ií]o)\b[^.!?|]{0,60}\b(natalia|pablo|ordene?s?|recetas?|pedidos?|solicitud|derivaci[oó]n)|\b(ya )?le (aviso|paso) a (natalia|pablo)\b/i;
function fichaRequisitoTxt_(c, cat, d) {
  const esp = String((d || {})._espera || '');
  if (c.tramite !== FICHA_T || !esp || esTurno_(esp)) return '';
  const quien = (cat && cat[esp] && cat[esp].destino && !/^(todos|adriana)$/i.test(cat[esp].destino)) ? cat[esp].destino : 'el equipo';
  const pedido = esp === 'receta' ? 'sus recetas' : esp === 'otra_orden' || esp === 'estudios' ? 'sus órdenes' : 'su solicitud de ' + etiquetaTramite_(esp);
  return txt_('ficha_requisito').replace('{PEDIDO}', pedido).replace('{QUIEN}', quien);
}
// 1.9.497: "Solo la derivación, gracias" a mitad de la ficha: quiere el pedido sin la ficha (caso real, 15/12: el bot siguió con la ficha y recién lo aceptó a la segunda)
const FICHA_SOLO_PEDIDO_RE = /^\s*(?:no,?\s*)?(?:solo|s[oó]lo|solamente|[uú]nicamente)\s+(?:(?:quiero|necesito|quer[ií]a|pido|quisiera)\s+)?(?:(?:la|las|el|los|una|mis)\s+)?(?:derivaci[oó]n(?:es)?|[oó]rden(?:es)?|recetas?|estudios?|pedido|solicitud)\b[^?]{0,40}$/i;
function fichaPostergaPide_(t) { // la postergación tiene que hablar de la ficha (cerca) o venir con el pedido de que le manden lo pedido
  t = String(t || ''); if (FICHA_SOLO_PEDIDO_RE.test(t.replace(/\n+/g, ' '))) return true;
  if (!FICHA_POSTERGA_RE.test(t)) return false;
  return FICHA_PIDE_ENVIO_RE.test(t) || t.split(/[.!?\n]+/).some(function (f) { return /\bficha\b/i.test(f) && FICHA_POSTERGA_RE.test(f); });
}
function algoMasOPromesa_(ctx, cat, msgs, respuesta) {
  const c = ctx.c, resp = String(respuesta || '');
  if (!resp.trim() || /\?/.test(resp) || c.tramite === 'receta' || c.tramite === FICHA_T || c.estado === 'humano') return false;
  const us = [];
  for (let i = (msgs || []).length - 1; i >= 0 && msgs[i].role === 'user'; i--) if (typeof msgs[i].content === 'string') us.unshift(msgs[i].content);
  const u = us.join('\n').trim();
  if (!u) return false;
  const foto = /\[envi[oó] (una foto|un archivo|un pdf|un documento)/i.test(u);
  const contenido = foto || (!soloCortesia_(u) && norm_(u).split(' ').filter(Boolean).length >= 6);
  const d = datos_(c), lim = Date.now() - 24 * 3600000;
  const recien = (Array.isArray(d._pedidos) ? d._pedidos : []).filter(function (x) { return Number(x.ts) > lim && x.t !== 'receta' && cat[x.t]; }).pop();
  let destino = '', asunto = '', motivo = '';
  if (recien && contenido && (!c.tramite || c.tramite === recien.t)) {
    destino = cat[recien.t].destino || 'Pablo'; asunto = 'Mandó algo más'; motivo = 'Escribió después de la solicitud de ' + etiquetaTramite_(recien.t);
    c.tramite = ''; c.nota = 'cerrado:' + recien.t;
  } else if (PROMESA_RE.test(norm_(resp))) {
    const nr = norm_(resp);
    destino = /\bnatalia\b/.test(nr) ? 'Natalia' : /\bpablo\b/.test(nr) ? 'Pablo' : (c.tramite && cat[c.tramite] && cat[c.tramite].destino) || 'Pablo';
    if (destino === 'todos' || destino === 'Adriana') destino = 'Pablo';
    asunto = 'Mensaje para el equipo'; motivo = 'El bot le dijo que se lo pasaba, sin una solicitud cerrada en este turno';
  } else return false;
  let n = 0;
  try { const cache = CacheService.getScriptCache(); n = Number(cache.get('algomas_' + c.wa_id)) || 0; cache.put('algomas_' + c.wa_id, String(n + 1), 21600); } catch (e) {}
  if (n >= 4) return false;
  const extra = motivo + ':\n"' + short_(u, 500) + '"' + (foto ? '\nMandó una foto o archivo: está en el chat.' : '') + '\nEl bot le contestó: "' + short_(resp.replace(/\s*\|\|?\s*/g, ' '), 250) + '"';
  if (!EX_SIN_ESCRIBIR) { notify_(ctx, asunto, destino, extra); logError_(c.wa_id, 'algo_mas', destino, short_(u, 200)); }
  return true;
}
/** El último mensaje del bot, entero (ultimo_texto viene cortado en 90 letras): ¿preguntaba algo? Sin datos, sí (como antes). */
function ultimoBotPregunta_(c) {
  try {
    const ms = ultimosMsgs_(c.wa_id, 8).filter(function (m) { return m.dir === 'out' && m.autor === 'bot'; });
    if (!ms.length) return true;
    const t = ms[ms.length - 1].texto;
    return /\?/.test(t) || /\[[^\]]*\|[^\]]*\]\s*$/.test(t);
  } catch (e) { return true; }
}
function rcRecienEnviada_(c) { const a = datos_(c)._receta_ant; return !!a && Date.now() - (Number(a.ts) || 0) < 24 * 3600 * 1000; }

/** Últimos mensajes de un chat con quién los escribió (paciente, bot o equipo). */
function ultimosMsgs_(wa, n) {
  paso_('leer Mensajes');
  const sh = sheet_('Mensajes');
  const last = sh.getLastRow();
  const out = [];
  if (last < 2) return out;
  const from = Math.max(2, last - MAX_FILAS_LECTURA + 1);
  sh.getRange(from, 1, last - from + 1, 6).getValues().forEach(function (r) {
    const tx = textoCelda_(r[5]).trim();
    if (String(r[1]) === String(wa) && tx && tx !== txt_('escuchando').trim()) out.push({ dir: r[2], autor: String(r[3]), texto: tx });
  });
  return out.slice(-(n || 10));
}

/** Hub: transcribe un audio que grabó o subió Pablo (para dictar mensajes o datos). */
function hubTranscribir(b64, mime) {
  assertOwner_();
  if (!prop_('GEMINI_KEY')) return { ok: false, error: 'Falta la propiedad GEMINI_KEY.' };
  let bytes;
  try { bytes = Utilities.base64Decode(String(b64 || '')); } catch (e) { return { ok: false, error: 'El audio llegó dañado.' }; }
  if (!bytes.length) return { ok: false, error: 'El audio está vacío.' };
  if (bytes.length > 4 * 1024 * 1024) return { ok: false, error: 'El audio es muy largo. Probá con uno de menos de 2 minutos.' };
  return transcribirBytes_('hub', bytes, mime, 'dictado');
}

/** Hub: Pablo escribe o dicta algo informal y el bot propone un texto prolijo para el paciente. No envía nada. */
function hubPulirMensaje(wa, borrador) {
  assertOwner_();
  borrador = String(borrador || '').trim();
  if (!borrador) return { ok: false, error: 'Escribí o dictá el mensaje primero.' };
  if (!prop_('ANTHROPIC_KEY')) return { ok: false, error: 'Falta ANTHROPIC_KEY.' };
  const f = chatRow_(wa);
  const c = f ? readChat_(f.sh, f.row) : { wa_id: wa };
  const id = (datos_(c)[ID_TRAMITE]) || {};
  const quien = /^paciente/i.test(String(id.quien_escribe || '')) ? 'el propio paciente' : (id.quien_escribe ? String(id.quien_escribe) : 'no se sabe si es el paciente o un familiar');
  const ult = ultimosMsgs_(wa, 10);
  const charla = ult.map(function (m) { return (m.dir === 'in' ? 'Paciente: ' : m.autor === 'bot' ? 'Asistente automático: ' : 'Pablo: ') + short_(m.texto, 400); }).join('\n');
  const yaEscribio = ult.some(function (m) { return m.dir === 'out' && m.autor !== 'bot'; });
  const system = 'Sos quien ayuda a Pablo, de la secretaría del consultorio de la Dra. Adriana Angel (médica de cabecera de PAMI), a redactar mensajes de WhatsApp para pacientes, casi siempre personas mayores. ' +
    'Reescribí el borrador de Pablo para mandarlo tal cual. Habla Pablo en primera persona singular. ' +
    'Mantené TODOS los datos del borrador (fechas, horarios, direcciones, nombres, montos, indicaciones) sin cambiarlos. No agregues información, promesas, plazos ni consejos médicos que no estén en el borrador. ' +
    'Si el borrador es una pregunta, que siga siendo una pregunta clara. ' +
    (yaEscribio ? 'Pablo ya le escribió antes en esta charla: no lo presentes ni saludes de nuevo. ' : 'Es el primer mensaje de Pablo en esta charla: podés empezar con un saludo breve y "le escribe Pablo, de la secretaría". ') +
    'REGLAS DE TONO DEL CONSULTORIO (las mismas que usa el asistente):\n' + reglas_().split('\n').filter(function (l) { return /^(TRATO|ESTILO):/.test(l); }).join('\n') +
    '\nPARA ESTE MENSAJE: ' + txt_('pulir_estilo') +
    '\n\nEJEMPLOS DE CÓMO QUIERE EL CONSULTORIO QUE QUEDEN LOS MENSAJES (imitá el tono, no copies los datos):\n' + txt_('pulir_ejemplos') + '\n\n' +
    'Paciente: ' + (id.nombre_apellido || c.nombre || 'sin nombre') + '. Quien escribe en este chat: ' + quien + '. Si escribe un familiar, dirigite a él y nombrá al paciente por su nombre o vínculo.';
  const tool = { name: 'propuesta', description: 'Mensaje listo para enviar.', input_schema: { type: 'object', properties: { texto: { type: 'string' } }, required: ['texto'] } };
  const modPulir = IA_MODELOS[String(prop_('PULIR_MODELO') || 'sonnet').toLowerCase()] || IA_MODELOS.sonnet; // redactar bien vale más que el costo: se usa pocas veces
  const r = iaLlamar_(wa, modPulir, [{ type: 'text', text: system }], [tool],
    [{ role: 'user', content: (charla ? 'CONVERSACIÓN RECIENTE:\n' + charla + '\n\n' : '') + 'BORRADOR DE PABLO:\n' + borrador.slice(0, 3000) }], 'pulir');
  if (!r || !r.texto) return { ok: false, error: 'La IA no respondió. Probá de nuevo.' };
  return { ok: true, texto: String(r.texto).replace(/\s*[—–]\s*/g, ', ').trim() };
}

/** Botón "Resumir chat" del hub: 2 a 4 líneas para Pablo. No se guarda: se arma cada vez que lo pide. */
function hubResumirChat(wa) {
  assertOwner_();
  if (!prop_('ANTHROPIC_KEY')) return { ok: false, error: 'Falta ANTHROPIC_KEY.' };
  const f = chatRow_(wa);
  const c = f ? readChat_(f.sh, f.row) : { wa_id: wa };
  const cat = catalogo_();
  const d = datos_(c);
  const id = d[ID_TRAMITE] || {};
  const t = c.tramite && cat[c.tramite] ? c.tramite : '';
  const falt = t ? faltantes_(cat, d, t).map(function (x) { return x.f.campo; }) : [];
  const ult = ultimosMsgs_(wa, 60);
  if (!ult.length) return { ok: false, error: 'No hay mensajes para resumir.' };
  const charla = ult.map(function (m) { return (m.dir === 'in' ? 'Escribe: ' : m.autor === 'bot' ? 'Asistente: ' : 'Pablo: ') + short_(m.texto, 500); }).join('\n');
  const verif = { OK: 'el número de afiliado coincide con el nombre en el padrón', NOMBRE_DISTINTO: 'el número de afiliado NO coincide con el nombre en el padrón', FUERA_PADRON: 'el número de afiliado NO figura en el padrón de cápita' }[String(id.verif_afiliado || '')] || 'sin verificar todavía';
  const datosSis = 'DATOS DEL SISTEMA (no los inventes ni los cambies):\n' +
    '- Trámite en curso: ' + (t || 'ninguno') + (t ? (falt.length ? '. Faltan: ' + falt.join(', ') : '. Completó todos los datos obligatorios') : '') + '\n' +
    '- Quién escribe: ' + (id.quien_escribe || 'no se sabe') + '\n' +
    '- Verificación del afiliado: ' + verif;
  const system = 'Resumís chats de WhatsApp del consultorio de la Dra. Adriana Angel (médica de cabecera de PAMI) para Pablo, de la secretaría. ' +
    'Escribí de 2 a 4 líneas, en tercera persona, en este orden: 1) si completó todo o qué falta; 2) alertas: número de afiliado que no coincide o no figura en el padrón, ' +
    'si los datos los pasó un familiar o cuidador, o si el teléfono o el correo son de otra persona (con el parentesco que se mencionó); 3) motivo de la consulta y qué pidió. ' +
    'Solo lo que la persona dijo: no supongas datos clínicos ni diagnósticos. Sin guiones largos. Ejemplo: "El paciente completó todo, pero el número de afiliado parece no coincidir con el nombre. ' +
    'El teléfono es de la sobrina, que fue quien escribió. Pide turno con la médica de cabecera, primera consulta."';
  const tool = { name: 'resumen', description: 'Resumen para Pablo.', input_schema: { type: 'object', properties: { texto: { type: 'string' } }, required: ['texto'] } };
  const r = iaLlamar_(wa, iaModelo_(), [{ type: 'text', text: system }], [tool], [{ role: 'user', content: datosSis + '\n\nCONVERSACIÓN:\n' + charla }], 'resumen');
  if (!r || !r.texto) return { ok: false, error: 'La IA no respondió. Probá de nuevo.' };
  return { ok: true, ts: Date.now(), texto: String(r.texto).replace(/\s*[—–]\s*/g, ', ').trim() };
}

/** Hub, botón "Seguir ficha": el bot le recuerda al paciente que la ficha es un requisito de la Dra. y retoma donde quedó.
 *  Con la ventana de 24 h abierta va el mensaje con botones; cerrada, la plantilla de aviso ("su ficha clínica") y al responder sigue el bot. */
function hubSeguirFicha(wa) {
  assertOwner_();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    TEST_CHAT = false;
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row), ctx = { c: c, row: f.row, sh: f.sh }, cat = catalogo_();
    if (!cat[FICHA_T]) return { ok: false, error: 'No está configurada la ficha clínica en la hoja Trámites.' };
    const id = datos_(c)[ID_TRAMITE] || {};
    if (String(id.nro_afiliado || '').replace(/\D/g, '').length < 12 || !String(id.nombre_apellido || '').trim()) return { ok: false, error: 'Antes hay que identificar al paciente (nombre y afiliado).' };
    if (!c.consentimiento) return { ok: false, error: 'El paciente todavía no aceptó el uso de sus datos.' };
    let fp = null;
    try { fp = fichaPendiente_(c, cat); } catch (e) {}
    if (!fp) return { ok: false, error: 'Según la hoja Fichas, la ficha de este paciente ya está completa.' };
    if (c.tramite !== FICHA_T && c.tramite !== 'primera_vez') prepararFicha_(c, cat, fp, FICHA_PARA.indexOf(c.tramite) >= 0 ? c.tramite : ''); // en un turno de primera vez la ficha ya está dentro del trámite
    c.estado = 'bot'; c.ia_turnos = 0;
    let r;
    if (Date.now() - (Number(c.ultimo_in_ts) || 0) < VENTANA_MS) {
      r = { ok: botButtons_(ctx, txt_('seguir_ficha'), BOTONES_SEGUIR_FICHA) }; marcarSeguirFicha_(c);
      if (!r.ok) r.error = 'WhatsApp rechazó el mensaje (mirá la hoja Errores).';
    } else {
      const idioma = { code: prop_('PLANTILLA_IDIOMA') || 'es_AR' };
      const boton = { type: 'button', sub_type: 'quick_reply', index: '0', parameters: [{ type: 'payload', payload: 'aviso_continuar' }] };
      r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'template', template: { name: prop_('PLANTILLA_PEDIDO') || 'aviso_continuar_pedido', language: idioma, components: [{ type: 'body', parameters: [{ type: 'text', text: 'su ficha clínica' }] }, boton] } });
      let dice = AVISO_PEDIDO_TXT.replace('{{1}}', 'su ficha clínica');
      if (!r.ok) { r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'template', template: { name: prop_('PLANTILLA_CONTINUAR') || 'aviso_consultorio', language: idioma, components: [boton] } }); dice = AVISO_CONTINUAR_TXT; }
      out_(ctx, 'template', dice, r, 'equipo');
      if (!r.ok) r.error = 'WhatsApp rechazó la plantilla: ' + r.error;
    }
    c.recordatorio_ts = Date.now();
    saveChat_(ctx);
    bump_();
    return { ok: !!r.ok, error: r.ok ? '' : r.error };
  } finally { lock.releaseLock(); }
}

/** "Enviar aviso de privacidad": el paciente escribió pero no aceptó (por ejemplo, lo pasó al equipo antes de aceptar) y el bot no puede tomarlo.
 *  Con la ventana de 24 h abierta, le manda la bienvenida con el botón para aceptar; cerrada, la plantilla para retomar (al contestarla, el bot le manda la bienvenida).
 *  El chat vuelve al bot: cuando acepta, el bot sigue con lo que ya había escrito. */
function hubEnviarPrivacidad(wa) {
  assertOwner_();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    TEST_CHAT = false;
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row), ctx = { c: c, row: f.row, sh: f.sh };
    if (String(c.consentimiento || '').trim()) return { ok: false, error: 'Este paciente ya aceptó el aviso de privacidad.' };
    if (c.baja === 'si') return { ok: false, error: 'Este paciente pidió la baja: no se le manda nada.' };
    c.estado = 'bot'; c.ia_turnos = 0;
    let r;
    if (Date.now() - (Number(c.ultimo_in_ts) || 0) < VENTANA_MS) {
      r = { ok: botButtons_(ctx, txt_('bienvenida'), botonesConsentimiento_()) };
      if (r.ok) { c.nota = 'consentimiento_pedido'; try { CacheService.getScriptCache().put('cons_' + c.wa_id, '1', 120); } catch (e) {} }
      else r.error = 'WhatsApp rechazó el mensaje (mirá la hoja Errores).';
    } else {
      const idioma = { code: prop_('PLANTILLA_IDIOMA') || 'es_AR' };
      const boton = { type: 'button', sub_type: 'quick_reply', index: '0', parameters: [{ type: 'payload', payload: 'aviso_continuar' }] };
      r = api_({ messaging_product: 'whatsapp', to: c.wa_id, type: 'template', template: { name: prop_('PLANTILLA_CONTINUAR') || 'aviso_consultorio', language: idioma, components: [boton] } });
      out_(ctx, 'template', AVISO_CONTINUAR_TXT, r, 'equipo');
      if (!r.ok) r.error = 'Pasaron más de 24 h y WhatsApp rechazó la plantilla: ' + r.error;
    }
    saveChat_(ctx);
    bump_();
    return { ok: !!r.ok, error: r.ok ? '' : r.error };
  } finally { lock.releaseLock(); }
}

function hubSetEstado(wa, estado) {
  assertOwner_();
  if (estado !== 'bot' && estado !== 'humano') return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const f = chatRow_(wa);
    if (!f) return { ok: false };
    const c = readChat_(f.sh, f.row);
    c.estado = estado;
    if (estado === 'bot') {
      c.ia_turnos = 0;
      // Con un pedido a medias, la charla sigue: la IA tiene que ver lo último que se habló (antes la charla arrancaba de cero y no entendía "Demencia diabetes" porque no veía la pregunta)
      if (!c.tramite || Date.now() - (Number(c.ultimo_in_ts) || 0) > VENTANA_MS) c.sesion_ts = Date.now();
    }
    writeChat_(f.sh, f.row, c);
    bump_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/** "Que responda el bot": devuelve el chat al bot y el bot contesta ya lo último que escribió el paciente
 *  (con "Devolver al bot" a secas, el bot recién contestaba el próximo mensaje). Solo con la ventana de 24 h abierta y si lo último es del paciente. */
function hubDevolverResponder(wa) {
  assertOwner_();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const f = chatRow_(wa);
    if (!f) return { ok: false, error: 'No encontré ese chat.' };
    const c = readChat_(f.sh, f.row), ctx = { c: c, row: f.row, sh: f.sh };
    if (Date.now() - (Number(c.ultimo_in_ts) || 0) > VENTANA_MS) return { ok: false, error: 'Pasaron más de 24 h desde el último mensaje del paciente: el bot ya no le puede escribir.' };
    // La charla del bot arranca en el último mensaje nuestro (así ve lo que le dijo el equipo) y sigue con lo que escribió el paciente después
    let ultOut = 0, ultIn = 0;
    const sh = sheet_('Mensajes'), last = sh.getLastRow();
    if (last >= 2) {
      const from = Math.max(2, last - MAX_FILAS_LECTURA + 1);
      sh.getRange(from, 1, last - from + 1, 3).getValues().forEach(function (r) { if (String(r[1]) !== String(wa)) return; if (r[2] === 'out') ultOut = Number(r[0]) || ultOut; else ultIn = Number(r[0]) || ultIn; });
    }
    if (!ultIn || ultIn < ultOut) return { ok: false, error: 'Lo último del chat no es del paciente: no hay nada para contestar. Usá "Devolver al bot".' };
    c.estado = 'bot'; c.ia_turnos = 0;
    if (!c.tramite || Date.now() - (Number(c.sesion_ts) || 0) > VENTANA_MS) c.sesion_ts = ultOut || (ultIn - 1);
    saveChat_(ctx);
  } finally { lock.releaseLock(); }
  if (!turnoHub_(wa)) return { ok: false, error: 'El bot le está contestando a este paciente justo ahora. Probá de nuevo en unos segundos.' };
  bump_();
  return { ok: true };
}

/* ===================== Etiquetas de los chats =====================
 * Una etiqueta por chat, elegida desde el Hub (lista desplegable). Se guarda en la hoja Chats, columna revisar_dra (la de antes: "si" se lee como "Revisar Dra.").
 * Por ahora: Pendiente Pablo (azul), Pendiente Natalia (amarillo), Listo (verde), Revisar Dra. (rojo). Para cambiar la lista: propiedad ETIQUETAS, separadas por coma (sin propiedad, quedan estas cuatro).
 */
const ETIQUETAS_DEF = ['Pendiente Pablo', 'Pendiente Natalia', 'Listo', 'Revisar Dra.', 'Presencial 2027', 'Turno sin cerrar'];
function etiquetas_() {
  const p = String(prop_('ETIQUETAS') || '').split(',').map(function (x) { return x.trim(); }).filter(String);
  return p.length ? p : ETIQUETAS_DEF;
}
/** Lo guardado en la hoja → la etiqueta ('' si no tiene o ya no está en la lista). */
function etiquetaChat_(v) {
  v = String(v || '').trim();
  if (!v) return '';
  if (v === 'si') return 'Revisar Dra.';
  const e = etiquetas_().filter(function (x) { return norm_(x) === norm_(v); })[0];
  return e || v; // una que se sacó de la lista se sigue mostrando hasta que la cambien
}
function hubEtiquetas() { assertOwner_(); return etiquetas_(); }
/** Pone (o quita, con '') la etiqueta del chat. */
function hubSetEtiqueta(wa, etiqueta) {
  assertOwner_();
  etiqueta = String(etiqueta || '').trim();
  if (etiqueta && etiquetas_().indexOf(etiqueta) < 0) return { ok: false, error: 'Etiqueta desconocida: ' + etiqueta };
  // Una sola celda, sin el candado general: antes esperaba hasta 10 s al bot y, con mucho movimiento, fallaba ("Lock timeout") y la etiqueta volvía atrás
  const f = chatRow_(wa);
  if (!f) return { ok: false, error: 'No encontré el chat.' };
  const col = COL_ETIQ + 1;
  if (f.sh.getMaxColumns() < col) f.sh.insertColumnsAfter(f.sh.getMaxColumns(), col - f.sh.getMaxColumns());
  if (!String(f.sh.getRange(1, col).getValue() || '')) f.sh.getRange(1, col).setValue('revisar_dra').setFontWeight('bold');
  f.sh.getRange(f.row, col).setValue(etiqueta);
  bump_();
  return { ok: true, etiqueta: etiqueta };
}
/** Lo de antes (un Hub viejo abierto): marcar o desmarcar "Revisar Dra.". */
function hubSetRevisarDra(wa, valor) { const r = hubSetEtiqueta(wa, valor ? 'Revisar Dra.' : ''); return { ok: r.ok, revisar_dra: !!valor }; }

function hubQuick() {
  assertOwner_();
  const sh = sheet_('Respuestas');
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 2).getValues().filter(function (r) { return r[0] && r[1]; })
    .map(function (r) { return { titulo: String(r[0]), texto: String(r[1]) }; });
}

function hubMedia(mediaId) {
  assertOwner_();
  const d = bajarMedia_(mediaId);
  if (!d.ok) return d;
  if (d.bytes.length > 5 * 1024 * 1024) { // muy pesado para mandarlo al navegador: se guarda en Drive y se abre desde ahí
    const ca = CacheService.getScriptCache();
    try { const u = ca.get('mediaurl_' + mediaId); if (u) return { ok: true, url: u, mime: d.mime, mb: Math.round(d.bytes.length / 1048576) }; } catch (e) {}
    try {
      const ext = (String(d.mime).split('/')[1] || 'bin').split(';')[0].replace('jpeg', 'jpg');
      const nombre = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd_HHmm') + '_hub_' + String(mediaId).slice(-8) + '.' + ext;
      let carpeta; try { carpeta = carpetaAdjuntos_(); } catch (e) { carpeta = DriveApp.getRootFolder(); }
      const f = carpeta.createFile(Utilities.newBlob(d.bytes, String(d.mime).split(';')[0], nombre));
      try { ca.put('mediaurl_' + mediaId, f.getUrl(), 21600); } catch (e) {}
      return { ok: true, url: f.getUrl(), mime: d.mime, mb: Math.round(d.bytes.length / 1048576) };
    } catch (e) { return { ok: false, error: 'El archivo pesa ' + Math.round(d.bytes.length / 1048576) + ' MB y no se pudo guardar en Drive para abrirlo.' }; }
  }
  return { ok: true, mime: d.mime, data: Utilities.base64Encode(d.bytes) };
}

function bajarMedia_(mediaId) {
  const h = { Authorization: 'Bearer ' + prop_('WA_TOKEN') };
  const meta = UrlFetchApp.fetch('https://graph.facebook.com/' + API_VERSION + '/' + encodeURIComponent(mediaId), { headers: h, muteHttpExceptions: true });
  if (meta.getResponseCode() >= 300) return { ok: false, error: 'No pude obtener el archivo (puede haber vencido).' };
  const j = JSON.parse(meta.getContentText());
  const f = UrlFetchApp.fetch(j.url, { headers: h, muteHttpExceptions: true });
  if (f.getResponseCode() >= 300) return { ok: false, error: 'No pude descargar el archivo.' };
  return { ok: true, mime: j.mime_type || 'application/octet-stream', bytes: f.getBlob().getBytes() };
}
