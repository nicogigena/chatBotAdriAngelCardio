// 1.9.450, caso real (anonimizado): en la ficha del turno de primera vez contestó "Necesito recetas" para la levotiroxina; la IA prometió
// seguir con las recetas al terminar el turno, pero no abrió el pedido y el bot se despidió. Ahora la receta queda en la cola desde la medicación.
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
vm.runInContext(`var __rp=[]; recetaPedidaGuardar_=function(c,d,t){ __rp.push(t); d._receta_pedida={ts:Date.now(),items:[{droga:'levotiroxina'}]}; }; var __pasos=[]; recetaChatInicio_=function(ctx){ __pasos.push('receta'); botText_(ctx,'RECETA'); return true; };`,ctx);
const id={quien_escribe:'familiar: hijo',nombre_apellido:'Ana Prueba',fecha_nacimiento:'01/02/1946',nro_afiliado:'150000000000',par:'00',atendido_dra:'no'};
const hasta=n=>R(`(function(){var o={sexo:'Femenino'}; __CAT.primera_vez.campos.forEach(function(f){ if(parseInt(f.tramo,10)<${n}) o[f.campo]=f.opciones?f.opciones.split('|')[0]:'x'; }); return o;})()`);
const pon=(pv,pend,extra)=>R(`C.c.tramite='primera_vez'; C.c.nota=''; C.c.sesion_ts=1; C.c.pendientes=${JSON.stringify(pend||'')}; C.c.datos=${JSON.stringify(JSON.stringify(Object.assign({identificacion:id,primera_vez:pv,_ficha_intro:'1'},extra||{})))}; delete C.c._datos;`);
// 1) contesta "Necesito recetas": la receta queda en la cola y se guardan los remedios que nombró
let pv=hasta(4); pv.medicacion='Levotiroxina 112 mcg'; pon(pv,'');
turno({respuesta:'Gracias. ¿Y en la familia directa hubo cáncer o demencia?',listo:false,derivar:false,datos:{medicacion:'Levotiroxina 112 mcg. Necesita recetas'}},[{role:'user',content:'Necesito recetas'}]);
eq([R('C.c.pendientes'),R('__rp.length'),/Levotiroxina 112 mcg/.test(R('__rp[0]')),/receta/i.test(R('__rp[0]'))],['["receta"]',1,true,false],'la receta queda en la cola, con el remedio y sin la palabra recetas');
// 2) otro turno con lo mismo: no se repite ni se duplica
turno({respuesta:'Gracias. ¿Y diabetes?',listo:false,derivar:false,datos:{}},[{role:'user',content:'no'}]);
eq([R('C.c.pendientes'),R('__rp.length')],['["receta"]',1],'una sola vez por charla');
// 3) al cerrar el turno sigue con la receta, en el mismo turno
pv=hasta(99); pv.modalidad='Virtual'; pv.medicacion='Levotiroxina 112 mcg. Necesita recetas'; pon(pv,'["receta"]',{_recMed:1});
let txt=turno({respuesta:'Muchas gracias, ya tengo todos los datos. Pablo le asigna el turno.',listo:true,derivar:false,datos:{}},[{role:'user',content:'no'}]);
eq([R('C.c.tramite'),/Pablo le asigna el turno/.test(txt),R('C.c.pendientes')],['receta',true,''],'cierra el turno y sigue con la receta');
// 4) camino de siempre: toma y tiene recetas, no se encola nada
pv=hasta(4); pon(pv,'');
turno({respuesta:'Gracias. ¿Y en la familia?',listo:false,derivar:false,datos:{medicacion:'Enalapril. Toma, tiene recetas'}},[{role:'user',content:'Tomo y tengo recetas'}]);
eq([R('C.c.pendientes'),R('__rp.length')],['',1],'con recetas no se encola');
// 5) ya pidió la receta antes en la charla (está en la cola o en espera): no se duplica
pv=hasta(4); pon(pv,'["insumos","receta"]');
turno({respuesta:'Gracias.',listo:false,derivar:false,datos:{medicacion:'Losartán. Necesita recetas'}},[{role:'user',content:'Necesito recetas'}]);
eq(R('C.c.pendientes'),'["insumos","receta"]','no se duplica en la cola');
console.log(ok+' ok, '+fail+' fallas');
