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
var C={c:{wa_id:'549',estado:'bot',tramite:'receta',datos:JSON.stringify({identificacion:ID}),pendientes:'',ia_turnos:1,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx);
R(`__resp.push({respuesta:'Ya tengo todo para su receta.',listo:true,derivar:false})`); R('pasoIA_(C)');
console.log('1) sin primera_consulta ->', R('__s[__s.length-1]').slice(0,40), '| cerró:', R('__sol.length'));
R(`__resp.push({respuesta:'Gracias. Cuando lo envíe, Natalia lo gestiona en 48 a 72 hs.',listo:true,derivar:false,datos:{primera_consulta:'No'}})`); R('pasoIA_(C)');
console.log('2) sin link en la charla ->', R('__s.slice(-2)'), '| cerró:', R('__sol.length'));
