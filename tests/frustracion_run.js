// Frustración en recetas (1.9.286): el bot ofrece pasar con una persona, una vez por día
const fs=require('fs'),vm=require('vm');
const store={}, props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const R=c=>vm.runInContext(c,ctx);
R(`var __s=[], __der=[], __seg=[]; botText_=function(x,t){__s.push(t);return true;}; botButtons_=function(x,t,b){__s.push(t+' ['+b.map(function(y){return y.title;}).join('|')+']');return true;};
 logError_=function(){}; txt_=function(k){return TXT[k]||k;}; derivar_=function(c,m,t,d){c.c.estado='humano'; __der.push(d+'|'+m); if(t) __s.push(t);};
 rcSeguir_=function(c,st,pre){__seg.push(pre);};
 function chat(x){ return {c:Object.assign({wa_id:'549',estado:'bot',tramite:'receta',datos:JSON.stringify({receta:{primera_consulta:'Si'}})},x||{})}; }`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const M=t=>JSON.stringify([{role:'assistant',content:'¿Cuántas por día?'},{role:'user',content:t}]);
R("var C=chat();");
eq(R(`frustracionOfrecer_(C,${M('1 por día')})`),false,'respuesta normal: nada');
eq(R(`frustracionOfrecer_(C,${M('Ya te dije que es una por día!! no me entendés')})`),true,'frustración: ofrece');
eq(R("__s[0]"),'No se preocupe, veo que estamos teniendo inconvenientes. ¿Quiere que pase su consulta a una persona del equipo? Le va a responder por este chat en horario de atención. [Sí, con una persona|No, sigamos]','mensaje y botones');
eq(R(`frustracionOfrecer_(C,${M('no me entendés')})`),false,'una vez por día');
eq(R("frustracionRespuesta_(C,{btn:'frus_si',tipo:'interactive'})"),true,'toca Sí');
eq([R("C.c.estado"),R("__der[0]")],['humano','Natalia|se frustró con las recetas por el bot y pidió una persona'],'pasa a Natalia');
// "no" escrito: sigue con la pregunta pendiente
R("var C2=chat(); var d2=datos_(C2.c); d2._frusPend=1; C2.c.datos=JSON.stringify(d2); delete C2.c._datos; rcEstado_=function(){return {paso:'corto'};};");
eq([R("frustracionRespuesta_(C2,{tipo:'text',texto:'No, sigamos'})"),R("__seg[0]"),R("C2.c.estado")],[true,'Bien, sigamos.','bot'],'"no": sigue la receta');
R("var C3=chat(); var d3=datos_(C3.c); d3._frusPend=1; C3.c.datos=JSON.stringify(d3); delete C3.c._datos;");
eq([R("frustracionRespuesta_(C3,{tipo:'text',texto:'tomo 2 por día'})"), R("datos_(C3.c)._frusPend===undefined")],[false,true],'otra cosa: sigue el bot y se olvida el ofrecimiento');
// fuera de recetas no (por defecto); con FRUSTRACION=todo sí
R("rcEstado_=function(){return null;}; var C4=chat({tramite:'estudios',datos:'{}'});");
eq(R(`frustracionOfrecer_(C4,${M('no me entendés')})`),false,'en otro trámite no');
props.FRUSTRACION='todo'; eq(R(`frustracionOfrecer_(C4,${M('no me entendés')})`),true,'FRUSTRACION=todo: en cualquier trámite');
props.FRUSTRACION='no'; R("var C5=chat();"); eq(R(`frustracionOfrecer_(C5,${M('no me entendés')})`),false,'FRUSTRACION=no: apagado');
// caso Marina: un audio largo con "ya le dije" en el medio no es frustración; dos señales sí
props.FRUSTRACION='todo'; R("var C6=chat({tramite:'ficha_clinica',datos:'{}'});");
const largo='Me dedico a la pastelería y tengo una pequeña PyME hace muchos años. '.repeat(4)+'Y la cocina ya está, ya le dije, yo soy profesora de hacer tortas y pasteles, cocino todo yo.';
eq(R(`frustracionOfrecer_(C6,${M(largo)})`),false,'audio largo con un "ya le dije": no');
eq(R(`frustracionOfrecer_(C6,${M(largo+' Ya le dije todo esto, no me entendés')})`),true,'largo con dos señales: sí');
// "No, sigamos" fuera de una receta: sigue la IA (que lee lo que había mandado antes)
R("var C7=chat({tramite:'ficha_clinica',datos:JSON.stringify({_frusPend:1})});");
eq([R("frustracionRespuesta_(C7,{btn:'frus_no',tipo:'interactive',texto:'No, sigamos'})"), R("!!C7.c._frusNo")],[false,true],'No, sigamos: lo sigue la IA');
console.log(ok+' ok, '+f+' fallas');
