# CLAUDE.md: bot de WhatsApp del consultorio de la Dra. Adriana Angel

Leé esto entero antes de tocar código. Acá está lo que se aprendió a los golpes: por qué el código es como es, qué conviene hacer, y qué no hacer.

---

## 1. Qué es y para quién

- **Qué es:** un bot de WhatsApp para los pacientes PAMI del consultorio de la Dra. Adriana Angel (CABA, unos 1000 pacientes, la mayoría adultos mayores). Más un **Hub**: una web app donde el equipo ve los chats y contesta.
- **Stack:** Meta WhatsApp Cloud API, Google Apps Script (V8) y Google Sheets como base de datos. IA: Claude (Haiku y Sonnet) para la charla; Gemini para leer fotos y transcribir audios. Mails por Brevo.
- **Origen:** viene del bot de LubriMóvil (otro proyecto de Nico) y comparte la infraestructura: webhook, hub, topes de gasto, avisos por mail.

**El equipo**
- **Nico:** mantiene el código. Es el hijo de la Dra. y no es programador de formación. Interviene en los chats firmando como "Pablo (Nico)".
- **Pablo:** turnos y derivaciones.
- **Natalia:** recetas, órdenes, insumos y padrón de diabéticos.
- **La Dra.:** traslados e internaciones, y revisa lo que se marca "Revisar Dra.".

Los pacientes escriben como escriben: audios, fotos de cajas, "1/2 a la noche", "el de la presión", mensajes cortados en cinco partes. El bot tiene que tolerar todo eso.

---

## 2. Cómo trabajar con Nico

- **Idioma:** respondé siempre en español rioplatense. Lenguaje neutro o masculino.
- **Sin rayas largas:** nunca uses la raya larga (el carácter U+2014), ni en respuestas, ni en comentarios de código, ni en textos para pacientes. Usá comas, puntos o reescribí la frase.
- **Formato:** en respuestas largas o de análisis, abrí con **TLDR** y cerrá con una línea **"Recomendación:"**. En las cortas, nada de eso.
- **No expliques cómo publicar** (pegar archivos, nueva versión, disparadores): Nico lo aplica solo. Solo si lo pide.
- **Hoja Reglas:** cuando cambie una regla, pasale **la regla completa**, no solo la parte modificada.
- **Hoja Tramites:** si cambia más de una fila o se agregan filas, pasale **el archivo completo con los cambios marcados**, para reemplazar todo de una.
- **Cuando analices una idea suya:** discutí en serio (supuestos, objeciones, alternativas) y decí cuán sólida está en % ("80% sólido, ya no hace falta seguir").
- **Ante una duda de diseño de él, opiná primero:** no salgas a implementar o investigar si te preguntó qué pensás. Pasó: pidió opinión sobre una investigación y se arrancó la investigación.
- **Los textos para pacientes:** claros, cortos, de usted, sin tecnicismos y sin sonar a robot.

---

## 3. Seguridad y privacidad (no negociable)

- **Nunca al repo:** datos de pacientes (nombres, teléfonos, DNI, números de afiliado) ni filas de las hojas Chats, Mensajes, Pacientes, Fichas, Padron o las `S_*`. En ejemplos, tests y commits usá datos inventados.
- **Secretos solo en Propiedades del script:** `WA_TOKEN`, `ANTHROPIC_KEY`, `GEMINI_KEY`, `BREVO_KEY`, `VERIFY_TOKEN`, `CLAVE_*` (incluida `CLAVE_WEBHOOK`, la clave que trae la URL del webhook desde la 1.9.396). **Nunca en la hoja Config:** esa la ve cualquiera que abra la planilla. `propiedadesOrdenar` respeta esto (ver la sección 6).
- **Nunca escribas un token, una clave o un teléfono real** en código, tests o respuestas.
- **Acceso al hub (desde la 1.9.417):** entra solo quien está en `HUB_USERS` (Propiedades) o es `MAIL_CUENTA`. Antes `autorizado_()` dejaba pasar al "dueño" comparando el usuario activo con el efectivo, pero el hub corre como "usuario que accede" y ahí los dos son siempre el mismo: pasaba cualquier cuenta de Google con la URL. No volver a usar esa comparación.
- **Fórmulas (desde la 1.9.417):** todo texto que venga del paciente y se escriba en una hoja sin formato de texto pasa por `sinFormula_` (apóstrofo adelante si empieza con = + - @). Lo usan Chats, Mensajes, Errores, IA, Conformidad y Fichas. El formato de texto de la columna no alcanza: en Mensajes (columna F con formato de texto) un "=1+1" quedó igual como fórmula, se arregló en la 1.9.418. Pacientes y las `S_*` siguen solo con formato de texto: falta revisarlas.
- **El repo es público.** El 4 de diciembre se anonimizaron en las pruebas y en los comentarios unos 80 números de afiliado, teléfonos y DNI con forma de reales (se cambiaron los dígitos 2, 3, 6, 7, 8 y 9 entre sí, para que sigan valiendo las variantes con errores de tipeo). Siguen en el historial de git.

---

## 4. Archivos

Los archivos del repo se llaman igual que en Apps Script (`Code.gs`, `Hub.html`...): las pruebas los cargan con esos nombres.

| Archivo | Qué es |
|---|---|
| `Code.gs` | Todo el bot: webhook, cola, charla con la IA, trámites, recetas, ficha, mails, hub (funciones `hub*`), métricas de costo. Unas 8100 líneas. |
| `Hub.html` | El hub (HTML, CSS y JS en un solo archivo). Lo sirve `doGet`. |
| `Medicamentos.gs` | Catálogo propio de remedios que aprende de las fotos, con búsqueda tolerante a errores de tipeo. |
| `Metricas.gs` | Informes: autonomía del bot, gasto por rol de IA, mensajes de WhatsApp del día y proyección del mes. `metricasDias` arma la hoja Metricas_dias con varios días (los de `METRICAS_FECHAS`, separados por coma; vacío = los últimos 3) y la proyección del mes. |
| `AnalisisChats.gs` | Análisis de chats con IA (1.9.481, tramos desde la 1.9.489): `analisisChats` manda cada chat entero de los días de `ANALISIS_FECHAS` (vacío = ayer) a Sonnet (`MODELO_ANALISIS_CHAT`) y deja en la hoja Analisis_chats los errores del bot con hora y cita textual, y el resumen por día en Analisis_resumen. Corre en lotes de 4 minutos (`analisisChatsLote`, se relanza solo). Los chats de más de 60 mensajes van en tramos (con 90 a 120 mensajes la respuesta llegaba cortada o vacía y el chat salía "sin problemas"); una respuesta sin resumen o sin lista de hallazgos no vale y se reintenta una vez; si el resumen cuenta una falla y no hay hallazgos, el chat queda "revisar"; no se analizan las charlas donde el bot no escribió. A la IA no le van el nombre ni el teléfono del sistema (sí los que se dicen en la charla). Complementa a los contadores de `Metricas.gs`. |
| `Examen.gs` | Examen de la charla: unos 117 escenarios contra la IA real. Entradas: `examenHaikuCompleto`, `examenComoBot`, `examenFallasSonnet` (los de `EXAMEN_FALLAS` en la hoja Config, que llena sola la corrida completa con Haiku), `examenFallasConSonnet`, `examenFallasComoBot` y `examenLista` (corre lo que diga `EXAMEN_LISTA` en Config: ids, `BA*` o un grupo; con `EXAMEN_MODELO` = bot, haiku o sonnet, y `EXAMEN_VUELTAS`). Columna "en producción" y fila "LE LLEGAN AL PACIENTE" en el resumen. Desde la 1.9.389 en el repo, sin las corridas puntuales viejas (Opus, P1, T4/T5...). |
| `ExamenModelos.gs` | Exámenes de 10 vueltas para decidir qué partes pasan a Haiku (ver la sección 8). |
| `ExamenEvolucion.gs` | Examen de 5 vueltas, todo con Haiku, de los cambios de la 1.9.375 en adelante (recetas, sexo por el nombre y casos reales de la charla). Dice qué modelo atiende cada escenario hoy en producción. Se corre con `examenEvolucion`; después, `examenEvolucionSonnet` vuelve a correr con Sonnet solo lo que Haiku falló y el resumen suma la columna Sonnet (`examenEvolucionSonnet3`: fijo RP1, RP2 y CH2). No necesita `Examen.gs`. |
| `ExamenRevision.gs` | Examen de la revisión de remedios repetidos con Opus (`rcRevisarRepetidos_`, 1.9.411): 17 listas armadas a mano (marca y droga, mal escritos, fotos mal leídas, drogas parecidas que NO se juntan) con la IA real. Se corre con `examenRevision`; resultado en la hoja `Examen_revision`, con "juntó de más" (el error grave) separado de "no juntó" (tolerable). Opcionales: `EX_REPETICIONES`, `EX_FILTRO_REV`, `EX_REV_MODELO`. |
| `ExamenCharlas.gs` | Examen de CHARLAS ENTERAS (1.9.463): guiones de varios turnos que pasan por el bot completo (`procesar_`, `iaDiferida_`, `pasoIA_`, la receta y la ficha) con la IA real y sin WhatsApp, para ver si vuelven los errores reales de la 1.9.438 a la 1.9.462 y **quién los resuelve**: la IA sola o una red del código. 23 escenarios (E1 a E21, con E4b y E4c; E8 queda sin su segunda parte, ver el comentario del escenario). Las hojas de datos son copias en memoria; las de configuración (Tramites, Reglas, Conocimiento, Textos, Respuestas, Config) se leen de verdad; los envíos, mails, etiquetas y `logError_` se interceptan. `EX_SIN_ESCRIBIR` va prendida salvo en E19 (`algoMasOPromesa_` no avisa con esa marca). Entradas: `examenCharlas` (5 vueltas, el modelo del bot; `EXAMEN_LISTA` filtra por ids y `EXAMEN_VUELTAS` cambia las vueltas), `examenCharlasSonnet` (3 vueltas con Sonnet solo de lo que falló), `examenCharlasFrenar`, `examenCharlasResumen`. Hojas `Examen_charlas` (cada vuelta: mensajes, registros, mails, estado final, quién lo salvó) y `Examen_charlas_resumen` (una fila por escenario y abajo cuántas veces saltó cada red). Costo de una corrida completa: unos US$ 4 a 8 y 60 a 80 minutos de disparadores. Prueba del arnés con IA simulada: `tests/examen_charlas_run.js`. |
| `ExamenRecetas.gs`, `ExamenRecetasNuevo.gs` | Charlas enteras de recetas con la IA real, sin WhatsApp. |
| `Revisar.gs` | `revisarAntecedentes` (1.9.426): arma la hoja `Revisar_antecedentes` con los antecedentes familiares y las vacunas que el bot anotó solo con código (filas `bloque_lista` de Errores), con la pregunta y la respuesta entera sacadas de Mensajes, qué hay hoy en Fichas ("ya corregido" si el equipo lo cambió) y una marca de sospechosa. No escribe en Fichas. |
| `Importar.gs` | Importa una sola vez las fichas del formulario viejo a la hoja Fichas. Se puede volver a correr y conserva lo que el bot ya completó. |
| `Fuente.gs` | La fuente Nunito incrustada para el PDF de la ficha. No tocar. |
| `config/*.csv` | Copias de las hojas Tramites, Reglas, Conocimiento, Textos, Respuestas y Config (sin datos de pacientes; en Config, mails, teléfonos, el id del número y la URL del hub van tapados). La fuente de verdad es la planilla: cuando se cambia una hoja, se actualiza la copia en el mismo commit. |
| `tests/` | Pruebas en Node que corren fuera de Apps Script (ver la sección 12). |

**Nombres:** en el repo van con mayúscula y `.gs` (`ExamenRecetas.gs`, `Importar.gs`), porque las pruebas los cargan así. Si Nico sube un archivo a mano desde GitHub con otro nombre, se renombra.

**Git:** se trabaja directo en `main` (Nico, 4 de diciembre): cada cambio va con su commit y se sube a `main`, sin ramas ni pull requests.

**Publicar con clasp (desde el 4 de diciembre):** el repo es la fuente de la verdad y Nico publica desde su PC (`C:\Users\Nico\OneDrive\Documentos\bot`), no copiando y pegando. Claude no puede correr clasp: sube a `main` y Nico hace `git pull`, `clasp status`, `clasp push` y `clasp deploy -i <ID>` para cada implementación (sin `-i` se crea otra URL y Meta queda apuntando a la vieja).
- `.clasp.json` usa `rootDir "."`: sube los `.gs`, `.html` y `appsscript.json` de la raíz. `.claspignore` deja afuera `config`, `tests`, los `.md` y `node_modules`. **Un archivo `.gs` o `.html` nuevo en la raíz se sube solo**: lo que no tenga que ir a Apps Script va en otra carpeta.
- **`clasp push` cambia el código guardado y los disparadores lo usan al instante**, antes del deploy: mejor en un momento sin pacientes.
- **`appsscript.json` trae la configuración de la web app** (`executeAs`, `access`) y es la del webhook (anónima, ejecuta como el dueño). El hub necesita otra (lo usa el que entra, con su cuenta): si un `clasp deploy` le pisa eso, `autorizado_()` no ve a nadie y el hub muestra "Sesión anónima". Revisar el hub después de cada deploy; si pasa, actualizarlo desde el editor (Implementar, Administrar implementaciones).
- Sin rayas: los `.gs` se comparan en cmd, no en PowerShell (cambia los acentos al redirigir).

