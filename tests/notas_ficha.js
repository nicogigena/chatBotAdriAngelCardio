// 1.9.367: notas para la ficha. Ejemplo de Nico: abren con "Mi padre vive solo y no puede tomar su medicación, necesita un turno urgente".
// Antes eso se perdía (la IA ve los últimos 14 mensajes) y en "Cómo vive" se le volvía a preguntar.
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
var __cerrar=cerrarTramite_; mailSolicitud_=function(){}; encuestaProgramar_=function(){}; pruebaAviso_=function(){}; var __sys=''; var __ia0=iaLlamar_; iaLlamar_=function(wa,m,sys,t,msgs,rol){ __sys=JSON.stringify(sys); return __ia0(wa,m,sys,t,msgs,rol); };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp,hist)=>{ R(`__env.length=0; __cerro.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };

const id={quien_escribe:'familiar: hijo',nombre_apellido:'Pedro Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'no'};
R(`C.c.tramite=''; C.c.nota=''; C.c.pendientes=''; C.c.datos=JSON.stringify({identificacion:${JSON.stringify(id)}}); delete C.c._datos;`);
turno({respuesta:'Entiendo. ¿Ya se atendió con la Dra. Angel?',listo:false,derivar:false,tramite:'primera_vez',datos:{},notas_ficha:'vive solo; no puede tomar la medicación solo'},[{role:'user',content:'Mi padre vive solo y no puede tomar su medicación, necesita un turno urgente'}]);
eq(R('JSON.parse(C.c.datos)._notas'),['vive solo; no puede tomar la medicación solo'],'la nota queda guardada aunque la ficha no empezó');
turno({respuesta:'¿Cuánto pesa su papá?',listo:false,derivar:false,datos:{sexo:'Masculino'},notas_ficha:'Vive solo; no puede tomar la medicación solo'},[{role:'user',content:'hombre'}]);
eq(R('JSON.parse(C.c.datos)._notas.length'),1,'no se repite');
turno({respuesta:'¿Y la altura?',listo:false,derivar:false,datos:{peso:'70'},notas_ficha:''},[{role:'user',content:'70'}]);
eq(R('JSON.parse(C.c.datos)._notas.length'),1,'vacío no suma nada');
eq(/notas para la ficha\): vive solo; no puede tomar la medicación solo/.test(R('__sys')),true,'en la ficha, la IA ve las notas con las reglas');
eq(/Me contó que vive solo/.test(R('__sys')),true,'y la regla de nombrarla en la pregunta de bloque');
// al cerrar la ficha, las notas se borran
R(`var dX=JSON.parse(C.c.datos); dX.primera_vez=dX.primera_vez||{}; C.c.datos=JSON.stringify(dX); delete C.c._datos; __cerrar(C,'primera_vez','Listo.');`);
eq(R('JSON.parse(C.c.datos)._notas'),undefined,'cerrada la ficha, no quedan notas');
// con la ficha completa no se guardan
R(`C.c.tramite='receta'; C.c.datos=JSON.stringify({identificacion:${JSON.stringify(Object.assign({},id,{ficha_clinica:'si (bot)'}))}}); delete C.c._datos;`);
R(`notasFichaGuardar_(datos_(C.c),'usa bastón')`);
eq(R('datos_(C.c)._notas'),undefined,'ficha completa: no se guardan notas');
console.log(ok+' ok, '+fail+' fallas');
