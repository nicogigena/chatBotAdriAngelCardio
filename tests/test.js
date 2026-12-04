const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8');
// --- catálogo desde el CSV real ---
const lines = fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'), 'utf8').replace(/^﻿/, '');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const rows = parseCSV(lines).slice(1);
const props = { HORARIO_PABLO: '9-13,16-18' };
const sent = [], notes = [], solicitudes = [];
const ctxObj = {
  console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => props[k] = v }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
  Utilities: { formatDate: (d, tz, f) => { // aproximación suficiente para probar
      const ar = new Date(d.getTime() - 3 * 3600e3);
      const map = { u: ((ar.getUTCDay() + 6) % 7) + 1, H: ar.getUTCHours(), m: ar.getUTCMinutes() };
      if (map[f] !== undefined) return String(map[f]);
      return ar.toISOString().slice(0, 16).replace('T', ' ');
  } },
};
vm.createContext(ctxObj);
vm.runInContext(code, ctxObj);
// catálogo real
const cat = {};
rows.forEach(r => { const [t, dest, tramo, campo, guia, opc, obl, act] = r; if (!t || !campo || campo[0] == '[' || act == 'no') return;
  (cat[t] = cat[t] || { destino: dest, campos: [] }).campos.push({ campo, tramo, guia, opciones: opc, obl: obl !== 'no' }); });
ctxObj.__rows = rows.map(r => r.slice(0, 8));
vm.runInContext("sheet_ = function(){ return { getLastRow: function(){ return __rows.length + 1; }, getRange: function(){ return { getValues: function(){ return __rows; } }; } }; }; var __cat = catalogo_();", ctxObj);
vm.runInContext(`
catalogo_ = function(){ return __cat; };
padron_ = function(){ return { '157042690471': [{par:'00', dni:'5340462', cuit:'27-05193947-1', nombre:'FERREYRA OLGA BEATRIZ'}],
                               '140002900703': [{par:'00', dni:'1', cuit:'', nombre:'PEREZ JUAN'},{par:'01', dni:'2', cuit:'', nombre:'PEREZ ANA'}] }; };
`, ctxObj);
let ok = 0, fail = 0;
const eq = (a, b, msg) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { fail++; console.log('FALLA', msg, '\n  got', A, '\n  exp', B); } };
const R = s => vm.runInContext(s, ctxObj);

// normAfiliado_
eq(R(`(function(r){delete r.padron; return r;})(normAfiliado_('15704269047100'))`), { ok: true, afiliado: '157042690471', par: '00' }, '14 dígitos');
eq(R(`(function(r){delete r.padron; return r;})(normAfiliado_('140002900703/00'))`), { ok: true, afiliado: '140002900703', par: '00' }, 'con barra');
eq(R(`(function(r){delete r.padron; return r;})(normAfiliado_('1400 0290 0703'))`), { ok: true, afiliado: '140002900703', par: '' }, '12 con espacios');
eq(R(`normAfiliado_('12345').ok`), false, 'corto');
// validarAfiliado_
eq(R(`(function(){var id={nro_afiliado:'15704269047100', nombre_apellido:'Olga Ferreyra'}; var r=validarAfiliado_(id); return [r,id.en_padron,id.dni,id.control||''];})()`), ['ok','si','5340462',''], 'en padrón');
eq(R(`(function(){var id={nro_afiliado:'15704269047100', nombre_apellido:'Juan Gomez'}; validarAfiliado_(id); return !!id.control;})()`), true, 'nombre distinto');
eq(R(`(function(){var id={nro_afiliado:'999999999999'}; return [validarAfiliado_(id), id.en_padron];})()`), ['ok','no'], 'fuera de cápita');
eq(R(`(function(){var id={nro_afiliado:'140002900703'}; validarAfiliado_(id); return [id.en_padron, !!id.control, id.dni||''];})()`), ['si', true, ''], 'titular+familiar sin PAR');
eq(R(`(function(){var id={nro_afiliado:'14000290070301'}; validarAfiliado_(id); return [id.dni];})()`), ['2'], 'familiar con PAR');
eq(R(`(function(){var id={nro_afiliado:'123'}; return [validarAfiliado_(id), id.nro_afiliado===undefined];})()`), ['invalido', true], 'inválido se borra');
// mergeDatos_
eq(R(`(function(){var d={}; var g=mergeDatos_(__cat,d,'primera_vez',{nombre_apellido:'Ana',peso:'60',inventado:'x',modalidad:'presencial'}); return [g,d];})()`),
   [['nombre_apellido','peso','modalidad'], { identificacion:{nombre_apellido:'Ana'}, primera_vez:{peso:'60 kg', modalidad:'presencial'} }], 'merge con trámite activo');