**Versiones**
- `BOT_VERSION` en `Code.gs` se sube **en cada cambio**: el tercer número (1.9.344 pasa a 1.9.345).
- El hub tiene **su propio número**, escrito a mano en el título de `Hub.html` (`hub 1.9.40`). Se sube solo si cambia `Hub.html`.

---

## 5. Arquitectura y por qué es así

### Flujo de un mensaje
1. **`doPost` recibe el webhook de Meta.**
   - **Duplicados:** Meta reintenta el webhook, así que se filtra con la caché (`m<id>` = ya atendido, `q<id>` = en proceso).
   - **Fotos, PDF y audios se leen con Gemini ANTES de tomar el candado:** tardan entre 15 y 60 s y no pueden frenar a los demás pacientes. El resultado queda en la caché.
2. **El candado (`LockService`) se toma con un tiempo corto.** Si está ocupado, el mensaje va a una cola (`encolar_`). El disparador `colaWebhook` la procesa cada minuto. Nunca se pierde un mensaje: si no se pudo encolar, sale un mail de alerta.
3. **La espera (`ESPERA_SEG`, `ESPERA_RECETA_SEG`, `ESPERA_LARGA_SEG`).** Los pacientes mandan varios mensajes seguidos, así que el bot espera unos segundos antes de contestar y procesa todo junto (`iaDiferida_`). En recetas espera más, porque mandan un remedio por mensaje.
4. **`pasoIA_` es un turno de charla:** arma el contexto, llama a la IA con herramientas (tool use), guarda datos, cambia de trámite, cierra o deriva.
5. **Al cerrar un trámite** se manda la solicitud por mail (Brevo) a quien corresponda, y queda en el hub.

### Estados de un chat
- **`estado`:** `bot` = atiende el bot. `humano` = lo tiene el equipo y el bot no contesta; vuelve al bot solo a las 48 h sin actividad.
- **Otros campos que mandan:** `tramite` (el trámite en curso) y `nota` (por ejemplo `cerrado:<tramite>`, `charla_nueva`, `consentimiento_pedido`).

### Lo que llega después de cerrar, y las promesas de la IA (desde la 1.9.446)
- **"Mandó algo más" para cualquier trámite** (`algoMasOPromesa_`): hasta 24 h después de cerrar un pedido (salvo receta, que tiene `rcDespuesDeEnviada_`), una foto o un texto con contenido (no cortesía, 6 palabras o más), sin otro trámite empezado y sin pregunta del bot, le llega por mail a la misma persona del pedido. No se abre otro trámite. Caso real (7/12): mandó la foto de sus controles de presión con un comentario importante, la IA le dijo "Le paso la foto a Pablo" y no le llegó a nadie hasta 20 h después.
- **Red para las promesas:** si la IA escribe "le paso / le hago llegar / se lo paso" sin preguntar nada y no se cerró nada, el aviso sale igual (a Natalia si la nombra, si no a Pablo). Hasta 4 avisos cada 6 h por chat; registro `algo_mas` en Errores (no cuenta como error).
- **El recordatorio de "datos pendientes" sale solo si el último mensaje del bot preguntaba algo** (`ultimoBotPregunta_`, que lee el mensaje entero en Mensajes porque `ultimo_texto` viene cortado en 90 letras).
- **El recordatorio de la ficha a los 30 minutos (`pausaChat_`, desde la 1.9.482)** ya no manda `pausa_ficha` (la respuesta a una queja, "Entiendo que sean muchas preguntas… Ya tomé los datos"): manda `pausa_ficha_recordatorio` si hay algún dato de la ficha, o `pausa_ficha_recordatorio_vacia` si no. Caso real (11/12 10:26): salió sin queja y sin datos.

### Ventana de 24 h de WhatsApp
- **Pasadas 24 h del último mensaje del paciente, solo se pueden mandar plantillas aprobadas.**
- **Desde el hub hay dos caminos:**
  - **Aviso con «Sí, continuar»** (`enviarConAvisoEquipo_`): el mensaje del equipo queda en cola (`datos._cola`) y sale cuando el paciente responde. Son dos mensajes cobrados.
  - **"Ya está hecho"** (`hubSendListo`, plantilla `gestion_lista`): un solo mensaje que no espera respuesta. Se agregó en la 1.9.344, y la plantilla hay que crearla y aprobarla en Meta.
- **Recetas y órdenes emitidas** (desde la 1.9.347): plantillas fijas `receta_emitida` ({{1}} = quién firma; desde la 1.9.370 dice "sus recetas" sin decir cuáles, porque a veces son 10 remedios) y `orden_emitida` ({{1}} = quién firma, {{2}} = de qué es). Salen **igual con la ventana abierta o cerrada**, en un solo mensaje, desde "Ya está hecho" o desde un mensaje programado con tipo receta u orden (columna `tipo` de Programados). Natalia ve en la vista previa exactamente lo que le llega al paciente. Si se cambia el texto aprobado en Meta, poner el nuevo en `PLANTILLA_RECETA_TXT` o `PLANTILLA_ORDEN_TXT`. **Recetas por 3 meses** (desde la 1.9.415): la opción "Recetas por 3 meses (mes a mes)" del hub usa la plantilla `receta_emitida_3meses` ({{1}} = quién firma; texto en `AVISO_RECETA3_TXT`, o `PLANTILLA_RECETA3_TXT` si cambia en Meta).

### Iniciar gestión desde el hub (`hubInstruccion*`)
- **Si ya se atendió con la Dra., lo que escribe el equipo se anota (desde la 1.9.475, `instrDatos_`):** "ya se atendió con la Dra.", "es paciente de la Dra." o "todavía no se atendió" en el contexto pasan a `atendido_dra` (y, en la receta, a `primera_consulta`), y mandan sobre lo anotado antes. Registro `instruccion_dato`. **Los remedios que escribe el equipo en una receta (desde la 1.9.476)** quedan en `_receta_pedida` (`recetaPedidaGuardar_`), y la receta arranca con "Anoté: …" en vez de pedir las fotos. Antes iba solo al prompt y la receta lo volvía a preguntar, porque mira el dato guardado. Si aparecen otros datos que el equipo escribe y el bot pregunta igual, se suman acá.

### Turnos (primera vez y control)
- **Pablo asigna el turno sin escribirle al paciente.** El mail trae arriba la tarjeta "Para dar el turno" (`turnoDatos_`) con lo que carga en su sistema: nombre, DNI, nacimiento, sexo, estado civil, escolaridad, teléfono, domicilio, correo, referente (con su correo, desde la 1.9.408), afiliado, modalidad y disponibilidad. Lo que no está en la charla sale de la ficha (la del bot o la hoja Fichas). Lo que falta va en rojo. El asunto dice la modalidad.
- **Aviso de la ficha en primera vez:** lo manda el código (`ficha_intro_turno`, o `ficha_intro_turno_parcial` si ya había ficha en la hoja), apenas se sabe que es primera vez y una vez por charla: que es un requisito, por única vez y los 4 temas. Lo que la IA escriba de la ficha en ese mensaje se saca. Antes de saber si es primera vez, el camino del turno no habla de la ficha (regla CAMINO A LA SOLUCIÓN).
- **Demoras:** presencial, hoy más de un mes; virtual, 1 a 2 semanas (Conocimiento). Se avisan apenas elige la modalidad, en el mismo mensaje que pide la disponibilidad. Si la IA no lo dijo, el código suma `demora_presencial` o `demora_virtual` (una vez por trámite, `_demora_avisada`).
- **Disponibilidad con precisión:** días y horario, para dar el turno lo antes posible. Si contesta "cuando sea", se anota así y no se insiste (Nico, 2 de diciembre).
- **Sin DNI (fuera de cápita):** el mail dice "111111 (Sin DNI - extra cápita)", que es lo que Pablo carga; no se le pide. **La fecha de nacimiento sí:** es obligatoria solo en `primera_vez` y `control` (fila en Tramites que marca el campo de identificación), así que el bot la pide al final únicamente si el padrón no la trajo.
- **Turnos presenciales en pausa (`TURNOS_PRESENCIALES` = no en Config, desde la 1.9.373):** diciembre 2026, la agenda 2027 de la Dra. se está armando. En la modalidad se ofrece virtual en diciembre o escribir la última semana de diciembre (`turnos_pausa_modalidad`). Si elige presencial, se guarda lo que dio (en primera vez, la ficha), no sale mail a Pablo, el chat queda con la etiqueta "Presencial 2027" y un solo mensaje (`turno_presencial_espera`). Textos editables en la hoja Textos. Se vuelve atrás con `TURNOS_PRESENCIALES` = si.
- **La modalidad repetida sin respuesta (desde la 1.9.444, `modalidadVez_`, `datos._modQ`):** la primera vez va completa; la segunda, corta y solo con las opciones (`modalidadCorta_`; si el paciente preguntó algo, la respuesta de la IA va adelante); la tercera no se insiste: el chat pasa a Pablo como "turno sin cerrar" (`turnoSinCerrar_`: etiqueta "Turno sin cerrar", solicitud derivada y un solo mensaje, `turno_sin_cerrar`, en lugar de la pregunta). La credencial repetida también cuenta. Por charla.
- **El último dato contestado cierra aunque la IA no marque listo (desde la 1.9.454):** si la IA anotó un dato del trámite, ya no falta ninguno y su mensaje no pregunta nada, se cierra (registro `listo_sin_marcar`) y se saca el "ya casi terminamos". Caso real (10/12): control, dio la disponibilidad, el bot dijo "con esto Pablo le asigna el turno virtual. Ya casi terminamos." y el chat quedó ahí, sin mail a Pablo. No aplica a receta (tiene su propio camino).
- **El turno que pasa a control no pierde la ficha (desde la 1.9.478):** con el turno en control, un dato que está en la ficha y en primera vez (peso, estado civil, estudios, dirección) se anotaba en ningún lado (`mergeDatos_` lo descartaba por ambiguo); ahora va a la ficha, y `fichaSync_` la guarda en la hoja Fichas aunque el trámite sea control. `pasarAControl_` pasa a la ficha lo que ya había contestado, en vez de borrarlo. Sin trámite en curso sigue descartado. "Por zoom" cuenta como que habló de la modalidad (antes `modalidad_inventada` borraba "Virtual"), y "08/15/1947" se lee 15/08/1947. Caso real (14/12): la sobrina completó la ficha del tío y no quedó anotado ningún dato.
- **Pedir un dato sin signo de pregunta cuenta como pregunta (desde la 1.9.479, `PIDE_DATO_RE`):** "Si puede indíqueme en qué horario…", "Dígame qué días…". Los cierres automáticos (`listo_sin_marcar`, `listo_dicho`) no cierran si el mensaje pide algo así. Caso real (14/12): el control se cerró mientras el bot pedía el horario, y cada respuesta mandó otro mail de actualización: 4 mails a Pablo.
- **La red de `pide_dato_cargado` deja una sola pregunta (desde la 1.9.480, `sinEmpalme_`):** la respuesta que queda (rehecha o recortada) se corta después de la primera pregunta, y "vamos de a poco" o "por partes" se sacan si ya se dijeron en la charla. Registro `empalme_quitado`. Caso real (14/12 12:37): juntaba dos preguntas y repetía "vamos de a poco" a mitad del trámite.
- **"No tengo problemas con la disponibilidad" se anota (desde la 1.9.484, `disponibilidadDeTexto_`):** si el bot pidió días u horario y la respuesta dice que puede cuando sea ("cualquier día", "no tengo problema", "el más rápido", "lo antes posible") o nombra días u horas (también los que no puede), y la IA no la anotó, la anota el código tal cual (registro `disponibilidad_codigo`), y la red de "ya anotado" frena "¿Me indica algunos días de la semana…?". Una pregunta del paciente no se anota. Caso real (15/12): el bot insistió aunque la guía de Tramites dice no insistir.
- **Nombre y apellido van juntos** en un solo campo: Pablo los separa a mano (partirlos automáticamente falla con nombres compuestos).
- **Un turno con otra entidad no es un turno con la Dra. (desde la 1.9.482, `turnoDeOtro_`):** "el martes 15 tengo turno en la agencia de PAMI", "con el traumatólogo", "para la ecografía" no borran el pedido de turno (`avisoTurnoEnCurso_`) ni arrancan la ficha como aviso (`avisoTurno_`, `turnoDicho_`): la IA lo toma como un día que no puede. Si nombra a la Dra. o no dice con quién, sigue como antes. Registro `turno_de_otro`. Caso real: el control se dejó de gestionar.
- **Los síntomas que cuenta al pedir el turno van al mail (desde la 1.9.482, `sintomasTurno_`):** las frases con un síntoma (`SINTOMA_RE`) de lo que escribió fuera de las preguntas de salud de la ficha quedan en `datos[tramite]._sintomas` y el mail a Pablo dice "contó: …". Registro `sintomas_turno`.
- **Estado civil (desde la 1.9.482, `estadoCivilDeTexto_`):** si el bot preguntó el estado civil y la respuesta nombra uno solo, claro ("Divorciado", "Está separado", "en pareja"), lo anota el código con la palabra que usó (registro `estado_civil_codigo`) y la red de "ya anotado" frena la repregunta, también "¿Su tía está casada, soltera…?" sin decir "estado civil". La guía de Tramites suma divorciado/a. Caso real (14/12): "Divorciado" se volvió a preguntar.

