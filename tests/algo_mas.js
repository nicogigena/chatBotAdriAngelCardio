// 1.9.446, caso real (datos inventados): se cerró "quiere mandar sus controles de presión"; a la noche mandó la foto con un comentario
// importante, la IA contestó "Le paso la foto y su comentario a Pablo" y no le llegó nada a nadie. Al otro día salió el recordatorio de
// "datos pendientes" sin que se le hubiera preguntado nada. Ahora: 1) lo que manda después de cerrar le llega a la misma persona,
// 2) una promesa de la IA sin solicitud cerrada avisa igual, 3) sin pregunta del bot no hay recordatorio.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const cache={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},
 CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v;},remove:k=>{delete cache[k];}})},
 Utilities:{formatDate:()=>'21'}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=x=>vm.runInContext(x,ctx);
R(`var __avisos=[], __env=[], __msgs=[];
 notify_=function(ctx,a,d,e){__avisos.push({asunto:a,destino:d,extra:e});}; logError_=function(){};
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t){__env.push(t);return true;}; writeChat_=function(){};
 ultimosMsgs_=function(){return __msgs;}; txt_=function(k){return TXT[k]||k;};
 var __cat={otra_consulta:{destino:'Pablo',campos:[{campo:'detalle',obl:true}]},estudios:{destino:'Natalia',campos:[]},receta:{destino:'Natalia',campos:[]}};
 function __chat(o){ return Object.assign({wa_id:'5490000000001',estado:'bot',tramite:'',nota:'',datos:JSON.stringify({_pedidos:[{t:'otra_consulta',ts:Date.now()-2*3600000}]})},o||{}); }`);
const A=(c,u,resp)=>{ R('__avisos=[]'); ctx.__u=u; ctx.__r=resp; ctx.__c=c; return R("var __x=algoMasOPromesa_({c:__c},__cat,[{role:'assistant',content:'¿Algo más?'},{role:'user',content:__u}],__r); ({x:__x,av:__avisos,tr:__c.tramite,nota:__c.nota})"); };
// 1) el caso real: foto con comentario 2 h después de cerrar
let o=A(R("__chat({tramite:'otra_consulta'})"),'[envió una foto] Aquí está el control de mi presión. Al mediodía me baja mucho, tomo 1/2 a la mañana y 1/2 a la tarde.','Gracias por mandarlo. Le paso la foto y su comentario a Pablo junto con su consulta.');
eq([o.x,o.av.length,o.av[0]&&o.av[0].destino,o.av[0]&&o.av[0].asunto,o.tr,o.nota],[true,1,'Pablo','Mandó algo más','','cerrado:otra_consulta'],'foto después de cerrar: aviso a Pablo, sin trámite abierto');
eq(/turno|otra/.test(o.av[0].extra)&&/foto o archivo/.test(o.av[0].extra)&&/1\/2 a la mañana/.test(o.av[0].extra),true,'el aviso lleva lo que escribió y que mandó foto');
// cortesía o mensaje corto: nada
o=A(R("__chat()"),'Muy bien ! Eso haré.','Perfecto, cuando quiera.'); eq([o.x,o.av.length],[false,0],'cortesía corta después de cerrar: sin aviso');
// el bot pregunta algo (empieza otra cosa): nada
o=A(R("__chat()"),'quiero pedir un turno para la semana que viene si puede ser','¿Lo prefiere virtual o presencial?'); eq(o.x,false,'con pregunta del bot: no es algo más');
// otro trámite empezado: nada por el camino 1
o=A(R("__chat({tramite:'estudios'})"),'necesito la orden para un análisis de sangre de rutina por favor','Anotado, Natalia se la gestiona.'); eq(o.av.length,0,'con otro trámite empezado: no va como algo más');
// pasadas 24 h: no es algo más
o=A(R("__chat({datos:JSON.stringify({_pedidos:[{t:'otra_consulta',ts:Date.now()-30*3600000}]})})"),'les mando los valores de esta semana para que los vea la doctora','Gracias, quedan en el chat.'); eq(o.x,false,'pasadas 24 h y sin promesa: nada');
// 2) promesa sin solicitud cerrada
o=A(R("__chat({datos:'{}'})"),'les mando los valores de esta semana para que los vea la doctora','Gracias, se lo paso a Natalia para que lo revise.'); eq([o.x,o.av[0]&&o.av[0].destino,o.av[0]&&o.av[0].asunto],[true,'Natalia','Mensaje para el equipo'],'promesa a Natalia: aviso a Natalia');
o=A(R("__chat({datos:'{}'})"),'un saludo para la doctora','Con gusto le hago llegar su saludo a la Dra. Angel.'); eq([o.x,o.av[0]&&o.av[0].destino],[true,'Pablo'],'promesa sin nombre: a Pablo');
o=A(R("__chat({datos:'{}',tramite:'receta'})"),'les mando los valores de esta semana para que los vea la doctora','Le paso a Natalia la lista.'); eq(o.x,false,'en la receta no (tiene su propio camino)');
o=A(R("__chat({datos:'{}'})"),'les mando los valores de esta semana para que los vea la doctora','Cuando me diga el nombre, se lo paso a Pablo. ¿Cómo se llama?'); eq(o.x,false,'promesa con pregunta: todavía no');
// tope: 4 avisos cada 6 h
for(let i=0;i<5;i++) o=A(R("__chat({datos:'{}',wa_id:'5490000000009'})"),'un saludo grande para la doctora y gracias por todo','Le hago llegar su saludo.');
eq(o.x,false,'más de 4 avisos en 6 h: no sigue mandando');
// 3) recordatorio: sin pregunta no sale
const now=Date.now(), base={estado:'bot',consentimiento:'si',tramite:'otra_consulta',ultimo_texto:'Bot: Con gusto le hago llegar su saludo',ultimo_in_ts:String(now-21*3600000),recordatorio_ts:'',datos:'{}'};
ctx.__base=base;
R("__msgs=[{dir:'in',autor:'paciente',texto:'Un saludo'},{dir:'out',autor:'bot',texto:'Con gusto le hago llegar su saludo a la Dra. Angel. Que tenga buena noche.'}]; __env=[]");
eq([R("recordatorioChat_(Object.assign({wa_id:'1'},__base),2,null,"+now+",true)"),R("recordatorioChat_(Object.assign({wa_id:'1'},__base),2,null,"+now+",false)"),R('__env.length')],[true,false,0],'sin pregunta del bot: no sale el recordatorio');
R("__msgs=[{dir:'out',autor:'bot',texto:'Gracias. Para terminar, ¿me dice qué necesita consultar con la doctora en pocas palabras?'}]; __env=[]");
eq([R("recordatorioChat_(Object.assign({wa_id:'1'},__base),2,null,"+now+",false)"),R('__env.length')],[true,1],'con pregunta (aunque ultimo_texto venga cortado): sale');
console.log(ok+' ok, '+fail+' fallas');
