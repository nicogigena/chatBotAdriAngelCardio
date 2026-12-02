// 1.9.320: candado por paciente, guardar el chat mezclando y turnos diferidos
const fs = require('fs'), vm = require('vm');
let ok = 0, f = 0; const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { f++; console.log('FALLA ' + m + '\n  got: ' + A + '\n  exp: ' + B); } };
const store = {}; let lockHeld = false, lockCalls = 0;
const lock = { tryLock() { lockCalls++; if (lockHeld) return false; lockHeld = true; return true; }, waitLock() { lockCalls++; if (lockHeld) throw new Error('deadlock: candado ya tomado'); lockHeld = true; }, releaseLock() { lockHeld = false; }, hasLock() { return lockHeld; } };
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
  CacheService: { getScriptCache: () => ({ get: k => store[k] || null, put: (k, v) => { store[k] = String(v); }, remove: k => { delete store[k]; } }) },
  LockService: { getScriptLock: () => lock }, Utilities: { formatDate: () => '1', sleep() {}, getUuid: () => 'u' + Math.random() }, SpreadsheetApp: { flush() {} } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
const R = c => vm.runInContext(c, ctx);
// hoja Chats en memoria
R(`var __rows=[H_CHAT.slice()]; function __fila(o){ return H_CHAT.map(function(k){ return o[k]===undefined?'':o[k]; }); }
__rows.push(__fila({wa_id:'A',estado:'bot',datos:JSON.stringify({x:1}),ultimo_ts:1})); __rows.push(__fila({wa_id:'B',estado:'bot',datos:'{}'}));
var __sh={getLastRow:function(){return __rows.length;}, getMaxColumns:function(){return 99;}, getRange:function(r,c,nr,nc){ return {getValues:function(){ return __rows.slice(r-1,r-1+nr).map(function(x){return x.slice(c-1,c-1+nc);}); }, setValues:function(v){ for(var i=0;i<v.length;i++){ for(var j=0;j<v[i].length;j++) __rows[r-1+i][c-1+j]=v[i][j]; } }}; }};
sheet_=function(n){ return __sh; };`);
// 1) candado por paciente
const tA = R("chatLock_('A', 0)");
eq([!!tA, R("chatLock_('A', 0)"), !!R("chatLock_('B', 0)"), lockHeld], [true, null, true, false], 'A tomado: A espera, B sigue; el general queda libre');
R(`chatUnlock_('A', ${JSON.stringify(tA)})`);
eq(!!R("chatLock_('A', 0)"), true, 'suelto A: se puede volver a tomar');
store['cl_A'] = 'viejo|' + (Date.now() - 400000);
eq(!!R("chatLock_('A', 0)"), true, 'un candado vencido (ejecución muerta) se libera solo');
// 2) guardar mezclando: el hub toma el chat y pone etiqueta mientras la IA piensa
R(`var C=upsertChat_('A',''); var dA=datos_(C.c); dA.y=2; C.c.datos=JSON.stringify(dA); delete C.c._datos; C.c.ultimo_ts=5;`);
R(`var cH=readChat_(__sh,2); cH.estado='humano'; var dH=JSON.parse(cH.datos); dH.z=3; cH.datos=JSON.stringify(dH); writeChat_(__sh,2,cH); __rows[1][COL_ETIQ]='Revisar Dra.';`); // la etiqueta va en su celda, como hubSetEtiqueta
R(`EN_TURNO_CHAT=true; saveChat_(C); EN_TURNO_CHAT=false;`);
const fin = R("readChat_(__sh,2)");
eq([fin.estado, fin.revisar_dra, fin.ultimo_ts, JSON.parse(fin.datos)], ['humano', 'Revisar Dra.', 5, { x: 1, y: 2, z: 3 }], 'no pisa lo del hub; datos se mezclan clave por clave');
// v1.9.330: cualquier escritura con la fila leída antes no pisa la etiqueta
R(`var cV=readChat_(__sh,2); __rows[1][COL_ETIQ]='Listo'; cV.revisar_dra=''; writeChat_(__sh,2,cV);`);
eq(R('readChat_(__sh,2).revisar_dra'), 'Listo', 'writeChat_ con la fila vieja no borra la etiqueta recién puesta');
eq([R('C.c.estado'), lockHeld], ['humano', false], 'el turno ve lo que cambió el hub; soltó el general');
// guardar otra vez después no revierte nada
R(`C.c.nota='x'; EN_TURNO_CHAT=true; saveChat_(C); EN_TURNO_CHAT=false;`);
eq([R("readChat_(__sh,2).estado"), R("readChat_(__sh,2).nota")], ['humano', 'x'], 'segundo guardado: sigue humano');
// 3) anidado: no se traba
R(`EN_TURNO_CHAT=true; var __n=conCandado_(function(){ return conCandado_(function(){ return 7; }); }); EN_TURNO_CHAT=false;`);
eq([R('__n'), lockHeld], [7, false], 'candado general anidado sin trabarse');
// 4) diferir: las marcas del mensaje viajan al turno
R(`var P=[]; var Cx={c:{wa_id:'B',_siguePedido:'receta',_datos:{a:1}},pendientes:P,mid:'m9'}; diferirIA_(Cx);`);
eq(R('JSON.stringify(P)'), JSON.stringify([{ wa: 'B', mid: 'm9', ya: true, fl: { _siguePedido: 'receta' } }]), 'diferirIA_ lleva las marcas (sin _datos)');
// 5) dos pacientes a la vez: mientras la IA le contesta a A, el turno de B no espera
R(`var cA=readChat_(__sh,2); cA.estado='bot'; cA.consentimiento='si'; writeChat_(__sh,2,cA); var cB=readChat_(__sh,3); cB.consentimiento='si'; writeChat_(__sh,3,cB);
  bump_=function(){}; met_=function(){}; logError_=function(){}; var __orden=[];
  pasoIA_=function(ctx){ __orden.push('ini '+ctx.c.wa_id); if (ctx.c.wa_id==='A') iaDiferida_({wa:'B',mid:'mb',ya:true}, LockService.getScriptLock()); __orden.push('fin '+ctx.c.wa_id); };`);
store['ult_A'] = 'ma'; store['ult_B'] = 'mb'; delete store['cl_A']; delete store['cl_B'];
R("iaDiferida_({wa:'A',mid:'ma',ya:true}, LockService.getScriptLock())");
eq(R('__orden'), ['ini A', 'ini B', 'fin B', 'fin A'], 'B se atiende mientras A todavía está en su turno');
eq([store['cl_A'] || '', store['cl_B'] || '', lockHeld], ['', '', false], 'al terminar, todo suelto');
// el mismo paciente con un turno en curso: el segundo queda en la cola (no se contesta dos veces a la vez)
R(`var __enc=[]; encolar_=function(t,o){ __enc.push(t+':'+o.wa); return true; }; pasoIA_=function(ctx){ __orden.push('A2'); iaDiferida_({wa:'A',mid:'ma',ya:true}, LockService.getScriptLock()); };`);
R("__orden=[]; iaDiferida_({wa:'A',mid:'ma',ya:true}, LockService.getScriptLock())");
eq([R('__orden'), R('__enc')], [['A2'], ['ia:A']], 'mismo paciente: el segundo a la cola');
console.log(ok + ' ok, ' + f + ' fallas');
