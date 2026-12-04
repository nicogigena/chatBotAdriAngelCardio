const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='HORARIO_PABLO'?'9-13,16-18':k==='RECETA_CHAT'?'no':null,setProperty(){}})},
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
 PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return k==='RECETA_CHAT'?'no':null;},setProperty:function(){}};}};
 logError_=function(){}; validarAfiliado_=function(){return '';}; fichaVincular_=function(){return '';}; fichaSync_=function(){return {aviso:'',nuevos:[]};}; fichaAvisoPrevio_=function(){return '';}; preguntaVerif_=function(){return '';};
 iaCambioModelo_=function(){return IA_MODELOS.sonnet;};`);
// 1.9.386: derivación con varias especialidades: el motivo de cada una y si ya tiene fecha, en UN mensaje (caso real: Cardiología y Flebología en tres mensajes)
R(`var __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); };`);
const OD=(resp,d,ini)=>{ ctx.__r=resp; ctx.__d=d; return R(`JSON.stringify(ordenDerivacion_(__r, __d, __cat, ${ini?'true':'false'}))`); };
const fam={identificacion:{quien_escribe:'hija',nombre_apellido:'Lopez Clara'}};
let o=JSON.parse(OD('Bien, Natalia le va a gestionar las derivaciones. || ¿Para qué necesita Clara la derivación de Cardiología?',Object.assign({derivacion_especialista:{especialidad:'Cardiología, Flebología'}},fam),true));
eq(o.campo,'motivo','dos especialidades: pregunta el motivo');
eq(/¿Para qué necesita Clara cada derivación, cardiología y flebología\?/.test(o.texto),true,'las dos en una pregunta, con el nombre');
eq(/turno o una fecha/.test(o.texto),true,'y si ya tiene fecha, en el mismo mensaje'); eq(o.fechaJunta,true,'marca que la fecha ya se preguntó');
eq(/^Bien, Natalia le va a gestionar las derivaciones\. \|\| /.test(o.texto),true,'lo de antes queda');
o=JSON.parse(OD('¿Para qué necesita la derivación?',{derivacion_especialista:{especialidad:'Traumatología'},identificacion:{quien_escribe:'paciente'}},true));
eq(o.campo,'','una sola especialidad: como estaba (ya pregunta para qué)');
// después: la fecha no se vuelve a preguntar sola
o=JSON.parse(OD('Gracias. ¿Ya tiene un turno con los especialistas o una fecha para la que las necesite?',Object.assign({derivacion_especialista:{especialidad:'Cardiología, Flebología',motivo:'Cardiología: estudios; Flebología: várices',_fechaJunta:1}},fam),false));
eq(o.fecha,'no dijo','si no dijo fecha: queda "no dijo" y no se insiste');
console.log(ok+' ok, '+fail+' fallas');
