// 1.9.428, caso real (datos inventados): al pedir recetas llegaron dos mensajes seguidos, "Antes de empezar: para pedir recetas necesitamos tener su
// ficha clínica completa…" y "Bien, Natalia le va a preparar las recetas. ¿Ya se atendió alguna vez con la Dra. Angel por PAMI?". Ahora van en uno.
// Y FICHA_OBSERVACIONES = no saca la última pregunta de la ficha cuando se hace por un pedido concreto (por defecto se pregunta, como siempre).
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const props={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,__props:props,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-04 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx); // 1.9.487: la demora se prueba en receta_demora.js
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(k){return __props[k]||'';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __sis=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(w,m,sis){ __sis.push(JSON.stringify(sis)); return __resp.shift(); }; api_=function(p){ __env.push(p.text?p.text.body:(p.interactive?p.interactive.body.text:'')); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(){}; excedeMensajes_=function(){return false;};
fichaPendiente_=function(){return {pre:{},planilla:false};}; fichaVincular_=function(){return '';}; fichaSync_=function(){return null;}; preguntaVerif_=function(){return '';};
var ID={quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'150000000000',par:'00'};
var C; function nuevo(tram, extra){ __env.length=0; __sis.length=0; var d=Object.assign({identificacion:ID}, extra||{}); C={c:{wa_id:'5491100000005',estado:'bot',consentimiento:'si',tramite:tram,datos:JSON.stringify(d),pendientes:'',ia_turnos:1,sesion_ts:7}}; }`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp,hist)=>{ ctx.__hist=hist; ctx.__r=resp; R(`iaHistorial_=function(){return __hist;}; __resp.length=0; __resp.push(__r); pasoIA_(C); previoSuelto_(C);`); return R('__env.slice()'); };
const AVISO=R("TXT.ficha_previa_receta");
const CASO='Recetas de medicamentos: Losartan 50mg / Artrodar Diacereína 50mg x 30 cápsulas / DBI AP FORTE Metformina clorhidrato 1g x 60 comprimidos';

// 1) el caso: el aviso de la ficha y la primera pregunta, en UN mensaje (antes 2)
R("nuevo('receta')");
let e=turno({respuesta:'Bien, Natalia le va a preparar las recetas. ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?',listo:false,derivar:false,tramite:'receta',datos:{}},[{role:'user',content:CASO}]);
eq(e,[AVISO+'\n\nBien, Natalia le va a preparar las recetas. ¿Ya se atendió alguna vez con la Dra. Angel por PAMI?'],'aviso de la ficha y primera pregunta: un solo mensaje');
eq(R('datos_(C.c)._ficha_aviso'),'7','el aviso queda marcado como dado en esta charla');
// 2) no se repite en el turno siguiente
R("__env.length=0");
e=turno({respuesta:'¿Ya se atendió alguna vez con la Dra. Angel por PAMI?',listo:false,derivar:false,tramite:'receta',datos:{}},[{role:'user',content:'hola?'}]);
eq(e.some(x=>/Antes de empezar/.test(x)),false,'el aviso sale una sola vez por charla');
// 3) una respuesta muy larga: no entra en un mensaje, el aviso sale antes y aparte (como hasta ahora), nunca se pierde
R("nuevo('receta')");
const larga='Le cuento cómo es. '+'Natalia prepara las recetas y se las manda por este chat. '.repeat(18)+'¿Ya se atendió alguna vez con la Dra. Angel por PAMI?';
e=turno({respuesta:larga,listo:false,derivar:false,tramite:'receta',datos:{}},[{role:'user',content:CASO}]);
eq([e.length,e[0]],[2,AVISO],'si juntos pasan de 1000 letras: dos mensajes, el aviso primero');
// 4) si el turno no manda nada más, el aviso sale solo (red de seguridad)
R("nuevo('receta'); C._previo='AVISO SUELTO'; __env.length=0; previoSuelto_(C);");
eq([R('__env.slice()'),R('C._previo')],[['AVISO SUELTO'],''],'sin otro mensaje en el turno: el aviso sale igual');
// 5) pegado a un mensaje con botones, y partido si no entra
R("nuevo('receta'); C._previo='AVISO'; __env.length=0; botButtons_(C,'¿Sigue con la misma medicación?',[{id:'a',title:'Sí'}]);");
eq(R('__env.slice()'),['AVISO\n\n¿Sigue con la misma medicación?'],'con botones: también en un solo mensaje');
// 6) camino de siempre: sin ficha pendiente no hay aviso y nada cambia
R("fichaPendiente_=function(){return null;}; nuevo('receta')");
e=turno({respuesta:'¿Ya se atendió alguna vez con la Dra. Angel por PAMI?',listo:false,derivar:false,tramite:'receta',datos:{}},[{role:'user',content:'necesito recetas'}]);
eq(e,['¿Ya se atendió alguna vez con la Dra. Angel por PAMI?'],'con la ficha completa: un mensaje, sin aviso');

// ===== FICHA_OBSERVACIONES =====
const tieneObs=c=>R(c).ficha_clinica.campos.some(f=>f.campo==='observaciones_form');
eq(tieneObs('__CAT'),true,'el campo existe en la hoja Tramites');
R("nuevo('ficha_clinica',{_espera:'receta',ficha_clinica:{}})");
eq(tieneObs('fichaSinObservaciones_(C.c,__CAT)'),true,'por defecto (si): se pregunta como hoy');
props.FICHA_OBSERVACIONES='no';
eq(tieneObs('fichaSinObservaciones_(C.c,__CAT)'),false,'no + ficha por un pedido (receta): el campo no está');
eq(tieneObs('__CAT'),true,'el catálogo de todos no se toca (la hoja Fichas y el PDF siguen igual)');
R("nuevo('ficha_clinica',{ficha_clinica:{}})");
eq(tieneObs('fichaSinObservaciones_(C.c,__CAT)'),true,'no + ficha sola (sin pedido esperando): se pregunta');
R("nuevo('primera_vez',{primera_vez:{}})");
eq(R("fichaSinObservaciones_(C.c,__CAT).primera_vez.campos.some(function(f){return f.campo==='observaciones_form';})"),true,'no + turno de primera vez: se pregunta');
// en el turno: con "no", la IA no ve el campo (no puede preguntarlo); con "si", lo ve
const casi={}; const oblig=R('__CAT').ficha_clinica.campos.filter(f=>f.obl).map(f=>f.campo); R('__CAT').ficha_clinica.campos.forEach(f=>{ if(f.campo!=='observaciones_form' && f.campo!==oblig[oblig.length-1]) casi[f.campo]='x'; }); ctx.__fc=casi; // falta el último dato obligatorio
const prompt=()=>{ R("fichaPendiente_=function(){return null;}; nuevo('ficha_clinica',{_espera:'receta',ficha_clinica:__fc,_ficha_aviso:'7'});"); turno({respuesta:'Gracias. ¿Algo más?',listo:false,derivar:false,datos:{}},[{role:'user',content:'No'}]); return R('__sis.join(" ")'); };
props.FICHA_OBSERVACIONES='no';
const pNo=prompt();
eq([pNo.length>1000,/otra observaci[oó]n para su ficha/.test(pNo)],[true,false],'FICHA_OBSERVACIONES = no: la guía de esa pregunta no está en lo que ve la IA (queda solo el nombre del campo en la lista general de trámites)');
props.FICHA_OBSERVACIONES='';
eq(/otra observaci[oó]n para su ficha/.test(prompt()),true,'por defecto: la IA ve la guía y la pregunta, como hoy');
eq(/\bFICHA_OBSERVACIONES\b/.test(R('LISTA_PROPS_')),true,'la propiedad está en LISTA_PROPS_');
console.log(ok+' ok, '+fail+' fallas');
