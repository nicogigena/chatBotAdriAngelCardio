const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-02 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(){return '';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __cerro=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(){return __resp.shift();}; api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(){}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var __cerrar=cerrarTramite_; mailSolicitud_=function(){}; encuestaProgramar_=function(){}; pruebaAviso_=function(){}; botButtons_=function(c,t,b){ __env.push({text:{body:t+' ['+b.map(function(x){return x.title;}).join('|')+']'}}); return true; };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
R(`reaccionCortesia_=function(){ __env.push({text:{body:'👍'}}); };`);
// 1.9.472, caso real (anonimizado, 13/12): Natalia mandó la plantilla de recetas por 3 meses, la paciente contestó "Gracias por el envío",
// después "Y muy FELICES FIESTAS" y "Gracias nuevamente" (en el historial van juntos). La IA abrió una receta con la lista de la vez anterior.
const S=(t,p)=>R(`soloCortesia_(${JSON.stringify(t)},${!!p})`);
eq(S('Gracias por el envio'),true,'gracias por el envío');
eq(S('Y muy FELICES FIESTAS\nGracias nuevamente'),true,'felices fiestas y gracias');
eq(S('Muchas gracias por las recetas, feliz año nuevo'),true,'gracias por las recetas');
eq(S('Gracias, necesito otra receta'),false,'pide otra receta: no es cortesía');
eq(S('Felices fiestas'),false,'sin palabra de agradecimiento: lo ve la IA, como antes');
const PL='Hola, le escribe Natalia del consultorio de la Dra. Angel. Ya se emitieron sus recetas por un periodo de 3 meses. Se encuentran en todas las farmacias de la red PAMI. Si tiene alguna duda, puede responder este mensaje.';
const turno=(resp,hist)=>{ R(`__env.length=0; __resp.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };
const ID={identificacion:{nombre_apellido:'Mujer Inventada Prueba',nro_afiliado:'333444555601',quien_escribe:'paciente'},_receta_ant:{ts:Date.now()-3*86400000,lista:[{droga:'Losartán',mg:'50 mg'}]}};
// 1) el "gracias" justo después de la plantilla: reacción, sin texto
R(`C.c.tramite=''; C.c.nota=''; C.c.pendientes=''; C.c.datos=${JSON.stringify(JSON.stringify(ID))};`);
eq(turno({respuesta:'De nada.',tramite:'',datos:{},listo:false},[{role:'user',content:'Necesito recetas'},{role:'assistant',content:PL},{role:'user',content:'Gracias por el envio'}]),'👍','gracias por el envío: reacción');
// 2) la IA igual abre la receta (la pregunta anterior tenía "?"): no se abre
eq(turno({respuesta:'Bien, Natalia le va a preparar las recetas.',tramite:'receta',datos:{},listo:false},[{role:'user',content:'Necesito recetas'},{role:'assistant',content:'¿Algo más?'},{role:'user',content:'Y muy FELICES FIESTAS\nGracias nuevamente'}]),'cortesia_respuesta','la IA abre receta con un gracias: no');
eq([R('C.c.tramite'),!!JSON.parse(R('C.c.datos'))._receta],['',false],'sin trámite ni receta empezada');
// 3) camino feliz: pide recetas de verdad
R(`C.c.tramite=''; recetaChatInicio_=function(ctx,t){ __env.push({text:{body:'INICIO '+t}}); };`);
const r3=turno({respuesta:'Bien, Natalia le va a preparar las recetas.',tramite:'receta',datos:{},listo:false},[{role:'user',content:'Gracias. Necesito las recetas de siempre'}]);
eq(R('C.c.tramite'),'receta','pide recetas: se abre');
// 1.9.535 (A73, caso real del 18/12): el elogio con "gracias" es cortesía; un pedido con "gracias" no
eq(S('Y muy cordial la persona que me atendió gracias'),true,'elogio con gracias: cortesía');
eq(S('Excelente atención, muchas gracias!'),true,'excelente atención: cortesía');
eq(S('gracias, ahora también necesito la receta del losartan'),false,'gracias con pedido: no es cortesía');
eq(S('la persona que me atendió me dijo que falta un papel'),false,'un dato sobre la atención: no es cortesía');
eq(S('Muy buena la atención de la gente, gracias'),true,'buena atención de la gente: cortesía');
console.log('cortesia_fiestas: '+ok+' ok, '+fail+' falla(s)');