eq(R(`(function(){var d={}; mergeDatos_(__cat,d,'',{tipo_insumo:'pañales', peso:'80'}); return d;})()`), { insumos:{tipo_insumo:'pañales'} }, 'campo único sin trámite y ambiguo descartado');
// faltantes_
eq(R(`faltantes_(__cat,{}, '').map(function(x){return x.f.campo;})`), ['quien_escribe','nombre_apellido','nro_afiliado'], 'faltan identificación');
eq(R(`faltantes_(__cat,{identificacion:{quien_escribe:'paciente',nombre_apellido:'a',fecha_nacimiento:'b',nro_afiliado:'c',mail:'d'}}, 'control').map(function(x){return x.f.campo;})`), ['motivo_control','modalidad','disponibilidad'], 'faltan control');
eq(R(`faltantes_(__cat,{identificacion:{quien_escribe:'paciente',nombre_apellido:'a',fecha_nacimiento:'b',nro_afiliado:'c',mail:'d'}}, 'receta').map(function(x){return x.f.campo;})`), ['primera_consulta'], 'receta pide primera consulta');
// tool y catálogo
eq(R(`toolFicha_(__cat).input_schema.properties.tramite.enum.indexOf('identificacion')`), -1, 'identificación fuera del enum');
console.log('catálogo para la IA:', R(`catalogoTexto_(__cat).length`), 'caracteres (~' + Math.round(R(`catalogoTexto_(__cat).length`) / 3.5) + ' tokens)');
// horario de Pablo (fechas en UTC; Argentina = UTC-3)
eq(R(`pabloEnHorario_(new Date('2026-11-19T13:30:00Z'))`), true, 'jueves 10:30');
eq(R(`pabloEnHorario_(new Date('2026-11-19T17:30:00Z'))`), false, 'jueves 14:30');
eq(R(`pabloEnHorario_(new Date('2026-11-19T20:59:00Z'))`), true, 'jueves 17:59');
eq(R(`pabloEnHorario_(new Date('2026-11-21T13:30:00Z'))`), false, 'sábado');
// urgencias
const urg = ['me está doliendo mucho el pecho', 'se descompuso y se desmayo', 'me duele el pecho desde ayer', 'tengo una opresión en el pecho', 'me falta el aire, falta de aire', 'mi mamá se desmayó', 'no puedo respirar'];
const noUrg = ['tengo presión alta', 'le duele la panza', 'tuvo un infarto hace años', 'control de rutina', 'quiero un turno para mi papá', 'me duele la rodilla'];
urg.forEach(t => eq(R('URGENCIA_RE.test(' + JSON.stringify(t) + ')'), true, 'urgencia: ' + t));
noUrg.forEach(t => eq(R('URGENCIA_RE.test(' + JSON.stringify(t) + ')'), false, 'no urgencia: ' + t));
eq(R('BAJA_RE.test(' + JSON.stringify('BAJA') + ')'), true, 'baja'); eq(R('BAJA_RE.test(' + JSON.stringify('quiero dar de baja el turno') + ')'), false, 'baja en frase');
eq(R('BORRAR_RE.test(' + JSON.stringify('quiero que borren mis datos') + ')'), true, 'borrar');

