// 1.9.459, caso real (anonimizado): el padrón tenía solo a la esposa (beneficio X, parentesco 01). El marido escribió su número con 00: el bot lo tomó
// por ella (cambió el 00 por 01), el nombre no coincidía y, como ella tenía ficha con ese número, lo derivó a Soporte. Titular y pareja comparten los 12 números.
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8');
const pad = n => ('0' + n).slice(-2);
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty: () => {} }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
  Utilities: { formatDate: (d, tz, f) => f === 'yy' ? '26' : f === 'dd/MM/yyyy' ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() : '' } };
vm.createContext(ctx); vm.runInContext(code, ctx);
// datos inventados, mismo formato que el padrón de PAMI (Sheets come el 0 inicial y convierte la fecha)
ctx.__vals = [
  ['Nro. de Beneficio', 'Grado de Parentesco', 'Apellido y Nombre', 'Tipo Documento', 'Nro. Documento', 'Fecha de Nacimiento', 'Modulos'],
  [12345678900, '00', 'PRUEBA ANA MARIA                       ', 'DNI', '04111222', new Date(1940, 0, 20), 1],
  ['222333444500', '00', 'TEST JUAN CARLOS     ', 'LC ', '00999888', '09/06/1932', 1],
  ['222333444500', '01', 'TEST ROSA     ', 'DNI', '05111222', '01/02/1935', 1],
  ['333444555601', '01', 'MUJER DE PRUEBA CECI', 'DNI', '07111222', '01/02/1950', 1],
];
vm.runInContext(`sheet_ = function(){ return { getLastRow: function(){ return __vals.length; }, getLastColumn: function(){ return 7; },
  getRange: function(){ return { getValues: function(){ return __vals; } }; } }; };`, ctx);
let ok = 0, fail = 0;
const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { fail++; console.log("FALLA", m, "\n  got", A, "\n  exp", B); } };
const R = s => vm.runInContext(s, ctx);
let errs=[]; R('logError_=function(w,o,c,d){__e.push(o)}'); ctx.__e=errs;
// lo escrito con 00 queda 00 (antes se cambiaba al 01 del padrón)
eq(R(`normAfiliado_('333444555601 00')`).par,'00','respeta el parentesco escrito');
eq(R(`normAfiliado_('333444555601')`).par,'01','sin parentesco escrito, el del padrón (como antes)');
// otro nombre con otro parentesco: es otra persona, fuera del padrón, sin pedir que revise el nombre
eq(R(`(function(){var id={nro_afiliado:'33344455560100', nombre_apellido:'Hombre Inventado Ricardo'}; validarAfiliado_(id); return [id.par,id.en_padron,id.verif_afiliado,/MUJER DE PRUEBA CECI/.test(id.control||''),id.dni||''];})()`),['00','no','FUERA_PADRON',true,''],'otra persona del mismo beneficio');
eq(errs.indexOf('par_otra_persona')>=0,true,'registro par_otra_persona');
// el camino de siempre: se equivocó de parentesco pero es ella (nombre parecido): vale el del padrón
eq(R(`(function(){var id={nro_afiliado:'33344455560100', nombre_apellido:'Ceci Mujer De Prueba'}; validarAfiliado_(id); return [id.par,id.en_padron,id.verif_afiliado,id.dni];})()`),['01','si','OK','7111222'],'mismo nombre, otro parentesco: es ella');
// la ficha de la esposa (01) no es un conflicto para el marido (00)
R(`fichasIndice_=function(){ return [['333444555601', norm_('Mujer De Prueba Ceci'), '7111222', '01']]; }; fichaPropiaRenombrar_=function(){return false;};`);
eq(R(`(function(){var id={nombre_apellido:'Hombre Inventado Ricardo',nro_afiliado:'333444555601',par:'00'}; var v=fichaVincular_({wa_id:'1'},id); return [v,id.ficha_conflicto||''];})()`),['',''],'ficha de otro parentesco: no va a Soporte');
// el mismo parentesco con otro nombre sigue preguntando (camino de siempre)
eq(R(`(function(){var id={nombre_apellido:'Hombre Inventado Ricardo',nro_afiliado:'333444555601',par:'01'}; return fichaVincular_({wa_id:'1'},id);})()`),'preguntar','mismo parentesco y otro nombre: pregunta');
// sin parentesco anotado, como antes
eq(R(`(function(){var id={nombre_apellido:'Hombre Inventado Ricardo',nro_afiliado:'333444555601'}; return fichaVincular_({wa_id:'1'},id);})()`),'preguntar','sin parentesco: como antes');

// 1.9.460: la ficha de la pareja sin parentesco anotado: el padrón dice de quién es (la esposa, 01) y el marido (00) no choca
R(`fichasIndice_=function(){ return [['333444555601', norm_('Mujer De Prueba Ceci'), '7111222', '']]; };`);
eq(R(`(function(){var id={nombre_apellido:'Hombre Inventado Ricardo',nro_afiliado:'333444555601',par:'00'}; return fichaVincular_({wa_id:'1'},id);})()`),'','ficha sin parentesco: lo saca del padrón');
// un chat que ya había quedado en conflicto se destraba solo (y vuelve a guardar la ficha)
errs.length=0;
eq(R(`(function(){var id={nombre_apellido:'Hombre Inventado Ricardo',nro_afiliado:'333444555601',par:'00',ficha_preg:'si',ficha_chk:'333444555601|'+norm_('Hombre Inventado Ricardo'),ficha_conflicto:'el número de afiliado tiene ficha a nombre de otra persona'}; var v=fichaVincular_({wa_id:'1'},id); return [v,id.ficha_conflicto||''];})()`),['',''],'conflicto viejo: se destraba');
eq(errs.indexOf('ficha_conflicto_resuelto')>=0,true,'registro ficha_conflicto_resuelto');
// un conflicto real (mismo parentesco, otro nombre) sigue igual
eq(R(`(function(){var id={nombre_apellido:'Hombre Inventado Ricardo',nro_afiliado:'333444555601',par:'01',ficha_preg:'si',ficha_chk:'333444555601|'+norm_('Hombre Inventado Ricardo'),ficha_conflicto:'x'}; var v=fichaVincular_({wa_id:'1'},id); return [v,id.ficha_conflicto||''];})()`),['','x'],'conflicto real: sigue');
console.log('par_otra_persona: '+ok+' ok, '+fail+' falla(s)');
