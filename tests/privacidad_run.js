// "Enviar aviso de privacidad" desde el hub (1.9.313) y el saludo a Pablo que no es pedir una persona
const fs = require('fs'), vm = require('vm');
let ok = 0, f = 0; const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { f++; console.log('FALLA ' + m + '\n  got: ' + A + '\n  exp: ' + B); } };
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) }, Utilities: { formatDate: () => '1' }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
vm.runInContext(`var __s=[], __api=[], __saved=0; assertOwner_=function(){}; bump_=function(){}; txt_=function(k){return k;};
botButtons_=function(x,t,b){__s.push(t+' ['+b.map(function(y){return y.id;}).join('|')+']'); return true;}; api_=function(p){__api.push(p.template.name); return {ok:true};}; out_=function(){};
var __C={wa_id:'549',estado:'humano',consentimiento:'',ultimo_in_ts:Date.now()-60000,nota:''}; chatRow_=function(){return {sh:{},row:2};}; readChat_=function(){return __C;}; saveChat_=function(){__saved++;};`, ctx);
const R = c => vm.runInContext(c, ctx);
eq(R("JSON.stringify(hubEnviarPrivacidad('549'))"), '{"ok":true,"error":""}', 'en la ventana: ok');
eq([R('__s[0]'), R('__C.estado'), R('__C.nota'), R('__saved')], ['bienvenida [acepto]', 'bot', 'consentimiento_pedido', 1], 'manda la bienvenida con Acepto y vuelve al bot');
R("__C.ultimo_in_ts=Date.now()-30*3600000; __s=[];");
eq([R("hubEnviarPrivacidad('549').ok"), R('__s.length'), R('__api[0]')], [true, 0, 'aviso_consultorio'], 'pasadas 24 h: la plantilla');
R("__C.consentimiento='2026-12-01'");
eq(R("hubEnviarPrivacidad('549').ok"), false, 'ya aceptó: no');
const Q = t => R('QUIERE_PERSONA_RE.test(' + JSON.stringify(t) + ')');
eq([Q('Hola buenas tardes Pablo mi nombre es Mirian necesito turno para mi medica de cabecera x favor!'), Q('Quiero hablar con Pablo'), Q('Pablo'), Q('pásame con la secretaria'), Q('es para una persona mayor'), Q('necesito hablar con alguien'), Q('no acepto')], [false, true, true, true, false, true, true], 'pedir una persona (el saludo a Pablo no cuenta)');
console.log(ok + ' ok, ' + f + ' fallas');
