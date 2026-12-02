const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='MODO_PRUEBA'?'si':null})},
 Utilities:{formatDate:()=>'2026-11-19 15:00'}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`var __s=[]; botText_=function(c,t){__s.push(t);return true;}; botButtons_=function(c,t,b){__s.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;}; logMsg_=function(){}; excedeMensajes_=function(){return false;}; txt_=function(k){return k;};
var D=JSON.stringify({identificacion:{nombre_apellido:'Elsa'}});
var C={c:{wa_id:'549',estado:'humano',consentimiento:'si',tramite:'receta',datos:D,ultimo_ts:Date.now(),sesion_ts:1}};`,ctx);
const m=(t,b)=>vm.runInContext(`onInbound_(C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'x'+Math.random()},{tipo:${b?"'interactive'":"'text'"},texto:${JSON.stringify(t)},btn:${JSON.stringify(b||'')},media_id:''})`,ctx);
m('Reiniciar sin borrar','prueba_reiniciar_charla');
console.log('sin borrar ->', vm.runInContext(`[C.c.estado, C.c.consentimiento, C.c.tramite, JSON.parse(C.c.datos).identificacion.nombre_apellido, C.c.nota]`,ctx));
m('reiniciar');
console.log('todo ->', vm.runInContext(`[C.c.estado, C.c.consentimiento||'(vacío)', C.c.datos||'(vacío)', __s[__s.length-1].slice(0,40)]`,ctx));
vm.runInContext(`pruebaAviso_({c:C.c})`,ctx); console.log('botones:', vm.runInContext('__s[__s.length-1]',ctx));
// palabras clave por propiedad, con MODO_PRUEBA apagado
let ok=0,f=0; const eq=(a,b,mm)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',mm,JSON.stringify(a),'exp',JSON.stringify(b));} };
ctx.PropertiesService={getScriptProperties:()=>({getProperty:k=>({CLAVE_REINICIAR:'Reiniciar1234',CLAVE_REINICIAR_CHARLA:'Charla1234'})[k]||null})};
vm.runInContext(`try{CacheService.getScriptCache().remove('props')}catch(e){}; C.c.estado='humano'; C.c.consentimiento='si'; C.c.tramite='receta'; C.c.datos=D; C.c.sesion_ts=1; delete C.c._datos;`,ctx);
vm.runInContext(`notify_=function(){}; quitarTelFichas_=function(){}; pedirConsentimiento_=function(){__s.push('consentimiento');};`,ctx);
eq(vm.runInContext('pruebaActiva_()',ctx),false,'modo prueba apagado');
m('reiniciar');
eq(vm.runInContext('C.c.datos',ctx),vm.runInContext('D',ctx),'"reiniciar" sin modo prueba: no hace nada');
m('charla1234');
eq(vm.runInContext(`[C.c.estado, C.c.consentimiento, C.c.tramite, C.c.nota, JSON.parse(C.c.datos).identificacion.nombre_apellido]`,ctx),['bot','si','receta','charla_nueva','Elsa'],'clave charla: conserva datos');
vm.runInContext(`C.c.datos=JSON.stringify({identificacion:{nombre_apellido:'Elsa'},_test:Date.now()+100000}); delete C.c._datos;`,ctx);
m('Reiniciar1234.');
eq(vm.runInContext(`[C.c.consentimiento||'', C.c.tramite, Object.keys(JSON.parse(C.c.datos||'{}'))]`,ctx),['','',['_test']],'clave todo: borra pero mantiene el modo test');
console.log(ok+' ok, '+f+' fallas');