// --- simulación de pasoIA_ con la IA falsa ---
vm.runInContext(`
var __sent=[], __notes=[], __sol=[], __respuestas=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:'hola'}];};
iaLlamar_=function(wa,mod,system,tools,msgs,rol){ if (rol==='sexo') return { sexo: 'desconocido' }; __ctx = system[1].text; return __respuestas.shift(); };
botText_=function(ctx,t){__sent.push(t);}; botButtons_=function(ctx,t){__sent.push(t);};
notify_=function(ctx,a,dest){__notes.push(a+' -> '+dest);}; guardarSolicitud_=function(c,t,e){__sol.push(t+':'+e);}; guardarPaciente_=function(){};
pruebaAviso_=function(){}; txt_=function(k){return '['+k+']';};
`, ctxObj);
const sim = (resps) => { ctxObj.__respuestas.push(...resps); };
R(`var C = {c:{wa_id:'54911', estado:'bot', tramite:'', datos:'{"identificacion":{"atendido_dra":"no"}}', pendientes:'', ia_turnos:0, sesion_ts:1}};`);
sim([{ respuesta: '¿Para quién es la consulta?', listo: false, derivar: false, tramite: 'primera_vez', datos: { quien_escribe: 'familiar (hija Carolina)' } }]);
R(`pasoIA_(C)`);
eq(R(`C.c.tramite`), 'primera_vez', 'arranca primera vez');
sim([{ respuesta: 'Ok', listo: false, derivar: false, datos: { nombre_apellido: 'Olga Ferreyra', fecha_nacimiento: '23/08/1945', nro_afiliado: '157042690471/00', peso: '65' } }]);
R(`pasoIA_(C)`);
eq(R(`JSON.parse(C.c.datos).identificacion.dni`), '5340462', 'DNI desde padrón');
eq(R(`JSON.parse(C.c.datos).primera_vez.peso`), '65 kg', 'peso en primera vez');
// cambio de tema a insumos
sim([{ respuesta: '¿Qué insumo necesita?', listo: false, derivar: false, tramite: 'insumos', datos: { tipo_insumo: 'pañales' } }]);
R(`pasoIA_(C)`);
eq(R(`[C.c.tramite, C.c.pendientes]`), ['insumos', '["primera_vez"]'], 'cambio de tema guarda pendiente');
// listo falso con datos faltantes
sim([{ respuesta: 'Listo!', listo: true, derivar: false, datos: { descripcion: 'elastizado XL' } }, { respuesta: 'Antes de terminar me falta un dato. ¿Me pasa su mail?', listo: false, derivar: false, datos: {} }]);
R(`var __sysUlt=null; var __iaL0=iaLlamar_; iaLlamar_=function(wa,mod,system,tools,msgs,rol){ __sysUlt=system; return __iaL0(wa,mod,system,tools,msgs,rol); }`);
R(`pasoIA_(C)`);
R(`iaLlamar_=__iaL0`);
eq(R(`__sent[__sent.length-1]`), 'Antes de terminar me falta un dato. ¿Me pasa su mail?', 'no cree el listo: la IA redacta la pregunta');
eq(R(`Array.isArray(__sysUlt) && __sysUlt[0].text.indexOf('R')===0 && /marcaste listo=true/.test(__sysUlt[__sysUlt.length-1].text)`), true, 'la consulta extra conserva reglas y contexto');
// completa insumos (mail incluido) y vuelve a primera_vez
R(`var __dF=JSON.parse(C.c.datos); __dF.identificacion.ficha_clinica='si (planilla)'; C.c.datos=JSON.stringify(__dF); delete C.c._datos;`); // con ficha: cierra directo (sin ficha, ver ficha.js)
sim([{ respuesta: 'Gracias, Natalia le escribe.', listo: true, derivar: false, datos: { mail: 'x@y.com', domicilio_entrega: 'Calle 1', peso: '70', situacion: 'Crónico', incontinencia: 'Severo', autonomia: 'Dependiente', intolerancia: 'No', vive_en: 'En domicilio vive solo' } }, { resumen: 'Pide pañales.' }, { respuesta: '¿Qué días y horarios le quedan cómodos para el turno?', listo: false, derivar: false, datos: {} }]); // 1.9.365: sigue directo con el turno
R(`pasoIA_(C)`);
eq(R(`__sol[__sol.length-1]`), 'insumos:nueva', 'solicitud de insumos');
eq(R(`__notes[__notes.length-1]`), 'Nueva solicitud: insumos -> Natalia', 'aviso a Natalia');
eq(R(`[C.c.tramite, C.c.pendientes]`), ['primera_vez', ''], '1.9.365: cierra y sigue directo con el pendiente (antes se le ofrecía seguir con botones)');
eq(R(`__sent.some(function(x){return /Seguimos con|dejado a medias/.test(x)})`), false, 'no ofrece seguir');
eq(R(`JSON.parse(C.c.datos).primera_vez.peso`), '65 kg', 'primera vez conserva datos');
// afiliado inválido
sim([{ respuesta: 'Gracias', listo: false, derivar: false, nuevo_paciente: true, tramite: 'control', datos: { nro_afiliado: '1234' } }]);
R(`pasoIA_(C)`);
eq(R(`__sent[__sent.length-1]`), '[afiliado_invalido]', 'afiliado inválido');
eq(R(`JSON.parse(C.c.datos).identificacion === undefined || JSON.parse(C.c.datos).identificacion.nro_afiliado === undefined`), true, 'nuevo paciente limpia y no guarda inválido');
// urgencia por IA
sim([{ respuesta: 'Entiendo.', listo: false, derivar: false, aviso_urgencia: true }]);
R(`C.c.urgencia_ts = 0; var __hist0=iaHistorial_; iaHistorial_=function(){return [{role:'user',content:'me duele la cabeza desde ayer y estoy preocupada'}];}; pasoIA_(C); iaHistorial_=__hist0;`); // 1.9.385: el aviso va por lo que dice ahora (con "hola" se frena)
eq(R(`__sent.slice(-2)`), ['[urgencia]', 'Entiendo.'], 'aviso de urgencia antes de la respuesta');
// sin número: sigue sin insistir
sim([{ respuesta: 'No se preocupe, seguimos.', listo: false, derivar: false, datos: { nombre_apellido: 'Elsa Quiroga', nro_afiliado: 'no lo tengo' } }]);
R(`pasoIA_(C)`);
eq(R(`__sent[__sent.length-1]`), 'No se preocupe, seguimos.', 'sin afiliado no insiste');
eq(R(`JSON.parse(C.c.datos).identificacion.nro_afiliado`), 'no lo tiene a mano (pendiente)', 'queda pendiente');
console.log(`\n${ok} ok, ${fail} fallas`);
// derivar a Natalia / Adriana
vm.runInContext(`var __der=[]; var __derivarOrig=derivar_; derivar_=function(ctx,m,t,d){__der.push(d||'');};`, ctxObj);
sim([{ respuesta: 'Listo, ya le aviso a Natalia.', listo: false, derivar: true, derivar_a: 'Natalia', motivo: 'insiste con foto' }]);
R(`C.c.estado='bot'; pasoIA_(C)`);
eq(R(`__der[__der.length-1]`), 'Natalia', 'deriva a Natalia');
vm.runInContext(`derivar_=__derivarOrig; mailDestino_ = mailDestino_; PropertiesService.getScriptProperties().setProperty('MAIL_ADRIANA','dra@x.com');`, ctxObj);
eq(R(`mailDestino_('Adriana')`), 'dra@x.com', 'mail de Adriana');
console.log(`\n${ok} ok, ${fail} fallas (con derivaciones)`);
