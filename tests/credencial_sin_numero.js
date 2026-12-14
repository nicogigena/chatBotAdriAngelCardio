// A21 (1.9.480): dos fotos de la credencial sin número leído: la segunda vez se pide escrito o el DNI, no otra foto. Datos inventados.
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
R(`nuevo({nro_afiliado:'',par:'',verif_afiliado:''}); __ocr='';`);
R('foto()');
var it1=R('__s.join(" || ")');
eq(/No llego a leer bien el número/.test(it1), true, 'primera foto: pide otra foto o escribirlo');
R('__s=[]; foto()');
const it2=R('__s.join(" || ")');
eq(/Tampoco llego a leer/.test(it2) && /DNI/.test(it2), true, 'segunda foto: pide escrito o el DNI');
eq(R('__errs.indexOf("credencial_sin_numero")>=0'), true, 'registro credencial_sin_numero');
R('__s=[]; foto()');
eq(/DNI/.test(R('__s.join(" || ")')), true, 'tercera foto: igual');
// Otra charla: vuelve a empezar la cuenta
R(`var dd=datos_(C.c); C.c.sesion_ts=2; __s=[]; foto();`);
eq(/No llego a leer bien el número/.test(R('__s.join(" || ")')), true, 'otra charla: primera vez otra vez');
console.log(ok+' ok, '+fail+' falla'); if(fail) process.exitCode=1;
