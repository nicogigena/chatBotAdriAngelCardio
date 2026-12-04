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
// 1.9.383: el freno de "pregunta lo que ya está anotado" (antes solo quedaba en Errores) y la medicación del turno, que no es repetir
R(`var __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); }; var __ia0=iaLlamar_; iaLlamar_=function(w,m,sis,t,ms,et){ if(et==='sexo'){ __modelos.push('sexo'); return {}; } return __ia0(w,m,sis,t,ms,et); }; sexoPorIA_=function(){return '';};`);
const ID={quien_escribe:'paciente',nombre_apellido:'Ana Perez',nro_afiliado:'150000000001',fecha_nacimiento:'01/01/1950',atendido_dra:'no (24/11/2026)',ficha_clinica:'si (planilla)'};
const salida=()=>R(`__env.map(function(p){return p.type==='text'?p.text.body:(p.interactive?p.interactive.body.text:'')})`);
const turno=(tram,dat,resps)=>{ R(`__env.length=0; __resp.length=0; __modelos.length=0; __errs.length=0; C.c.sesion_ts=Date.now(); C.c.tramite='${tram}'; C.c.ia_turnos=1; C.c.datos=JSON.stringify(`+JSON.stringify(Object.assign({identificacion:ID,_junto:{_s:'1'}},dat))+`); delete C.c._datos;`);
  resps.forEach(r=>R(`__resp.push(`+JSON.stringify(Object.assign({listo:false,derivar:false,tramite:tram,datos:{}},r))+`)`)); R('pasoIA_(C)'); return salida(); };

// a) el modelo de base vuelve a preguntar lo mismo: se prueba una vez más con el mayor, y queda anotado que se frenó
let sal=turno('derivacion_especialista',{derivacion_especialista:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}},[
 {respuesta:'¿Para qué necesita ver al otorrinolaringólogo?',pregunta_campo:'motivo'},
 {respuesta:'¿Para qué la necesita?',pregunta_campo:'motivo'},
 {respuesta:'¿Quién le indicó la derivación: la Dra. Angel, otro médico o la pide usted?',pregunta_campo:'indicado_por'}]);
eq(sal.some(x=>/para qué/i.test(x)),false,'no le llega la pregunta repetida'); eq(sal.some(x=>/Quién le indicó/.test(x)),true,'le llega la del próximo dato');
eq(R(`__modelos.filter(function(x){return /ya anotado/.test(x);}).length`),2,'dos intentos: base y mayor');
eq(R(`__errs.filter(function(e){return /^pregunta_anotado_frenada\\|motivo$/.test(e);}).length`),1,'registro: frenada');
// b) los dos intentos repiten: sale igual y queda anotado que llegó al paciente
sal=turno('derivacion_especialista',{derivacion_especialista:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}},[
 {respuesta:'¿Para qué necesita ver al otorrinolaringólogo?',pregunta_campo:'motivo'},
 {respuesta:'¿Para qué la necesita?',pregunta_campo:'motivo'},{respuesta:'¿Me dice para qué?',pregunta_campo:'motivo'}]);
eq(R(`__errs.filter(function(e){return /^pregunta_anotado_salio\\|motivo$/.test(e);}).length`),1,'registro: salió igual');

// c) medicación del turno (caso real, anonimizado): contó el remedio pero no si necesita recetas. Preguntar lo de las recetas no es repetir
const resps=[{respuesta:'Anoté el Clonazepam. ¿Va a necesitar que le hagamos recetas de ese remedio?',pregunta_campo:'medicacion'},{respuesta:'¿Qué días y horarios puede?',pregunta_campo:'disponibilidad'}];
sal=turno('primera_vez',{primera_vez:{modalidad:'virtual',medicacion:'Clonazepam 0,25 por vértigo'}},resps);
eq(R(`__errs.filter(function(e){return /^pregunta_anotado/.test(e);}).length`),0,'sin freno: la pregunta de las recetas sale');
eq(R(`__modelos.filter(function(x){return /ya anotado/.test(x);}).length`),0,'no se rehace'); eq(sal.some(x=>/necesitar que le hagamos recetas/.test(x)),true,'le llega la pregunta de las recetas');
// d) ya dijo si necesita recetas: ahí sí es repetir
sal=turno('primera_vez',{primera_vez:{modalidad:'virtual',medicacion:'Clonazepam 0,25, necesita receta'}},resps.concat([{respuesta:'¿Qué días puede?',pregunta_campo:'disponibilidad'}]));
eq(R(`__errs.filter(function(e){return /^pregunta_anotado\\|medicacion/.test(e);}).length`),1,'con lo de las recetas dicho: se frena');

// e) pide_dato_cargado dice qué dato era (antes salía vacío)
sal=turno('insumos',{insumos:{tipo_insumo:'pañales'}},[{respuesta:'Perfecto. ¿Me indica su número de documento?',pregunta_campo:''},{respuesta:'¿Qué talle de pañal usa?',pregunta_campo:'descripcion'}]);
eq(R(`__errs.filter(function(e){return /^pide_dato_cargado\\|/.test(e);})`),['pide_dato_cargado|dni'],'el registro dice el campo');
console.log(ok+' ok, '+fail+' fallas');