### La ficha es obligatoria para cualquier pedido (desde la 1.9.488)
- **Con un pedido esperando la ficha (`datos._espera`, no turnos), no sale nada hasta terminarla** (Nico, 15/12; quizás después una ficha más corta para derivaciones). Si el paciente pide dejarla para después y que le manden lo pedido ("completo la ficha en otro momento y envíenme las órdenes", `fichaPostergaPide_`), el código contesta sin IA con `ficha_requisito` (Textos: es requisito, {QUIEN} recibe la solicitud cuando la terminemos, lo contestado queda guardado). Registro `ficha_postergada`. Y si la IA promete mandarlo ("Le envío las órdenes a Natalia", `FICHA_PROMETE_RE`) sin preguntar nada, la respuesta se cambia por el mismo texto (registro `ficha_promesa_quitada`). Caso real (15/12): la IA prometió mandar las órdenes y no salió nada.

### Análisis de chats del 15/12 (1.9.490 a 1.9.498)
- **Opciones repetidas en los botones (1.9.490, `sinOpcionesBotones_` en `botButtons_`):** "¿Cuál es su sexo? [Femenino Masculino Otro]" con los botones abajo: el tramo final del texto (corchetes, paréntesis o lista) hecho solo de títulos de botones se saca.
- **Disculpas sin motivo (1.9.490, `sinDisculpaVacia_`):** "Disculpe la demora" se saca si el paciente escribió hace menos de 5 minutos; "Lo siento, con gusto lo anoto" queda "Con gusto lo anoto". Registro `disculpa_quitada` con detalle `vacia`.
- **"¿Antes no hay?" con presencial en pausa (1.9.491, `presencialPreguntaAntes_`):** una pregunta no cierra el turno con "Perfecto. Escríbanos la última semana…": se contesta con `turnos_pausa_antes` (una vez por charla, `d._antesQ`) y queda abierto. Registro `presencial_pregunta`.
- **El tope de IA a mitad de un pedido (1.9.492):** el "Pablo le responde de lunes a viernes…" a mitad de la ficha (después de "Ocasional") es `ia_falla`, que solo sale al llegar a un tope de IA (60 turnos por charla, gasto del día) o si la IA no responde; no fue la respuesta corta. Con la ficha en curso el tope de turnos suma `IA_MAX_TURNOS_FICHA_EXTRA` (40), y con un pedido en curso el mensaje es `ia_tope_tramite` (lo contestado quedó guardado y el equipo sigue).
- **"Me quedo sin medicación" (1.9.493, `sinMedicacion_`, `SIN_MED_RE`):** mail a Natalia en el momento con la frase tal cual (una vez cada 6 h por chat), aunque la foto no se lea. Con el chat en `humano` el paciente recibe `sin_medicacion` (1 mensaje); con el bot sin pedido sigue la charla; con una receta en curso no avisa. `sinRespuesta_` avisa a los 30 minutos (`SIN_RESPUESTA_URG_MIN`) si el último mensaje es ese. Causa probable del caso real: el chat estaba en `humano`, donde el bot no contesta y el aviso salía a las 3 h. Registro `sin_medicacion`.
- **"¿Me cuenta un poco más de lo que necesita?" (1.9.494, `siguePregunta_`):** era el relleno de la red de `pide_dato_cargado` cuando cortaba la pregunta de la IA. Ahora pregunta lo próximo que falta del pedido (`SIGUE_PREG`), o "¿Seguimos?"; la pregunta vieja queda solo si el motivo no está anotado. `motivoDeTexto_` también anota la respuesta a esa pregunta. "La ecografía la pidió el médico de cabecera" ya lo anota `indicadoPorDeTexto_`.
- **Contacto o ubicación compartidos no son un pedido (1.9.495, `compartidoSinPedido_`):** si lo único que mandó es eso, no se abre ni se encola un trámite y se sacan las frases que lo nombran. Las ubicaciones llegan marcadas `[compartió una ubicación]` y los textos reenviados `[reenviado]`; con eso, o con un mensaje para otra persona ("No mi amor, …", `MSG_AJENO_RE`), `ctxCharla_` le avisa a la IA que no es para ella. Registro `compartido_no_pedido`.
- **Marcas cortas con puntos (1.9.496, `rcSigla_`, `rcFaltaTxt_`):** "D.b.I. 2 por dia" no se reconocía como la línea del DBI (solo contaban palabras de 4 letras o más). Y la lista final dice "(falta cuántas toma por día)" en un remedio sin cantidad, en vez de salir como completo.
- **"Solo la derivación, gracias" a mitad de la ficha (1.9.497, `FICHA_SOLO_PEDIDO_RE`):** cuenta como pedir el pedido sin la ficha, igual que "la ficha luego": sale `ficha_requisito` a la primera. Mandar el pedido con la ficha a medias queda a decidir con Nico.
- **La especialidad de la Dra. sin que pregunten (1.9.498, `especialidadSinPedir_`):** el dato (médica de cabecera por PAMI, cardiología particular) es del equipo (Conocimiento y la regla MÉDICA DE CABECERA), pero la IA lo dijo porque un contacto compartido decía "Cardiología". Si el paciente no habló de cardiología, de la cardióloga, de un especialista ni de una consulta particular, esas frases se sacan. Registro `especialidad_quitada`.

### Turno y receta pedidos juntos, y la receta escrita completa (1.9.499, caso real del 16/12)
- **El turno pedido aparte no se pierde (`turnoSinCola_`):** "necesito una receta" y "necesito un turno con la dra" seguidos: la IA tomó la receta y el turno no quedó en ningún lado. Si lo que escribió desde el último mensaje del bot pide un turno (no con otra entidad ni para cancelarlo) y no hay ningún turno en curso, en la cola, esperando la ficha ni en lo que devolvió la IA, se suma a los pedidos: control si ya se sabe que se atendió, si no primera vez. Registro `turno_encolado_codigo`.
- **"Rosustatin (rosuvastatina)" no pregunta "¿Es Rosuvastatina?"** (`rcLimpio_`): si lo escrito ya trae la droga sugerida, no hay nada que confirmar (y la respuesta borraba la marca).
- **Escrito con la presentación completa, no se piden las fotos** (`rcPresDicha_` al juntar lo escrito, `it.presDicha` en `rcFaltaFoto_`): mg, forma y unidades por caja en lo que escribió de entrada. Si se completan después, contestando el bloque, la foto se pide como siempre (una vez y sin exigir; el escenario N2 de `ExamenRecetasNuevo.gs` ya no trae las unidades por caja de entrada).

### La receta mandada que vuelve (1.9.501, caso real del 16/12)
- **Cada lista lleva un id (`st.id`, lo pone `rcGuardar_`) y `rcEnviar_` lo deja en `_receta_ant.id`.** Si después `rcEstado_` encuentra la misma lista en el chat, es una copia vieja: la escribió una ejecución que había leído el chat antes del envío (`saveChat_` mezcla y conserva lo que esa ejecución cambió). `rcRevivida_` la descarta y, si el trámite volvió a receta, sigue con el próximo pedido de la cola (o queda `cerrado:receta`). Registro `receta_revivida` (cuenta como error: no tendría que pasar). Caso real: mandó la receta, el bot siguió con el control ("¿Para qué es el control?") y "de rutina, el anual" se leyó como corrección: "No entendí qué cambiar", la lista otra vez y un segundo "Sí, enviar". La ejecución que pisó el chat no se identificó; si aparecen `receta_revivida`, mirar el rastro de ese minuto.
- **`ExamenCharlas.gs`:** un paso puede traer `antes: function (wa) {…}` (para simular otra ejecución entre dos mensajes) y el estado inicial, `pendientes`.

### La primera receta por el chat sin ningún remedio (1.9.502, caso real del 16/12)
- **"Es repetir las que ya me emitió la Dra., ¿hace falta mandar fotos?"** con la lista vacía y sin receta anterior por el chat (`rcPrimeraVez_`, `RC_REPETIR_RE`): el código contesta `receta_primera_lista` (Textos: la primera vez hace falta el nombre con los mg o la foto de cada caja, el equipo atiende a muchos pacientes y no busca las recetas anteriores de cada uno, la próxima vez alcanza con "las mismas"), una vez por receta (`st.primQ`). Registro `receta_primera_lista`. "Ok gracias" después de ese aviso se reacciona con 👍. Antes la IA dijo "no hace falta, Natalia le escribe cuando estén" y no salió ninguna solicitud.
- **Red:** en ese estado la IA tiene la línea "la solicitud todavía no existe" en el contexto, y si igual dice "no hace falta" o que Natalia le escribe o le prepara las recetas, la respuesta se cambia por el pedido de la lista (registro `receta_promesa_quitada`, cuenta como error).

### Consultas que decide la Dra. (1.9.509, caso real del 16/12)
- **Regla CONSULTAS PARA LA DRA. (hoja Reglas, Nico 16/12):** se derivan directo a la Dra. (`derivar_a` = Adriana), sin receta ni ficha: un remedio que ella dio o cambió en una consulta y no sabe el nombre o cómo tomarlo, pedir que la Dra. le recete o indique algo para un síntoma sin nombrar el remedio (o si puede tomar algo), y la cobertura o el descuento de PAMI de un remedio que indicó ella. DERIVAR y MÉDICA DE CABECERA la nombran (antes decían "no derivar por recetas" y "los síntomas se ven en un turno"), y la fila "Función del médico de cabecera" de Conocimiento dice que la Dra. decide si se resuelve por el chat o con turno.
- **Código:** si la IA deriva a la Dra. en el mismo turno en que abrió la receta (`trIni` != receta), la receta no queda abierta ni sale como solicitud derivada, y no salen el aviso de la ficha ni la demora (`avisoFicha` con `!r.derivar`). Registro `consulta_dra`. Caso real: "el antihistamínico que le dio la Dra. y no recordamos el nombre" y "algo para el dolor lumbar, lo que ella considere" abrió la receta con la ficha.
- **Lo de la consulta y la orden impresa (Nico 16/12, solo hojas):** la regla suma el caso (4), una receta, orden o derivación que la Dra. dijo en la consulta que hacía y no aparece en Mi PAMI, va a ella. La regla ORDEN IMPRESA manda a Natalia el pedido de la orden en papel o PDF de algo ya hecho (lo bajan, lo firma la Dra. y va por el chat), sin ficha. Fila "Órdenes y recetas de la consulta" en Conocimiento: lo que se habló en la consulta ya está en Mi PAMI y no hay que volver a pedirlo.
- **Etiqueta y la segunda vez (1.9.510, Nico 16/12):** toda derivación a la Dra. pone la etiqueta "Revisar Dra." (si el chat no tenía otra). Y si la IA quiere pasarle algo a la Dra. por segunda vez en la charla con una pregunta (el paciente insiste), no vale la excepción de la 1.9.477: se deriva entero con `consulta_dra` (Textos), sin pregunta (`datos._draPide` = sesión).

### Reclamo de un pedido ya hecho (1.9.511, Nico 16/12)
- **Cómo lo contesta el equipo, y ahora la IA (`contexto_`, la línea de pedidos ya hechos, con cuántas horas hace de cada uno):** si lo pidió hace menos de 48 horas, un solo mensaje cálido (no es ninguna molestia, la solicitud ya está, hoy se demora hasta 48 horas) y sin derivar. Si además cuenta que sufre, que empeoró o que es urgente, o ya reclamó en la charla, lo mismo más "se lo paso a la Dra. para ver si puede gestionarlo antes", derivado a la Dra. (etiqueta "Revisar Dra."). Pasadas 48 horas, se deriva a quien lo recibió, como antes. Si dice que ya fue a la guardia o no puede ir, no se repite el 138. Caso real: reclamó la derivación a dermatología en 7 mensajes ("estoy toda brotada", "me da vergüenza molestar").

