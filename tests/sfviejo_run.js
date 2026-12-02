const fs=require('fs'),vm=require('vm');
const store={}; const logs=[];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},Utilities:{formatDate:()=>'2026-11-19 15:00',sleep(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},SpreadsheetApp:{flush(){}}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__l=logs;
vm.runInContext(`var __s=[]; api_=function(p){__s.push(1); return {ok:true,id:'w'};}; logMsg_=function(){}; logError_=function(w,o){__l.push(o);}; alerta_=function(){}; txt_=function(k){return TXT[k]||k;}; excedeMensajes_=function(){return false;}; met_=function(){}; bump_=function(){}; saveChat_=function(){};
 var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'ficha_clinica',ultimo_ts:Date.now(),sesion_ts:1,datos:'{}',ultimo_texto:'Bot: ¿Cuál es su dirección?'},pendientes:[],mid:'x'};
 pasoIA_=function(cx){ cx.pendientes.push(1); }; marcarSeguirFicha_(C.c);`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),JSON.stringify(b));} };
const msg=(t,btn)=>vm.runInContext(`C.pendientes=[]; onInbound_(C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'i'+Math.random()},{tipo:${btn?"'interactive'":"'text'"},texto:${JSON.stringify(t)},btn:${JSON.stringify(btn||'')},media_id:''}); C.pendientes.length`,ctx);
eq(JSON.parse(vm.runInContext('C.c.datos',ctx))._sf,'pend','marcado');
eq(msg('Pero me dijo Pablo que ya la tenían!!!'),1,'mensaje normal va a la IA');
eq(JSON.parse(vm.runInContext('C.c.datos',ctx))._sf,'retomo','charla retomada');
vm.runInContext("C.c.ultimo_texto='Bot: ¿Hasta qué nivel estudió?'",ctx);
eq([msg('Sí, sigamos','sf_si'),vm.runInContext('__s.length',ctx),logs.indexOf('boton_viejo')>=0],[0,0,true],'botón viejo: no contesta');
eq(JSON.parse(vm.runInContext('C.c.datos',ctx))._sf,undefined,'limpio');
// tocado a tiempo: sigue normal
vm.runInContext('marcarSeguirFicha_(C.c)',ctx); eq(msg('Sí, sigamos','sf_si'),1,'a tiempo: sigue');
// escribió algo y el bot todavía no contestó: el botón sí se toma
vm.runInContext('marcarSeguirFicha_(C.c)',ctx); msg('una pregunta'); eq(msg('Sí, sigamos','sf_si'),1,'sin respuesta del bot en el medio: se toma');
// Listo viejo con la lista ya armada
vm.runInContext("rcGuardar_(C.c,{lista:[],cola:[],paso:'confirmar',adjs:[]}); C.c.ultimo_texto='Bot: Remedio 1 de 2: Losartán. ¿Está bien?'",ctx);
eq(msg('Listo, es todo','rc_listo'),0,'listo viejo: no se contesta');
console.log(ok+' ok, '+f+' fallas');
