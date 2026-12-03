// Caso real (anonimizado): al pedir una derivación se le avisó de la ficha al empezar, y al terminar el pedido el bot repitió el aviso entero
// (los 4 temas, por única vez, si necesita cortar) para hacer una sola pregunta. Ahora, si ya se avisó o falta poco, una frase corta.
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
__cat.ficha_clinica={ficha:true,destino:'',campos:['peso','talla','fam_cardio','alimentacion','actividad'].map(function(k){return {campo:k,obl:true,tramo:'1',guia:'',opciones:''};})};
var __sis=[]; iaLlamar_=function(w,m,sis,h,msgs,rol){ __sis.push(rol+'|'+JSON.stringify(sis)); return __resp.shift(); }; fichaPendiente_=function(){return {pre:{},planilla:true};}; fichaDePedido_=function(){};
var DER={especialidad:'Cardiología',motivo:'control de análisis',fecha_limite:'febrero 2027',indicado_por:'nadie'};
var C; function nuevo(extra){ __s=[]; __sis=[]; var d={identificacion:ID}; d.derivacion_especialista=DER; Object.assign(d,extra||{}); C={c:{wa_id:'549',estado:'bot',tramite:'derivacion_especialista',datos:JSON.stringify(d),pendientes:'',ia_turnos:1,sesion_ts:7}}; }`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fa=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
R(`nuevo({_ficha_aviso:'7'}); __resp.push({respuesta:'Listo.',listo:true,derivar:false}); __resp.push({respuesta:'Ya tengo su solicitud. Me falta un dato de su ficha: ¿en su familia hubo enfermedades del corazón?',listo:false}); pasoIA_(C);`);
const s1=R(`__sis.filter(function(x){return /^ficha\|/.test(x);}).join('')`);
t('1) el aviso ya se dio al empezar: la IA no repite los 4 temas', /que ya le avisaste al empezar/.test(s1) && /No expliques qué es la ficha, ni los 4 temas/.test(s1) && !/y que son 4 temas/.test(s1));
R(`nuevo({}); __resp.push({respuesta:'Listo.',listo:true,derivar:false}); __resp.push({respuesta:'Ya tengo su solicitud...',listo:false}); pasoIA_(C);`);
const s2=R(`__sis.filter(function(x){return /^ficha\|/.test(x);}).join('')`);
t('2) sin aviso previo y con la ficha casi vacía: el aviso completo, como antes', /y que son 4 temas/.test(s2));
t('3) la pregunta de la fecha ya no dice "no hace falta que me lo diga"', !/no hace falta que me lo diga/.test(require('fs').readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8')));
console.log(`${ok} ok, ${fa} fallas`);
