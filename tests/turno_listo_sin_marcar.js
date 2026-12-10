// 1.9.454, caso real (datos inventados): turno de control, la paciente dio la modalidad (virtual) y después la disponibilidad, que era lo último
// que faltaba. La IA contestó "Muy bien, con esto Pablo le asigna el turno virtual. Ya casi terminamos." sin marcar listo y sin preguntar nada:
// el chat quedó ahí, sin mail a Pablo. Ahora, si la IA anotó un dato del trámite, no falta ninguno y no pregunta, se cierra (sin el "ya casi").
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
var __cerrar=cerrarTramite_, __mails=[], __errs=[]; logError_=function(w,o){__errs.push(o);}; mailSolicitud_=function(ctx,t){__mails.push(t);}; encuestaProgramar_=function(){}; pruebaAviso_=function(){}; txt_=function(k){return TXT[k]||k;};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'control',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp,hist)=>{ R(`__env.length=0; __mails.length=0; __errs.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.length=0; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };
const id={quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'si',fecha_nacimiento:'01/02/1950',verif_afiliado:'OK',ficha_clinica:'si (bot)'};
const pon=(ctl,nac)=>R(`C.c.tramite='control'; C.c.nota=''; C.c.pendientes=''; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:Object.assign({},id,nac===undefined?{}:{fecha_nacimiento:nac}),control:ctl}))}; delete C.c._datos;`);
const hist=[{role:'assistant',content:'¿Qué días y en qué horario puede?'},{role:'user',content:'De lunes a viernes de 9 a 12'}];
// 1) el caso: era lo último que faltaba
pon({motivo_control:'control de rutina',modalidad:'Virtual',_demora_avisada:'si'});
let txt=turno({respuesta:'Muy bien, con esto Pablo le asigna el turno virtual. Ya casi terminamos.',listo:false,derivar:false,datos:{disponibilidad:'Lunes a viernes de 9 a 12'}},hist);
eq(R('__mails'),['control'],'se cierra: sale el mail a Pablo');
eq([/ya casi/i.test(txt),/Pablo le asigna el turno virtual/.test(txt)],[false,true],'sin el "ya casi terminamos"');
eq(R('__errs').indexOf('listo_sin_marcar')>=0,true,'queda el registro');
eq(R('C.c.tramite'),'','el trámite queda cerrado');
// 2) todavía falta la fecha de nacimiento: no se cierra
pon({motivo_control:'control de rutina',modalidad:'Virtual',_demora_avisada:'si'},'');
txt=turno({respuesta:'Muy bien. Ya casi terminamos.',listo:false,derivar:false,datos:{disponibilidad:'Lunes a viernes de 9 a 12'}},hist);
eq([R('__mails'),R('__errs').indexOf('listo_sin_marcar')],[[],-1],'falta un dato: no se cierra');
// 3) la IA pregunta algo: no se cierra a la fuerza
pon({motivo_control:'control de rutina',modalidad:'Virtual',_demora_avisada:'si'});
txt=turno({respuesta:'Anotado. ¿Prefiere a la mañana temprano o más cerca del mediodía?',listo:false,derivar:false,datos:{disponibilidad:'Lunes a viernes de 9 a 12'}},hist);
eq(R('__mails'),[],'con pregunta: sigue la charla');
// 4) no anotó nada en este mensaje (contestó una consulta suelta): no se cierra
pon({motivo_control:'control de rutina',modalidad:'Virtual',disponibilidad:'Martes a la tarde',_demora_avisada:'si'});
txt=turno({respuesta:'La doctora atiende en el consultorio de la calle principal.',listo:false,derivar:false,datos:{}},[{role:'user',content:'Dónde queda el consultorio'}]);
eq(R('__errs').indexOf('listo_sin_marcar'),-1,'sin dato nuevo: no se cierra por esta red');
console.log('turno_listo_sin_marcar: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
