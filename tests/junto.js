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
const ID={quien_escribe:'paciente',nombre_apellido:'Ana Perez',nro_afiliado:'150000000001',fecha_nacimiento:'01/01/1950',atendido_dra:'no (24/11/2026)',ficha_clinica:'si (planilla)'};
const salida=()=>R(`__env.map(function(p){return p.type==='text'?p.text.body:(p.interactive?p.interactive.body.text:'')})`);
// pideDatoCargado_
const D={identificacion:ID}; R(`var __D=`+JSON.stringify(D)+`;`);
eq(R(`pideDatoCargado_('¿Me podría decir su nombre completo y su número de documento?', __D, __cat, C.c)`),'dni','pide nombre y dni (dice cuál)');
eq(R(`pideDatoCargado_('¿Cuál es su número de documento?', __D, __cat, C.c)`),'dni','pide dni');
eq(R(`pideDatoCargado_('¿Qué tipo y talle de pañal usa?', __D, __cat, C.c)`),false,'pregunta normal');
eq(R(`pideDatoCargado_('¿Me indica su número de afiliado?', __D, __cat, C.c)`),'nro_afiliado','pide afiliado ya cargado');
eq(R(`pideDatoCargado_('Bien, Ernesto. Ya tengo su número de afiliado. Ahora, ¿en qué le puedo ayudar?', __D, __cat, C.c)`),false,'dice que ya lo tiene: no lo pide');
eq(R(`pideDatoCargado_('¿Cómo se llama usted?', __D, __cat, C.c)`),false,'cómo se llama usted no se toca');
// todo junto
R(`__env.length=0; __modelos.length=0; C.c.tramite='insumos'; C.c.nota=''; C.c.ia_turnos=1; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,insumos:{tipo_insumo:'pañales'}});
 __resp.push({respuesta:'Con gusto. Natalia va a gestionar el pedido de pañales. ¿Qué tipo y talle usa?',listo:false,derivar:false,pregunta_campo:'descripcion',tramite:'insumos',datos:{}}); pasoIA_(C)`);
let sal=salida();
// v1.9.343: cada mensaje se paga, así que la intro y el pedido de "todo junto" van en un solo mensaje (si no pasan de 1000 letras)
eq(sal.length,1,'intro + todo junto en un solo mensaje');
eq(/gestionar/.test(sal[0]),true,'intro conservada');
eq(/un solo mensaje, escrito o por audio/.test(sal[0]),true,'texto todo junto');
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
sal=salida(); eq(sal.some(x=>/para qué necesita/i.test(x)),false,'no pregunta lo ya anotado'); eq(sal.some(x=>/indic|turno|fecha/i.test(x)),true,'pasa al próximo dato'); eq(sal.some(x=>/Pablo/.test(x)),false,'sin Pablo en derivación');

