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
 logError_=function(){}; validarAfiliado_=function(){return '';}; fichaVincular_=function(){return '';}; fichaSync_=function(){return {aviso:'',nuevos:[]};}; fichaAvisoPrevio_=function(){return '';}; preguntaVerif_=function(){return '';};
 iaCambioModelo_=function(){return IA_MODELOS.sonnet;};`);
const ID={quien_escribe:'paciente',nombre_apellido:'Ana Perez',nro_afiliado:'150000000001',fecha_nacimiento:'01/01/1950',atendido_dra:'no (24/11/2026)',ficha_clinica:'si (planilla)'};
const salida=()=>R(`__env.map(function(p){return p.type==='text'?p.text.body:(p.interactive?p.interactive.body.text:'')})`);
// pideDatoCargado_
const D={identificacion:ID}; R(`var __D=`+JSON.stringify(D)+`;`);
eq(R(`pideDatoCargado_('¿Me podría decir su nombre completo y su número de documento?', __D, __cat, C.c)`),'dni','pide nombre y dni (dice cuál)');
eq(R(`pideDatoCargado_('¿Cuál es su número de documento?', __D, __cat, C.c)`),'dni','pide dni');
eq(R(`pideDatoCargado_('¿Qué tipo y talle de pañal usa?', __D, __cat, C.c)`),false,'pregunta normal');
eq(R(`pideDatoCargado_('¿Me indica su número de afiliado?', __D, __cat, C.c)`),'nro_afiliado','pide afiliado ya cargado');
eq(R(`pideDatoCargado_('¿Cómo se llama usted?', __D, __cat, C.c)`),false,'cómo se llama usted no se toca');
// todo junto
R(`__env.length=0; __modelos.length=0; C.c.tramite='insumos'; C.c.nota=''; C.c.ia_turnos=1; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,insumos:{tipo_insumo:'pañales'}});
 __resp.push({respuesta:'Con gusto. Natalia va a gestionar el pedido de pañales. ¿Qué tipo y talle usa?',listo:false,derivar:false,pregunta_campo:'descripcion',tramite:'insumos',datos:{}}); pasoIA_(C)`);
let sal=salida();
eq(sal.length,2,'intro + todo junto en dos mensajes');
eq(/pa[ñn]ales\. ?$/.test(sal[0])||/gestionar/.test(sal[0]),true,'intro conservada');
eq(/un solo mensaje, escrito o por audio/.test(sal[1]),true,'texto todo junto');
eq(R(`JSON.parse(C.c.datos)._junto.insumos`),'pedido','marcado pedido');
// respuesta del paciente: modelo mayor, anota varios, queda hecho
R(`__env.length=0; __modelos.length=0; __resp.push({respuesta:'Gracias. ¿Cuántos usa por día?',listo:false,derivar:false,pregunta_campo:'incontinencia',tramite:'insumos',datos:{descripcion:'elastizado grande',domicilio_entrega:'Virrey Arredondo 2462 1A',peso:'95 kg',situacion:'Crónico'}}); pasoIA_(C)`);
eq(R(`__modelos[0].indexOf('sonnet')>=0`),false,'por defecto lo reparte Haiku');
eq(R(`JSON.parse(C.c.datos)._junto.insumos`),'hecho','un solo intento');
eq(R(`JSON.parse(C.c.datos).insumos.peso`),'95 kg','anotó varios datos');
// siguiente turno: no vuelve a pedir todo junto
R(`__env.length=0; __modelos.length=0; __resp.push({respuesta:'¿Tuvo alguna alergia a algún insumo?',listo:false,derivar:false,pregunta_campo:'intolerancia',tramite:'insumos',datos:{incontinencia:'3'}}); pasoIA_(C)`);
sal=salida(); eq(sal.length,1,'ya no pide todo junto'); eq(R(`__modelos[0].indexOf('sonnet')>=0`),false,'vuelve al modelo base');
// red de seguridad: pide nombre y DNI con la ficha cargada
R(`__env.length=0; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`}); C.c.ia_turnos=1;
 __resp.push({respuesta:'Con gusto le ayudamos. ¿Me podría decir su nombre completo y su número de documento?',listo:false,derivar:false,pregunta_campo:'',tramite:'',datos:{}});
 __resp.push({respuesta:'Con gusto. ¿Qué especialista necesita ver?',listo:false,derivar:false,pregunta_campo:'',tramite:'',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/documento/i.test(x)),false,'no pide documento'); eq(sal.some(x=>/especialista/.test(x)),true,'usa la respuesta rehecha');
// si el rehacer falla también: se le saca la parte
R(`__env.length=0; __resp.length=0; __resp.push({respuesta:'Con gusto le ayudamos. ¿Me podría decir su nombre completo y su número de documento?',listo:false,derivar:false,pregunta_campo:'',tramite:'',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/documento|nombre completo/i.test(x)),false,'respaldo sin dato repetido'); eq(sal.length>=1,true,'igual contesta');
console.log(sal.join(' // '));
// charla nueva: se vuelve a ofrecer, y sin "vamos de a poco"
R(`__env.length=0; C.c.sesion_ts=999; C.c.tramite='insumos'; C.c.ia_turnos=1; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,insumos:{tipo_insumo:'pañales'},_junto:{_s:'1',insumos:'hecho'}});
 __resp.push({respuesta:'Vamos de a poco, le voy pidiendo algunos datos por partes. ¿Qué tipo y talle de pañal usa?',listo:false,derivar:false,pregunta_campo:'descripcion',tramite:'insumos',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.length,1,'charla nueva: solo el mensaje todo junto'); eq(/un solo mensaje/.test(sal[0]),true,'se vuelve a ofrecer'); eq(/de a poco/.test(sal.join(' ')),false,'sin vamos de a poco');

// pregunta lo que acaba de anotar: se rehace; y sin "Pablo" en una derivación
R(`__env.length=0; __modelos.length=0; C.c.sesion_ts=1000; C.c.tramite='derivacion_especialista'; C.c.ia_turnos=1; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});
 __resp.push({respuesta:'Lamento que tenga dolor de oído. Pablo le va a asignar el turno. ¿Para qué necesita ver al otorrinolaringólogo?',listo:false,derivar:false,pregunta_campo:'motivo',tramite:'derivacion_especialista',datos:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}});
 __resp.push({respuesta:'Gracias. Pablo le avisa. ¿Quién le indicó la derivación: la Dra. Angel, otro médico o la pide usted?',listo:false,derivar:false,pregunta_campo:'indicado_por',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/para qué necesita/i.test(x)),false,'no pregunta lo ya anotado'); eq(sal.some(x=>/indic/i.test(x)),true,'pasa al próximo dato'); eq(sal.some(x=>/Pablo/.test(x)),false,'sin Pablo en derivación');

