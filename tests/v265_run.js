// v1.9.265: vuelta única por los chats (pausa, sin respuesta, recordatorios por hora), cortesía sin respuesta, limpieza y mails guardados
const fs = require('fs'), vm = require('vm');
let ok = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fail++; console.log('FALLA', m, '\n  got:', JSON.stringify(a), '\n  exp:', JSON.stringify(b)); } };
const cacheMem = {};
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => ctx.__props[k] || null, setProperty() {} }) },
  CacheService: { getScriptCache: () => ({ get: k => cacheMem[k] || null, put: (k, v) => { cacheMem[k] = v; }, remove: k => { delete cacheMem[k]; } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => { ctx.__locks++; return true; }, releaseLock() {} }) },
  Utilities: { formatDate: (d, tz, f) => f === 'H' ? ctx.__hora : f === "yyyy-MM-dd'T'HH:mm:ss" ? '2025-11-30T07:00:00' : '2026-11-30 10:00' } };
ctx.__props = {}; ctx.__locks = 0; ctx.__hora = '10';
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);

// ===== soloCortesia_ =====
const C = t => vm.runInContext('soloCortesia_(' + JSON.stringify(t) + ')', ctx);
['Gracias', 'Muchas gracias doctora', 'Ok 👍', 'Dale, gracias!!', 'Perfecto, muchas gracias Pablo', 'Mil gracias, Dios la bendiga', 'No, gracias', 'Gracias, que tenga buen fin de semana', '👍', '🙏🙏', 'Amén', 'Listo', 'Graciasss', 'Gracias a usted por su atención', 'Buenísimo, gracias Natalia']
  .forEach(t => eq(C(t), true, 'cortesía: ' + t));
['Sí, gracias', 'Gracias, y cuándo está?', 'Gracias, mañana le mando la foto', 'Bueno', 'Buen día', 'Hola', 'Gracias. Necesito también la de mi esposo', 'Ok, son 3 cajas', '😢', 'Gracias pero no me llegó nada', '', 'ok gracias ' + 'doctora '.repeat(20)]
  .forEach(t => eq(C(t), false, 'no es cortesía: ' + t));

// ===== cortesiaSinRespuesta_ =====
const CS = (c, msgs) => { ctx.__c = c; ctx.__m = msgs; return vm.runInContext('cortesiaSinRespuesta_(__c, __m)', ctx); };
eq(CS({ nota: 'cerrado:receta', tramite: '' }, [{ role: 'assistant', content: 'Listo' }, { role: 'user', content: 'Muchas gracias' }]), true, 'cerrado + gracias: no contesta');
eq(CS({ nota: 'cerrado:receta', tramite: 'insumos' }, [{ role: 'user', content: 'gracias' }]), false, 'con otro trámite abierto: contesta');
eq(CS({ nota: '', tramite: '' }, [{ role: 'user', content: 'gracias' }]), false, 'sin trámite cerrado: contesta');
eq(CS({ nota: 'cerrado:receta', tramite: '' }, [{ role: 'user', content: 'gracias\notra cosa, necesito un turno' }]), false, 'gracias + pedido (juntos): contesta');
// v1.9.329: cierres que antes contestaba (Rita, Liliana)
['Muy bien les agradezco mucho', 'A sus órdenes y gracias', 'Ok...', 'Ok muy bien!!', 'Entendido, quedo atenta', 'Nada más, gracias'].forEach(t => eq(C(t), true, 'cortesía v329: ' + t));
eq(C('Si entendido.'), false, '"Si" con pregunta del bot: contesta');
eq(vm.runInContext('soloCortesia_("Si entendido.", true)', ctx), true, '"Si" sin pregunta del bot: cortesía');
const desp = { role: 'assistant', content: 'Gracias a usted, Rita. Que tenga un buen día.' };
eq(CS({ nota: 'cerrado:ficha', tramite: '' }, [desp, { role: 'user', content: 'Si entendido.' }]), true, 'Rita: "Si entendido" después de la despedida');
eq(CS({ nota: '', tramite: '' }, [{ role: 'assistant', content: 'Todavía no hace falta que mande nada más. Natalia ya tiene su solicitud.' }, { role: 'user', content: 'Ok...' }]), true, 'Liliana: sin "cerrado:" pero el bot no preguntó nada');
eq(CS({ nota: '', tramite: '' }, [{ role: 'assistant', content: '¿Necesita algo más?' }, { role: 'user', content: 'Ok gracias' }]), false, 'el bot preguntó: contesta');
eq(CS({ nota: '', tramite: 'receta' }, [{ role: 'assistant', content: 'Anotado.' }, { role: 'user', content: 'Ok' }]), false, 'trámite a medias: contesta');
eq(CS({ nota: 'charla_nueva', tramite: '' }, [{ role: 'assistant', content: 'Hola, soy el asistente.' }, { role: 'user', content: 'Ok' }]), false, 'charla nueva: contesta');
eq(CS({ nota: '', tramite: '', pendientes: '["receta"]' }, [{ role: 'assistant', content: 'Listo.' }, { role: 'user', content: 'Ok' }]), true, 'con un trámite pendiente y sin pregunta: se reacciona (1.9.358)');
eq(CS({ nota: '', tramite: '', pendientes: '["receta"]' }, [{ role: 'assistant', content: '¿Seguimos con la receta?' }, { role: 'user', content: 'Ok' }]), false, 'con un trámite pendiente y el bot preguntando: contesta');
ctx.__props.CORTESIA_SIN_RESPUESTA = 'no';
eq(CS({ nota: 'cerrado:receta', tramite: '' }, [{ role: 'user', content: 'gracias' }]), false, 'CORTESIA_SIN_RESPUESTA=no: contesta');
delete ctx.__props.CORTESIA_SIN_RESPUESTA;