R(`__env.length=0; __resp.length=0; C.c.tramite='derivacion_especialista'; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,derivacion_especialista:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}});
 __resp.push({respuesta:'Gracias por aclararlo. ¿Desde cuándo tiene ese dolor de oído? Por ahora, cuénteme si tiene algún otro síntoma.',listo:false,derivar:false,pregunta_campo:'',tramite:'derivacion_especialista',datos:{}});
 __resp.push({respuesta:'Gracias. ¿Quién le indicó la derivación: la Dra. Angel, otro médico o la pide usted?',listo:false,derivar:false,pregunta_campo:'indicado_por',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/desde cu|s[ií]ntoma/i.test(x)),false,'sin preguntas médicas'); eq(sal.some(x=>/indic/i.test(x)),true,'sigue con el trámite');

R(`__env.length=0; __resp.length=0; C.c.tramite='derivacion_especialista'; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`,derivacion_especialista:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}});
 __resp.push({respuesta:'Disculpe, me expliqué mal. Solo necesito saber para qué quiere ver al otorrinolaringólogo, en sus palabras.',listo:false,derivar:false,pregunta_campo:'motivo',tramite:'derivacion_especialista',datos:{}});
 __resp.push({respuesta:'¿Quién le indicó la derivación: la Dra. Angel, otro médico o la pide usted?',listo:false,derivar:false,pregunta_campo:'indicado_por',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/para qu[eé] quiere/i.test(x)),false,'no repregunta un dato anotado en otro turno'); eq(sal.some(x=>/indic/i.test(x)),true,'sigue');

// primera vez con ficha completa: si no pregunta la modalidad, se corrige
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite='primera_vez'; C.c.datos=JSON.stringify({identificacion:Object.assign({},`+JSON.stringify(ID)+`,{ficha_clinica:'si (bot 20/11/2026)'}),primera_vez:{}});
 __resp.push({respuesta:'Ya tengo anotado que es su primera consulta. ¿Me indica el motivo de la consulta?',listo:false,derivar:false,pregunta_campo:'',tramite:'primera_vez',datos:{}});
 __resp.push({respuesta:'¿Me cuenta el motivo?',listo:false,derivar:false,pregunta_campo:'',tramite:'primera_vez',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/consultorio/.test(x)),true,'termina preguntando la modalidad'); eq(R(`__env.some(function(p){return p.type==='interactive'})`),true,'con botones');
// quién escribe ya cargado: no se vuelve a preguntar
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite='derivacion_especialista'; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación. || ¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?',listo:false,derivar:false,pregunta_campo:'',tramite:'derivacion_especialista',datos:{especialidad:'ORL'}});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación. || ¿Para qué necesita ver al otorrino?',listo:false,derivar:false,pregunta_campo:'motivo',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/para usted/.test(x)),false,'no repregunta quién escribe');
// modalidad inventada: la IA anota "Presencial" sin que se haya hablado; no se guarda y se pregunta
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite='primera_vez'; C.c.datos=JSON.stringify({identificacion:Object.assign({},`+JSON.stringify(ID)+`,{ficha_clinica:'si (bot 20/11/2026)'}),primera_vez:{}});
 iaHistorial_=function(){return [{role:'assistant',content:'¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'},{role:'user',content:'Primera consulta'}];};
 __resp.push({respuesta:'Ya tenemos cargados sus datos. ¿Qué días y horarios le quedan más cómodos?',listo:false,derivar:false,pregunta_campo:'',tramite:'primera_vez',datos:{modalidad:'Presencial'}});
 __resp.push({respuesta:'¿Qué días le quedan cómodos?',listo:false,derivar:false,pregunta_campo:'',tramite:'primera_vez',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(R(`String((JSON.parse(C.c.datos).primera_vez||{}).modalidad||'')`),'','modalidad inventada no se guarda'); eq(sal.some(x=>/consultorio/.test(x)),true,'pregunta la modalidad');
// si la persona la dijo, sí se guarda
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.datos=JSON.stringify({identificacion:Object.assign({},`+JSON.stringify(ID)+`,{ficha_clinica:'si (bot 20/11/2026)'}),primera_vez:{}});
 iaHistorial_=function(){return [{role:'assistant',content:'La doctora prefiere que la primera consulta sea en persona, en el consultorio. ¿Puede venir, o la prefiere virtual?'},{role:'user',content:'Sí'}];};
 __resp.push({respuesta:'Gracias. ¿Qué días y horarios le quedan más cómodos?',listo:false,derivar:false,pregunta_campo:'',tramite:'primera_vez',datos:{modalidad:'Presencial'}}); pasoIA_(C)`);
