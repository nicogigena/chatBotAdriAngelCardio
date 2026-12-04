const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='HORARIO_PABLO'?'9-13,16-18':k==='RECETA_CHAT'?'no':null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-11-19 10:00')}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`
var __env=[], __resp=[];
catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:'hola'}];}; iaLlamar_=function(){return __resp.shift();};
api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){}; guardarSolicitud_=function(){}; guardarPaciente_=function(){};
txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};
`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};

R(`var __modelos=[]; iaLlamar_=function(w,m,sis,t,ms,et){ __modelos.push((m&&m.id||'?')+'|'+et); return __resp.shift(); };
 PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return k==='RECETA_CHAT'?'no':null;},setProperty:function(){}};}};
 logError_=function(){}; validarAfiliado_=function(){return '';}; fichaVincular_=function(){return '';}; fichaSync_=function(){return {aviso:'',nuevos:[]};}; fichaAvisoPrevio_=function(){return '';}; preguntaVerif_=function(){return '';};
 iaCambioModelo_=function(){return IA_MODELOS.sonnet;};`);
// 1.9.385: peso y altura juntos, caídas en una pregunta (sin bastón si hace actividad física), y el aviso de urgencia por algo viejo o por la respuesta de la ficha
R(`var __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); }; sexoPorIA_=function(){return '';};`);
const ID={quien_escribe:'paciente',nombre_apellido:'Gomez Norma',nro_afiliado:'150000000001',fecha_nacimiento:'01/01/1950',atendido_dra:'no (24/11/2026)'};
const campos=cat.primera_vez.campos.map(f=>f.campo);
const hasta=(campo,extra)=>{ const o={}; for(const k of campos){ if(k===campo) break; o[k]=k==='actividad_fisica'?'Leve':'x'; } return Object.assign(o,extra||{}); };
const setC=(pv)=>R(`C.c.tramite='primera_vez'; C.c.sesion_ts=7; C.c.datos=JSON.stringify(`+JSON.stringify({identificacion:ID,primera_vez:pv})+`); delete C.c._datos;`);
const PB=(resp)=>{ ctx.__r=resp; return R('preguntaBloque_(C.c, __cat, __r)'); };
// peso y altura (caso real: "¿Cuánto pesa, aproximadamente?" y después "¿Cuánto mide de altura?")
setC(hasta('peso'));
eq(PB('¿Cuánto pesa, aproximadamente?'),'¿Cuánto pesa y cuánto mide, aunque sea aproximado? Por ejemplo: 70 kilos y 1,60 metros.','peso y altura en una pregunta');
setC(hasta('peso',{peso:'65 kg'})); eq(PB('¿Cuánto mide de altura?'),'','con el peso dado: la altura sola, como la pregunte la IA');
// caídas: pregunta abierta armada por código
setC(hasta('caida_ultimo_anio'));
eq(/^Gracias\. ¿Tuvo caídas en el último año, mareos o problemas de la vista, o usa bastón o andador\?/.test(PB('Gracias. ¿Tuvo alguna caída en el último año?')),true,'la pregunta abierta del bloque');
setC(hasta('caida_ultimo_anio',{actividad_fisica:'Moderada (gimnasio)'}));
R(`(function(){ var d=datos_(C.c); delete d.primera_vez.baston_andador; C.c.datos=JSON.stringify(d); delete C.c._datos; })()`);
// el andador se carga solo en el turno (lo probamos con la función de actividad y en pasoIA_ abajo)
eq([R(`haceActividad_('Moderada')`),R(`haceActividad_('Leve (camina todos los días)')`),R(`haceActividad_('Leve')`),R(`haceActividad_('Sedentario')`)],[true,true,false,false],'qué cuenta como actividad física');
setC(Object.assign(hasta('caida_ultimo_anio',{actividad_fisica:'Intensa'}),{baston_andador:'No (hace actividad física)'}));
const qA=PB('¿Tuvo caídas en el último año?'); eq(/caídas en el último año, mareos o problemas de la vista\?/.test(qA) && !/bastón/.test(qA),true,'sin "bastón o andador" si ya se sabe');
// lo que falta del bloque, en un solo mensaje (caso real: "¿Usa bastón o andador?" y después "¿Tiene algún problema de la vista?")
setC(Object.assign(hasta('caida_ultimo_anio'),{caida_ultimo_anio:'Si (dos caídas)',mareos:'Si'}));
eq(PB('Entiendo. Ya tengo anotado lo de las caídas. ¿Usa bastón o andador?'),'Entiendo. Ya tengo anotado lo de las caídas. Me falta saber si usa bastón o andador y si tiene algún problema de la vista. Dígame sí o no a cada una.','bastón y vista en un mensaje');
eq(PB('¿Tiene algún problema de la vista?'),'','una sola vez por charla');

// urgencia: la respuesta a la ficha y una respuesta sin síntomas no disparan el aviso
const turno=(pv,txt,resp)=>{ setC(pv); R(`__env.length=0; __resp.length=0; __errs.length=0; C.c.ia_turnos=1; C.c.urgencia_ts=0; iaHistorial_=function(){return [{role:'user',content:${JSON.stringify(txt)}}];};`);
  R(`__resp.push(`+JSON.stringify(Object.assign({listo:false,derivar:false,tramite:'primera_vez',datos:{}},resp))+`); pasoIA_(C)`);
  return R(`__env.map(function(p){return p.type==='text'?p.text.body:(p.interactive?p.interactive.body.text:'')})`); };
let sal=turno(hasta('direccion'),'Universitario',{respuesta:'Lamento que se haya caído. ¿Cuál es su dirección?',aviso_urgencia:true,pregunta_campo:'direccion'});
eq(sal.some(x=>/urgencia/.test(x)),false,'"Universitario": sin aviso de urgencia'); eq(sal.some(x=>/Lamento que se haya caído/.test(x)),false,'sin el lamento de algo viejo');
eq(R(`__errs.filter(function(e){return /^urgencia_ignorada/.test(e);}).length`),1,'queda registrado');
sal=turno(hasta('caida_ultimo_anio'),'Este año me caí dos veces, en septiembre me mareé y el mes pasado me tropecé. Por eso quería ver al neurólogo.',{respuesta:'Gracias. ¿Usa bastón o andador?',aviso_urgencia:true,datos:{caida_ultimo_anio:'Si'},pregunta_campo:'baston_andador'});
eq(sal.some(x=>/urgencia/.test(x)),false,'contestó la pregunta de caídas: sin aviso');
sal=turno(hasta('direccion'),'Me está doliendo mucho el pecho ahora',{respuesta:'Lamento que se sienta así. ¿Cuál es su dirección?',aviso_urgencia:true,pregunta_campo:'direccion'});
eq(sal.some(x=>/urgencia/.test(x)),true,'un síntoma de ahora: el aviso sale');
// andador en el turno
sal=turno(hasta('caida_ultimo_anio',{actividad_fisica:'Moderada'}),'Moderada',{respuesta:'¿Tuvo caídas en el último año, mareos o problemas de la vista, o usa bastón o andador?',pregunta_campo:''});
eq(R(`datos_(C.c).primera_vez.baston_andador`),'No (hace actividad física)','andador: No sin preguntar');
eq(sal.some(x=>/bastón/.test(x)),false,'la pregunta de caídas sin el bastón');
console.log(ok+' ok, '+fail+' fallas');