### Paciente confundida o molesta con el bot (desde la 1.9.456)
- **Dos niveles.** La queja suave ("qué complicado", "ufa", `FRUSTRA_RE`) sigue ofreciendo "Sí, con una persona / No, sigamos" (`frustracionOfrecer_`, una vez por día). La confusión clara (`CONFUSA_RE`, `confusa_`) deriva sin preguntar: "¿estoy hablando con una máquina?", "no termino de entender", "me está entendiendo mal", "ya le dije", "¿cuántas veces...?". "No entiendo" solo no cuenta (en la ficha suele ser "no entiendo la pregunta"), y en un audio de más de 300 letras hacen falta dos señales, salvo la de la máquina.
- **Qué hace:** con un pedido en curso, un solo mensaje ("Disculpe las vueltas. Le paso todo a ...", textos `frustrada_deriva`, `receta_frustrada`; si preguntó por la máquina, antes `soy_asistente`, la verdad), etiqueta "Revisar: paciente confundida", chat a `humano`, registro `frustracion_derivada`. En la receta con la lista empezada (`rcFrustrada_`) la solicitud va igual a Natalia con lo que hay, marcada "Paciente confundida", sin seguir con otro pedido de la cola.
- **La receta trabada también deriva sola** (`rcTrabada_`): la lista ya salió 3 veces (`st.resN`) y es el segundo cambio que no se puede hacer (`st.noPudoN`).
- **"Ya le dije" solo relee primero (desde la 1.9.473, `confusaPedido_`):** sin otra señal de confusión, la primera vez en el pedido no deriva: se relee la charla (`recuperarDicho_`) y la respuesta arranca con un preámbulo que dice lo que pasó, en el MISMO mensaje que la pregunta siguiente (`ctx._previo`): `ya_dijo_releido_valor` ("Tiene razón, releí la charla: me había dicho …"), `ya_dijo_releido` (si el dato es sí o no) o `ya_dijo_no_encontrado` ("Releí la charla y no lo encuentro, disculpe." con la misma pregunta). El "Tiene razón, disculpe" que escriba la IA se saca. Antes eran dos mensajes. La segunda vez en el mismo pedido (`datos._yaDije` = sesión y trámite), o con otra señal ("¿cuántas veces...?", la máquina), deriva como antes. Registro `ya_dije_relee`.
- **"Basta", "ufa" y "uff" cuentan solo como palabras enteras (desde la 1.9.476):** "estoy con bastantes dolores" contaba como queja y el bot ofreció pasarla a una persona (caso real, 14/12).
- **Derivar con una pregunta no deriva (desde la 1.9.477):** si la IA marca `derivar` y su mensaje pregunta algo, quiere seguir la charla: el chat no pasa a `humano`, el aviso le llega igual al equipo por mail y el bot sigue (registro `derivar_con_pregunta`; Soporte no entra). La descripción de `derivar` dice que "espero hablar con la doctora" (en la consulta) no es derivar. Caso real (14/12): derivó con "Le aviso a la Dra. ... Mientras tanto, ¿toma alguna otra medicación?" y la paciente contestó tres veces sin respuesta.
- **Sin pedido en curso** no se deriva: si preguntó por la máquina, la IA contesta la verdad en una frase. `FRUSTRACION` = no apaga las dos redes.
- Caso real (10/12): la lista de recetas le llegó 6 veces, preguntó si hablaba con una máquina porque no terminaba de entender, y el bot siguió con la lista.

### Quién lo indicó, por código (desde la 1.9.469)
- **`indicadoPorDeTexto_`:** en un trámite con `indicado_por` vacío, si lo que escribió después del último mensaje del bot dice "me la indicó mi médico de cabecera", "me lo mandó el traumatólogo" o "por indicación de la Dra. Angel", lo anota el código: `La Dra. Angel` (solo por el nombre) u `Otro médico (cuál)`. "La doctora" sola es dudosa y no se anota; una frase con mg, pastillas o "por día" es de la receta y no cuenta. Registro `indicado_codigo` (no cuenta como error). Caso real (examen de charlas, E15): "¿Quién le indicó la cama?" con botones 3 veces seguidas y la cama sin cerrar.
- **La red de "ya anotado" (`pregunta_anotado`) ya miraba las preguntas con botones** (`pregunta_campo`), pero solo frenaba si el dato estaba anotado antes del turno o por la IA. Ahora también si lo anotó el código en el mismo turno (`c._anotoCodigo`, que usan esta función y `pesoAlturaDeTexto_`).

### El motivo de la derivación y los datos de relleno (desde la 1.9.485)
- **`motivoDeTexto_`:** si el bot preguntó "¿para qué…?" en una derivación (`motivo`) u otra orden (`para_que`), la respuesta tiene 5 palabras o más y no es una pregunta, y la IA no la anotó, la anota el código tal cual (registro `motivo_codigo`); la red de "ya anotado" frena "¿Para qué necesita la derivación a…?" con el motivo cargado.
- **`VALOR_RELLENO_RE`:** "pendiente", "a definir", "a confirmar", "N/A" y parecidos no se guardan en `mergeDatos_` (ni pisan lo que había). "No sabe" sí vale.
- Caso real (15/12): la especialidad quedó "pendiente", salió "¿Para qué necesita la derivación a pendiente?" y el motivo ya contado (hongos, aquagym) se preguntó dos veces más.

### Estudios con la orden ya recibida (desde la 1.9.438)
- **Con la foto o el PDF de la orden del médico no se pregunta qué estudio necesita** (`estudiosConOrden_`): el tipo queda como "Otro estudio" y el detalle dice que es lo de la orden (`ESTUDIO_SEGUN_ORDEN`); Natalia la ve en el chat. Se anota apenas llega la foto clasificada como orden médica (antes de que conteste la IA) y también cuando la IA anota `foto_indicacion` = Si. Si el paciente ya dijo qué estudio es, no se pisa. Antes salía "Recibimos la orden" y, en el mismo turno, "¿Qué estudio necesita?".

### La credencial y el número de afiliado
- **Credencial repetida (desde la 1.9.442, `credencialRepetida_`):** con el número ya verificado, otra foto de la credencial no se vuelve a leer ni a verificar (si estaba en duda y la foto trae el mismo número que ya confirmó, tampoco). Si lo pendiente es la modalidad del turno y ya se le preguntó, el código repite la pregunta corta (`modalidadCorta_`, textos `turnos_pausa_modalidad_corta` y `modalidad_corta`) en un solo mensaje, sin IA. Si es otra cosa, contesta la IA avisada (`c._credRep`).
- **Después de leer el número de la foto se espera la confirmación (desde la 1.9.443, `AFILIADO_ESPERA`):** el aviso (`afiliado_foto_ok`, ahora "respóndame "sí" y seguimos") y el número salen solos; la pregunta siguiente la hace la IA cuando el paciente confirma (marca `afilesp_` en la caché). Antes salía enseguida "¿En qué le puedo ayudar?" y se repetía cuando contestaba "Es correcto". `AFILIADO_ESPERA` = no vuelve a seguir sin esperar (marca `afilfoto_`).

- **Dos fotos de la credencial sin número leído (desde la 1.9.480, `datos._credNo`, por charla):** la segunda vez no se pide otra foto: `afiliado_foto_no2` pide que lo escriba o dé el DNI (`afiliadoPorDni_` lo busca en el padrón). Registro `credencial_sin_numero`.
- **Titular y pareja comparten los 12 números (desde la 1.9.459):** el parentesco escrito (00, 01) se respeta aunque el padrón no lo tenga; solo sin parentesco escrito y con una sola persona se toma el del padrón. Si el parentesco es otro Y el nombre también, es otra persona del mismo beneficio: queda fuera del padrón, con una nota para el equipo (registro `par_otra_persona`); con el nombre parecido sigue valiendo el del padrón (se equivocó de parentesco). Y la ficha de otro parentesco no es un conflicto (`fichaVincular_`). Si la ficha no tiene el parentesco anotado, se busca en el padrón por el nombre (1.9.460). **Con conflicto, `fichaSync_` no escribe nada en la ficha:** por eso, en el mismo teléfono, la ficha de la pareja no se guardaba aunque el bot siguiera preguntando. Desde la 1.9.460 un chat que quedó en conflicto y ya no lo tiene se destraba solo en el próximo mensaje (registro `ficha_conflicto_resuelto`) y guarda lo que ya contestó. Caso real (11/12): el padrón tenía solo a la esposa (01), el marido escribió su número con 00, el bot lo tomó por ella y lo derivó a Soporte porque "el número tiene ficha a nombre de otra persona".
- **El parentesco escrito se guarda aparte (desde la 1.9.469, `id._parDicho`):** después de validar, `nro_afiliado` queda con 12 dígitos y el par puede ser el del padrón. Si el número llegaba antes que el nombre, el 00 escrito se perdía, el par quedaba en 01 y, con el nombre, salía "el nombre no coincide" en vez de "otra persona" (examen de charlas, E8, 5 de 8). Ahora `validarAfiliado_` usa siempre lo escrito para ese número, y si resulta otra persona borra el DNI, el CUIT y la fecha que había copiado del padrón (`_nacPadron`). Se olvida si cambia el número, si el equipo edita el afiliado o el par en el hub, o si vincula una ficha.

- **El parentesco que anota la IA no cuenta como escrito (desde la 1.9.500, `parInventado_`):** si la IA anota el número con 00 o 01 y ningún mensaje del paciente trae esos 12 números seguidos de ese parentesco, queda solo el número y decide el padrón. Registro `par_inventado`. Caso real (16/12): la hija escribió los 12 números de la mamá y quedó 00.

### Cuando escribe un familiar (desde la 1.9.356)
- **Otra persona aunque la IA no lo marque (desde la 1.9.461, `otroPacienteSinMarcar_`):** con un paciente ya identificado, se arranca de cero (como `nuevo_paciente`) si (1) el bot preguntó si era "para la misma persona o para otra" y la respuesta empieza con "para" y nombra a alguien que no comparte ninguna palabra con el paciente (en ese caso no se difiere: el pedido en curso es justamente el de la otra persona), o (2) escribía el propio paciente y pide algo "para un familiar", "para otra persona" o "para mi marido" (si escribe un familiar, "para mi mamá" es el paciente). Registro `otro_paciente_sin_marcar`. Caso real (11/12): la paciente pidió recetas "para un familiar" y contestó "Para" con el nombre del marido; todo siguió con la identidad de ella: el nombre de él con el afiliado de ella fue a Soporte, la ficha de él se mezcló con la de ella ("el vértigo que ya me contó", peso y altura preguntados 4 veces) y la receta de él terminó "junto con la solicitud anterior" de ella.
- **La pregunta de quién escribe va una sola vez por charla (desde la 1.9.439):** se reconoce con cualquier redacción (`QE_PREG_RE`) y queda marcada (`datos._qeQ` = la sesión). Si la IA la repite sin haber anotado la respuesta y el mensaje lo dice claro ("para mí", "es para mi mamá"), lo anota el código (`quienEscribeDeTexto_`) y la red de `pide_dato_cargado` la frena. Si no contestó o es dudoso, no se adivina.
- **El nombre de quien escribe nunca es el del paciente** (`nombreDeQuienEscribe_`): si la IA anota en `nombre_apellido` la respuesta a "¿Cómo se llama usted?", pasa a `quien_escribe`. La guía de Tramites ya no da ejemplos de familiares ("su mamá o su tía"): la IA los tomaba como respuesta.
- **El nombre de la persona atendida ya cargado no se vuelve a pedir con otras palabras (desde la 1.9.451, `PIDE_NOMBRE_PAC_RE`):** "¿Cómo se llama su mamá?" entra en la red de `pide_dato_cargado`. Y el bot no se disculpa por tener un dato: "Disculpe, ya lo tengo anotado" se saca de la respuesta (`sinDisculpaYa_`, registro `disculpa_quitada`).
- **Si el padrón dice que el nombre no coincide y escribe un familiar,** se le pide el nombre de quien se atiende (`verif_nombre_familiar`), sin el "está bien" que hacía confirmar el nombre equivocado.
- **Ficha creada por el bot con un nombre que después se corrigió** (`fichaPropiaRenombrar_`): se le pone el nombre bueno en vez de tomarlo como conflicto y derivar a Soporte. Solo si la fila es del bot, tiene este teléfono, el nombre es el anterior (`_nomPrevio`) y el parentesco no es otro.

### Preguntas de bloque de la ficha armadas por código (desde la 1.9.355)
- **Alimentación y antecedentes familiares** (`preguntaBloque_`): la IA partía los antecedentes en una pregunta por enfermedad y sacaba el ejemplo de alimentación. Ahora el código arma la pregunta con la lista (y el ejemplo) y, en antecedentes, una sola pregunta más con lo que falte, como mucho dos veces por charla (`_famQ`). Si escribe un familiar, nombra a la persona atendida ("la paciente"). Si el patrón se repite en otros bloques (vacunas, autonomía, caídas), se suma acá.
- **Antecedentes familiares y vacunas (desde la 1.9.424, `bloqueValores_`):** el código anota solo los casos claros. Ante la duda (habla de sí mismo sin nombrar a un familiar, una negación que no sabe ubicar, "No, nada" seguido de ítems sin un "sí") no anota nada, `bloqueLista_` devuelve `null`, `bloqueGlobal_` devuelve `[]` y lo lee la IA. Queda un registro `bloque_lista_duda`. Un dato equivocado en la historia clínica es peor que un turno más de IA. **"Lo único que sé es que…" (desde la 1.9.505, `famLoUnico_`):** si el bot preguntaba por la familia, la IA ya anotó alguno de los cuatro y la respuesta dice "lo único que sé", "nada más" o "eso es todo", lo que no nombró queda "No recuerdo" y no va la segunda pregunta (registro `fam_lo_unico`). Caso real (16/12): padres del corazón, un hermano con ACV, "lo único que sé", y se volvió a preguntar diabetes, cáncer y demencia.
- **Peso y altura los anota el código si la IA no (desde la 1.9.462, `pesoAlturaDeTexto_`):** si la pregunta anterior del bot era "¿Cuánto pesa y cuánto mide?" y la respuesta se entiende sin dudas ("57 kilos y 1,70 metros", "1,55 m y 62 kg", "175 cm"), se anota lo que falte; registro `peso_codigo` (no cuenta como error). Y la red de `pide_dato_cargado` también mira, en la ficha, peso y altura, alergias, medicación (no "¿algún otro?") y antecedentes familiares ya contestados. Caso real (11/12): peso y altura preguntados 4 veces con la misma respuesta, sin ningún registro que explicara un borrado. **Desde la 1.9.504 también estado civil, estudios y sexo:** caso real (16/12), "¿Cuál es su estado civil? Ya tengo anotado que es separada, así que ¿puedo confirmar su nivel de estudios?".
- **Alimentación (desde la 1.9.394):** semillas y aceites no son obligatorios (se preguntan como "si come"), la sal va en cantidad (BAJO, NORMAL, ELEVADO; se pregunta "poca, normal o mucha") y las frecuencias suman 2 VECES POR SEMANA (en el PDF, amarillo como 1 vez). Lo obligatorio que falte se repregunta **una sola vez por charla, todo junto** (`_alimQ`); después lo pregunta la IA.

