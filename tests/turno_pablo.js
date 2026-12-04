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
// Turno de primera vez o control: Pablo lo asigna sin escribirle al paciente. Pidió que el mail traiga lo que carga en su sistema
// (nombre, DNI, nacimiento, sexo, estado civil, escolaridad, teléfono, domicilio), el afiliado, la modalidad y la disponibilidad,
// y que el bot avise la demora apenas el paciente elige: presencial, más de un mes; virtual, 1 a 2 semanas.
const turno=(resp,hist)=>{ R(`__env.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };
const ficha={sexo:'Femenino',peso:'60',altura:'1,60',estado_civil:'Viuda',escolaridad:'Secundario',direccion:'Calle Falsa 123, 4° B'};
R(`C.c.tramite='primera_vez'; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'no'},primera_vez:ficha,_ficha_intro:'1'}))};`);
let txt=turno({respuesta:'¿Qué días y en qué horario le queda más cómodo?',listo:false,derivar:false,datos:{modalidad:'Presencial'},pregunta_campo:'disponibilidad'},
  [{role:'assistant',content:'La doctora prefiere que la primera consulta sea en persona, en el consultorio. ¿Puede venir, o la prefiere virtual?'},{role:'user',content:'Puedo ir al consultorio'}]);
eq([R(`JSON.parse(C.c.datos).primera_vez.modalidad`),/^demora_presencial ¿Qué días/.test(txt)],['Presencial',true],'eligió presencial: la demora va en el mismo mensaje que la disponibilidad');
txt=turno({respuesta:'¿Me dice qué días le quedan mejor y si prefiere mañana o tarde?',listo:false,derivar:false,datos:{},pregunta_campo:'disponibilidad'},[{role:'user',content:'cuando sea'}]);
eq(/demora_/.test(txt),false,'la demora se avisa una sola vez');
// virtual, y la IA ya lo dijo: no se repite
R(`C.c.datos=${JSON.stringify(JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Ana Prueba',atendido_dra:'no'},primera_vez:ficha}))};`);
txt=turno({respuesta:'Perfecto, los turnos virtuales suelen salir en 1 o 2 semanas. ¿Qué días le quedan cómodos?',listo:false,derivar:false,datos:{modalidad:'Virtual'}},
  [{role:'assistant',content:'¿Puede venir, o la prefiere virtual?'},{role:'user',content:'virtual'}]);
eq(/demora_virtual/.test(txt),false,'si la IA ya dijo la demora, no se suma');
// control: la demora ya fue en la pregunta de modalidad
R(`C.c.tramite='control'; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Ana Prueba',atendido_dra:'si'},control:{motivo_control:'rutina'}}))};`);
txt=turno({respuesta:'¿Qué días le quedan cómodos?',listo:false,derivar:false,datos:{modalidad:'presencial'}},
  [{role:'assistant',content:'¿Prefiere virtual o presencial? El turno virtual suele salir en 1 o 2 semanas, y el presencial hoy tarda más de un mes.'},{role:'user',content:'presencial'}]);
eq(/demora_presencial/.test(txt),false,'control: ya se dijo en la pregunta, no se repite');
// Primera vez: el aviso de la ficha es fijo (requisito, por única vez, 4 temas) y la IA no lo improvisa. Caso real: dijo "Antes necesito que me
// responda algunas preguntas para completar su ficha. || Estos datos son para que Pablo le pueda asignar el turno" sin explicar nada.
R(`C.c.tramite=''; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',atendido_dra:'no'}}))}; delete C.c._datos;`);
txt=turno({respuesta:'Perfecto, antes completamos su ficha. || Estos datos son para que Pablo le pueda asignar el turno. ¿Me indica su sexo?',listo:false,derivar:false,tramite:'primera_vez',datos:{}},
  [{role:'assistant',content:'¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'},{role:'user',content:'No, sería la primera'}]);
eq([/^ficha_intro_turno/.test(txt),/completamos su ficha|Estos datos son para/.test(txt),/sexo/.test(txt)],[true,false,true],'primera vez: aviso fijo de la ficha, sin lo que improvisó la IA, y la pregunta sigue');
txt=turno({respuesta:'¿Cuánto pesa?',listo:false,derivar:false,datos:{sexo:'Femenino'}},[{role:'user',content:'Mujer'}]);
eq(/ficha_intro/.test(txt),false,'el aviso va una sola vez por charla');
// Caso real (1.9.353): una ficha de primera vez que ya venía de antes recibió el aviso en el medio, entre dos preguntas de antecedentes
R(`C.c.tramite='primera_vez'; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Ana Prueba',atendido_dra:'no'},primera_vez:{sexo:'Femenino'}}))}; delete C.c._datos;`);
txt=turno({respuesta:'¿Hubo demencia en algún familiar directo?',listo:false,derivar:false,datos:{fam_cancer:'No'}},[{role:'user',content:'No'}]);
eq(/ficha_intro/.test(txt),false,'ficha ya empezada: no sale el aviso en el medio');
// Alimentación y antecedentes familiares: la pregunta la arma el código. Casos reales: "¿familiar con cáncer?" y después "¿demencia?" por separado,
// y la de alimentación sin el ejemplo ("cuénteme cómo come en una semana común").
const antesDe=(n)=>{ const o={}; __catP.primera_vez.campos.forEach(f=>{ if(parseInt(f.tramo,10)<n) o[f.campo]=f.opciones?f.opciones.split('|')[0]:'x'; }); return o; };
const __catP=R('__cat');
let pv0=antesDe(8); pv0.sexo='Femenino';
R(`C.c.tramite='primera_vez'; C.c.datos=${JSON.stringify(JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',atendido_dra:'no'},primera_vez:pv0,_ficha_intro:'1'}))}; delete C.c._datos;`);
txt=turno({respuesta:'Gracias. ¿Cada cuánto come verduras, frutas, carne roja, pescado, legumbres, semillas, aceites saludables y sal? Puede contarme en general cómo come en una semana común.',listo:false,derivar:false,datos:{}},[{role:'user',content:'No'}]);
eq([/^Gracias\. ¿Cada cuánto come verduras, frutas, carne roja, pescado y legumbres\?/.test(txt),/Por ejemplo: verduras todos los días, pescado una vez por semana, legumbres nunca/.test(txt),/semana común/.test(txt)],[true,true,false],'alimentación: la pregunta fija, con el ejemplo');
let pv1=antesDe(5); pv1.sexo='Femenino'; pv1.fam_cardiovascular='No'; pv1.fam_diabetes='Si';
R(`C.c.datos=${JSON.stringify(JSON.stringify({identificacion:{quien_escribe:'hija',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',atendido_dra:'no'},primera_vez:pv1,_ficha_intro:'1'}))}; delete C.c._datos;`);
txt=turno({respuesta:'Anotado. ¿Tiene algún familiar directo (padres, hermanos o hijos) con cáncer? Puede contestarme escribiendo o con un audio.',listo:false,derivar:false,datos:{}},[{role:'user',content:'Toma clonazepam'}]);
eq([/¿Y en la familia directa de la paciente hubo cáncer o demencia \(como Alzheimer\)\?/.test(txt),/^Anotado\./.test(txt)],[true,true],'antecedentes: lo que falta, en una sola pregunta y por la persona atendida');
txt=turno({respuesta:'¿Hubo cáncer en la familia?',listo:false,derivar:false,datos:{}},[{role:'user',content:'mmm'}]);
txt=turno({respuesta:'¿Hubo cáncer en la familia?',listo:false,derivar:false,datos:{}},[{role:'user',content:'mmm'}]);
eq(txt,'¿Hubo cáncer en la familia?','después de dos veces no se repite la pregunta fija');
// el mail para Pablo
R(`var __mails=[]; MailApp={sendEmail:function(a,b,c){ if(typeof a==='object') __mails.push(a); else __mails.push({to:a,subject:b,body:c}); }};
PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return {HUB_URL:'https://script.google.com/macros/s/ABC/exec',MAIL_PABLO:'pablo@x.com',MAIL_NATALIA:'natalia@x.com'}[k]||null;},setProperty:function(){}};}};
resumenSolicitud_=function(){return 'Pide turno de primera vez.';}; telChat_=function(w){return '+'+w;}; fichaFila_=function(){return {o:{sexo:'Femenino',estado_civil:'Viuda',escolaridad:'Secundario',direccion:'Calle Falsa 123'}};};
C.c.wa_id='5491100000001'; delete C.c._datos;
C.c.datos=JSON.stringify({identificacion:{nombre_apellido:'Ana Prueba',dni:'10000000',fecha_nacimiento:'01/02/1945',nro_afiliado:'150000000000',par:'00'},primera_vez:{modalidad:'Virtual',disponibilidad:'Lunes y miércoles a la mañana',observaciones:'Usa audífono'}});
mailSolicitud_({c:C.c},'primera_vez','Pablo');`);
const m=R('__mails[0]');
eq(m.to,'pablo@x.com','va a Pablo');
eq(/\(virtual\)/.test(m.subject),true,'el asunto dice la modalidad');

const T=m.htmlBody.slice(m.htmlBody.indexOf('Para dar el turno'));
eq(['Ana Prueba','10000000','01/02/1945','Femenino','Viuda','Secundario','+5491100000001','Calle Falsa 123','150000000000/00','Virtual','Lunes y miércoles a la mañana'].filter(x=>T.indexOf(x)<0),[],'la tarjeta trae todo lo que Pablo carga (lo de la ficha sale de la hoja Fichas)');
eq(m.htmlBody.indexOf('Para dar el turno')<m.htmlBody.indexOf('>Paciente<'),true,'la tarjeta del turno va antes que la del paciente');
eq((m.htmlBody.match(/Lunes y miércoles a la mañana/g)||[]).length,1,'la disponibilidad no se repite en Pedido');
eq(/PARA DAR EL TURNO[\s\S]*- Disponibilidad: Lunes y miércoles a la mañana/.test(m.body),true,'también en el texto plano');
// lo que falta se ve
R(`__mails.length=0; fichaFila_=function(){return null;}; delete C.c._datos; C.c.datos=JSON.stringify({identificacion:{nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000'},primera_vez:{modalidad:'Presencial',disponibilidad:'cualquier día'}}); mailSolicitud_({c:C.c},'primera_vez','Pablo');`);
eq([/- DNI: 111111 \(Sin DNI - extra cápita\)/.test(R('__mails[0].body')),/- Fecha de nacimiento: \(falta\)/.test(R('__mails[0].body'))],[true,true],'sin DNI: 111111 para cargar; lo demás que falta queda marcado');
eq(R(`turnoDatos_(C.c,'receta',{},{},{})`),null,'otros trámites: sin tarjeta');
// 1.9.408: Pablo también carga el correo del paciente y el del referente
eq(R(`turnoDatos_(C.c,'primera_vez',{identificacion:{mail:'ana@ejemplo.com'},primera_vez:{referente:'Juan Prueba (hijo)',referente_tel:'1100000000',referente_mail:'juan@ejemplo.com'}},{mail:'ana@ejemplo.com'},{}).filter(function(r){return /Correo|Referente/.test(r[0]);})`),
  [['Correo','ana@ejemplo.com'],['Referente','Juan Prueba (hijo), 1100000000'],['Correo del referente','juan@ejemplo.com']],'correo del paciente y referente con su correo');
console.log(ok+' ok, '+fail+' fallas');
