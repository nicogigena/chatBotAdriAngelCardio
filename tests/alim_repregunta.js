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
// 1.9.394, alimentación (casos reales, anonimizados): la sal iba como frecuencia ("sal todos los días": ¿mucha o poca?), "un par de veces"
// no entraba en ninguna opción, y lo que faltaba la IA lo preguntaba de a uno con botones (un mensaje cobrado por alimento).
// Ahora: semillas y aceites no son obligatorios, la sal va en cantidad, hay "2 VECES POR SEMANA" y lo que falta se repregunta una sola vez, todo junto.
const id={quien_escribe:'familiar: hija',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'no'};
const hasta=n=>R(`(function(){var o={sexo:'Femenino'}; __CAT.primera_vez.campos.forEach(function(f){ if(parseInt(f.tramo,10)<${n}) o[f.campo]=f.opciones?f.opciones.split('|')[0]:'x'; }); return o;})()`);
const pon=(pv,extra,idx)=>R(`C.c.tramite='primera_vez'; C.c.nota=''; C.c.pendientes=''; C.c.datos=${JSON.stringify(JSON.stringify(Object.assign({identificacion:Object.assign({},id,idx||{}),primera_vez:pv,_ficha_intro:'1'},extra||{})))}; delete C.c._datos;`);
const opc=k=>R(`__CAT.primera_vez.campos.filter(function(f){return f.campo==='${k}';})[0]`);
// 0) la hoja: frecuencias con "2 VECES POR SEMANA", la sal en cantidad, semillas y aceites no obligatorios
eq(opc('alim_fruta').opciones,'DIARIO|3 O MÁS VECES|2 VECES POR SEMANA|1 VEZ POR SEMANA|NUNCA','frecuencia con 2 veces por semana');
eq([opc('alim_sal').opciones,!!opc('alim_sal').obl],['BAJO|NORMAL|ELEVADO',true],'la sal: poca, normal o mucha, obligatoria');
eq([!!opc('alim_semillas').obl,!!opc('alim_aceites_saludables').obl],[false,false],'semillas y aceites no son obligatorios');
// 1) la pregunta abierta: los cinco alimentos, semillas y aceites como "si come", la sal en cantidad; escribe la hija: por la paciente
let pv=hasta(8); pon(pv);
let txt=turno({respuesta:'Gracias. ¿Cada cuánto come verduras y frutas?',listo:false,derivar:false,datos:{}},[{role:'user',content:'No fuma'}]);
eq([/¿Cada cuánto come la paciente verduras, frutas, carne roja, pescado y legumbres\?/.test(txt),/Si come semillas o usa aceite/.test(txt),/poca, normal o mucha/.test(txt)],[true,true,true],'pregunta abierta nueva');
// 2) contestó casi todo: falta la fruta (dijo "a veces") y la sal. Una sola pregunta con las dos, no una por alimento
pv=Object.assign(hasta(8),{alim_verdura:'DIARIO',alim_carne_roja:'2 VECES POR SEMANA',alim_pescado:'1 VEZ POR SEMANA',alim_legumbres:'NUNCA'}); pon(pv);
txt=turno({respuesta:'Gracias. ¿Y la fruta, cada cuánto la come?',listo:false,derivar:false,datos:{}},[{role:'user',content:'verdura todos los días, fruta a veces, carne un par de veces, pescado una vez y legumbres nunca'}]);
eq([/Me falta saber cada cuánto come la paciente frutas: todos los días, 3 o más veces por semana, 2 veces, 1 vez o nunca\./.test(txt),/¿La paciente le pone poca, normal o mucha sal a las comidas\?/.test(txt),/semilla|aceite/i.test(txt)],[true,true,false],'repregunta única con lo que falta, sin semillas ni aceites');
// 3) la segunda vez en la misma charla ya no la arma el código: la pregunta la IA (con botones)
txt=turno({respuesta:'¿Cada cuánto come fruta la paciente?',listo:false,derivar:false,datos:{}},[{role:'user',content:'depende'}]);
eq(/Me falta saber/.test(txt),false,'la repregunta es una sola vez por charla');
// 4) solo falta la sal, quien escribe es la paciente
pv=Object.assign(hasta(8),{alim_verdura:'DIARIO',alim_fruta:'DIARIO',alim_carne_roja:'1 VEZ POR SEMANA',alim_pescado:'1 VEZ POR SEMANA',alim_legumbres:'NUNCA'}); pon(pv,{},{quien_escribe:'paciente'});
txt=turno({respuesta:'Gracias. ¿Y la sal?',listo:false,derivar:false,datos:{}},[{role:'user',content:'verdura y fruta todos los días'}]);
eq(/¿Y le pone poca, normal o mucha sal a las comidas\?/.test(txt),true,'solo la sal');
// 5) camino feliz: está todo lo obligatorio (sin semillas ni aceites) y la ficha sigue con el bloque que viene, sin preguntar semillas
pv=Object.assign(hasta(8),{alim_verdura:'DIARIO',alim_fruta:'DIARIO',alim_carne_roja:'1 VEZ POR SEMANA',alim_pescado:'1 VEZ POR SEMANA',alim_legumbres:'NUNCA',alim_sal:'BAJO'}); pon(pv);
txt=turno({respuesta:'Gracias. ¿Se maneja sola con el dinero?',listo:false,derivar:false,datos:{}},[{role:'user',content:'sal poca'}]);
eq([/semilla|aceite|Me falta saber/i.test(txt),/dinero/.test(txt)],[false,true],'sin semillas ni aceites sigue la ficha');
// 6) el PDF: "2 veces por semana" en amarillo, para lo bueno y para la carne roja
R("var NUNITO_CSS='';");
const H=(campo,valor)=>R(`informeHtml_('Ana Prueba','x','',[{titulo:'S',grupos:[{titulo:'G',filas:[{campo:${JSON.stringify(campo)},etiqueta:'E',valor:${JSON.stringify(valor)}}]}]}])`);
eq([/chip y">2 veces por semana</.test(H('alim_fruta','2 VECES POR SEMANA')),/chip y">2 veces por semana</.test(H('alim_carne_roja','2 VECES POR SEMANA')),/chip g">Bajo</.test(H('alim_sal','BAJO'))],[true,true,true],'colores del PDF');
console.log(ok+' ok, '+fail+' fallas');
