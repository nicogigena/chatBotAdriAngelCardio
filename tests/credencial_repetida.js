// 1.9.442, caso real (datos inventados): pidió turno, el bot le preguntó la modalidad (el texto largo de la pausa), el paciente mandó otra vez la foto
// de la credencial, y el bot volvió a mostrarle el número leído y repitió el mismo texto largo palabra por palabra. Con el número ya verificado, otra
// credencial no se vuelve a leer ni a verificar, y la pregunta pendiente sale en su versión corta.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const props={GEMINI_KEY:'x',TURNOS_PRESENCIALES:'no'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,__props:props,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props})},
 Utilities:{formatDate:()=>'2026-12-08 15:30'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(k){return __props[k]||'';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __s=[], __ia=0, __tipo='credencial', __ocr='', __leyo=0, __errs=[], __hist=[], __ctxIA='';
registrarGemini_=function(){}; guardarAdjunto_=function(){}; notify_=function(){}; logMsg_=function(){}; excedeMensajes_=function(){return false;}; logError_=function(w,o){__errs.push(o);};
actualizarTextoMsg_=function(){}; iaActiva_=function(){return true;}; pasoIA_=function(c){__ia++; __cred=!!c.c._credRep;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; previoSuelto_=function(){}; var __cred=false;
clasificarFoto_=function(){return __tipo;}; leerAfiliadoFoto_=function(){__leyo++;return __ocr;}; txt_=function(k){return TXT[k]||k;};
api_=function(p){ __s.push(p.text?p.text.body:(p.interactive?p.interactive.body.text+' ['+(p.interactive.action.buttons||[]).map(function(b){return b.reply.title;}).join('|')+']':'')); return {ok:true,id:'w'}; };
validarAfiliado_=function(id){id.verif_afiliado=__verif;return 'ok';}; guardarPaciente_=function(){}; iaHistorial_=function(){return __hist;}; var __verif='OK';
var FICHA={peso:'70 kg'};
var C;
function nuevo(idExtra, tram, datosT){ var id=Object.assign({quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'15000000000100',par:'00',verif_afiliado:'OK',atendido_dra:'si'},idExtra||{}); var d={identificacion:id}; if(tram) d[tram]=datosT||{};
  C={c:{wa_id:'5491100000009',estado:'bot',consentimiento:'si',tramite:tram||'',datos:JSON.stringify(d),ultimo_ts:Date.now(),sesion_ts:1},pendientes:null,mid:'m1'}; __s=[];__ia=0;__leyo=0;__errs=[];__cred=false; }
function foto(){ onInbound_(C,{timestamp:'1',id:'m1'},{tipo:'image',texto:'',btn:'',media_id:'x'}); }
// el turno de control con todo cargado menos la modalidad
function soloFaltaModalidad(){ var d=datos_(C.c); d.control=d.control||{}; __CAT.control.campos.forEach(function(f){ if(f.campo!=='modalidad' && !/turno/i.test(String(f.tramo||'')) ) d.control[f.campo]='x'; }); var g=0; while(g++<40){ var fa=faltantes_(__CAT,d,'control')[0]; if(!fa||fa.f.campo==='modalidad') break; var dst=fa.tramite; d[dst]=d[dst]||{}; d[dst][fa.f.campo]='x'; } C.c.datos=JSON.stringify(d); delete C.c._datos; return (faltantes_(__CAT,d,'control')[0]||{f:{}}).f.campo; }`,ctx);
const R=s=>vm.runInContext(s,ctx);
const PAUSA=R('TXT.turnos_pausa_modalidad'), CORTA=R('TXT.turnos_pausa_modalidad_corta');

// 1) el caso: número verificado, ya se le preguntó la modalidad (texto largo) y manda otra vez la credencial
R("nuevo({}, 'control')");
eq(R('soloFaltaModalidad()'),'modalidad','(arnés) lo único que falta es la modalidad');
ctx.__hist=[{role:'user',content:'Quiero un turno de control'},{role:'assistant',content:PAUSA},{role:'user',content:'[envió una foto]'}];
R("__ocr='15000000000100'; foto()");
eq([R('__leyo'),R('__ia')],[0,0],'no se vuelve a leer la credencial ni se llama a la IA');
eq(R('__s.length'),1,'un solo mensaje (antes: el aviso de lectura, el número y el texto largo de nuevo)');
eq([R('__s[0]').indexOf('Ya tengo su credencial, gracias. '+CORTA)===0, R('__s[0]').indexOf(PAUSA)<0, R('__s[0]').length<PAUSA.length/2],[true,true,true],'agradece y repite la pregunta en la versión corta, no el texto largo');
eq(/\[.*Virtual.*\]/.test(R('__s[0]')),true,'con los botones de la modalidad');
eq(R('__errs'),['credencial_repetida'],'queda el registro');
// 2) número en duda (no figura en el padrón), ya confirmado, y la foto trae el MISMO número: tampoco se repite la verificación
R("nuevo({verif_afiliado:'FUERA_PADRON',verif_preguntado:'si'}, 'control'); soloFaltaModalidad(); __verif='FUERA_PADRON'; __ocr='15000000000100'; foto()");
eq([R('__leyo'),R('__s.length'),R('__s[0]').indexOf('Ya tengo su credencial')===0],[1,1,true],'mismo número que ya confirmó: se lee, pero no se muestra ni se verifica de nuevo');
// 3) número en duda y la foto trae OTRO: se corrige, como siempre
R("nuevo({verif_afiliado:'FUERA_PADRON',verif_preguntado:'si'}, 'control'); soloFaltaModalidad(); __verif='OK'; __ocr='15000000000200'; foto()");
eq([R('C.c.datos').indexOf('15000000000200')>=0, R('__s[0]')===R('TXT.afiliado_foto_ok')],[true,true],'otro número: lo corrige y se lo muestra (como antes)');
// 4) lo pendiente no es la modalidad: contesta la IA, avisada de no comentar la credencial y de repetir corto
R("nuevo({}, 'control'); __verif='OK';"); ctx.__hist=[{role:'assistant',content:'¿Cuál es el motivo de la consulta?'},{role:'user',content:'[envió una foto]'}];
R("foto()");
eq([R('__leyo'),R('__ia'),R('__cred'),R('__s.length')],[0,1,true,0],'otra pregunta pendiente: una sola respuesta, de la IA, con el aviso');
eq(/no la comentes, no repitas el número ni la verificación/.test(R("JSON.stringify(systemIA_(C.c,__CAT))")),true,'el aviso está en lo que lee la IA');
// 5) la modalidad todavía no se preguntó en esta charla: no se inventa la pregunta corta, sigue la IA
R("nuevo({}, 'control'); soloFaltaModalidad();"); ctx.__hist=[{role:'user',content:'[envió una foto]'}];
R("foto()");
eq([R('__s.length'),R('__ia')],[0,1],'sin la pregunta hecha antes: contesta la IA (que hace la pregunta completa)');
// 6) sin número todavía: la credencial se lee como siempre
R("nuevo({nro_afiliado:'',verif_afiliado:''}); __ocr='15000000000100'; foto()");
eq([R('__leyo'),R('__s[0]')===R('TXT.afiliado_foto_ok')],[1,true],'primera credencial: se lee y se muestra el número');
console.log('credencial_repetida: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
