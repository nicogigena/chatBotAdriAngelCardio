// 1.9.438, caso real (datos inventados): en un pedido de estudios mandó la foto de la orden del médico. El bot contestó "Recibimos la orden" y, en el
// mismo turno, "¿Qué estudio necesita? Puede elegir entre estas opciones". Lo que hay que pedir está en la orden y Natalia la ve en el chat:
// con la orden recibida no se pregunta el tipo de estudio. Sin orden, todo sigue igual.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='GEMINI_KEY'?'x':null,getProperties:()=>({GEMINI_KEY:'x'})})},
 Utilities:{formatDate:()=>'2026-12-08 15:30'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __s=[], __ia=0, __tipo='orden_medica', __errs=[];
registrarGemini_=function(){}; guardarAdjunto_=function(){}; notify_=function(){}; logMsg_=function(){}; excedeMensajes_=function(){return false;}; logError_=function(w,o){__errs.push(o);};
actualizarTextoMsg_=function(){}; iaActiva_=function(){return true;}; pasoIA_=function(){__ia++;}; previoSuelto_=function(){};
clasificarFoto_=function(){return __tipo;}; leerAfiliadoFoto_=function(){return '';}; botText_=function(c,t){__s.push(t);return true;}; txt_=function(k){return k;};
var ID={quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'150000000000',par:'00',verif_afiliado:'OK'};
var C;
function nuevo(tram, extra){ C={c:{wa_id:'5491100000007',estado:'bot',consentimiento:'si',tramite:tram,datos:JSON.stringify(Object.assign({identificacion:ID},extra||{})),ultimo_ts:Date.now(),sesion_ts:1},pendientes:null,mid:'m1'}; __s=[];__ia=0;__errs=[]; }
function archivo(tipo){ onInbound_(C,{timestamp:'1',id:'m1'},{tipo:tipo||'image',texto:'',btn:'',media_id:'x'}); }
function faltan(){ return faltantes_(__CAT, datos_(C.c), 'estudios').filter(function(x){return x.tramite==='estudios';}).map(function(x){return x.f.campo;}); }`,ctx);
const R=s=>vm.runInContext(s,ctx);
const E=()=>R('datos_(C.c).estudios||{}');

// 0) sin orden: el tipo de estudio se pregunta, como siempre
R("nuevo('estudios', {estudios:{}})");
eq(R('faltan()').indexOf('tipo_estudio')>=0,true,'sin orden: falta el tipo de estudio (se pregunta)');
// 1) llega la foto de la orden: el tipo queda resuelto antes de que conteste la IA
R("__tipo='orden_medica'; archivo('image')");
eq([E().tipo_estudio,E().foto_indicacion,E().estudio_detalle],['Otro estudio','Si',R('ESTUDIO_SEGUN_ORDEN')],'con la orden: Otro estudio, y el detalle dice que es lo de la orden');
eq(R('faltan()').indexOf('tipo_estudio'),-1,'ya no falta el tipo: no se pregunta');
eq(R('faltan()').indexOf('estudio_detalle'),-1,'ni el detalle');
eq([R('__ia'),R('__s.length'),R('__errs')],[1,0,['estudio_con_orden']],'la IA contesta una vez, sin ningún mensaje más del código');
// 2) el PDF de la orden, igual
R("nuevo('estudios', {estudios:{}}); archivo('document')");
eq(E().tipo_estudio,'Otro estudio','un PDF de la orden: igual');
// 3) ya había dicho qué estudio es: no se pisa
R("nuevo('estudios', {estudios:{tipo_estudio:'Perfil tiroideo'}}); archivo('image')");
eq([E().tipo_estudio,E().estudio_detalle||''],['Perfil tiroideo',''],'si ya eligió el estudio, queda el que eligió');
R("nuevo('estudios', {estudios:{estudio_detalle:'ecografía renal'}}); archivo('image')");
eq([E().tipo_estudio,E().estudio_detalle],['Otro estudio','ecografía renal'],'si ya dijo cuál es, el detalle es el suyo');
// 4) una foto que no es una orden (una caja de remedio, una foto cualquiera): sigue igual
R("nuevo('estudios', {estudios:{}}); __tipo='otra'; archivo('image')");
eq([E().tipo_estudio||'',R('faltan()').indexOf('tipo_estudio')>=0],['',true],'una foto que no es una orden: se sigue preguntando');
// 5) en otro trámite, la foto de una orden no toca nada de estudios
R("nuevo('otra_orden', {}); __tipo='orden_medica'; archivo('image')");
eq(R('datos_(C.c).estudios')===undefined,true,'en otro trámite no se anota nada en estudios');
// 6) la ficha que se hace por el pedido de estudios: la orden llega en el medio y también vale
R("nuevo('ficha_clinica', {_espera:'estudios', ficha_clinica:{peso:'70 kg'}}); archivo('image')");
eq(E().tipo_estudio,'Otro estudio','a media ficha por estudios: la orden también resuelve el tipo');
// 7) la foto no se clasificó (sin Gemini o PDF dudoso) y la IA anota foto_indicacion = Si: mergeDatos_ completa el tipo en ese turno
R("nuevo('estudios', {estudios:{indicado_por:'Otro médico'}}); var dM=datos_(C.c); var g=mergeDatos_(__CAT,dM,'estudios',{foto_indicacion:'Si'}); C.c.datos=JSON.stringify(dM); delete C.c._datos;");
eq([E().tipo_estudio,R('g.indexOf("tipo_estudio")>=0')],['Otro estudio',true],'la IA anotó que mandó la foto: el tipo queda resuelto');
// 8) dijo que no tiene la orden: se pregunta el estudio
R("nuevo('estudios', {estudios:{indicado_por:'Otro médico'}}); var dN=datos_(C.c); mergeDatos_(__CAT,dN,'estudios',{foto_indicacion:'No tiene'}); C.c.datos=JSON.stringify(dN); delete C.c._datos;");
eq([E().tipo_estudio||'',R('faltan()').indexOf('tipo_estudio')>=0],['',true],'sin la orden ("No tiene"): se pregunta qué estudio es');
console.log('estudio_con_orden: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