R(`__env.length=0; __resp.length=0; C.c.tramite='derivacion_especialista'; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,derivacion_especialista:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}});
 __resp.push({respuesta:'Gracias por aclararlo. ¿Desde cuándo tiene ese dolor de oído? Por ahora, cuénteme si tiene algún otro síntoma.',listo:false,derivar:false,pregunta_campo:'',tramite:'derivacion_especialista',datos:{}});
 __resp.push({respuesta:'Gracias. ¿Quién le indicó la derivación: la Dra. Angel, otro médico o la pide usted?',listo:false,derivar:false,pregunta_campo:'indicado_por',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/desde cu|s[ií]ntoma/i.test(x)),false,'sin preguntas médicas'); eq(sal.some(x=>/indic/i.test(x)),true,'sigue con el trámite');

R(`__env.length=0; __resp.length=0; C.c.tramite='derivacion_especialista'; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,derivacion_especialista:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}});
 __resp.push({respuesta:'Disculpe, me expliqué mal. Solo necesito saber para qué quiere ver al otorrinolaringólogo, en sus palabras.',listo:false,derivar:false,pregunta_campo:'motivo',tramite:'derivacion_especialista',datos:{}});
 __resp.push({respuesta:'¿Quién le indicó la derivación: la Dra. Angel, otro médico o la pide usted?',listo:false,derivar:false,pregunta_campo:'indicado_por',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/para qu[eé] quiere/i.test(x)),false,'no repregunta un dato anotado en otro turno'); eq(sal.some(x=>/indic/i.test(x)),true,'sigue');

// primera vez con ficha completa: si no pregunta la modalidad, se corrige
R(`__env.length=0; __resp.length=0; C.c.tramite='primera_vez'; C.c.datos=JSON.stringify({identificacion:Object.assign({},`+JSON.stringify(ID)+`,{ficha_clinica:'si (bot 20/11/2026)'}),primera_vez:{}});
 __resp.push({respuesta:'Ya tengo anotado que es su primera consulta. ¿Me indica el motivo de la consulta?',listo:false,derivar:false,pregunta_campo:'',tramite:'primera_vez',datos:{}});
 __resp.push({respuesta:'¿Me cuenta el motivo?',listo:false,derivar:false,pregunta_campo:'',tramite:'primera_vez',datos:{}}); pasoIA_(C)`);
console.log('DBG', JSON.parse(R('C.c.datos')).identificacion.ficha_clinica, R(`JSON.stringify(faltantes_(__cat,JSON.parse(C.c.datos),'primera_vez').slice(0,2).map(function(x){return x.f.campo}))`)); sal=salida(); eq(sal.some(x=>/consultorio/.test(x)),true,'termina preguntando la modalidad'); eq(R(`__env.some(function(p){return p.type==='interactive'})`),true,'con botones');
// quién escribe ya cargado: no se vuelve a preguntar
R(`__env.length=0; __resp.length=0; C.c.tramite='derivacion_especialista'; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación. || ¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?',listo:false,derivar:false,pregunta_campo:'',tramite:'derivacion_especialista',datos:{especialidad:'ORL'}});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación. || ¿Para qué necesita ver al otorrino?',listo:false,derivar:false,pregunta_campo:'motivo',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/para usted/.test(x)),false,'no repregunta quién escribe');
console.log(ok+' ok, '+fail+' fallas');