// ===== vuelta por los chats =====
const now = Date.now(), M = 60000, H = 3600000;
const H_CHAT = vm.runInContext('H_CHAT', ctx);
function hojaChats(chats) {
  const rows = chats.map(o => H_CHAT.map(k => o[k] == null ? '' : o[k]));
  ctx.__rows = rows; ctx.__env = []; ctx.__mails = []; ctx.__escritos = []; ctx.__lecturas = 0;
  vm.runInContext(`sheet_ = function () { return { getLastRow: function () { return __rows.length + 1; },
      getRange: function (r, c, nr, nc) { __lecturas++; return { getValues: function () { return __rows.slice(r - 2, r - 2 + nr); } }; } }; };
    botText_ = function (c, t) { __env.push(c.c.wa_id + ': ' + t); return true; };
    botButtons_ = function (c, t) { __env.push(c.c.wa_id + ': ' + t); return true; };
    notify_ = function (c, asunto) { __mails.push(c.c.wa_id + ': ' + asunto); c.c.ultima_notif_ts = Date.now(); };
    writeChat_ = function (sh, row, c) { __escritos.push(row); __rows[row - 2] = H_CHAT.map(function (k) { return c[k] == null ? '' : c[k]; }); };
    bump_ = function () {}; txt_ = function (k) { return k; }; testActivo_ = function () { return false; }; destinoActual_ = function () { return 'Pablo'; };`, ctx);
}
const base = { estado: 'bot', consentimiento: 'si', baja: '', ultimo_texto: 'Bot: ¿Tiene la vacuna?', recordatorio_ts: 0 };
const nada = Object.assign({}, base, { wa_id: '1', tramite: '', ultimo_in_ts: now - 5 * H });
const pausa = Object.assign({}, base, { wa_id: '2', tramite: 'primera_vez', ultimo_in_ts: now - 40 * M });
const recRec = Object.assign({}, base, { wa_id: '3', tramite: 'receta', ultimo_in_ts: now - 21 * H });
const sinResp = { wa_id: '4', estado: 'humano', consentimiento: 'si', baja: '', no_leidos: 2, ultimo_in_ts: now - 4 * H, ultima_notif_ts: 0, ultimo_texto: 'Paciente: hola' };
const reloj = (h) => { ctx.__hora = h; };

// sin nada que hacer: no toma el candado
for (const k in cacheMem) delete cacheMem[k];
hojaChats([nada, nada]); ctx.__locks = 0; reloj('10');
vm.runInContext('pausaFicha()', ctx);
eq([ctx.__locks, ctx.__env.length], [0, 0], 'nada que hacer: ni candado ni mensajes');
eq(!!cacheMem.rec_vuelta, true, 'marca la vuelta de recordatorios de esta hora');

// pausa + recordatorio + sin respuesta, a las 10
for (const k in cacheMem) delete cacheMem[k];
hojaChats([nada, pausa, recRec, sinResp]); ctx.__locks = 0;
vm.runInContext('pausaFicha()', ctx);
eq(ctx.__env, ['2: pausa_ficha_recordatorio_vacia', '3: recordatorio'], 'pausa y recordatorio'); // 1.9.482: el recordatorio ya no es el texto de la queja (pausa_ficha); sin datos de la ficha, el neutro
eq(ctx.__mails, ['4: Sin respuesta hace 4 h'], 'mail de sin respuesta');
eq([ctx.__locks, ctx.__escritos], [1, [3, 4, 5]], 'un solo candado; escribe solo esas filas');
// 10 minutos después: ya no repite nada (y la hora de recordatorios ya pasó)
ctx.__env = []; ctx.__mails = []; ctx.__locks = 0;
vm.runInContext('pausaFicha()', ctx);
eq([ctx.__env.length, ctx.__mails.length, ctx.__locks], [0, 0, 0], 'no repite');

