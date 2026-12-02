// 1.9.365, casos reales (anonimizados): pedidos en cola a la vista, seguir directo con el próximo, y la ficha en orden.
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
var __cerrar=cerrarTramite_; mailSolicitud_=function(){}; encuestaProgramar_=function(){}; pruebaAviso_=function(){}; botButtons_=function(c,t,b){ __env.push({text:{body:t+' ['+b.map(function(x){return x.title;}).join('|')+']'}}); return true; };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp,hist)=>{ R(`__env.length=0; __cerro.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };

const id={quien_escribe:'familiar: hija',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'no'};
const hasta=n=>R(`(function(){var o={sexo:'Femenino'}; __CAT.primera_vez.campos.forEach(function(f){ if(parseInt(f.tramo,10)<${n}) o[f.campo]=f.opciones?f.opciones.split('|')[0]:'x'; }); return o;})()`);
const pon=(pv,pend,extra)=>R(`C.c.tramite='primera_vez'; C.c.nota=''; C.c.pendientes=${JSON.stringify(pend||'')}; C.c.datos=${JSON.stringify(JSON.stringify(Object.assign({identificacion:id,primera_vez:pv,_ficha_intro:'1'},extra||{})))}; delete C.c._datos;`);
// 1) el aviso de cambio de tema dice lo que sigue en la cola
let pv=hasta(5); pon(pv,'["insumos","receta"]',{_av:{t:'primera_vez',tema:0,mitad:false}});
let txt=turno({respuesta:'Gracias. ¿Alguna vacuna?',listo:false,derivar:false,datos:{}},[{role:'user',content:'no'}]);
eq(/Después seguimos con los pañales o apósitos y las recetas\./.test(txt),true,'la cola va en el mismo mensaje del avance');
// 3) fuera de orden: con antecedentes familiares sin contestar, la IA preguntó por la comida
pv=hasta(5); pon(pv,'',{_av:{t:'primera_vez',tema:1,mitad:false}});
txt=turno({respuesta:'Gracias. ¿Con qué frecuencia come verdura, fruta, carne roja, pescado, legumbres, semillas y sal?',listo:false,derivar:false,datos:{alergias:'No'}},[{role:'user',content:'No'}]);
eq([/familia directa/.test(txt),/verdura/.test(txt)],[true,false],'va la pregunta de antecedentes familiares, la que toca');
pv=hasta(8); pon(pv,'',{_av:{t:'primera_vez',tema:2,mitad:true}});
txt=turno({respuesta:'Gracias. ¿Cada cuánto come verduras, frutas y carne roja?',listo:false,derivar:false,datos:{}},[{role:'user',content:'No fuma'}]);
eq(/Cada cuánto come (la paciente )?estos alimentos/.test(txt),true,'camino de siempre: alimentación cuando toca');
// 2) al cerrar, sigue directo con el próximo pedido, sin "¿Seguimos con eso ahora?"
R(`C.c.tramite='insumos'; C.c.nota=''; C.c.pendientes='["estudios"]'; C.c.datos=JSON.stringify({identificacion:${JSON.stringify(Object.assign({},id,{ficha_clinica:'si (bot)'}))},insumos:{tipo_insumo:'Pañales',descripcion:'elastizado G',domicilio_entrega:'Calle Falsa 123',peso:'60',situacion:'Crónico',incontinencia:'4',autonomia:'Dependiente',intolerancia:'No',vive_en:'En domicilio con familia'}}); delete C.c._datos;`);
R(`__resp.push({respuesta:'Listo, se lo paso a Natalia.',listo:true,derivar:false,datos:{}});`);
txt=turno({respuesta:'¿Qué estudios le pidieron?',listo:false,derivar:false,datos:{}},[{role:'user',content:'no tuvo'}]);
eq([R('C.c.tramite'),R('C.c.pendientes'),/Seguimos con eso/.test(txt),/¿Qué estudios le pidieron\?/.test(txt)],['estudios','',false,true],'cierra los pañales y sigue con los estudios en el mismo turno');
// con PEDIDO_ENCADENAR = no, vuelve la pregunta con botones
R(`var __p0=prop_; prop_=function(k){return k==='PEDIDO_ENCADENAR'?'no':'';};`);
R(`C.c.tramite='insumos'; C.c.nota=''; C.c.pendientes='["estudios"]'; C.c.datos=JSON.stringify({identificacion:${JSON.stringify(Object.assign({},id,{ficha_clinica:'si (bot)'}))},insumos:{tipo_insumo:'Pañales',descripcion:'elastizado G',domicilio_entrega:'Calle Falsa 123',peso:'60',situacion:'Crónico',incontinencia:'4',autonomia:'Dependiente',intolerancia:'No',vive_en:'En domicilio con familia'}}); delete C.c._datos;`);
txt=turno({respuesta:'Listo, se lo paso a Natalia.',listo:true,derivar:false,datos:{}},[{role:'user',content:'no tuvo'}]);
eq([R('C.c.tramite'),/Sí, sigamos/.test(txt)],['',true],'PEDIDO_ENCADENAR = no: pregunta como antes');
R('prop_=__p0;');
console.log(ok+' ok, '+fail+' fallas');
