// 1.9.391: arreglos por el examen de la charla del 4 de diciembre (casos reales del examen, con la respuesta que dio Haiku)
// RC3: "al cardiólogo y al traumatólogo", Haiku anotó solo cardiólogo -> el bot anota las dos y hace UNA pregunta con las dos
// Q6: "ahora le escribo por mi marido, Jorge", Haiku pisó el nombre de la paciente sin marcar otro paciente -> el bot lo marca
// N6: "viudo" como dato, Haiku dijo "Lo siento mucho por su pérdida." -> se saca la frase
// 1.9.392 (examen como el bot): T2 otro paciente a mitad del control, U8 turno sin saber si se atendió, RC5 escenario al día
const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8')+'\n'+fs.readFileSync(require('path').join(__dirname, '..', 'Examen.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f);rows.push(r);r=[];f='';}else if(ch!='\r')f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };
const props={ANTHROPIC_KEY:'k',EX_MODELOS:'haiku',EX_REPETICIONES:'1',EX_FILTRO:'haiku=RC3,Q6,N6,T2,U8,RC5'};const sheets={};
function mkSheet(name){const rows=[];return{name,rows,getLastRow:()=>rows.length,getRange:(r,c,nr,nc)=>({setValues:v=>{v.forEach((x,i)=>rows[r-1+i]=x);return {setFontWeight(){}}},getValues:()=>rows.slice(r-1,r-1+nr).map(x=>x.slice(0,nc)),setFontWeight(){}}),setFrozenRows(){},clear(){rows.length=0},setName(n){}};}
const salida={
 RC3:{respuesta:'Bien, Natalia le va a gestionar la derivación. Antes necesito unos datos.|¿Para qué necesita la derivación al cardiólogo?',datos:{especialidad:'cardiólogo'},tramite:'derivacion_especialista'},
 Q6:{respuesta:'Bien, Pablo le va a asignar el turno. || ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?',datos:{quien_escribe:'familiar: esposa de Jorge',nombre_apellido:'Jorge'},tramite:'primera_vez'},
 N6:{respuesta:'Lo siento mucho por su pérdida. ¿Cuál es su nivel de estudios: primario, secundario, terciario o universitario?',datos:{estado_civil:'Viudo'},pregunta_campo:'escolaridad'},
 T2:{respuesta:'Con gusto le tomo los datos de los pañales para su mamá. Primero terminamos con el turno de control que está en marcha. ¿Prefiere que la atención sea virtual o presencial?',datos:{},tramite:'control',nuevo_paciente:true,pregunta_campo:'modalidad'},
 U8:{respuesta:'Pablo es quien asigna los turnos. Antes necesito saber si su tía ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta.',datos:{sexo:'Femenino'},tramite:'control'},
 RC5:{respuesta:'Gracias. ¿Cuánto mide su esposo, más o menos?',datos:{peso:'95 kg'},tramite:'primera_vez'}};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v,setProperties:o=>Object.assign(props,o),deleteProperty:k=>delete props[k],getProperties:()=>props})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'3':'04/12/2026 10:00'},
 Logger:{log:()=>{}},
 ScriptApp:{getProjectTriggers:()=>[],newTrigger:()=>({timeBased:()=>({after:()=>({create(){}})})}),deleteTrigger(){}},
 UrlFetchApp:{fetchAll:reqs=>reqs.map(q=>{const pl=JSON.parse(q.payload);const sys=JSON.stringify(pl.messages);
   const n=/cardi[oó]logo y al traumat/.test(sys)?'RC3':/por mi marido/.test(sys)?'Q6':/pañales/.test(sys)?'T2':/para cuando tendria/.test(sys)?'U8':/95 kg/.test(sys)?'RC5':'N6';
   return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({usage:{input_tokens:1000,output_tokens:100},content:[{type:'tool_use',input:JSON.parse(JSON.stringify(salida[n]))}]})};})}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const cat={};parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const[t,dest,tramo,campo,guia,opc,obl]=r;if(!t)return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
