// Solicitudes por gestionar (1.9.291): la cola por prioridad y "¿seguimos con lo siguiente?" al cerrar
const fs=require('fs'),vm=require('vm');
const store={}, props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},Utilities:{formatDate:()=>'30/11/2026'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const R=c=>vm.runInContext(c,ctx);
R(`var __s=[]; botText_=function(x,t){__s.push(t);return true;}; botButtons_=function(x,t,b){__s.push(t+' ['+b.map(function(y){return y.title;}).join('|')+']');return true;};
 logError_=function(){}; txt_=function(k){return TXT[k]||k;}; guardarSolicitud_=function(){}; mailSolicitud_=function(){}; pruebaAviso_=function(){}; guardarPaciente_=function(){};
 catalogo_=function(){return {identificacion:{campos:[]},primera_vez:{destino:'Pablo',campos:[]},receta:{destino:'Natalia',campos:[]},estudios:{destino:'Natalia',campos:[]},ficha_clinica:{ficha:true,campos:[]}};};`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
// la IA lee "lo más importante es la receta, y un turno"
R("var C={c:{wa_id:'549',estado:'bot',tramite:'',pendientes:'',datos:'{}'}}; var d=datos_(C.c); colaPedidos_(C.c,d,catalogo_(),{tramite:'receta',pedidos:['receta','primera_vez']});");
eq(R('C.c.pendientes'),'["primera_vez"]','la que sigue queda en la cola');
R("colaPedidos_(C.c,d,catalogo_(),{tramite:'receta',pedidos:['receta']});"); eq(R('C.c.pendientes'),'["primera_vez"]','si la IA no la vuelve a nombrar, no se pierde');
R("colaPedidos_(C.c,d,catalogo_(),{tramite:'receta',pedidos:['receta','estudios','primera_vez','ficha_clinica','inventado']});"); eq(R('C.c.pendientes'),'["estudios","primera_vez"]','orden de prioridad; sin la ficha ni trámites que no existen');
// la ficha espera la receta: la receta no entra en la cola
R("var C2={c:{wa_id:'549',estado:'bot',tramite:'ficha_clinica',pendientes:'',datos:JSON.stringify({_espera:'receta'})}}; colaPedidos_(C2.c,datos_(C2.c),catalogo_(),{tramite:'ficha_clinica',pedidos:['receta','primera_vez']});");
eq(R('C2.c.pendientes'),'["primera_vez"]','la que espera la ficha no se duplica');
// al cerrar la actual: ofrece seguir
R("C.c.tramite='receta'; C.c.pendientes='[\"primera_vez\"]'; __s=[]; cerrarTramite_(C,'receta','Listo, Natalia la gestiona.');");
eq([R('__s[1]'),R('C.c.tramite'),R('C.c.pendientes'),R('datos_(C.c)._sig.t')],['También me había pedido el turno de primera vez. ¿Seguimos con eso ahora? [Sí, sigamos|Ahora no]','','["primera_vez"]','primera_vez'],'ofrece la siguiente');
eq(R("seguirPedidoRespuesta_(C,{btn:'sig_si',tipo:'interactive',texto:'Sí, sigamos'})"),false,'"Sí": sigue la IA con el trámite puesto');
eq([R('C.c.tramite'),R('C.c.pendientes'),R('C.c.nota'),R('datos_(C.c)._sig===undefined')],['primera_vez','','',true],'empieza la siguiente');
// "Ahora no": queda anotada, sin recordatorio
R("C.c.tramite='estudios'; C.c.pendientes='[\"receta\"]'; __s=[]; cerrarTramite_(C,'estudios','Listo.');");
eq(R("seguirPedidoRespuesta_(C,{tipo:'text',texto:'ahora no'})"),true,'"ahora no"');
eq([R('__s[__s.length-1]'),R('C.c.tramite'),R('C.c.pendientes')],['Bien, queda anotado. Cuando quiera, me escribe y seguimos.','','["receta"]'],'queda en la cola');
eq(R("recordatorioChat_(Object.assign({},C.c,{consentimiento:'si',ultimo_in_ts:Date.now()-21*3600000}),2,{},Date.now(),true)"),false,'sin trámite en curso: no se le recuerda');
// otra cosa: lo lee la IA
R("C.c.tramite='estudios'; C.c.pendientes='[\"receta\"]'; cerrarTramite_(C,'estudios','Listo.');");
eq(R("seguirPedidoRespuesta_(C,{tipo:'text',texto:'una pregunta, ¿a qué hora atiende la doctora?'})"),false,'otra cosa: sigue el bot');
eq(R('datos_(C.c)._sig.t'),'receta','otra cosa: la oferta sigue en pie');
// caso real: mandó otro mensaje justo después del cierre y después tocó "Sí, sigamos"
eq(R("seguirPedidoRespuesta_(C,{btn:'sig_si',tipo:'interactive',texto:'Sí, sigamos'})"),false,'el botón tardío sigue con la receta');
eq([R('C.c.tramite'),R('C.c.pendientes')],['receta',''],'arranca la receta (antes: "Bien, queda anotado")');
// sin la oferta guardada pero con la cola: igual sigue
R("C.c.tramite=''; C.c.pendientes='[\"estudios\"]'; var dd=datos_(C.c); delete dd._sig; C.c.datos=JSON.stringify(dd); delete C.c._datos;");
eq(R("seguirPedidoRespuesta_(C,{btn:'sig_si',tipo:'interactive',texto:'Sí, sigamos'})"),false,'sin oferta, con cola: sigue');
eq(R('C.c.tramite'),'estudios','arranca la de la cola');
// ya con un trámite en curso, un "sí" escrito no es para la oferta
R("C.c.tramite='estudios'; var d3=datos_(C.c); d3._sig={t:'receta',ts:Date.now()}; C.c.datos=JSON.stringify(d3); delete C.c._datos;");
eq(R("seguirPedidoRespuesta_(C,{tipo:'text',texto:'si'})"),false,'"sí" escrito con trámite en curso: lo lee la IA');
eq(R('C.c.tramite'),'estudios','no cambia de trámite');
console.log(ok+' ok, '+f+' fallas');