eq(R(`String((JSON.parse(C.c.datos).primera_vez||{}).modalidad||'')`),'Presencial','"sí" a la pregunta de modalidad se guarda');
// contexto: identificación completa y sin trámite -> no preguntar quién escribe
R(`delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:Object.assign({mail:'a@b.com',dni:'1'},`+JSON.stringify(ID)+`)});`);
eq(/identificaci[oó]n ya est[aá] completa/.test(R(`contexto_(C.c,__cat)`)),true,'contexto avisa identificación completa');
// pregunta sin pregunta_campo un dato que acaba de anotar ("¿Para qué especialidad...? Ya me indicó otorrino"): se rehace
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});
 iaHistorial_=function(){return [{role:'assistant',content:'¿En qué le puedo ayudar?'},{role:'user',content:'Necesito una derivación con un otorrinolaringólogo por dolor de oído'}];};
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación. Antes necesito unos datos.|¿Para qué especialidad es la derivación? Ya me indicó otorrinolaringología, ¿es correcto?',listo:false,derivar:false,pregunta_campo:'',tramite:'derivacion_especialista',datos:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación. || ¿Quién le indicó la derivación?',listo:false,derivar:false,pregunta_campo:'indicado_por',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/especialidad/.test(x)),false,'no pregunta la especialidad anotada'); eq(sal.some(x=>/indic|turno|fecha/.test(x)),true,'pasa a quién la indicó');
eq(R(`preguntaMedica_('¿Hace cuánto tiene la molestia?')`),true,'hace cuánto tiene: pregunta médica');
// se pregunta y se contesta sola ("¿para qué la necesita? Ya me dijo que es por dolor de oído"): se rehace
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación.|¿Me indica para qué la necesita? Ya me dijo que es por dolor de oído, así que lo anoto como motivo.',listo:false,derivar:false,pregunta_campo:'',tramite:'derivacion_especialista',datos:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación. || ¿Quién le indicó la derivación?',listo:false,derivar:false,pregunta_campo:'indicado_por',tramite:'derivacion_especialista',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/ya me dijo/i.test(x)),false,'no se contesta sola'); eq(sal.some(x=>/indic|turno|fecha/.test(x)),true,'pasa a quién la indicó (2)');
R(`delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});`); eq(/derivacion_especialista: especialidad, motivo/.test(R(`contexto_(C.c,__cat)`)),true,'contexto con el orden de cada trámite');
// derivación sin motivo que salta a "quién le indicó": se cambia por la pregunta del motivo del primero; motivo de relleno no se guarda
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar las derivaciones. Antes necesito unos datos.|¿Quién le indicó las derivaciones al cardiólogo y al traumatólogo?',listo:false,derivar:false,pregunta_campo:'indicado_por',tramite:'derivacion_especialista',datos:{especialidad:'Cardiología y Traumatología',motivo:'no indicado'}}); pasoIA_(C)`);
sal=salida(); eq(/¿Para qué necesita cada derivación, cardiología y traumatología\? Dígamelo por separado/.test(sal[sal.length-1]),true,'pregunta el motivo de las dos juntas (1.9.386)'); eq(R(`String((JSON.parse(C.c.datos).derivacion_especialista||{}).motivo||'')`),'','motivo de relleno no se guarda');
// recién empieza la derivación con especialidad y motivo dichos: si hace una pregunta médica o repregunta el motivo, va la del próximo dato de la hoja
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});
 __resp.push({respuesta:'Bien, Natalia le va a gestionar la derivación. Antes necesito unos datos.|¿Me cuenta si el dolor de oído es desde hace poco o hace tiempo?',listo:false,derivar:false,pregunta_campo:'',tramite:'derivacion_especialista',datos:{especialidad:'Otorrinolaringología',motivo:'dolor de oído'}}); pasoIA_(C)`);
sal=salida(); const ultD=sal[sal.length-1]; const sigC=R(`__cat.derivacion_especialista.campos.filter(function(f){return f.campo==='indicado_por'||f.campo==='fecha_limite'})[0].campo`);
eq(sigC==='indicado_por'?/indic/.test(ultD):/turno|fecha/.test(ultD),true,'pregunta el próximo dato de la hoja ('+sigC+')'); eq(/hace poco/.test(sal.join(' ')),false,'sin la pregunta médica');
// pidió turno antes de dar sus datos: con la identificación completa se avisa que empiece eso; si el camino ya se dio, no
R(`delete C.c._datos; C.c.tramite=''; C.c.nota=''; C.c.pendientes=''; C.c.datos=JSON.stringify({identificacion:Object.assign({mail:'a@b.com'},`+JSON.stringify(ID)+`)});`);
eq(R(`ctxCharla_(C.c,__cat,[{role:'user',content:'Hola, quería sacar un turno'},{role:'assistant',content:'¿Me indica su número de afiliado?'},{role:'user',content:'152621871122/00'}]).length`),1,'avisa que ya pidió un turno');
eq(R(`ctxCharla_(C.c,__cat,[{role:'user',content:'Hola, quería sacar un turno'},{role:'assistant',content:'Bien, Pablo le va a asignar el turno.\\n¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'},{role:'user',content:'Sí'}]).join(' ')`).indexOf('es control')>=0,true,'"sí" es control, sin repetir el camino');
eq(R(`ctxCharla_(C.c,__cat,[{role:'user',content:'Hola, quería sacar un turno'},{role:'assistant',content:'Bien, Pablo le va a asignar el turno.\\n¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'},{role:'user',content:'Sí'}]).join(' ')`).indexOf('ya dijo qué necesita')<0,true,'camino ya dado: no lo pide de nuevo');
// modelo: pidió antes de identificarse -> el camino lo arranca Sonnet; si lo pide en este mensaje, Haiku
R(`delete C.c._datos; C.c.tramite=''; C.c.nota=''; C.c.pendientes=''; C.c.datos=JSON.stringify({identificacion:Object.assign({mail:'a@b.com'},`+JSON.stringify(ID)+`)});`);
eq(R(`iaModeloTurno_(C.c,__cat,[{role:'user',content:'Hola, quería sacar un turno'},{role:'assistant',content:'¿Me indica su número de afiliado?'},{role:'user',content:'152621871122/00'}]).id===IA_MODELOS.sonnet.id`),true,'camino pendiente: Sonnet');
eq(R(`C.c._rolModelo`),'camino','rol camino');
eq(R(`iaModeloTurno_(C.c,__cat,[{role:'user',content:'Hola, quería sacar un turno'}]).id===iaModelo_().id`),true,'pedido en este mensaje: Haiku');
eq(R(`datoDescartado_('nro_afiliado','confirmado por el paciente')`),true,'afiliado sin números no se guarda');
eq(R(`datoDescartado_('nro_afiliado','152621871128')`),false,'afiliado bueno se guarda');
eq(R(`ctxCharla_(C.c,__cat,[{role:'user',content:'Quiero una consulta particular de cardiología con la doctora, la pago yo'}]).join(' ').indexOf('derivá a Pablo')>=0`),true,'particular: a Pablo');
eq(R(`ctxCharla_(C.c,__cat,[{role:'user',content:'¿Algo en particular que tenga que llevar?'}]).join(' ').indexOf('particular, fuera')<0`),true,'"en particular" no es particular');
// receta publicada con la ficha incompleta: contestó la primera consulta y la IA pide remedios -> pasa a la ficha; el link no sale
R(`__cat.ficha_clinica={destino:'Natalia',ficha:true,campos:__cat.primera_vez.campos.filter(function(f){return !/turno/i.test(f.tramo);})}; fichaFila_=function(){return null;};`);
const ID2=Object.assign({},ID); delete ID2.ficha_clinica; const ID3=Object.assign({},ID2); delete ID3.atendido_dra;
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite='receta'; C.c.nota=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID2)+`,receta:{}});
 iaHistorial_=function(){return [{role:'assistant',content:'¿Ya tuvo su primera consulta con la Dra. Angel?'},{role:'user',content:'Si'}];};
 __resp.push({respuesta:'Gracias por confirmarlo. ¿Qué recetas necesita? Puede escribirme los nombres de los remedios o mandar una foto de la receta.',listo:false,derivar:false,pregunta_campo:'',tramite:'receta',datos:{primera_consulta:'Si'}});
 __resp.push({respuesta:'Ya tengo su pedido de receta. Para que la doctora pueda hacerla necesito completar su ficha. ¿Cuánto pesa?',listo:false,derivar:false,pregunta_campo:'peso',tramite:'ficha_clinica',datos:{}}); pasoIA_(C)`);
eq(R(`C.c.tramite`),'ficha_clinica','receta -> ficha'); sal=salida(); eq(sal.some(x=>/qu[eé] recetas necesita/i.test(x)),false,'no pide remedios');
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID3)+`});
 iaHistorial_=function(){return [{role:'user',content:'Necesito recetas'}];};
 __resp.push({respuesta:'Para las recetas siempre puede pedirlas en este formulario: https://forms.gle/abc || Complete cada pantalla tocando CONTINUAR o SIGUIENTE, y al final toque ENVIAR. || ¿Ya tuvo su primera consulta con la Dra. Angel?',listo:false,derivar:false,pregunta_campo:'primera_consulta',tramite:'receta',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/forms\.gle/.test(x)),false,'sin link con la ficha incompleta'); eq(sal.some(x=>/primera consulta/.test(x)),true,'pregunta primera consulta');
