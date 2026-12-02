// Casos reales (anonimizados), 1.9.359:
// 1) Un turno fuera de cápita: dio la fecha de nacimiento (lo último que faltaba) y la IA, en vez de cerrar, preguntó "¿Y en qué le puedo ayudar hoy?".
// 2) La pregunta por la fecha salía sola ("Listo. ¿Cuál es su fecha de nacimiento?"): ahora dice para qué es y trae un ejemplo.
// 3) Mandó la foto de la credencial, el número no está en el padrón (extra cápita) y salieron tres mensajes preguntando lo mismo.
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
var __cerrar=cerrarTramite_; cerrarTramite_=function(ctx,t,r){ __cerro.push(t); };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp,hist)=>{ R(`__env.length=0; __cerro.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };
const id={quien_escribe:'paciente',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'no',ficha_clinica:'si (bot)'};
const pon=(idX,pv)=>R(`C.c.tramite='primera_vez'; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:idX,primera_vez:pv,_ficha_intro:'1'}))}; delete C.c._datos;`);
// 2) la pregunta por la fecha, con contexto
pon(id,{modalidad:'Presencial',disponibilidad:'todos los días de 12 a 20',_demora_avisada:'si'});
let txt=turno({respuesta:'Listo. ¿Cuál es su fecha de nacimiento?',listo:false,derivar:false,datos:{disponibilidad:'todos los días de 12 a 20'},pregunta_campo:'fecha_nacimiento'},[{role:'user',content:'Todos los días desde las 12 hasta las 20'}]);
eq(txt,'fecha_turno','la fecha se pide con el porqué y un ejemplo');
pon(Object.assign({},id,{quien_escribe:'familiar: hija'}),{modalidad:'Presencial',disponibilidad:'martes',_demora_avisada:'si'});
txt=turno({respuesta:'Gracias. ¿Me dice la fecha de nacimiento de su mamá?',listo:false,derivar:false,datos:{}},[{role:'user',content:'martes'}]);
eq(txt,'fecha_turno_familiar','si escribe un familiar, la de la persona que se atiende');
// 1) dio la fecha: se cierra aunque la IA no lo marque
pon(id,{modalidad:'Presencial',disponibilidad:'todos los días de 12 a 20',_demora_avisada:'si'});
txt=turno({respuesta:'Gracias. ¿Y en qué le puedo ayudar hoy?',listo:false,derivar:false,datos:{fecha_nacimiento:'07/03/1961'}},[{role:'assistant',content:'fecha_turno'},{role:'user',content:'07/03/1961'}]);
eq([R('__cerro.slice()'),txt],[['primera_vez'],''],'con la fecha, lo último que faltaba: se cierra el turno');
// camino feliz: si todavía falta algo del turno, no se cierra
pon(id,{modalidad:'Presencial',_demora_avisada:'si'});
turno({respuesta:'Gracias. ¿Qué días le quedan cómodos?',listo:false,derivar:false,datos:{fecha_nacimiento:'07/03/1961'}},[{role:'user',content:'07/03/1961'}]);
eq(R('__cerro.slice()'),[],'falta la disponibilidad: no se cierra');
// 3) la credencial fuera del padrón: no se vuelve a preguntar
R(`validarAfiliado_=function(i){ i.en_padron='no'; i.verif_afiliado='FUERA_PADRON'; return 'ok'; };`);
const pvF=R(`(function(){ var dd={identificacion:{nro_afiliado:'150000000000'}}; dd.identificacion.verif_afiliado='FUERA_PADRON'; return [preguntaVerif_(dd.identificacion)]; })()`);
eq(pvF,['verif_fuera'],'escrito a mano, fuera del padrón: se sigue preguntando (sin cambio)');
const foto=(verif)=>{ R(`validarAfiliado_=function(i){ i.verif_afiliado='${verif}'; return 'ok'; }; leerAfiliadoFoto_=function(){return '15000000000000';}; clasificarFoto_=function(){return 'credencial';};
  prop_=function(k){return k==='GEMINI_KEY'?'x':'';}; actualizarTextoMsg_=function(){}; quienHoy_=function(){return false;}; diferirIA_=function(){}; pasoIA_=function(){};
  C.c.tramite='identificacion'; C.c.datos=JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Ana Prueba'}}); delete C.c._datos; __env.length=0;
  onInbound_(C,{id:'w1',type:'image',image:{id:'M1'},timestamp:String(Math.floor(Date.now()/1000))},{tipo:'image',media_id:'M1',texto:'',btn:''});`);
  return R(`__env.map(function(p){return p.text?p.text.body:'';})`); };
eq(foto('FUERA_PADRON'),['afiliado_foto_ok','150000000000/00'],'credencial fuera del padrón: el número y nada más (antes, un tercer mensaje preguntando si es correcto)');
eq(foto('NOMBRE_DISTINTO'),['afiliado_foto_ok','150000000000/00','verif_nombre'],'si el nombre no coincide, sí se pregunta');
console.log(ok+' ok, '+fail+' fallas');