### Hojas
- **Configuración:** Config, Reglas y Conocimiento (el prompt del bot), Tramites (campos de cada trámite), Textos (textos que pisan los del código), Respuestas (respuestas rápidas del hub), Medicamentos.
- **Datos:** Chats (una fila por chat), Mensajes (todo lo que entra y sale), Fichas, Pacientes, Padron, Programados.
- **Registros:** IA (cada llamada con su costo), Errores, Metricas, Conformidad.
- **Mensajes crece rápido:** unas 3000 filas en un día. Se lee solo el final (`MAX_FILAS_LECTURA` = 6000). Nico pensó en pasarla a SQL o partirla por mes; **por ahora dijo "todavía no"**.

### El hub y el despliegue (importante)
- **Dos versiones de código conviven:** la web app del hub corre **la versión de su implementación**, y los disparadores corren **el código guardado**. Si se cambia una función `hub*` y no se actualiza la implementación, el hub sigue con la vieja.
- **Ya pasó:** el asunto de los mails seguía saliendo con "Consultorio:" aunque el código estaba arreglado.
- **Cómo se detecta:** `marcarVersion_` (desde `colaWebhook`) anota `VERSION_GUARDADA`, y el hub muestra un cartel rojo si quedó atrás (`hubVersiones`).

---

## 6. Límites de Apps Script y cómo se esquivan

La cuenta dueña es **gmail.com común (no Workspace)**. Por eso:
- **Mails por Brevo:** la cuota de `MailApp` de una cuenta común es chica.
- **90 minutos por día de disparadores:** los exámenes largos corren en lotes de unos 4 minutos y se relanzan solos con un disparador.
- **6 minutos por ejecución, 30 ejecuciones simultáneas, 20.000 UrlFetch por día, 50.000 lecturas o escrituras de propiedades por día.**
- **Máximo 50 propiedades del script.** Se llegó al tope. Ahora:
  - **`prop_(k)` busca primero en Propiedades y, si no está, en la hoja Config.** La hoja se lee en caché por 120 s (`configHoja_`).
  - **`propiedadesOrdenar`** pasa a Config las que no son secretas. Se quedan en Propiedades (`PROP_QUEDAN`): secretos, `SHEET_ID`, `HUB_USERS`, `CLAVE_*`, las que maneja el código y las `EX_*` de los exámenes.
  - **`PROPS_MEMO`:** las propiedades se leen **una vez por ejecución** (`getProperties`), no una por `prop_`.
  - **`PROP_FRESCA`:** claves que cambian durante la ejecución y se leen siempre en el momento, **nunca de Config** (`IA_GASTO_*`, `IA_ALERTA_*`, `COLA_VISTA_TS`, `PADRON_VER`, `VERSION_GUARDADA`, `WA_VENTANA_PRUEBA`, `FMT_TEXTO`, `EX_*`, `EX2_*`). Una `EX_*` vieja en Config rompía el examen.
  - **Cada propiedad nueva** se agrega a `LISTA_PROPS_` y a la lista del encabezado de `Code.gs`, con su valor por defecto y qué hace.
- **Las funciones que terminan en `_` son privadas** y no pueden ser manejadoras de disparadores ni aparecer en "Ejecutar". Por eso `exRecetasLote` no lleva guion bajo.
- **Escrituras a la planilla:** pocas y por rango. Una escritura de fila entera pisó etiquetas que el equipo acababa de poner, así que `writeChat_` saltea la columna de etiquetas y `hubSetEtiqueta` escribe una sola celda.

**Sobre migrar de Apps Script:** se habló y por ahora **no**. El miedo de Nico es que un cambio de lenguaje meta bugs justo cuando más se necesita. El camino acordado es ordenar de a poco ("funciones de entrada": que cada entrada abra la planilla y lea la configuración una sola vez), no reescribir.

---

## 7. La plata: WhatsApp cuesta más que la IA

**El principio:** desde el 1 de octubre de 2026, **cada mensaje del bot cuesta más que una llamada a Sonnet.** Ahorrarse una pregunta vale más que pasar ese turno de Sonnet a Haiku.

**Precios en Argentina**
- **Mensajes de servicio, utilidad y autenticación:** US$ 0,026 cada uno, después de los primeros 1000 gratis por número y por mes. Sin descuento por volumen.
- **Marketing:** US$ 0,0618.
- **Lo que entra es gratis:** los mensajes del paciente no se cobran.
- **Reacciones con emoji:** gratis según Kommo, falta confirmarlo en WhatsApp Manager.
- **Las plantillas de utilidad se cobran aunque la ventana esté abierta.**

**Comparación (de Metricas_rol):** una llamada promedio a Sonnet cuesta US$ 0,019 y una a Haiku US$ 0,001.

**Volumen real (1 de diciembre, día de arranque):** 567 mensajes salientes (cerca de US$ 15). Una ficha completa lleva unos 40 mensajes del bot, alrededor de US$ 1 por paciente. Ya con las fichas hechas, una solicitud lleva unos 10 mensajes del bot.

**Lo que ya está hecho para mandar menos**
- **`juntarPartes_`:** las partes de una respuesta separadas con `||` van en un solo mensaje mientras no pasen `PARTIR_MAX` letras (400). Lo que va antes de una pregunta con botones se junta con ella si todo suma hasta `PARTIR_BOTONES` (1000).
- **`cortesiaSinRespuesta_`:** al "gracias" u "ok" final no se contesta con texto, se reacciona con 👍 (`REACCION_CORTESIA`). Hay reglas finas:
  - **Un "si" cuenta como cortesía solo si el último mensaje del bot no tenía "?"**, porque si no, "si" es una respuesta.
  - **La encuesta sale igual,** sea quien sea el que mandó el último mensaje.
  - **Agradecer lo que se mandó y los saludos de fin de año también son cortesía (desde la 1.9.472):** "Gracias por el envío", "gracias por las recetas", "Y muy felices fiestas" (palabras sumadas a `CORTESIA_PAL`). Y sin trámite en curso, si la IA quiere abrir un pedido con un mensaje que solo agradece, no se abre: sale `cortesia_respuesta` (Textos) y queda `tramite_sin_pedido` en Errores. Caso real (13/12): Natalia mandó la plantilla de recetas por 3 meses, la paciente agradeció y deseó felices fiestas, y la IA abrió una receta nueva con la lista de la vez anterior.
  - **"Ok hablamos ahí entonces, gracias" y "Lo más pronto posible. Gracias" (desde la 1.9.479):** `ahi`, `alli`, `entonces`, `asi` y `posible` se sumaron a `CORTESIA_PAL`. Antes el primero se contestaba con IA ("Pablo le escribe en su próximo horario", cuando se le había dicho que escriba a fin de mes) y el segundo le llegaba a Pablo por mail como "mandó algo más".
- **Mensaje no soportado (error 131051, desde la 1.9.480):** se contesta una sola vez por día (`datos._noSop`), con una frase corta (`no_soportado`).
- **En el hub:** se reacciona a un mensaje con ☺, y hay un aviso en gris que recuerda reaccionar cuando alcanza.
- **La plantilla `gestion_lista`** para "ya está hecho" pasadas las 24 h.
- **El aviso de la ficha va con la primera pregunta (desde la 1.9.428):** al empezar un pedido que necesita ficha, el aviso (`ficha_previa*`) queda en `ctx._previo` y `botText_`, `botButtons_` y `botLista_` lo pegan adelante del próximo mensaje (`previoJuntar_`, hasta `PARTIR_BOTONES` letras). Antes eran dos mensajes seguidos. Si el turno no manda nada más, sale solo (`previoSuelto_`).
- **Pedidos en cola (desde la 1.9.365):** al cerrar uno, el bot sigue directo con el próximo, sin "¿Seguimos con eso ahora?" (`PEDIDO_ENCADENAR` = no vuelve a preguntar con botones). Solo desde la charla del bot, no desde el hub. El aviso de avance de la ficha suma "Después seguimos con…", en el mismo mensaje.
- **Dirección, con quién vive y otro teléfono en una sola pregunta** (`pregunta_direccion`, 1.9.363), interpretada por Sonnet.
- **`metricasHoy`:** muestra los mensajes del día y del mes contra los 1000 gratis, y la proyección en dólares (`MSG_COSTO_USD`, `MSG_GRATIS`). **La proyección es por días hábiles (desde la 1.9.435):** lo del mes, más el promedio por día hábil por los hábiles que quedan, más los no hábiles (sábados, domingos y los feriados de `METRICAS_FERIADOS`; medidos, o al 5% de un hábil, `MET_FINDE_FACTOR`). `METRICAS_MEDIO_DIA` vale medio día hábil. El ritmo por día hábil es el promedio de los últimos `METRICAS_VENTANA_HABILES` días hábiles medidos (3 por defecto, desde la 1.9.441; el día en curso no entra): con todo el mes adentro, los días de arranque lo inflaban (372 contra 284). Lo medido: unos 285 mensajes por día hábil y 12 un sábado o domingo. `metricasDias` proyecta igual, también la IA. **Los feriados hay que cargarlos cada mes.**

**Lo que falta, de más a menos ahorro**
1. **Ficha en menos mensajes:** agrupar preguntas y pasar de 40 a unos 25.
2. **Todos los mensajes de un turno en uno solo:** avisos fijos más respuesta.
3. **Revisar que las plantillas sean Utilidad y no Marketing.**

**Al diseñar cualquier cosa nueva, contá cuántos mensajes salientes agrega.**

---

## 8. IA: modelos, prompts y exámenes

### Modelos
- **Los ids están en `IA_MODELOS`:** `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`, con su precio por millón de tokens.
- **Haiku es el de base.** Sonnet entra donde hace falta:
  - **`IA_ABIERTAS`:** las respuestas a preguntas sin botones. Valores: `siempre`, `dificiles` u `off`. Se recomendó `dificiles`.
  - **`IA_CAMBIO`, `IA_BLOQUES`, `IA_CAMINO`:** cambio de tema, bloques de la ficha, pedidos antes de los datos.
  - **Las presentaciones de los remedios.**
- **El modelo de cada rol se cambia desde la hoja Config, sin tocar código:** `modeloPara_(rol, mod)` lee `MODELO_<ROL>`. El rol es el que figura en la hoja Metricas_rol, en mayúsculas y con `_` (`receta_corta` pasa a `MODELO_RECETA_CORTA`). Cada llamada pasa por `iaLlamar_`, que deja anotado el modelo usado en `IA_ULT_MODELO`.
- **Topes:** `IA_TOPE_USD` (por mes), `LIMITE_IA_DIA` y `LIMITE_USD_CLIENTE_DIA` por número, e `IA_MAX_TURNOS` por sesión. Un paciente con una ficha larga se quedó sin bot por un tope de US$ 0,60 por día; se recomendó subirlo a 1,5. Los números del equipo van en `SIN_LIMITE`.
- **El rol "abierta" es el 61% del gasto de IA.**

### Lecciones sobre Haiku (comprobadas)
- **Todo lo que el código necesita, como `required` en el esquema de la herramienta.** Haiku omite campos opcionales. En `rcPresentaciones_` no devolvía `n` (el número de orden de cada remedio) y el código tiraba toda la respuesta: parecía que Haiku "no sabía", y era un bug nuestro. Ahora `n` es obligatorio y, si falta pero vinieron todos los remedios, se aplica en el mismo orden.
- **Con Haiku, `tool_choice` forzado.**
- **"Vacío mejor que equivocado":** para drogas y concentraciones, preferí que deje el campo vacío a que adivine. Pero ojo, eso puede hacer que deje vacío lo que sí sabía; probalo.
- **No le creas a Haiku la `concentracion_unica`:** para eso está la hoja Medicamentos.
- **`HAIKU_GUIA` = si** suma una guía corta al final del prompt (`guiaHaiku_`) con sus fallas típicas: anotar todo lo que dice una respuesta libre, no repreguntar lo que ya contestó. Está apagada hasta que el examen diga si sirve.

### Los prompts
- **La mayor parte del comportamiento está en las hojas Reglas y Conocimiento,** no en el código. Antes de cambiar código para que el bot "diga" algo distinto, fijate si es una regla.
- **Los ejemplos funcionan mejor que las instrucciones:** `RC_SIS_CORTO` tiene 5 ejemplos de respuestas reales.
- **Decí explícitamente lo que no tiene que hacer** cuando ya pasó. Por ejemplo, "cada remedio es independiente, no le pongas a uno la droga de otro de la lista".

