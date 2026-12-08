// 1.9.439, caso real (datos inventados): en el primer contacto la IA preguntó "¿es un turno para usted o para otra persona?", la persona contestó
// "para mí" y al turno siguiente salió "¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?" (registro pide_dato_cargado:
// quien_escribe). La pregunta de quién escribe va una sola vez por charla, con cualquier redacción. No suma mensajes.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const props={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,__props:props,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-04 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(k){return __props[k]||'';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __sis=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(w,m,sis){ __sis.push(JSON.stringify(sis)); return __resp.shift(); }; api_=function(p){ __env.push(p.text?p.text.body:(p.interactive?p.interactive.body.text:'')); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(){}; excedeMensajes_=function(){return false;};
fichaPendiente_=function(){return {pre:{},planilla:false};}; fichaVincular_=function(){return '';}; fichaSync_=function(){return null;}; preguntaVerif_=function(){return '';};
var ID={quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'150000000000',par:'00'};
var C; function nuevo(tram, extra){ __env.length=0; __sis.length=0; var d=Object.assign({identificacion:ID}, extra||{}); C={c:{wa_id:'5491100000005',estado:'bot',consentimiento:'si',tramite:tram,datos:JSON.stringify(d),pendientes:'',ia_turnos:1,sesion_ts:7}}; }`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
R("var __errs=[]; logError_=function(w,o,c2){ __errs.push(o+'|'+c2); }; nuevo=function(tram, extra){ __env.length=0; __sis.length=0; __errs.length=0; C={c:{wa_id:'5491100000008',estado:'bot',consentimiento:'si',tramite:tram,datos:JSON.stringify(extra||{}),pendientes:'',ia_turnos:1,sesion_ts:7}}; };");
const turno=(resps,hist)=>{ ctx.__hist=hist; ctx.__rs=resps; R(`iaHistorial_=function(){return __hist;}; __env.length=0; __sis.length=0; __resp.length=0; __rs.forEach(function(x){__resp.push(x);}); pasoIA_(C); previoSuelto_(C);`); return R('__env.slice()'); };
ctx.__re=/para usted/i;
const QE=()=>R('String((datos_(C.c).identificacion||{}).quien_escribe||"")');
const P1='Bien, lo ayudo con el turno. ¿Es un turno para usted o para otra persona?', STD='¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?';
const r=(resp,datos,campo)=>({respuesta:resp,listo:false,derivar:false,tramite:'',pregunta_campo:campo||'',datos:datos||{}});

// las tres redacciones se reconocen como la misma pregunta; otras preguntas, no
eq([P1,STD,'¿Escribe por un familiar o es para usted?','¿Cómo se llama usted?','Para usted, el turno es el martes. ¿Le queda bien?'].map(x=>{ctx.__x=x;return R('QE_PREG_RE.test(__x)');}),[true,true,true,false,false],'la pregunta de quién escribe, con cualquier redacción');
eq(['para mí','Sí, soy yo','es para mi mamá','soy la cuidadora','para mí y para mi marido','hola','70 kilos'].map(x=>{ctx.__x=x;return R('quienEscribeDeTexto_(__x)');}),['paciente','paciente','familiar','cuidador','','',''],'lo que dice claro quién escribe; lo dudoso lo lee la IA');

// 1) primer contacto: la IA pregunta con sus palabras. Sale una vez y queda marcado
R("nuevo('')");
let e=turno([r(P1)],[{role:'user',content:'Hola, quiero un turno'}]);
eq([e.length,/para usted o para otra persona/.test(e[0]),R('datos_(C.c)._qeQ')],[1,true,'7'],'la primera pregunta sale (un mensaje) y queda marcada en la charla');
// 2) contesta "para mí" y la IA, sin anotarlo, repite la pregunta con la redacción de la guía: el código lo anota y la pregunta no sale de nuevo
e=turno([r(STD,{},'quien_escribe'), r('Perfecto. ¿Me dice su nombre y apellido?',{},'nombre_apellido')],[{role:'user',content:'Hola, quiero un turno'},{role:'assistant',content:P1},{role:'user',content:'para mí'}]);
eq([QE(),e.length,e.some(x=>ctx.__re.test(x))],['paciente',1,false],'no se repite: queda anotado "paciente" y sale la pregunta siguiente, en un solo mensaje');
eq(R('__errs.filter(function(x){return /^(quien_escribe_codigo|pide_dato_cargado)/.test(x);})'),['quien_escribe_codigo|paciente','pide_dato_cargado|quien_escribe'],'queda el registro de las dos cosas');
// 3) lo mismo si es para un familiar
R("nuevo('')"); turno([r(P1)],[{role:'user',content:'Hola, quiero un turno'}]);
e=turno([r(STD,{},'quien_escribe'), r('¿Cómo se llama usted?')],[{role:'assistant',content:P1},{role:'user',content:'Es para mi mamá'}]);
eq([QE(),e.some(x=>ctx.__re.test(x))],['familiar',false],'"es para mi mamá": familiar, sin repetir la pregunta');
// 4) la IA sí lo anotó y repite con otra redacción (al revés): antes pasaba el control, ahora se frena
R("nuevo('')"); turno([r(P1)],[{role:'user',content:'Hola'}]);
e=turno([r('¿Escribe por un familiar o es para usted?',{quien_escribe:'paciente'}), r('¿Me dice su nombre y apellido?',{},'nombre_apellido')],[{role:'assistant',content:P1},{role:'user',content:'mía'}]);
eq([QE(),e.length,e.some(x=>ctx.__re.test(x))],['paciente',1,false],'ya anotado y repetida con otras palabras: se frena');
// 5) no contestó la pregunta (mandó otra cosa): preguntarlo de nuevo vale, y la IA lleva el aviso de no repetir con otras palabras
R("nuevo('')"); turno([r(P1)],[{role:'user',content:'Hola'}]);
e=turno([r(STD,{},'quien_escribe')],[{role:'assistant',content:P1},{role:'user',content:'¿atienden los sábados?'}]);
eq([QE(),e.length,ctx.__re.test(e[0])],['',1,true],'sin respuesta clara no se adivina: la pregunta puede salir otra vez');
eq(/ya le preguntaste si la consulta es para quien escribe/.test(R('__sis[0]')),true,'la IA sabe que ya lo preguntó en esta charla');
// 6) primera vez que se pregunta (sin marca): no se toca nada, sale con la redacción de la guía
R("nuevo('')");
e=turno([r(STD,{},'quien_escribe')],[{role:'user',content:'para mí quiero un turno'}]);
eq([QE(),e.length,ctx.__re.test(e[0]),/ya le preguntaste/.test(R('__sis[0]'))],['',1,true,false],'la primera vez sale como siempre, aunque el mensaje diga "para mí" (lo lee la IA)');
console.log('quien_escribe_una_vez: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
