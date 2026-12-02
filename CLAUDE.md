# Bot del consultorio Dra. Adriana Angel

Bot de WhatsApp para pacientes PAMI de la Dra. Adriana Angel (médica de cabecera, Belgrano, CABA) y hub web para el equipo.
Todo corre en **Google Apps Script**; los datos viven en una planilla de Google ("Bot Consultorio Dra. Angel (datos de pacientes)").

## Archivos

| Archivo | Qué es |
|---|---|
| `code.gs` | Todo el bot: webhook de Meta (`doPost`), lógica de la charla, IA (Anthropic), Gemini (audios, fotos), mails, disparadores y las funciones `hub*` que llama el hub. `BOT_VERSION` arriba de todo. |
| `hub.html` | El hub (en Apps Script se llama `Hub`, lo carga `doGet`). Chats, datos del paciente, solicitudes, mensajes programados, iniciar gestión. Llama al servidor con `google.script.run`. |
| `metricas.gs` | Hojas `Metricas*` (`logMetrica_`), con `METRICAS=si`. |
| `medicamentos.gs` | Catálogo de la hoja Medicamentos (`medResolver_`, `medCompletar_`, `medAnotarFoto_`, `medAnotarIA_`) para las recetas por chat. |
| `examenModelos.gs` | Exámenes de modelos (cuál rol puede pasar a Haiku). No corre en el día a día. |
| `fuente.gs` | `NUNITO_CSS`, la fuente del informe en PDF. |
| `config/*.csv` | Copia de las hojas que manejan el comportamiento: `tramites`, `reglas`, `conocimiento`, `textos`, `respuestas`, `config` (mails y teléfonos tapados). **La fuente de verdad es la planilla**: si cambian ahí, esta copia queda vieja. |

En el proyecto de Apps Script los nombres van con mayúscula (`Code.gs`, `Hub.html`, `Metricas.gs`...). `Importar.gs` existe allá pero ya no se usa y no está acá.

## Cómo se publica
- Los cambios se copian al editor de Apps Script y se crea una **versión nueva en las dos implementaciones**: la del webhook (Meta) y la del hub. Si no, el hub corre código viejo (el propio hub muestra un cartel rojo).
- Los disparadores (`colaWebhook` cada minuto, `pausaFicha` cada 10 min, `limpiezaDiaria`, `metricasInforme`) corren siempre el código guardado, no la implementación, y tienen que ser de la cuenta de `MAIL_CUENTA`.
- Cada cambio sube `BOT_VERSION` (`1.9.x`). El título del hub (`hub 1.9.39`) está escrito a mano y no sigue a `BOT_VERSION`.
- Trabajar en una rama y que Nico la una a `main`.

## Equipo
- **Pablo**: atiende el WhatsApp desde el hub y gestiona los turnos (primera vez, control, otra obra social, cardiología particular).
- **Natalia**: recetas, órdenes (derivaciones, estudios, otra orden), insumos (pañales, apósitos), padrón de diabéticos.
- **Dra. Angel**: traslados e internaciones; supervisa.
- **Nico** (dueño del proyecto): desarrolla el bot, recibe los avisos técnicos (`NOTIFY_EMAIL`) y la copia de todo (`MAIL_TODO`).

## Cómo funciona (lo esencial)
- **Hojas que mandan**: `Tramites` (campos de cada trámite, guía para la IA, opciones = botones, obligatorio, activa), `Reglas` (el prompt), `Conocimiento` (datos del consultorio), `Textos` (mensajes fijos; pisan a `TXT` del código), `Config` (propiedades; las de Propiedades del script le ganan).
- Columna `activa` de Tramites y Reglas: `si`, `no`, `test`/`publico` (modo test o `PUBLICAR_TEST`), `chat`/`formulario` (siguen a `RECETA_CHAT`).
- **Flujo**: consentimiento → identificación (quién escribe, nombre, afiliado; el DNI sale del padrón) → trámite. Para órdenes y recetas hace falta la **ficha clínica** completa (`ficha_clinica` = campos de `primera_vez` sin el tramo del turno); vive en la hoja `Fichas`. La receta va siempre al final cuando pidió varias cosas.
- **IA**: Haiku por defecto (`IA_MODELO`); Sonnet para respuestas a preguntas abiertas (`IA_ABIERTAS`, hoy `dificiles`), bloques de la ficha, arranque de un trámite pedido antes de identificarse, y la lectura de recetas. Hay muchos chequeos en código antes y después de la IA en `pasoIA_` (no le cree todo a la IA).
- **Recetas por chat** (`RECETA_CHAT=si`, funciones `rc*`): junta fotos → arma la lista → un mensaje con lo que falta de todos → fotos/indicaciones → días que le quedan → resumen → mail a Natalia con adjuntos.
- **Candados**: uno general (corto) y uno por paciente para el turno de IA; lo que no entra va a la hoja `Cola`.
- **Mails**: salen desde `MAIL_CUENTA`; si corre otra cuenta (el hub), van a `ColaMails` y los manda `colaWebhook`. Respaldo Brevo si se acaba el cupo de Gmail.
- **24 h de WhatsApp**: pasada la ventana, el hub manda una plantilla con botón y el mensaje del equipo queda en `datos._cola` hasta que el paciente responda.

## Reglas para trabajar
- **Nunca subir datos de pacientes** al repo: ni filas de Chats, Mensajes, Pacientes, Fichas, Padron, IA, Errores, R_datos, hojas `S_`, ni capturas sin tapar. Para un bug, los datos se pasan por el chat, tapados.
- Comentarios y textos en español rioplatense, tratando de usted al paciente (ver regla TRATO).
- Los textos para el paciente que ya aprobó la Dra. no se cambian sin preguntar.
- No hay pruebas automáticas todavía; antes de subir, al menos `node --check` de `code.gs` y del `<script>` de `hub.html`.

## Pendiente de confirmar con Nico
- Si el repo pasa a ser la fuente de la verdad o a veces se edita directo en Apps Script.
- Si se usa `clasp`.
- Plantillas de Meta aprobadas y sus textos (`aviso_consultorio`, `aviso_continuar_pedido`, `aviso_mensaje_consultorio`, recordatorio).
- Cómo se prueba (número de prueba, `CLAVE_TEST`, `CLAVE_REINICIAR`).