### Regla para pasar algo a Haiku: 10 de 10
- **Una parte pasa a Haiku solo si aprueba cada escenario 10 veces de 10.** Una sola falla y se queda en Sonnet. Sonnet corre 3 vueltas solo donde Haiku falló, para saber si el problema es el modelo o el escenario.
- **Cómo se corre:** `examenRecetasIA` (recetas) y `examenHaiku10` (charla). Resultado en la hoja `Examen_10de10`, con la línea "QUÉ CAMBIAR EN LA HOJA CONFIG".
- **El corrector también se equivoca.** `exN_` normaliza el texto, y `norm_` convierte "1/2" en "1 2": un "1/2 comprimido" correcto contaba como falla. Antes de culpar al modelo, mirá la salida.
- **Resultados al 2 de diciembre de 2026:**
  - **`receta_corta`:** aprobó 12 de 12 una vez corregido el corrector. Se pasa a Haiku con `MODELO_RECETA_CORTA` = haiku.
  - **`receta_presentacion`:** se queda en Sonnet. En `examenEvolucion` (4 de diciembre) Haiku falló 5 de 5 en RP1 (a Coroval le puso perindopril; es amlodipina) y 5 de 5 en RP2 (Krytantek sin forma ni unidad). En el bot real, la hoja Medicamentos (`medCompletar_`) pisa la droga y completa la forma cuando la marca está en el catálogo, pero el examen mide a la IA sola.
  - **CH2 (caídas con un mareo contado):** Haiku no anota `mareos` y lo pregunta junto con la vista (no suma mensajes). En producción lo atiende Sonnet (rol bloque) y aprueba.
  - **`examenHaiku10` (la charla):** todavía no se corrió.

---

## 9. Recetas (lo más complejo)

- **Las recetas se piden solo por el chat** (desde la 1.9.346). El formulario de Google ya no existe: no hay `RECETA_CHAT`, ni link, ni `via_receta`. Si la IA igual escribe un link de formulario, el código lo saca. En las hojas, una fila con `activa` = `formulario` no vale nunca y una con `chat` vale siempre.
- **Fracciones antes de normalizar:** `norm_` borra la barra, así que "1/2" se lee antes (`rcPorDiaNum_`: fracciones, decimales, "día por medio", "cada N días", "al mes", "por semana"). Un caso real: "1/2" se leyó como "1 2" y el bot ofreció 3 cajas.
- **"100.000 UI" es cien mil, no 100,0:** el separador de miles se respeta en `rcLimpio_` y `medConcNorm_`.
- **Si el paciente ya dijo las cajas, no se pregunta cuántos toma por día ni cuántos trae la caja** (`rcCajasDichas_`).
- **La demora de las recetas se avisa al pedirla (desde la 1.9.487, `recetaDemoraTxt_`):** una vez por charla (`datos._demoraRc`), pegada al primer mensaje del pedido: antes del aviso de la ficha (`fichaAvisoPrevio_`) o, con la ficha completa, después de "Bien, Natalia le va a preparar las recetas." (`recetaChatInicio_`). No suma mensajes. Texto `receta_demora` en la hoja Textos ("hasta 48 horas", diciembre 2026); `RECETA_DEMORA` = no lo apaga. **Las órdenes también tardan hasta 48 horas (1.9.503, todas desde la 1.9.506):** fila "Demora de recetas y órdenes" en Conocimiento (la IA la dice si preguntan; la regla ÓRDENES MÉDICAS ya no dice "no prometer plazos") y los cierres fijos `cierre_derivacion` y `cierre_natalia` la nombran. Va por código y no como regla porque esos mensajes los arma el código, no la IA. Nico: "así no llena la ficha por algo que pide urgente".
- **La receta va siempre última** cuando pide varios trámites juntos (`recetaAlFinal_`, `otroAntesDeReceta_`): lo demás se le manda a Natalia primero y, si la receta falla, falla al final.
- **La droga genérica de confianza sale de la foto de la caja o de lo que escribió el paciente, no de la IA** (`rcDrogaDeFoto_`, `rcConGenerico_`, `rcYaNoToma_`). Un caso real: con la foto de una caja de Coroval, el bot puso bisoprolol, porque en el texto decía "Antes tomaba bisoprolol". **"Antes tomaba", "ya no tomo" o "me lo sacaron" no son el remedio actual.**
- **Hoja Medicamentos:**
  - **El SKU tiene una regla replicable:** `MARCA-DROGA-CONC-FORMA-UNIDADES`, con `X` donde falta un dato (`medSku_`). Se genera una vez y no se recalcula.
  - **Aprende de las fotos, pero nunca pisa lo que editó el equipo.** La búsqueda por marca ignora la droga: antes, una edición del equipo creaba filas duplicadas.
  - **Columna `unica`:** `Sí` (confirmado), `PAMI: sí` (única en el listado de PAMI, con aviso a Natalia), `IA: sí` (lo propuso la IA, con aviso), `No` o vacío.
  - **La base inicial son unas 8590 presentaciones** del listado público de PAMI (datos.gob.ar).
  - **Unidades por caja (desde la 1.9.405, `medXCaja_`):** con la concentración ya sabida, si la hoja tiene una sola presentación se completa y no se pregunta; con 2 a 4 (x30 y x60) tampoco se pregunta: van como opciones a Natalia en el mail (`xOpc`).
  - **Búsqueda tolerante a errores:** plegado fonético (`medFon_`) y Levenshtein (`medDist_`), con tolerancia de 1, 2 o 3 errores según el largo. Si hay dudas, Haiku elige entre 6 candidatos (rol `receta_catalogo`).
- **Lo que nombró al pedir la receta no se pierde en la ficha (desde la 1.9.422):** al pasar la receta a la ficha, los remedios de sus últimos mensajes quedan en `datos._receta_pedida` (`recetaPedidaGuardar_`, vencen a las 48 h) y `recetaChatInicio_` arranca con "Anoté: …" en vez de `receta_juntar`. **También a media ficha (desde la 1.9.436, `recetaPedidaEnFicha_`):** si pide la receta con la ficha ya empezada (o en la ficha del turno de primera vez), los remedios de ese mensaje se guardan igual y se suman a los que ya hubiera.
- **El bloque de preguntas sale una sola vez (desde la 1.9.423):** con el bloque ya mandado, una foto se contesta con un mensaje corto (`rcPreguntaAgregado_`, `rep = 'foto'` en `rcSeguirCorto_`): "Agregué Enalapril (4). De ese, dígame…". No se reenvía la lista ni se repregunta lo ya preguntado.
- **Dos fotos de la misma caja en el aviso de lo leído (desde la 1.9.507, `rcNuevaLinea_`, `st.nuevasK`):** leídas un poco distinto ("Racorval A 160/5 (valsartán + amlodipina)" y "Racorval A (valsartán + amlodipina)") van en una línea, la más completa, con "me llegó 2 veces". Solo cajas de un remedio con la misma dosis y las mismas unidades por caja (`rcMismo_` y `rcSePuedenJuntar_`).
- **Una muestra médica de 7 comprimidos (1.9.508, caso real del 16/12):**
  - **Las cajas calculadas por el código se recalculan en cada resumen** (`rcResumen_`, solo `cajas_auto`): la foto era x7, salió "5 cajas por mes"; corrigió a 30 y la lista siguió con 5 (150 comprimidos para uno por día). Registro `receta_cajas_recalc`.
  - **"Eso es una muestra, es de 30 comprimidos"** escrito mientras junta: lo escrito manda sobre las unidades de la foto (`xMuestra` en `rcConsolidar_`). Solo si dice "muestra". Registro `receta_muestra`.
  - **Contesta el bloque y además pregunta otra cosa:** el lector del bloque devuelve `pregunta` (obligatorio en el esquema); se anota lo contestado y la pregunta va como nota a Natalia, con `receta_pregunta_nota` adelante del mensaje siguiente. Antes el audio entero era "otra cosa": no se anotaba nada y el bloque salía otra vez. Registro `receta_pregunta_nota`.
  - **`sinVoseo_`:** la pregunta de duda de la lista salió "¿Qué querés hacer…?"; se pasa a usted (querés, tenés, podés, decime, contame…).
- **El pantoprazol que quedó inyectable (1.9.512, caso real del 16/12):**
  - **Una forma inyectable que no dijo nadie se saca al juntar la lista** (`rcConsolidar_`, `RC_PARENTERAL`): si lo escrito, la foto o la indicación no traían forma y el catálogo o la IA de presentaciones pusieron ampollas, inyectable o vial, queda vacía y se pregunta. Registro `receta_forma_inferida`.
  - **Cambio de forma contestando el bloque** (`rcFormaBloque_`): "pantoprazol en cápsula, no inyectable" (nombra uno de la cola), o "comprimidos" solo con un único inyectable en la lista. "No uso ampollas" sin decir qué es no se adivina. Va "Listo, cambié … a …." adelante del mensaje siguiente; registro `receta_forma`.
  - **"De cada uno" en el bloque** (`rcPreguntaCorta_`): la frase de la línea común mira solo los remedios a los que les falta ese dato; con 9 pastillas y un inyectable decía "de cuántos ml es el frasco".
- **Fotos que no se leen (desde la 1.9.425, `rcFotosTxt_`):** van al final de la respuesta de la tanda, en una frase. Si ya escribió sus remedios no se le pide que la reenvíe.
- **Venta libre (desde la 1.9.427, `rcVentaLibre_`, `rcDemanda_`):** un remedio de venta libre nunca pregunta quién lo indicó; si además se toma a demanda ("solo si tengo malestar"), tampoco las cajas: va al mail como "a demanda". Se marca en la columna `venta_libre` de la hoja Medicamentos (Sí o vacío; hay que agregarla a mano al final) y, por defecto (desde la 1.9.437), paracetamol, ibuprofeno, diclofenac (también en pastillas), dipirona, hioscina, loratadina, loperamida, simeticona, bisacodilo y los antiácidos con aluminio, con sus marcas comunes en `RC_MARCAS` (`RC_VENTA_LIBRE`). No van, porque suelen ser indicados: omeprazol, aspirina 100, vitamina D, calcio y lactulosa.
- **Lo que no es un remedio (desde la 1.9.447):** si la receta arranca sola después de cerrar otro pedido (`c._sigueAuto`), los últimos mensajes son las respuestas de ese pedido y no se leen como remedios; un "remedio" que coincide con un dato de domicilio o nombre ya cargado se descarta (`rcEsDatoDelChat_`, caso real: "Anoté: " con la dirección de entrega de una cama). Las fotos mandadas antes se leen también cuando ya nombró algún remedio (`rcFotosDeLaCharla_`). Y "eso no es un remedio, es la dirección" lo saca el código de la lista (`rcSacarNoRemedio_`); si queda vacía, vuelve a juntar. Antes la IA de la charla decía "ya lo saqué" y la lista seguía igual.
- **"Necesito recetas" en la ficha del turno de primera vez (desde la 1.9.450, `recetaDeMedicacion_`):** la receta queda en la cola (al final) y el remedio nombrado en la medicación se guarda en `_receta_pedida`; al cerrar el turno sigue con la receta. Antes dependía de que la IA abriera el pedido: caso real (9/12), prometió "al terminar con el turno seguimos con ellas" y se despidió. Una vez por charla (`_recMed`).
- **Los remedios del mensaje, aunque la IA no los anote (desde la 1.9.469):** `recetaDeMedicacion_` también lee lo que escribió el paciente en el turno. Si la IA anotó medicación = "Necesito recetas" sin nombres, o no anotó nada, los remedios del mensaje ("necesito las recetas del losartán 50 y del enalapril 10") van a `_receta_pedida` y la receta queda en la cola. Si la medicación quedó solo como "Necesito recetas", se le suman los nombres para la ficha de la Dra. "No necesito recetas" no cuenta (tampoco en la medicación, que antes sí contaba). Si la IA abrió la receta (camino de la 1.9.436), el mensaje no se vuelve a leer (`c._rpFicha`). Caso real (examen de charlas, E21): `_receta_pedida` vacío en todas las corridas y, una vez, la receta arrancó pidiendo las fotos.
- **Cuando el lector de respuestas dice "otra cosa" (desde la 1.9.449):** si el mensaje nombra remedios o dosis (`RC_NOMBRA_RE`), se lee de nuevo como lista (rol `receta_lista`) y los que no estaban se agregan (registro `receta_agregado_codigo`). Y si la charla contesta "otra cosa" dos veces seguidas, la segunda lleva un recordatorio de una línea (`rcTrasOtraCosa_`, `receta_pendiente_corta`, cuenta en `st.otraN`), no el bloque entero. No hay tope ni derivación: a confirmar con Nico si a la tercera pasa a Natalia.
- **Cuando no contesta el bloque (desde la 1.9.452, `rcTrasOtraCosa_`, Nico: "ir mensaje por mensaje si el paciente no se ve colaborativo"):** la primera vez que contesta otra cosa va el bloque, como siempre; la segunda vez seguida pasa a **una pregunta por mensaje, con botones** (`st.uno`, el camino de a un dato de `rcSeguir_`, sin confirmar cada remedio); a la tercera sin contestar (otra cosa o una respuesta que no se entiende) no se insiste: `rcIncompleta_` manda la receta a Natalia con lo que hay, etiqueta "Receta incompleta", el mail dice "no contestó" en cada dato (`noCont`, no "no sabe") y al paciente le llega `receta_incompleta`. Contestar una pregunta vuelve la cuenta a 1. Antes se repetía el bloque sin fin (caso real: 3 veces seguidas y el equipo cargó la receta).
- **La droga de la caja con la grafía del catálogo (desde la 1.9.451, `medDrogaCatalogo_` en `Medicamentos.gs`):** al leer la foto, la droga se compara contra las de la hoja Medicamentos, palabra por palabra, sin las sales y con 1 o 2 errores ("clorhidrato de donepecilo" queda donepezilo; "atorvastatin ezetimibe", atorvastatina + ezetimibe). Si no está, queda la de la caja con `drogaConf` y un aviso "a confirmar" en el mail a Natalia.
- **El mismo remedio con dos grafías (desde la 1.9.451, `rcSinRepetidos_`):** "Terbenol Duo" y "Terbenol Dúo" se unen antes de preguntar (nombre igual sin acentos y con el mismo sonido, mg que no se contradicen). Registro `receta_repetido`.
- **Lo nombrado no se pierde (desde la 1.9.453):** dos arreglos de fondo, no de un camino. (1) `rcMismo_`, la comparación que usan unos 20 lugares, ya no toma una combinación y una droga sola de otra marca como el mismo remedio (`rcComboDistinto_`; caso real: la caja de Alpertan D, valsartán + hidroclorotiazida 160/12,5, y "Paliax valsartan 160" escrito: el Paliax desapareció del pedido). (2) Después de leer una respuesta al bloque, si una línea empieza con un nombre que no se parece a ningún remedio de la lista, el mensaje se relee como lista y se agrega lo que falte (`rcNombradoFaltante_`, una llamada solo cuando hace falta, registro `receta_agregado_codigo`). Cuando un remedio se une con otro de nombre distinto queda `receta_unido` en Errores, para ver si se perdió alguno.
- **Una receta larga que salió mal por varios lados (1.9.455, caso real del 10/12):**
  - **La marca escrita y la caja de esa marca son uno** (`rcMarcaYCaja_`, en `rcConsolidar_`): escribió "Siagris" (el catálogo lo corrigió a Siaglix) y mandó la caja de Siaglix Met 50/500; quedaban dos y se le pedían los mg del que no existía. Solo si lo escrito no trae otros mg y la primera palabra de la marca es la misma (o con un error).
  - **Un audio contado no se relee como lista:** `rcNombradoFaltante_` mira solo líneas con forma de remedio (un número o una dosis). Y el lector de listas no toma lo que ya tiene recetado ("tengo bajada la receta"), lo que compra por su cuenta o lo que no pide. Entraron 7 remedios que no pedía.
  - **"Sí, enviar" al final de varios mensajes juntos manda la solicitud** (registro `receta_enviar_junto`); lo de antes va como nota a Natalia. Antes la charla decía "Natalia le va a preparar las recetas" y no salía nada.
  - **En la lista final, una pregunta sin pedido de cambio la contesta la charla** ("¿Qué es el Glucemix?"), no se lee como corrección.
  - **"No existe", "está repetido", "sobra" cuentan como sacar** (antes la red que conserva lo olvidado lo volvía a poner). La segunda vez que no se puede hacer un cambio va un mensaje corto con los botones, no la lista entera otra vez (`st.notaCorta`). El ejemplo ya no nombra un remedio ("el 3 es Salbutamol" confundió a la paciente).
