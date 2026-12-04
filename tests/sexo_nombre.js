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
// 1.9.384: el sexo se deduce también por el nombre (Nico: preguntarle el sexo a una señora que se llama María es ridículo). Solo si es ambiguo se pregunta.
R(`var __errs=[]; logError_=function(){}; var __sx=[]; var __ia0=iaLlamar_; iaLlamar_=function(w,m,sis,t,ms,et){ if(et==='sexo'){ __sx.push({sis:sis,txt:ms[0].content}); return __sxR.shift()||{}; } return __ia0(w,m,sis,t,ms,et); }; var __sxR=[];`);
// a) la consulta corta lleva el nombre y permite deducirlo
R(`__sxR.push({sexo:'Femenino'})`);
eq(R(`sexoPorIA_('549',[{role:'user',content:'hola, quiero un turno'}],'PEREZ MARIA ESTER')`),'Femenino','por el nombre: Femenino');
eq(R(`/Nombre de la persona atendida: PEREZ MARIA ESTER/.test(__sx[0].txt)`),true,'el nombre va en la consulta');
eq(R(`/por el NOMBRE/.test(__sx[0].sis) && !/NO lo deduzcas por el nombre/.test(__sx[0].sis)`),true,'ya no prohíbe el nombre');
eq(R(`/ambiguo/.test(__sx[0].sis)`),true,'si es ambiguo: desconocido');
R(`__sxR.push({sexo:'desconocido'})`); eq(R(`sexoPorIA_('549',[{role:'user',content:'hola'}],'GOMEZ GUADALUPE')`),'','ambiguo: queda para preguntar');
// b) en el turno: se carga solo y no se pregunta
const ID={quien_escribe:'paciente',nombre_apellido:'Gomez Norma Beatriz',nro_afiliado:'150000000001',fecha_nacimiento:'01/01/1950'};
R(`__env.length=0; __resp.length=0; __sx.length=0; C.c.sesion_ts=Date.now(); C.c.tramite='primera_vez'; C.c.ia_turnos=1; C.c.datos=JSON.stringify(`+JSON.stringify({identificacion:ID,_junto:{_s:'1'},primera_vez:{modalidad:'virtual'}})+`); delete C.c._datos; __sxR.push({sexo:'Femenino'});
 __resp.push({respuesta:'¿Cuál es su peso aproximado?',listo:false,derivar:false,tramite:'primera_vez',pregunta_campo:'peso',datos:{}}); pasoIA_(C)`);
eq(R(`datos_(C.c).primera_vez.sexo`),'Femenino','anotado sin preguntar');
eq(R(`/Gomez Norma Beatriz/.test(__sx[0].txt)`),true,'con el nombre del paciente');
const sal=R(`__env.map(function(p){return p.type==='text'?p.text.body:(p.interactive?p.interactive.body.text:'')})`);
eq(sal.some(x=>/sexo/i.test(x)),false,'no le pregunta el sexo');
console.log(ok+' ok, '+fail+' fallas');
