const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='HORARIO_PABLO'?'9-13,16-18':null,setProperty(){}})},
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
 PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return null;},setProperty:function(){}};}};
 logError_=function(){}; validarAfiliado_=function(){return '';}; fichaVincular_=function(){return '';}; fichaSync_=function(){return {aviso:'',nuevos:[]};}; fichaAvisoPrevio_=function(){return '';}; preguntaVerif_=function(){return '';};`);
const ID={quien_escribe:'paciente',nombre_apellido:'Ana Perez',nro_afiliado:'150000000001',fecha_nacimiento:'01/01/1950',atendido_dra:'no (24/11/2026)'};
const salida=()=>R(`__env.map(function(p){return p.type})`);
const pv=(hasta)=>{const o={}; for(const f of cat.primera_vez.campos){ if(f.campo===hasta) break; o[f.campo]=f.opciones?f.opciones.split('|')[0]:'x'; } return o;};
const d1=pv('vac_herpes');
R(`__env.length=0; C.c.tramite='primera_vez'; C.c.ia_turnos=5; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,primera_vez:`+JSON.stringify(d1)+`});
 __resp.push({respuesta:'Gracias. ¿Se dio la de herpes zóster?',listo:false,derivar:false,pregunta_campo:'vac_herpes',tramite:'primera_vez',datos:{}}); pasoIA_(C)`);
eq(salida(),['text'],'vacuna: sin botones');
R(`C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,primera_vez:`+JSON.stringify(pv('tabaquismo'))+`});`);
R(`__env.length=0; __resp.push({respuesta:'¿Fuma o fumó alguna vez?',listo:false,derivar:false,pregunta_campo:'tabaquismo',tramite:'primera_vez',datos:{}}); pasoIA_(C)`);
eq(salida(),['interactive'],'tabaquismo sigue con botones');
console.log(ok+' ok, '+fail+' fallas');