- **Lo que nombró y quedó afuera se le dice (desde la 1.9.458, `rcExclAnotar_`, `st.excl`):** el lector de remedios devuelve `excluidos` (obligatorio en el esquema: lo que tomaba antes, ya tiene la receta, compra por su cuenta o no pide) y se suma lo que saca `rcYaNoToma_`. No se pregunta aparte: el resumen agrega una línea, una sola vez ("No anoté Bisoprolol (me dijo que lo tomaba antes). Si también necesita la receta, dígamelo."), y el mail a Natalia dice "Nombró y no se pidió: …". Si no queda ningún remedio, se pregunta derecho "¿Para qué medicamentos necesita recetas?". Lo que después pide igual deja de contar.
- **"El 3 y el 5 se repiten" lo resuelve el código (desde la 1.9.458, `rcRepetidosDijo_`):** con dos números de la lista y sin otros cambios en el mensaje, queda el más completo con los datos del otro, sin IA ("Listo, dejé uno solo.", registro `receta_repetido`). Caso real (10/12): la IA de la lista cambió el 5 en vez de sacarlo y la paciente lo pidió dos veces más. No se juntan solos la misma marca en dos formas (ampollas y gotas): puede ser verdad que use las dos.
- **La misma droga en otra dosis no se pierde al juntar la lista (desde la 1.9.469):** `rcConsolidar_` comparaba solo el nombre: "omeprazol 20 mg" y "omeprazol 40 mg" escritos juntos quedaban en uno, sin ningún registro (examen de charlas, E12, 8 de 8: "Anoté:" con 5 y "Tengo anotados estos 4"). Ahora usa `rcSePuedenJuntar_`: otra dosis son dos, salvo una indicación contra una caja. Queda `receta_unido` en Errores cuando se juntan dos con otro nombre, o cuando los pasos de después (catálogo, misma droga, grafías, marca y caja, revisión) sacan alguno ("5 a 4"). La caja que completa lo escrito con el mismo nombre no se anota. Y "el 3 y el 5" con 4 en la lista lo contesta el código: "En la lista tengo 4 remedios, no hay un 5:" con la lista numerada (antes, la charla decía "no me quedó registrado"). **También mientras pide la indicación, las fotos, los análisis o los días (desde la 1.9.470):** con la lista ya armada, "el 3 y el 5 se repiten" lo resuelve el código y repite la pregunta de ese paso con "Listo, dejé uno solo." adelante (`rcRepetidosDijo_` con `seguir`). Caso real (examen de charlas, E12, 3 de 3): lo dijo cuando el bot pedía las fotos de las cajas, contestaba la charla ("los anoto como dos remedios distintos") y la lista seguía igual. **Y en el bloque de preguntas (desde la 1.9.471):** si la lectura del bloque dejó un dato sin completar, la receta sigue en el paso `corto`; ahí la lista numerada es `st.cola` y "se repiten" se resuelve igual, antes de leerlo con la IA (`rcRepetidosDijo_` con `campo` = 'cola'), y sigue con lo que falte.
- **Una receta de 7 remedios que terminó con 9 (1.9.474, caso real del 14/12, la cargó el equipo a mano):**
  - **Las dosis se comparan como número** (`rcNumNorm_`, en `rcMgN_`, `rcMismo_`, `rcSinRepetidos_` y `rcParecidoMg_`): "0,50" y "0,5" son lo mismo, y "100.000" y "100000" también (tres cifras después del punto o la coma son miles). Antes se comparaba el texto: "Tranquinal 0,50" y la caja "0,5" quedaban como dos (el bot dijo "no estaba en la lista: lo agrego" y le volvió a preguntar todo), y "TRIP D3 100000 unidades" y la caja "100.000 UI", también.
  - **La marca mal transcripta de un audio es la de la lista** (`rcNombreParecido_`): "Delipidfen" (de Lipifen), "Lafax" (Elafax), "Lifer" (Elifer), "Varex" (Barex). Compara la primera palabra de la marca con el sonido plegado, a un error, o una que termina con la otra; no junta otra dosis ni dos drogas sabidas distintas (Clonazepam y Lorazepam no). Lo usan la lectura del bloque (`rcAplicarCorto_`, solo si hay un único parecido; registro `receta_parecido`), `rcNombradoFaltante_` y la relectura de "otra cosa". El prompt del bloque (`RC_SIS_CORTO`) también lo dice.
  - **"Barex unipeg es" corrige la marca del que acaba de anotar** (mensaje de 5 palabras o menos, con un nombre parecido): "Bien, cambié «…» por …". Antes quedaban los dos.
  - **Con la indicación pedida, la foto de una caja no es la indicación** (`rcFotoCorta_`): va por el camino de las cajas y la indicación se sigue pidiendo. Antes decía "Recibí la indicación de Lipifen, Tranquinal…" con las fotos de las cajas.
- **Respuestas en varias líneas y correcciones de forma (1.9.475, caso real del 14/12):**
  - **Un número del bloque tiene que estar suelto en lo que dijo de ESE remedio** (`rcNumSuelto_`, `rcTramoDe_`, en `rcAplicarCorto_`, para mg, unidades por caja y cajas): el tramo va desde la línea que lo nombra hasta la que nombra a otro. No vale pegado a letras ("D3", "B12") ni parte de otro número (el 10 de "10.000"). Antes, "vitamina D3 / 10.000 unidades / diarias" quedó "10 mg gotas 3".
  - **"10.000" sin unidad son diez mil** (`rcLimpio_`): en la vitamina D, "10.000 UI"; antes quedaba "10,000 mg".
  - **"La vitamina en pastillas" al corregir la lista lo hace el código** (`rcCambioForma_`, registro `receta_forma`): nombra a uno solo de la lista (o hay uno solo), cambia la forma, borra lo que dependía de la vieja (unidades por caja, presentación, cajas calculadas) y pregunta lo que falte, con "Listo, cambié … a comprimidos." adelante. No cambia si ya es esa forma (aerosol e inhalador son lo mismo) o si la palabra es parte del nombre ("Frevia aerosol"). Antes la IA de la lista decía "Anoté el cambio" y quedaba igual.
- **De la lista anterior, solo lo que nombró (desde la 1.9.479, `rcSoloDeAnt_`):** "fui a retirar y estaban todos menos el Aturen", "solo necesito el Aturen", "me faltó el Aturem": la receta ofrece solo esos ("De lo que pidió la última vez, anoté solo: …", `st.antSolo`) con los mismos botones. No se toca si no nombra ninguno, si nombra todos o si dice "necesito todos menos X". Registro `receta_ant_parcial`. Caso real (14/12): se ofreció la lista entera, tocó "Sí, la misma" y a Natalia le llegaron los 5.
- **Lo nombrado que ya está en la lista, mal escrito, se une (desde la 1.9.480, `rcEnListaTolerante_`, `rcUnirConLista_`):** antes de agregar un remedio como nuevo (`rcNombradoFaltante_` y la relectura de "otra cosa", registro `receta_agregado_codigo`), se compara con la lista, cajas de las fotos incluidas, con `medFon_` y `medDist_` sobre la marca y la droga: misma primera letra y hasta 2 errores ("Clopidrogel" es el Plavix de la caja). No junta otra dosis, una combinación con una droga sola, ni dos drogas sabidas distintas (Clobazam y Clonazepam, Lorazepam y Clonazepam no). Si coincide, completa lo que le falta al de la lista y queda `receta_repetido`.
- **"Tres cuartos" y "cada tres meses" (desde la 1.9.482):** `rcPorDiaNum_` suma "N cuartos" (N/4), "dos medios", "un tercio", y "cada N meses/semanas/años" o "por mes" da 1/(30 x N) por día. Si la dosis o las cajas dicen una frecuencia de menos de una vez por mes, `rcFrecDeItem_` (en `rcFaltas_`) la pasa a `it.frecuencia` con 1 por receta, y `rcTexto_` la muestra antes que las cajas. Lo que no se puede calcular queda con la frase del paciente entre paréntesis. Casos reales: "3 cuartos a la noche" salía 3 cajas por mes y "una ampolla cada tres meses", "1 frasco por mes".
- **"OME por un medicamento" es una receta (desde la 1.9.483, `omeRemedio_`):** si el paciente nombra una orden u OME y un remedio (medicamento, gotas, pastillas, insulina…) sin nombrar un estudio, una derivación o un elemento de otra_orden, y la IA eligió otra_orden, estudios, derivación o insumos, el pedido pasa a receta con "Bien, Natalia le va a preparar las recetas." y, si no se sabe, la pregunta de la primera consulta. No se cambia un pedido que ya venía con datos. Registro `ome_es_receta`. La regla ÓRDENES MÉDICAS también lo dice. Caso real (15/12): "Necesito una OME por un medicamento que me hicieron en Lagleyze" se tomó como otra_orden y preguntó para qué la necesitaba.
- **Una receta que no pidió no se abre (desde la 1.9.482, `recetaSinPedido_`):** con otro pedido en curso, si la IA abre o encola una receta y lo que escribió no habla de recetas ni remedios (o dice "no necesito recetas"), ni contesta que sí a una pregunta del bot sobre recetas, se saca (y las frases de la respuesta que hablan de recetas). Registro `receta_sin_pedido`. En la ficha de otro pedido (estudios, derivación) la IA no pregunta si necesita recetas, y "no necesito recetas" no se vuelve a ofrecer (`ctxCharla_`). Caso real: un pedido de órdenes de estudios arrancó una receta.
- **La droga de la caja con la grafía del catálogo también en `rcDrogaDeFoto_` (desde la 1.9.480, `rcDrogaCatFoto_`):** "atorvastatin" queda atorvastatina y "gabapentin" gabapentina antes de elegir; si no está en el catálogo, la de la caja con `drogaConf` ("a confirmar"). Antes solo lo hacía la lectura de 5 campos de la foto (1.9.451), y la regla "gana la caja" dejaba la grafía en inglés.
- **"Solo la Quidex" deja solo lo nombrado (desde la 1.9.486, `rcSoloEstos_`, `RC_SOLO_RE`):** "solo (necesito) la X", "lo único que necesito es X" o "X, nada más", mientras junta (`st.soloTxt`, se aplica en `rcConsolidar_`) o en el bloque de preguntas (`st.cola`): quedan los nombrados (con la búsqueda tolerante) y los demás van a `st.excl` como "ya tiene la receta" si dice que se los manda otro médico, o "no lo necesita". En el paso de juntar, si el nombrado ya estaba, se contesta sin IA ("Bien, anoto solo …"). No filtra si no nombra a nadie, si nombra todos, con "no solo" ni con una dosis ("solo cuando me pica"). Registro `receta_solo_estos`. Caso real (15/12): la receta de una crema y las cajas de 4 remedios de la presión, "Solo la Quidex", y el bot le preguntó todo de los 5; lo resolvió Pablo a mano.
- **Revisión de repetidos con Opus (desde la 1.9.411, `rcRevisarRepetidos_`):** al juntar la lista, si los remedios vienen de fuentes distintas (escrito, caja, indicación), Opus (Sonnet si el gasto del mes pasó el 90% del tope) marca solo los que está seguro de que son el mismo con otro nombre (caso real: "Sarvalde" escrito y la caja "Starval D"). Las reglas mandan sobre la IA: dos drogas sabidas distintas no se juntan, y la misma droga en otra dosis solo si una es de una indicación. Rol `receta_revision`; se apaga con `RECETA_REVISION` = no.

