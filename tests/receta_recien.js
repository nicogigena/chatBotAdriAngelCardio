// Caso real (anonimizado): la paciente mandó su primera receta por el chat, leyó "hay remedios nuevos o cambios" y contestó
// "no hay ningún remedio nuevo, la Dra. ya me hizo esa receta". El bot le arrancó otra receta ("La última vez pidió..."). Ahora no.
const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty(){}})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'x')}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`var __s=[], __sol=[], __resp=[], __link=false;
catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:'hola'}];}; iaLlamar_=function(){return __resp.shift();}; linkEnviado_=function(){return __link;};
botText_=function(c,t){__s.push(t);return true;}; botButtons_=function(c,t,b){__s.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;}; notify_=function(){}; guardarSolicitud_=function(c,t,e){__sol.push(t);}; guardarPaciente_=function(){}; pruebaAviso_=function(){};
txt_=function(k){return '['+k+']';};
var ID={quien_escribe:'paciente',nombre_apellido:'Carlos Gimenez',fecha_nacimiento:'09/04/1920',nro_afiliado:'232323232323',par:'01',mail:'no tiene'};
var C, __avisos=[]; notify_=function(ctx,a,d,x){__avisos.push(a);};
function nuevo(ant){ __s=[]; __sol=[]; __avisos=[]; var d={identificacion:ID,receta:{primera_consulta:'Si'}}; if(ant) d._receta_ant=ant; C={c:{wa_id:'549',estado:'bot',tramite:'receta',datos:JSON.stringify(d),pendientes:'',ia_turnos:1,sesion_ts:1}}; }
var LISTA=[{droga:'Atorvastatina',mg:'20 mg',forma:'comprimidos',x_caja:'30',cajas:'1'},{droga:'Prontal',forma:'cápsulas',x_caja:'30',cajas:'1'}];`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fa=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
R(`nuevo({ts:Date.now()-5*60000,primera:true,lista:LISTA}); iaHistorial_=function(){return [{role:'user',content:'No hay ningún remedio nuevo, la doctora ya me hizo la receta del Prontal'}];}; __resp.push({respuesta:'Está bien, es solo porque es la primera vez por este chat. No tiene que hacer nada.',listo:false,derivar:false}); pasoIA_(C);`);
t('1) recién mandada: no arranca otra receta', !/La última vez|preparar las recetas/.test(R('__s.join(" ")')) && !R('rcEstado_(C.c)'));
t('2) contesta lo de la IA', /primera vez por este chat/.test(R('__s.join(" ")')));
t('2b) la receta queda cerrada y Natalia recibe lo que escribió, sin un mensaje de más', R('C.c.tramite')==='' && R('C.c.nota')==='cerrado:receta' && R('__avisos.length')===1 && R('__s.length')===1);
R(`__resp.push({respuesta:'Gracias a usted.',listo:false,derivar:false}); iaHistorial_=function(){return [{role:'user',content:'muchas gracias'}];}; C.c.tramite='receta'; pasoIA_(C);`);
t('2c) un "gracias" después no le manda otro mail a Natalia', R('__avisos.length')===1);
R(`iaHistorial_=function(){return [{role:'user',content:'hola'}];};`);
const cx=R('contexto_(C.c,__cat)');
t('3) el contexto le explica que fue la primera por el chat', /RECETA YA ENVIADA/.test(cx) && /primera receta por este chat/.test(cx));
R(`nuevo({ts:Date.now()-5*60000,primera:false,lista:LISTA});`);
t('4) si no fue la primera, no dice lo de la primera', /RECETA YA ENVIADA/.test(R('contexto_(C.c,__cat)')) && !/primera receta por este chat/.test(R('contexto_(C.c,__cat)')));
R(`nuevo({ts:Date.now()-40*86400000,primera:true,lista:LISTA}); __resp.push({respuesta:'Bien.',listo:false,derivar:false}); pasoIA_(C);`);
t('5) la anterior es de hace más de un día: arranca la receta como siempre', /preparar las recetas/.test(R('__s.join(" ")')) && !/RECETA YA ENVIADA/.test(R('contexto_(C.c,__cat)')));
console.log(`${ok} ok, ${fa} fallas`);