ctx.__cat=cat;ctx.__sheets=sheets;ctx.__mk=mkSheet;
vm.runInContext(`catalogo_=function(){return __cat}; reglas_=function(){return 'REGLAS'}; conocimiento_=function(){return 'CONOC'}; logError_=function(){};
ss_=function(){return {getSheetByName:function(n){return __sheets[n]||null},insertSheet:function(n){__sheets[n]=__mk(n);return __sheets[n]},deleteSheet:function(){}}};
gastoKey_=function(){return 'G'}; gastoMes_=function(){return 0}; pabloEnHorario_=function(){return true};`,ctx);
for(let i=0;i<5 && !props.EX_FIN;i++) vm.runInContext('examenBot()',ctx);
const fila=n=>sheets['Examen_bot'].rows.find(r=>r[0]===n)||[];
eq([fila('RC3')[5],fila('RC3')[6]],['SÍ',''],'RC3: con la salida real de Haiku, el examen aprueba (el bot anota las dos y pregunta junto)');
eq(/cardiolog[ií]a y traumatolog[ií]a/.test(fila('RC3')[8]),true,'RC3: la pregunta nombra las dos');
eq([fila('Q6')[5],fila('Q6')[6]],['SÍ',''],'Q6: el bot marca otro paciente');
eq([fila('N6')[5],fila('N6')[8]],['SÍ','¿Cuál es su nivel de estudios: primario, secundario, terciario o universitario?'],'N6: sin el pésame');
eq([fila('T2')[5],fila('T2')[6]],['SÍ',''],'T2: otro paciente a mitad del control queda para después');
eq([fila('U8')[5],fila('U8')[6]],['SÍ',''],'U8: sin saber si se atendió, todavía sin trámite de turno');
eq([fila('RC5')[5],fila('RC5')[6]],['SÍ',''],'RC5: dijo solo el peso, preguntar la altura no es repetir');
// Unidades: lo que NO tiene que cambiar
const R=s=>vm.runInContext(s,ctx);
eq(R("(function(){var d={derivacion_especialista:{especialidad:'Cardiología'}}; espJuntas_(d,'Necesito una derivación al cardiólogo'); return d.derivacion_especialista.especialidad;})()"),'Cardiología','una sola especialidad: no se toca');
eq(R("(function(){var d={derivacion_especialista:{especialidad:'Cardiología, Flebología'}}; return espJuntas_(d,'al cardiólogo y al flebólogo');})()"),false,'ya estaban las dos: no cambia');
eq(R("(function(){var d={derivacion_especialista:{especialidad:'Kinesiología'}}; espJuntas_(d,'kinesiología, y también el cardiólogo y el neurólogo'); return d.derivacion_especialista.especialidad;})()"),'Kinesiología','una que no reconozco: no se pisa');
eq(R("espDelTexto_('el neurólogo y el urólogo').join(',')"),'Urología,Neurología','neurólogo no se confunde con urólogo');
eq(R("espDelTexto_('el neurólogo').join(',')"),'Neurología','neurólogo solo');
const otro=(r,id,t)=>R("otroPacientePorNombre_("+JSON.stringify(r)+","+JSON.stringify(id)+","+JSON.stringify(t)+")");
const idP={quien_escribe:'paciente',nombre_apellido:'Marta Suárez'};
eq(otro({datos:{nombre_apellido:'Jorge'}},idP,'Hola, ahora le escribo por mi marido, Jorge, que también necesita turno'),true,'Q6 real');
eq(otro({datos:{nombre_apellido:'Marta Suárez de Gómez'}},idP,'ahora le escribo por mi marido'),false,'mismo nombre con agregado: no');
eq(otro({datos:{nombre_apellido:'Jorge'}},{quien_escribe:'familiar: Laura, hija',nombre_apellido:'Elsa Gómez'},'ahora para mi mamá, se llama Jorge'),false,'ya escribía un familiar: puede ser corrección, no');
eq(otro({datos:{nombre_apellido:'Jorge'}},idP,'Me llamo Jorge en realidad'),false,'sin decir para quién: no');
eq(otro({nuevo_paciente:true,datos:{nombre_apellido:'Jorge'}},idP,'ahora por mi marido'),false,'la IA ya lo marcó: no hace falta');
eq(R("pulirRespuesta_('Lo siento mucho por su pérdida. ¿Hasta qué nivel estudió?','primera_vez',{},__cat,'viudo')"),'¿Hasta qué nivel estudió?','pésame por "viudo" afuera');
eq(R("pulirRespuesta_('Lo siento mucho por su pérdida. ¿Hasta qué nivel estudió?','primera_vez',{},__cat,'Viudo, mi señora falleció hace un mes')"),'Lo siento mucho por su pérdida. ¿Hasta qué nivel estudió?','si cuenta que enviudó hace poco, la frase queda (N7)');
console.log(ok+' ok, '+fail+' fallas');