// turno + receta con la ficha incompleta: el link no sale ni se habla del formulario
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID3)+`});
 iaHistorial_=function(){return [{role:'user',content:'Quiero un turno y recetas'}];};
 __resp.push({respuesta:'Bien, Pablo le va a asignar el turno. || Para las recetas siempre puede pedirlas en https://forms.gle/abc . Complete cada pantalla tocando CONTINUAR o SIGUIENTE, y al final toque ENVIAR. Si necesita ayuda con eso, me avisa. || ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?',listo:false,derivar:false,pregunta_campo:'',tramite:'',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/forms\.gle|CONTINUAR/.test(x)),false,'turno+receta sin link'); eq(sal.some(x=>/formulario/i.test(x)),false,'no menciona el formulario (1.9.346: las recetas son solo por chat)'); eq(sal.some(x=>/ya se atendi/i.test(x)),true,'sigue la pregunta del turno');
// avisa que ya tiene turno: con la ficha incompleta arranca la ficha (obligatoria); pedir turno no entra acá
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.nota=''; C.c.sesion_ts=5; C.c.datos=JSON.stringify({identificacion:Object.assign({mail:'a@b.com'},`+JSON.stringify(ID2)+`)});
 iaHistorial_=function(){return [{role:'user',content:'Tengo un turno con la doctora es 1 vez'}];};
 __resp.push({sexo:''}); __resp.push({respuesta:'Entendido, empecemos de nuevo. ¿En qué le puedo ayudar?',listo:false,derivar:false,pregunta_campo:'',tramite:'',datos:{}}); __resp.push({respuesta:'¿Cuánto pesa?',listo:false,derivar:false,pregunta_campo:'peso',tramite:'ficha_clinica',datos:{}}); __resp.push({respuesta:'¿Cuánto pesa?',listo:false,derivar:false,pregunta_campo:'peso',tramite:'ficha_clinica',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(R(`C.c.tramite`),'ficha_clinica','aviso de turno -> ficha'); eq(sal.some(x=>/turno_aviso_ficha/.test(x)),true,'dice que es obligatoria'); eq(sal.some(x=>/pesa/.test(x)),true,'primera pregunta de la ficha');
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.sesion_ts=6; C.c.datos=JSON.stringify({identificacion:Object.assign({mail:'a@b.com'},`+JSON.stringify(ID2)+`)});`);
eq(R(`avisoTurno_(C,__cat,[{role:'user',content:'Hola, quiero sacar un turno con la doctora'}])`),false,'pedir turno no es aviso');
eq(sal.some(x=>/empecemos de nuevo|en qu[eé] le puedo ayudar/i.test(x)),false,'sin volver a empezar');
eq(R(`avisoTurno_(C,__cat,[{role:'user',content:'Tengo un turno el martes pero no puedo ir'}])`),false,'no puede ir: lo ve la IA');
R(`delete C.c._datos; C.c.tramite='ficha_clinica'; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID2)+`,_turno_dado:'tengo turno',ficha_clinica:{}});`);
const lx=R(`ctxCharla_(C.c,__cat,[{role:'user',content:'Tengo un turno con la doctora es 1 vez'}]).join(' ')`);
eq(/No es un pedido de turno/.test(lx) && !/tramite=primera_vez/.test(lx),true,'en la ficha por aviso: sigue la ficha, sin primera vez');
// avisa el turno antes de identificarse (como en la captura): anota primera vez, no explica el camino del turno y sigue con quién escribe
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.nota=''; C.c.sesion_ts=9; C.c.datos=JSON.stringify({});
 iaHistorial_=function(){return [{role:'assistant',content:'¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?'},{role:'user',content:'Tengo un turno con la doctora es 1 vez'}];};
 __resp.push({respuesta:'Bien, Pablo le va a asignar el turno. Antes necesito que me responda algunas preguntas para completar su ficha. || ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?',listo:false,derivar:false,pregunta_campo:'',tramite:'',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(sal.some(x=>/asignar el turno|ya se atendi/i.test(x)),false,'sin camino de turno ni pregunta de atendido');
eq(sal.some(x=>/para usted/.test(x)),true,'sigue con quién escribe'); eq(/^no/.test(R(`String((JSON.parse(C.c.datos).identificacion||{}).atendido_dra||'')`)),true,'anotó primera vez');
eq(R(`JSON.parse(C.c.datos)._turno_dado_ses`),'9','marcado el aviso');
R(`__env.length=0; delete C.c._datos; C.c.tramite=''; C.c.sesion_ts=9; C.c.datos=JSON.stringify({identificacion:Object.assign({mail:'a@b.com'},`+JSON.stringify(ID2)+`),_turno_dado:'tengo turno',_turno_dado_ses:'9'});`);
eq(R(`avisoTurno_(C,__cat,[{role:'user',content:'150000000001'}])`),'ficha','al terminar de identificarse arranca la ficha por el aviso anterior');
eq(R(`C.c.tramite`),'ficha_clinica','en la ficha');
// pide recetas en medio de la ficha: sigue la ficha, la receta queda para el final
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite='ficha_clinica'; C.c.pendientes=''; C.c.sesion_ts=11; C.c.datos=JSON.stringify({identificacion:Object.assign({mail:'a@b.com'},`+JSON.stringify(ID2)+`),ficha_clinica:{}});
 iaHistorial_=function(){return [{role:'assistant',content:'¿Cuánto pesa?'},{role:'user',content:'70. Ah y necesito las recetas de la presion'}];};
 __resp.push({sexo:''}); __resp.push({respuesta:'Bien, Natalia le va a preparar las recetas. ¿Qué medicamentos necesita?',listo:false,derivar:false,pregunta_campo:'',tramite:'receta',datos:{}}); __resp.push({items:[]}); /* 1.9.436: la lectura de los remedios que nombró al pedirla (acá, ninguno) */ __resp.push({respuesta:'Queda anotado lo de las recetas, se lo gestionamos al terminar la ficha. || ¿Cuánto mide?',listo:false,derivar:false,pregunta_campo:'altura',tramite:'ficha_clinica',datos:{}}); pasoIA_(C)`);