---

## 10. Hub

- **Acciones de fondo (`deFondo`, desde hub 1.9.42):** todo lo que se toca cambia en pantalla al instante y el servidor lo hace de fondo. El botón de esa acción queda trabado (gris con ⏳) hasta que responde, con clave acción + chat, así que sigue trabado aunque se cambie de chat y se vuelva. Arriba dice "Guardando…" y el navegador pregunta antes de cerrar la pestaña. Solo se reintenta lo que no duplica nada (etiqueta, estado, leído, cancelar programado); lo que manda mensajes o mails, nunca. Si falla, se deshace y se avisa (barra roja si el chat está abierto, aviso abajo si no). Generar solicitud e Instrucción se cierran al mandar y, si falla, vuelven a abrirse con lo escrito. **Toda acción nueva del hub tiene que usar `deFondo`.**
- **No leídos:** abrir un chat saca el punto verde al instante (`marcarLeidoYa`, `S.leidoPend`) y una lista vieja no lo vuelve a poner: vuelve solo si el paciente escribe algo nuevo. Antes, con el bot ocupado contestando a otro (tiene el candado de 5 a 30 s), `marcarLeido_` se rendía en silencio y respondía ok: ahora devuelve `reintentar` y el hub vuelve a probar.
- **Etiquetas:** se escribe una sola celda, sin candado global. El hub guarda lo que se tocó (`S.etPend`) para que una lista vieja que llega del servidor no lo deshaga. Antes "rebotaban" y había que ponerlas dos veces.
- **Modales:** un clic afuera cierra solo si el clic **empezó** afuera (`cierreAfuera`). Antes, seleccionar texto y soltar afuera cerraba "Generar solicitud" y se perdía todo. "Generar solicitud" e "Instrucción" no se cierran nunca con un clic afuera, y el borrador se guarda por 1 hora.
- **Firmas ("Enviar como"):** "Pablo (Nico)" sale firmado como Pablo y queda `quien:Nico` en el registro (columna `origen` de Mensajes). Cada función de envío lleva el parámetro `quien` hasta `out_`. En la 1.9.343 faltó en `enviarConAvisoEquipo_` y el envío con aviso de 24 h se rompió: probá siempre ese camino.
- **Reacciones:** se guardan en la columna `estado` de la fila del mensaje del paciente (`reac:👍`), que en los mensajes entrantes no se usa. **No suman filas a Mensajes**, para no ensuciar las métricas ni la lógica de "quién habló último".
- **Celular:** el hub se usa también desde el celular. Probá que no aparezcan cosas flotando, como pasó con la fecha.

---

## 11. Encuesta y métricas

- **Encuesta de esfuerzo:** "¿Qué tan fácil le resultó hacer su solicitud por este chat?" (Muy fácil, Fácil, Difícil, Muy difícil). Si la respuesta es negativa, sigue "¿Qué le costó?". Sale como máximo una vez cada `ENCUESTA_DIAS` (30). Resultados en la hoja Conformidad.
- **Autonomía (`metAutonomia_`):** cada solicitud se clasifica como Bot solo, Con ayuda, Derivada o La cargó el equipo. Es la métrica de si el bot escala.
  - **Primer día:** 60% bot solo (75% sin contar recetas).
  - **Recetas:** el punto flojo, solo 3 de 10 sin ayuda.
  - **Automática (sale de la ficha), desde la 1.9.434:** la derivación a especialista sin ningún mensaje (la genera el bot al cerrar la ficha) va aparte, fuera del porcentaje y del promedio de mensajes (`MET_AUTO`, `metCuentan_`). Antes contaba como "Bot solo" con 0 mensajes.
- **La cola por el candado (desde la 1.9.457):** `drenarCola_` deja un registro `cola_espera` por vuelta (no por mensaje) con cuánto esperó cada uno desde que entró a la cola hasta que se procesó (`max`, `prom`, `esperas=` en segundos; no cuenta como error). `metricasHoy` muestra la tabla "Cola (candado ocupado)": cuántos pasaron, la demora máxima y la promedio (`metCola_`, `metMinSeg_`).
- **Minutos del detalle de solicitudes (desde la 1.9.457):** nunca menos de 0. El tramo toma mensajes hasta 2 minutos después de la solicitud, y un control de las 9:33 salía con -1.
- **Pedidos de turno sin cerrar (desde la 1.9.445, `metricasSinCerrar`):** arma la hoja `Metricas_sin_cerrar` con los chats que tienen un turno (primera vez o control) en curso, o la ficha que se llena para ese turno (`_espera`), y se movieron en el día (o el de `METRICAS_FECHA`): paciente, teléfono, trámite, quién lo tiene, última frase del paciente, quién habló último y hace cuánto. Primero los que esperan respuesta nuestra. Con `METRICAS_SIN_CERRAR_MAIL` = si (por defecto no) le manda la lista a Pablo por mail (Brevo, nunca WhatsApp); sin pedidos a medias no manda nada. Necesita un disparador diario propio, al final del día.
- **Fechas en las hojas:** Sheets devuelve `Date`, no texto, así que hay que usar `metDia_`. Un filtro por fecha falló por eso.

---

## 12. Pruebas

**Cómo se corren:**
```bash
cd tests && npm install        # solo la primera vez (jsdom, para las pruebas del hub)
bash correr.sh /tmp/antes.txt  # antes del cambio
# ... cambio ...
bash correr.sh /tmp/despues.txt
diff <(cut -d'|' -f1,2 /tmp/antes.txt) <(cut -d'|' -f1,2 /tmp/despues.txt)
```

- **Cómo funcionan:** cada prueba carga los `.gs` en un `vm` de Node con mocks de los servicios de Google (`PropertiesService`, `CacheService`, hojas en memoria, `UrlFetchApp`) y compara resultados.
- **Fallas que ya estaban (no las arreglaste ni las rompiste vos):** `botonviejo.js` (1), `cambio.js` (1), `escala.js` (3), `ordinal.js` (1), `queue.js` (1), `autonomia_run.js` (3), `metricas_examen.js` (1). También dan error las que cargan archivos que no están en el repo, y las que arman un script en `/tmp` y lo corren desde ahí (buscan `/Code.gs`): `algomas_run.js`, `avance_run.js`, `despedida_run.js`, `virtual_run.js`, entre otras.
- **El catálogo de Trámites de las pruebas** es `config/tramites.csv`. Lo que importa es que el `diff` no muestre nada nuevo.
- **Cada arreglo lleva su prueba,** con el caso real que falló, anonimizado. Y probá también el camino feliz que podría romperse.
- **Si agregás un servicio de Google nuevo, envolvelo en `try`** o mockealo: un `CacheService` faltante en un mock rompió `configHoja_`.
- **Lo que no se prueba en Node** (la IA real, WhatsApp, la planilla real) se prueba con los exámenes, que corren dentro de Apps Script, y con un número de prueba (`CLAVE_TEST`, `CLAVE_REINICIAR`, `MODO_PRUEBA`).
- **Durante los exámenes no se escribe nada real:** `EX_SIN_ESCRIBIR` frena `logError_`, `medAnotarIA_` y las reacciones. Toda función nueva que escriba en hojas o mande algo tiene que respetarlo.

---

### Seguimiento de errores (desde la 1.9.350)
- **Los `doPost` no tienen registros en el panel Ejecuciones:** Meta los llama sin sesión y Apps Script no los muestra. Todo lo que haga falta saber de ellos tiene que quedar en la hoja Errores.
- **Rastro (`paso_`, `rastroTxt_`):** cada paso de la ejecución queda con el segundo en que empezó y el paciente ("leer Chats 0.1s › anotar en Mensajes 0.4s › …"). Va en los registros de error y en los de lentitud (`lento`). Con el candado general, también en la caché, para que `colaWebhook` diga dónde quedó una ejecución colgada.
- **Más pasos (desde la 1.9.480):** leer Padron, Tramites y Medicamentos, audio: Gemini, foto: leer (sin caché), buscar la ficha, guardar la solicitud, esperar el candado general o el del paciente, y esperar más mensajes. Un "atender el mensaje" de 131 s no decía qué se había esperado.
- **Caja negra (`cajaGuardar_`, `cajaVaciar_`):** si la hoja Errores no responde (la planilla colgada, que suele ser la causa), el error queda en la caché y `colaWebhook` lo pasa a la hoja al minuto siguiente, marcado "(anotado después)". Un error que se escapa de `doPost` va a la caja negra y se vuelve a tirar, para que Meta siga viendo el error como antes.

## 13. Convenciones de código

- **Comentarios en español que explican el porqué,** muchas veces con lo que pasaba antes ("antes se perdía todo", "un paciente escribió X y pasó Y"). Mantené ese estilo: es lo que permite entender por qué hay una regla rara.
- **El estilo es denso,** con funciones largas y bastante en una línea. No reformatees archivos enteros: el diff tiene que mostrar solo el cambio.
- **Nombres:** las funciones privadas terminan en `_`; las del hub empiezan con `hub` y siempre llaman a `assertOwner_()`.
- **Textos al paciente:** van en la hoja Textos o en constantes, vía `txt_(clave)`, para que se puedan cambiar sin tocar código.
- **Valores por defecto:** toda propiedad tiene uno razonable en el código. La hoja Config solo cambia comportamiento.
- **Antes de dar algo por hecho, buscá en el código:** `Code.gs` es grande y muchas cosas ya existen, como `norm_`, `short_`, `chatRow_`, `readChat_`, `saveChat_`, `out_`, `logMsg_`, `logError_`, `alerta_` y `bump_`.

---

## 14. Pendiente o a confirmar con Nico

**Pendiente**
- Correr `examenCharla5` y después `examenHaiku10`, y aplicar en Config lo que apruebe. (`examenRecetasIA` ya no hace falta para `receta_presentacion`: queda en Sonnet.)
- Que Meta apruebe `gestion_lista`, `receta_emitida` y `orden_emitida` (Utilidad, Spanish (ARG), sin botones). Los cuerpos están en `AVISO_LISTO_TXT`, `AVISO_RECETA_TXT` y `AVISO_ORDEN_TXT`.
- Cambios de Config recomendados: `IA_ABIERTAS` = dificiles, `MODELO_RECETA_CORTA` = haiku. (`LIMITE_IA_DIA` = 150 y `LIMITE_USD_CLIENTE_DIA` = 1.5 ya son los valores de base desde la 1.9.362; al llegar al tope, el aviso va a Soporte.)
- Ficha en menos mensajes, y todos los mensajes de un turno en uno solo.
- **Bajar el consumo de `colaWebhook`** (90 min diarios de disparadores): corre cada minuto y tarda 2 a 3 s aunque no tenga nada, unos 60 min por día. Propuesto y aceptado en principio, pero Nico lo dejó para después: vía rápida que mira solo marcas de la caché antes de abrir la planilla, y `MAIL_CUENTA` sin leer Config cada 2 minutos. Si no alcanza, pasarlo a cada 2 minutos.
- **Separar la hoja Mensajes por mes.** Nico lo quiere hacer, pero dijo "no lo hagamos aún" (2 de diciembre). No arrancarlo sin que lo pida.
- Revisar `IA_CAMBIO` = off (cambio de tema con Haiku), junto con Nico.

**A confirmar con Natalia**
- **Remedios de venta libre (1.9.427, lista ampliada en la 1.9.437):** si la lista de `RC_VENTA_LIBRE` está bien. PAMI los cubre con receta (Nico, 8 de diciembre; no se sabe cuánto), así que el bot los anota y se piden como cualquier otro: no hay que avisarle nada al paciente.

**A confirmar con Nico**
- **`FICHA_OBSERVACIONES` queda en `si` (Nico, 8 de diciembre):** casi nadie llena la última pregunta de la ficha ("¿Quiere agregar alguna otra observación para su ficha?"), pero si alguien agrega algo, la Dra. lo quiere. No pasarla a `no` sin que lo pida.
- Las fichas con antecedentes familiares o vacunas mal anotados antes de la 1.9.424 ya las corrigió Nico (8 de diciembre). `revisarAntecedentes` (`Revisar.gs`) queda por si hace falta volver a mirar.
- Qué plantillas de Meta están aprobadas y con qué texto.
- Reglas de la Dra. que estén solo en su cabeza.
