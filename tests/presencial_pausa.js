// 1.9.373: diciembre 2026, sin turnos presenciales para enero (se arma la agenda 2027). Con TURNOS_PRESENCIALES = no: se ofrece virtual en diciembre
// o escribir la última semana de diciembre. Si elige presencial (o esperar), no le llega nada a Pablo, el chat queda con la etiqueta "Presencial 2027" y un solo mensaje.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'03/12/2026')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; var __P={}; prop_=function(k){return __P[k]||'';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __mail=[], __sol=[], __et=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(){return __resp.shift();}; api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
mailSolicitud_=function(ctx,t){__mail.push(t);}; guardarSolicitud_=function(c,t,e){__sol.push(t+': '+e);}; guardarPaciente_=function(){}; logError_=function(){}; excedeMensajes_=function(){return false;};
etiquetaBot_=function(w,e){__et.push(e);}; resumenSolicitud_=function(){return '';}; pruebaAviso_=function(){};
iaHistorial_=function(){return [{role:'assistant',content:'¿Le sirve uno virtual, o prefiere escribirnos la última semana de diciembre?'},{role:'user',content:'prefiero presencial, espero'}];};
var C;`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,f=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{f++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const id={quien_escribe:'paciente',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'si',fecha_nacimiento:'01/01/1950'};
const turno=(pausa,t,val,datosIA,idX)=>{ R(`__P.TURNOS_PRESENCIALES=${JSON.stringify(pausa)}; __env.length=0; __mail.length=0; __sol.length=0; __et.length=0;
  C={c:{wa_id:'5491100000011',estado:'bot',consentimiento:'si',tramite:'${t}',datos:${JSON.stringify(JSON.stringify({identificacion:idX||id,[t]:val}))},pendientes:'',ia_turnos:3,sesion_ts:1}};
  __resp.push(${JSON.stringify({respuesta:'¿Qué días y horarios puede?',tramite:t,datos:datosIA,listo:false,derivar:false,pedidos:[],notas_ficha:''})}); pasoIA_(C);`);
  return { txt:R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`), mail:R('__mail.slice()'), sol:R('__sol.slice()'), et:R('__et.slice()'), tramite:R('C.c.tramite'), ped:R('(datos_(C.c)._pedidos||[]).length') }; };

let o=turno('no','control',{motivo_control:'control de rutina'},{modalidad:'Presencial'});
eq([o.txt,o.mail,o.sol,o.et,o.tramite,o.ped],['Perfecto. Escríbanos la última semana de diciembre y le damos el turno presencial con la agenda 2027.',[],['control: presencial en pausa: tiene que volver a escribir'],['Presencial 2027'],'',0],
 'control presencial con la pausa: un solo mensaje, sin mail a Pablo, con etiqueta y sin anotarlo como pedido hecho');
o=turno('no','control',{motivo_control:'control de rutina'},{modalidad:'Virtual'});
eq([o.txt,o.mail,o.et,o.tramite],['¿Qué días y horarios puede?',[],[],'control'],'virtual: sigue como siempre (y sin la demora de 1 o 2 semanas)');
o=turno('','control',{motivo_control:'control de rutina'},{modalidad:'Presencial'});
eq([/más de un mes/.test(o.txt),o.et,o.tramite],[true,[],'control'],'sin la pausa: como siempre, con la demora presencial');
o=turno('no','primera_vez',{},{modalidad:'Presencial'},Object.assign({},id,{atendido_dra:'no'}));
eq([o.et,o.tramite],[[],'primera_vez'],'primera vez con la ficha a medias: sigue la ficha, se cierra al terminarla');
// contexto: la pregunta de la modalidad con el texto fijo
R(`__P.TURNOS_PRESENCIALES='no'; C.c.tramite='control'; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:id,control:{motivo_control:'x'}}))}; delete C.c._datos; instruccionActiva_=function(){return null;}; pabloEnHorario_=function(){return true;};`);
let cx=''; try{cx=R('contexto_(C.c,__CAT)');}catch(e){cx=String(e);}
eq(/TURNOS PRESENCIALES EN PAUSA[\s\S]*agenda 2027/.test(cx),true,'contexto: usa el texto de la pausa al preguntar la modalidad');
// 1.9.406, caso real (anonimizado): en control, con la pausa, la IA armó su propia pregunta ("¿prefiere virtual o presencial? ... el presencial hoy
// tarda más de un mes") en vez del texto de la pausa. Ahora el código la cambia por el texto de la pausa, y el botón dice "Prefiero esperar".
const pregunta=(pausa,resp)=>{ R(`__P.TURNOS_PRESENCIALES=${JSON.stringify(pausa)}; __env.length=0;
  C={c:{wa_id:'5491100000011',estado:'bot',consentimiento:'si',tramite:'control',datos:${JSON.stringify(JSON.stringify({identificacion:id,control:{motivo_control:'control de rutina'}}))},pendientes:'',ia_turnos:3,sesion_ts:1}};
  __resp.push(${JSON.stringify({respuesta:resp,tramite:'control',datos:{},listo:false,derivar:false,pedidos:[],notas_ficha:'',pregunta_campo:'modalidad'})}); pasoIA_(C);`);
  return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text+' ['+(p.interactive.action.buttons||[]).map(function(b){return b.reply.title}).join('|')+']':'');}).join(' || ')`); };
o=pregunta('no','Perfecto, gracias. Ahora, para el turno de control, ¿prefiere que la atención sea virtual o presencial? El turno virtual suele salir en 1 o 2 semanas, y el presencial hoy tarda más de un mes.');
eq(/^Perfecto, gracias\. Le cuento que en este momento la agenda[\s\S]*última semana de diciembre[\s\S]*\[Virtual\|Prefiero esperar\]$/.test(o),true,'el caso real: el texto de la pausa, con los botones de la pausa');
eq(/más de un mes|1 o 2 semanas/.test(o),false,'sin las demoras que inventó');
o=pregunta('','¿Prefiere que la atención sea virtual o presencial?');
eq(/\[Virtual\|En el consultorio\]/.test(o) && !/agenda 2027/.test(o),true,'sin la pausa: como siempre');
console.log(ok+' ok, '+f+' fallas');
