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
// 1.9.392: arreglos del examen de la charla (como el bot) del 4 de diciembre, en el turno real
R(`var __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); }; var __ia0=iaLlamar_; iaLlamar_=function(w,m,sis,t,ms,et){ if(et==='sexo'){ __modelos.push('sexo'); return {}; } return __ia0(w,m,sis,t,ms,et); }; sexoPorIA_=function(){return '';};`);
const ID={quien_escribe:'paciente',nombre_apellido:'Ana Perez',nro_afiliado:'150000000001',fecha_nacimiento:'01/01/1950',atendido_dra:'no (24/11/2026)',ficha_clinica:'si (planilla)'};
const salida=()=>R(`__env.map(function(p){return p.type==='text'?p.text.body:(p.interactive?p.interactive.body.text:'')})`);
const turno=(tram,dat,resps)=>{ R(`__env.length=0; __resp.length=0; __modelos.length=0; __errs.length=0; C.c.sesion_ts=Date.now(); C.c.tramite='${tram}'; C.c.ia_turnos=1; C.c.datos=JSON.stringify(`+JSON.stringify(Object.assign({identificacion:ID,_junto:{_s:'1'}},dat))+`); delete C.c._datos;`);
  resps.forEach(r=>R(`__resp.push(`+JSON.stringify(Object.assign({listo:false,derivar:false,tramite:tram,datos:{}},r))+`)`)); R('pasoIA_(C)'); return salida(); };


// T2 real: en medio del control pide pañales para la mamá; Haiku dice "primero terminamos el turno" pero marca otro paciente (y a veces no pregunta nada)
const dCtl={control:{motivo_control:'presión'}};
let sal=turno('control',dCtl,[{respuesta:'Con gusto le ayudo con los pañales para su mamá. Primero terminamos con el turno de control que está en marcha, y después le pido los datos de los pañales para ella.',nuevo_paciente:true,pregunta_campo:'modalidad'},
 {respuesta:'Con gusto. Primero terminamos el turno de control y después vemos los pañales de su mamá. ¿Prefiere que la atención sea virtual o presencial?',nuevo_paciente:true,pregunta_campo:'modalidad'}]);
eq(JSON.parse(R('C.c.datos')).control,{motivo_control:'presión'},'no se borran los datos del control');
eq(R('C.c.tramite'),'control','sigue en el control');
eq(R(`__errs.filter(function(e){return /^nuevo_paciente_diferido\|/.test(e);}).length`),1,'registro: otro paciente para después');
eq(sal.some(x=>/virtual o presencial/.test(x)),true,'le llega la pregunta que sigue (la rehace el freno de "sin pregunta" que ya estaba)');
// cambia de trámite y marca otro paciente (lo dice de verdad): no se difiere
sal=turno('control',dCtl,[{respuesta:'Bien. ¿Cómo se llama su mamá?',nuevo_paciente:true,tramite:'insumos'}]);
eq(R(`__errs.filter(function(e){return /^nuevo_paciente_diferido/.test(e);}).length`),0,'pasa a otro trámite: no se difiere');
// U8 real: ya se le preguntó si se atendió; contesta "¿para cuándo tendría turno?" y Haiku pone control
R(`iaHistorial_=function(){return [{role:'user',content:'Mi tia tiene nauseas y vomitos'},{role:'assistant',content:'Lamento que su tía esté pasando por eso. Para pedirle un turno con la doctora, ¿ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'},{role:'user',content:'para cuando tendria turno?'}];};`);
sal=turno('',{identificacion:Object.assign({},ID,{atendido_dra:''})},[{respuesta:'Pablo es quien asigna los turnos. Antes necesito saber si su tía ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta.',tramite:'control'}]);
eq(R('C.c.tramite'),'','sin saber si se atendió: todavía sin trámite de turno');
eq(R(`__modelos.filter(function(x){return /turno sin saber|rehacer/.test(x);}).length`),0,'sin rehacer el turno (la llamada de "sin pregunta" es otra cosa: la respuesta real no termina en "?")');
eq(R(`__errs.filter(function(e){return /^turno_sin_saber\|control$/.test(e);}).length`),1,'registro: turno sin saber');
// Unidades
eq(R(`turnoSinSaber_({tramite:'control',respuesta:'Bien.'},'',{},'¿En qué le puedo ayudar?','Quiero un turno')`),'rehacer','no se le preguntó: se rehace (como antes)');
eq(R(`turnoSinSaber_({tramite:'control'},'',{},'¿ya se atendió con la Dra. Angel?','No, es la primera vez')`),'','ya lo dijo: nada');
eq(R(`turnoSinSaber_({tramite:'control'},'',{atendido_dra:'si'},'','')`),'','dato guardado: nada');
// 1.9.543 (Examen.gs C1 y C2): "Sí" o "No" a secas a la pregunta de si se atendió es la respuesta: no se vacía el trámite que puso la IA
const PA='Bien, Pablo le va a asignar el turno. ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?';
eq(R(`turnoSinSaber_({tramite:'control',respuesta:'Perfecto, es un control.'},'',{},${JSON.stringify(PA)},'Sí')`),'','"Sí": queda control');
eq(R(`turnoSinSaber_({tramite:'primera_vez',respuesta:'Sería su primera consulta.'},'',{},${JSON.stringify(PA)},'No')`),'','"No": queda primera vez');
// 1.9.545: el bot y Examen.gs pasan todos los mensajes del paciente juntos; cuenta el último (C1 y C2 seguían en NO)
eq(R(`turnoSinSaber_({tramite:'control',respuesta:'Es un control.'},'',{},${JSON.stringify(PA)},'Necesito un turno con mi médico de cabecera\\nSí')`),'','"Sí" después del pedido: queda control');
eq(R(`turnoSinSaber_({tramite:'primera_vez',respuesta:'Es su primera consulta.'},'',{},${JSON.stringify(PA)},'Necesito un turno\\nNo')`),'','"No" después del pedido: queda primera vez');
eq(R(`turnoSinSaber_({tramite:'control',respuesta:'Es un control.'},'',{},${JSON.stringify(PA)},'Sí\\nQuiero un turno para mi mamá')`),'vaciar','el último no contesta: se vacía como antes');
eq(R(`turnoSinSaber_({tramite:'control',respuesta:'¿Ya se atendió con la Dra. Angel?'},'',{},${JSON.stringify(PA)},'¿Qué días atiende?')`),'vaciar','otra cosa: se vacía como antes');
console.log(ok+' ok, '+fail+' fallas');
