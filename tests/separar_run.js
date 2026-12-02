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
const turno=(resp)=>{ R(`__env.length=0; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env[__env.length-1]`); };
let e=turno({respuesta:'¿Me indica su sexo?',listo:false,derivar:false,pregunta_campo:'sexo'});
eq([e.interactive.type, e.interactive.action.buttons.map(b=>b.reply.title)],['button',['Femenino','Masculino','Otro']],'sexo: 3 botones');
e=turno({respuesta:'¿Tiene la vacuna antigripal?',listo:false,derivar:false,pregunta_campo:'vac_antigripal'});
eq(e.interactive.action.buttons.map(b=>b.reply.title),['Sí','No','No recuerdo'],'vacuna: Sí/No/No recuerdo');
e=turno({respuesta:'¿Con qué frecuencia come verdura?',listo:false,derivar:false,pregunta_campo:'alim_verdura'});
eq([e.interactive.type, e.interactive.action.sections[0].rows.map(r=>r.title)],['list',['Diario','3 o más veces','1 vez por semana','Nunca']],'alimentación: menú');
e=turno({respuesta:'¿Dónde vive?',listo:false,derivar:false,pregunta_campo:'tipo_domicilio'});
eq(e.interactive.action.sections[0].rows[1],{id:'op:tipo_domicilio:1',title:'En domicilio al cuidado…',description:'En domicilio al cuidado de otra persona'},'opción larga con descripción');
e=turno({respuesta:'¿Cuánto pesa?',listo:false,derivar:false,pregunta_campo:'peso'});
eq(e.type,'text','campo sin opciones: texto');
e=turno({respuesta:'Hola',listo:false,derivar:false,pregunta_campo:'inventado'});
eq(e.type,'text','campo inexistente: texto');
// el paciente toca "Femenino"
R(`onInbound_(C,{timestamp:'1',id:'m1'},{tipo:'interactive',texto:'Femenino',btn:'op:sexo:0',media_id:''})`);
eq(R(`JSON.parse(C.c.datos).primera_vez.sexo`),'Femenino','elección guardada directo');
R(`onInbound_(C,{timestamp:'1',id:'m2'},{tipo:'interactive',texto:'En domicilio al cuidado…',btn:'op:tipo_domicilio:1',media_id:''})`);
eq(R(`JSON.parse(C.c.datos).primera_vez.tipo_domicilio`),'En domicilio al cuidado de otra persona','opción larga guardada completa');
console.log(ok+' ok, '+fail+' fallas');
R(`C.c.tramite=''; C.c.datos='{}'`);
e=turno({respuesta:'¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?',listo:false,derivar:false,pregunta_campo:'quien_escribe'});
console.log('botones quien_escribe:', e.interactive.action.buttons.map(b=>b.reply.title).join(' | '));
R(`onInbound_(C,{timestamp:'1',id:'m9'},{tipo:'interactive',texto:'Para mí',btn:'op:quien_escribe:0',media_id:''})`);
console.log('guardado:', R(`JSON.parse(C.c.datos).identificacion.quien_escribe`));
R(`C.c.tramite='receta'`);
e=turno({respuesta:'¿Cómo prefiere seguir?',listo:false,derivar:false,pregunta_campo:'via_receta'});
console.log('botones receta:', e.interactive.action.buttons.map(b=>b.reply.title).join(' | '));
R(`onInbound_(C,{timestamp:'1',id:'m10'},{tipo:'interactive',texto:'Espero 5 días',btn:'op:via_receta:1',media_id:''})`);
console.log('guardado:', R(`JSON.parse(C.c.datos).receta.via_receta`));
// el campo que el paciente ya contestó no vuelve a salir como botones (bug del "Para mí" repetido)
R(`C.c.tramite=''; C.c.datos=JSON.stringify({identificacion:{quien_escribe:'paciente'}}); delete C.c._datos;`);
e=turno({respuesta:'Perfecto, entonces hablamos directamente usted. ¿Cómo se llama usted?',listo:false,derivar:false,pregunta_campo:'quien_escribe'});
eq(e.type,'text','quien_escribe ya contestado: sin botones');
R(`C.c.datos='{}'; delete C.c._datos;`);
e=turno({respuesta:'¿La consulta es para usted, o escribe por otra persona?',listo:false,derivar:false,pregunta_campo:'quien_escribe'});
eq(e.interactive.action.buttons.map(b=>b.reply.title),['Para mí','Soy familiar','Soy cuidador/a'],'quien_escribe sin contestar: botones');
console.log(ok+' ok, '+fail+' fallas (con el caso de botones repetidos)');

R(`C.c.datos='{}'; C.c.tramite='primera_vez'`);
R(`__env.length=0; __resp.push({respuesta:'Pablo le asigna el turno.|Las recetas en el formulario.||¿Cuánto pesa?',listo:false,derivar:false,pregunta_campo:'peso'}); pasoIA_(C)`);
let env=R('__env.map(function(x){return x.type==="text"?x.text.body:x.type})');
eq(env,['Pablo le asigna el turno.','Las recetas en el formulario.','¿Cuánto pesa?'],'tres mensajes separados');
R(`__env.length=0; __resp.push({respuesta:'Pablo le asigna el turno.||¿Me indica su sexo?',listo:false,derivar:false,pregunta_campo:'sexo'}); pasoIA_(C)`);
env=R('__env.map(function(x){return x.type==="text"?x.text.body:x.interactive.body.text+"|"+x.interactive.action.buttons.length})');
eq(env,['Pablo le asigna el turno.','¿Me indica su sexo?|3'],'el último lleva los botones');
R(`__env.length=0; __resp.push({respuesta:'Un solo mensaje.',listo:false,derivar:false}); pasoIA_(C)`);
eq(R('__env.length'),1,'sin || sale uno solo');
console.log(ok+' ok, '+fail+' fallas');
