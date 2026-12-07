// 1.9.421, caso real (anonimizado): la paciente aceptó varias veces con mensajes de más de una línea y recibió 8 veces el mismo recordatorio del permiso.
// También: lo que escribió después de mandar la receta, dentro de los 15 minutos, no le llegaba a Natalia.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{if(a===b)ok++; else {fa++; console.log('FALLA',m,'| got',a,'| exp',b);}};
const A=t=>ctx.consAcepta_(t);
eq(A('Si estoy de acuerdo\nQue te tengo q pasar'),true,'sí estoy de acuerdo y una pregunta');
eq(A('Acepto\nSoy Ana Pérez\nDni 1234567'),true,'acepto y los datos');
eq(A('Okey\n\nCuando van a estar en el sistema'),true,'okey y una pregunta');
eq(A('Si'),true,'sí solo');
eq(A('Sí, acepto'),true,'el texto del botón');
eq(A('Bueno ahora q debo hacer'),false,'bueno con más cosas en la misma línea: no');
eq(A('Es para recetas'),false,'el pedido: no');
eq(A('No acepto'),false,'no acepto');
eq(A('no estoy de acuerdo con eso'),false,'no estoy de acuerdo');
eq(A('Necesito los remedios, estoy de acuerdo'),true,'de acuerdo en el medio');
// lo que llega con la receta ya mandada, dentro de los 15 minutos
vm.runInContext(`var __m=[], __c={}; CacheService={getScriptCache:function(){return {get:function(k){return __c[k]||null;},put:function(k,v){__c[k]=v;}};}}; notify_=function(c,a,q,x){__m.push(x);}; botText_=function(){}; reaccionCortesia_=function(){__m.push('👍');};`,ctx);
const D=(t,ia)=>vm.runInContext(`rcDespuesDeEnviada_({c:{wa_id:'x'}},${JSON.stringify(t)},${ia})`,ctx);
D('Escribió: "me quedan pocas"',true); D('Escribió: "que sean al 100 por ciento"',true);
eq(vm.runInContext('__m.join("|")',ctx),'Escribió: "me quedan pocas"|Escribió: "que sean al 100 por ciento"','las dos le llegan a Natalia');
D('Mandó una foto',false); eq(vm.runInContext('__m[__m.length-1]',ctx),'👍','una foto dentro de los 15 minutos: 👍 como antes');
console.log(ok+' ok, '+fa+' fallas');