// recordatorio fuera de hora: no; la pausa sí
for (const k in cacheMem) delete cacheMem[k];
hojaChats([pausa, recRec]); reloj('22');
vm.runInContext('pausaFicha()', ctx);
eq(ctx.__env, ['2: pausa_ficha_recordatorio_vacia'], 'a las 22: pausa sí, recordatorio no');
// dentro de la misma hora ya hecha (caché): sin recordatorios
for (const k in cacheMem) delete cacheMem[k];
cacheMem.rec_vuelta = '1'; hojaChats([recRec]); reloj('11');
vm.runInContext('pausaFicha()', ctx);
eq(ctx.__env.length, 0, 'recordatorios ya hechos esta hora: no');
// recordatorios() (disparador viejo) sigue funcionando solo
hojaChats([recRec, pausa]); reloj('11');
vm.runInContext('recordatorios()', ctx);
eq(ctx.__env, ['3: recordatorio'], 'recordatorios() a mano: solo recordatorios');
// cambió entre la primera mirada y el candado (el paciente contestó): no manda
for (const k in cacheMem) delete cacheMem[k];
hojaChats([pausa]); reloj('10');
vm.runInContext(`(function () { const orig = sheet_; sheet_ = function () { const sh = orig(); const gr = sh.getRange; let n = 0;
  sh.getRange = function (r, c, nr, nc) { n++; if (n === 2) { __rows[0][H_CHAT.indexOf('ultimo_texto')] = 'Paciente: sigo'; } return gr(r, c, nr, nc); }; return sh; }; })()`, ctx);
vm.runInContext('pausaFicha()', ctx);
eq(ctx.__env.length, 0, 'releída con el candado: ya contestó, no manda');

// ===== mails guardados: la columna pesada solo de este chat =====
const filasMail = [[1, '2026-11-29 11:01', '549111', 'receta', 'nat@x.com', 'A', '{"x":1}', ''], [2, '2026-11-29 12:00', '549222', 'receta', 'nat@x.com', 'B', '{"y":2}', ''], [3, '2026-11-29 13:00', '549111', 'receta', 'nat@x.com', 'R', '', 'S_receta#2']];
ctx.__mrows = filasMail; ctx.__cols = [];
vm.runInContext(`ss_ = function () { return { getSheetByName: function () { return { getLastRow: function () { return __mrows.length + 1; },
  getRange: function (r, c, nr, nc) { __cols.push(c + 'x' + (nc || 1) + '@' + r + '+' + (nr || 1)); return { getValues: function () { return __mrows.slice(r - 2, r - 2 + (nr || 1)).map(function (x) { return x.slice(c - 1, c - 1 + (nc || 1)); }); } }; } }; } }; };`, ctx);
const log = vm.runInContext('mailLogLeer_("549111")', ctx);
eq(log.map(x => [x.fila, x.json, x.ref]), [[2, '{"x":1}', ''], [4, '', 'S_receta#2']], 'solo este chat; el mail solo de los originales');
eq(ctx.__cols.filter(x => /^7x/.test(x)), ['7x1@2+1'], 'la columna del mail se lee una sola fila');

// ===== limpieza: plazos cortos y adjuntos por búsqueda =====
const dia = 86400000;
const hojas = {
  Mensajes: [[now - 400 * dia], [now - dia]], IA: [[now - 2 * dia]], S_receta: [[now - 500 * dia], [now - 3 * dia]], Chats: [], Pacientes: [],
  MailsSolicitudes: [[now - 70 * dia], [now - 65 * dia], [now - 10 * dia]], Errores: [[new Date(now - 100 * dia)], [new Date(now - 5 * dia)]]
};
ctx.__hojas = hojas; ctx.__borradas = {}; ctx.__q = '';
vm.runInContext(`ss_ = function () { return {
  getSheetByName: function (n) { return __hojas[n] ? hoja(n) : null; },
  getSheets: function () { return Object.keys(__hojas).map(hoja); } }; };
  function hoja(n) { return { getName: function () { return n; }, getLastRow: function () { return __hojas[n].length + 1; },
    getRange: function (r, c, nr) { return { getValues: function () { return __hojas[n].slice(r - 2, r - 2 + nr); } }; },
    deleteRows: function (r, k) { __borradas[n] = k; __hojas[n].splice(r - 2, k); }, deleteRow: function () {} }; }
  carpetaAdjuntos_ = function () { return { searchFiles: function (q) { __q = q; return { hasNext: function () { return false; } }; },
    getFiles: function () { throw new Error('no debería recorrer toda la carpeta'); } }; };`, ctx);
vm.runInContext('limpiezaDiaria()', ctx);
eq(ctx.__borradas, { Mensajes: 1, S_receta: 1, MailsSolicitudes: 2, Errores: 1 }, 'borra lo viejo de cada hoja con su plazo');
eq(/^modifiedDate < "\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d" and trashed = false$/.test(ctx.__q), true, 'adjuntos: busca solo los viejos');

console.log(ok + ' ok, ' + fail + ' fallas');