sal=salida(); eq(R(`C.c.tramite`),'ficha_clinica','sigue en la ficha'); eq(R(`JSON.parse(C.c.datos)._espera`),'receta','la receta espera la ficha');
eq(sal.some(x=>/qu[eé] medicamentos/i.test(x)),false,'no pide los remedios'); eq(sal.some(x=>/mide/.test(x)),true,'sigue la ficha');
// la IA anota "no lo tiene" sin que lo diga: no queda como pendiente
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.pendientes=''; C.c.sesion_ts=12; C.c.datos=JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Hugo Prueba'}});
 iaHistorial_=function(){return [{role:'user',content:'Necesito derivación para Dermatología'}];};
 __resp.push({sexo:''}); __resp.push({respuesta:'¿Me pasa su número de afiliado de PAMI?',listo:false,derivar:false,pregunta_campo:'nro_afiliado',tramite:'derivacion_especialista',datos:{nro_afiliado:'No proporcionado'}}); pasoIA_(C)`);
eq(R(`String((JSON.parse(C.c.datos).identificacion||{}).nro_afiliado||'')`),'','sin "no lo tiene a mano" inventado');
R(`__env.length=0; __resp.length=0; delete C.c._datos; C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Hugo Prueba'}});
 iaHistorial_=function(){return [{role:'user',content:'No lo tengo a mano ahora'}];};
 __resp.push({sexo:''}); __resp.push({respuesta:'No hay problema. ¿Cuál es su fecha de nacimiento?',listo:false,derivar:false,pregunta_campo:'fecha_nacimiento',tramite:'',datos:{nro_afiliado:'no lo tiene'}}); pasoIA_(C)`);
eq(R(`String((JSON.parse(C.c.datos).identificacion||{}).nro_afiliado||'')`),'no lo tiene a mano (pendiente)','dijo que no lo tiene: pendiente');
R(`delete __cat.ficha_clinica;`);
R(`delete C.c._datos; C.c.tramite=''; C.c.nota=''; C.c.pendientes=''; C.c.datos=JSON.stringify({identificacion:`+JSON.stringify(ID)+`});`);
eq(R(`ctxCharla_(C.c,__cat,[{role:'user',content:'Tengo un turno con la doctora es 1 vez'}]).join(' ')`).indexOf('es primera vez')>=0,true,'"es 1 vez" = primera vez');
eq(R(`ctxCharla_(C.c,__cat,[{role:'user',content:'quiero turno, ya soy paciente de ella'}]).join(' ')`).indexOf('es control')>=0,true,'"ya soy paciente" = control');
eq(R(`ctxCharla_(C.c,__cat,[{role:'user',content:'quiero un turno'}]).join(' ')`).indexOf('primera vez')<0,true,'sin decirlo: nada');
// v1.9.343: HAIKU_GUIA=si suma la guía corta al final del prompt cuando el turno lo atiende Haiku
R(`var __sisVista=[]; iaLlamar_=function(w,m,sis,t,ms,et){ __sisVista.push(JSON.stringify(sis)); __modelos.push((m&&m.id||'?')+'|'+et); return __resp.shift(); };`);
R(`var __guia='si'; PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return k==='HAIKU_GUIA'?__guia:k==='HORARIO_PABLO'?'9-13,16-18':k==='RECETA_CHAT'?'no':null;},setProperty:function(){}};}}; PROPS_MEMO=null; __env.length=0; __modelos.length=0; C.c.tramite='insumos'; C.c.nota=''; C.c.ia_turnos=3; __resp.push({respuesta:'¿Qué talle usa?',listo:false,derivar:false,pregunta_campo:'',tramite:'insumos',datos:{}}); pasoIA_(C)`);
eq(R(`__sisVista.length>0 && __sisVista[0].indexOf('GUÍA RÁPIDA')>=0`),true,'con HAIKU_GUIA=si y Haiku, va la guía');
R(`__guia=''; PROPS_MEMO=null; __sisVista.length=0; __resp.push({respuesta:'¿Qué talle usa?',listo:false,derivar:false,pregunta_campo:'',tramite:'insumos',datos:{}}); pasoIA_(C)`);
eq(R(`__sisVista.length>0 && __sisVista[0].indexOf('GUÍA RÁPIDA')<0`),true,'sin HAIKU_GUIA, no va');
console.log(ok+' ok, '+fail+' fallas');
