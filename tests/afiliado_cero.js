// 1.9.371: hay afiliados que empiezan con 0 (04…, 06…, 09…). El paciente escribe 11 números (el 0 de adelante "no cuenta") y, si no estaba
// en el padrón, el bot contestaba "Ese número no parece el de afiliado" (un mensaje de más). Si empieza con 2 a 9, se carga con el 0 adelante.
const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},Utilities:{formatDate:()=>'03/12/2026'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
vm.runInContext(`var __P={'061234567890':[{par:'00',dni:'1',nombre:'PRUEBA ANA',nac:'01/01/1950',tipo:'DNI'}]}; padron_=function(){return __P;}; logError_=function(){}; var __sent=[]; botText_=function(x,t){__sent.push(t);}; txt_=function(k){return '['+k+']';};`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,'got',JSON.stringify(a),'exp',JSON.stringify(b));} };
const PIDE='¿Me indica su número de afiliado de PAMI? En la credencial es el número de abajo, donde dice N° AFILIADO';
const run=(user,id)=>{ ctx.__c={wa_id:'1',datos:JSON.stringify({identificacion:id||{nombre_apellido:'Ana Prueba'}}),_ctxExtra:[]}; ctx.__sent.length=0; ctx.__m=[{role:'assistant',content:PIDE},{role:'user',content:user}]; vm.runInContext('afiliadoEscrito_({},__c,__m)',ctx); return [JSON.parse(ctx.__c.datos).identificacion.nro_afiliado||'', ctx.__sent.slice()]; };
eq(run('45098765432'),['045098765432',[]],'empieza con 4, no está en el padrón: se carga con el 0, sin repreguntar');
eq(run('95098765432/00'),['095098765432',[]],'con el parentesco: igual');
eq(run('61234567890'),['061234567890',[]],'está en el padrón con el 0: se carga (como antes)');
eq(run('15098765432'),['',['[afiliado_invalido]']],'empieza con 1: le falta un número de verdad, se le pide de nuevo (como antes)');
eq(run('05098765432'),['',['[afiliado_invalido]']],'ya escribió el 0 y le falta otro: se le pide de nuevo');
eq(run('150987654321/00'),['150987654321',[]],'12 números: como siempre');
console.log(ok+' ok, '+f+' fallas');
