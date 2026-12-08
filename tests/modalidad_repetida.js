// 1.9.444, caso real (datos inventados): pidió turno, el bot le preguntó la modalidad (el texto largo de la pausa), el paciente no la contestó
// (escribió otra cosa) y recibió el mismo texto largo otra vez, y otra. Ahora: la primera vez completa, la segunda corta (solo las opciones), y la
// tercera no se insiste: pasa a Pablo como "turno sin cerrar", con un solo mensaje al paciente en lugar de la pregunta.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const props={TURNOS_PRESENCIALES:'no',ANTHROPIC_KEY:'x',GEMINI_KEY:'x'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,__props:props,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props,setProperty(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'2',H:'10',m:'0'}[f]||'2026-12-08 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(k){return __props[k]||'';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __s=[], __hist=[], __resp=[], __mails=[], __errs=[], __et=[], __sol=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(){ return __resp.shift(); };
api_=function(p){ var t=p.text?p.text.body:(p.interactive?p.interactive.body.text+' ['+(p.interactive.action.buttons||[]).map(function(b){return b.reply.title;}).join('|')+']':''); __s.push(t); __hist.push({role:'assistant',content:t.replace(/ \\[[^\\]]*\\]$/,'')}); return {ok:true,id:'w'}; };
logMsg_=function(){}; notify_=function(c,a,d,x){ __mails.push([a,d,x]); }; guardarSolicitud_=function(c,t,e,m){ __sol.push([t,e]); }; guardarPaciente_=function(){}; logError_=function(w,o,a,b){ __errs.push(o+': '+b); };
excedeMensajes_=function(){return false;}; etiquetaBot_=function(w,e){ __et.push(e); }; pruebaAviso_=function(){}; guardarAdjunto_=function(){}; actualizarTextoMsg_=function(){}; registrarGemini_=function(){};
fichaPendiente_=function(){return null;}; fichaVincular_=function(){return '';}; fichaSync_=function(){return null;}; preguntaVerif_=function(){return '';}; iaHistorial_=function(){return __hist.slice();};
clasificarFoto_=function(){return 'credencial';}; leerAfiliadoFoto_=function(){return '';};
var C; function nuevo(){ __s=[];__hist=[];__mails=[];__errs=[];__et=[];__sol=[];
  var d={identificacion:{quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'15000000000100',par:'00',verif_afiliado:'OK',atendido_dra:'si'},control:{}};
  C={c:{wa_id:'5491100000011',estado:'bot',consentimiento:'si',tramite:'control',datos:JSON.stringify(d),pendientes:'',ia_turnos:1,sesion_ts:5,ultimo_ts:Date.now()},pendientes:null,mid:'m1'};
  var dd=datos_(C.c), g=0; __CAT.control.campos.forEach(function(f){ if(f.campo!=='modalidad' && !/turno/i.test(String(f.tramo||''))) dd.control[f.campo]='x'; });
  while(g++<40){ var fa=faltantes_(__CAT,dd,'control')[0]; if(!fa||fa.f.campo==='modalidad')break; dd[fa.tramite]=dd[fa.tramite]||{}; dd[fa.tramite][fa.f.campo]='x'; }
  C.c.datos=JSON.stringify(dd); delete C.c._datos; return (faltantes_(__CAT,dd,'control')[0]||{f:{}}).f.campo; }
function turno(dice, resp){ __s=[]; __hist.push({role:'user',content:dice}); __resp=[{respuesta:resp,listo:false,derivar:false,tramite:'control',datos:{},pregunta_campo:'modalidad'}]; pasoIA_(C); previoSuelto_(C); return __s.slice(); }
function foto(){ __s=[]; __hist.push({role:'user',content:'[envió una foto]'}); onInbound_(C,{timestamp:'1',id:'m1'},{tipo:'image',texto:'',btn:'',media_id:'x'}); return __s.slice(); }`,ctx);
const R=s=>vm.runInContext(s,ctx);
const PAUSA=R('TXT.turnos_pausa_modalidad'), CORTA=R('TXT.turnos_pausa_modalidad_corta'), SIN=R('TXT.turno_sin_cerrar');
const sinBot=x=>x.replace(/ \[[^\]]*\]$/,'');

// 1) el caso: tres veces la pregunta sin que conteste la modalidad
eq(R('nuevo()'),'modalidad','(arnés) lo único que falta es la modalidad');
let e=R("turno('Quiero un turno de control','¿Prefiere el turno presencial o virtual?')");
eq([e.length,sinBot(e[0])],[1,PAUSA],'primera vez: la pregunta completa, como siempre');
e=R("turno('Tengo que ir con mi hija','Perfecto, puede venir acompañado. ¿Prefiere el turno presencial o virtual?')");
eq([e.length,sinBot(e[0])],[1,CORTA],'segunda vez: solo la pregunta corta con las opciones (antes, otra vez el texto largo)');
eq(/\[.*Virtual.*\]/.test(e[0]),true,'con los botones');
eq(R('__mails.length'),0,'todavía no se deriva');
e=R("turno('No entiendo','¿Prefiere el turno presencial o virtual?')");
eq(e,[SIN],'tercera vez: no insiste, un solo mensaje en lugar de la pregunta (no suma mensajes)');
eq([R('C.c.estado'),R('__mails[0][1]'),/^Motivo: Turno sin cerrar: quiere un turno/.test(R('__mails[0][2]')),R('__et'),R('__sol')],['humano','Pablo',true,['Turno sin cerrar'],[['control','derivada']]],'pasa a Pablo como turno sin cerrar, con la etiqueta y la solicitud derivada');
eq(/Ya dio el nombre y el número de afiliado/.test(R('__mails[0][2]')),true,'el aviso dice lo que ya se sabe (el nombre y el afiliado van en el encabezado del mail)');
eq(/Paciente De Prueba|15000000000100/.test(R('__mails[0][2]')),false,'sin repetir los datos en el motivo (notify_ ya los pone)');
eq(R("__errs.filter(function(x){return /^modalidad_repetida/.test(x);}).length"),2,'quedan los dos registros (segunda y tercera)');
// 2) si en la segunda preguntó algo, la respuesta de la IA se conserva adelante de la pregunta corta
R('nuevo()'); R("turno('Quiero un turno de control','¿Prefiere el turno presencial o virtual?')");
e=R("turno('¿La consulta virtual es por videollamada?','Sí, la consulta virtual es por videollamada de WhatsApp. ¿Prefiere el turno presencial o virtual?')");
eq(sinBot(e[0]),'Sí, la consulta virtual es por videollamada de WhatsApp. '+CORTA,'contesta lo que preguntó y repite corto');
// 3) contesta la modalidad a la segunda: sigue normal, sin derivar
R('nuevo()'); R("turno('Quiero un turno de control','¿Prefiere el turno presencial o virtual?')");
R("var dd=datos_(C.c); dd.control.modalidad='Virtual'; C.c.datos=JSON.stringify(dd); delete C.c._datos;");
e=R("turno('Virtual','¿Qué días y en qué horario puede?')");
eq([e.some(x=>x.indexOf(CORTA)>=0||x===SIN),R('__mails.length'),R('C.c.estado')],[false,0,'bot'],'con la modalidad contestada no hay pregunta corta ni derivación');
// 4) la credencial repetida también cuenta: pregunta completa, credencial (corta), y a la tercera pasa a Pablo
R('nuevo()'); R("turno('Quiero un turno de control','¿Prefiere el turno presencial o virtual?')");
e=R('foto()'); eq(sinBot(e[0]),'Ya tengo su credencial, gracias. '+CORTA,'credencial repetida: la pregunta corta (segunda vez)');
e=R('foto()'); eq([e,R('__mails.length'),R('C.c.estado')],[[SIN],1,'humano'],'otra credencial sin contestar: tercera vez, pasa a Pablo');
// 5) charla nueva: la cuenta arranca de cero
R('nuevo()'); R("turno('Quiero un turno de control','¿Prefiere el turno presencial o virtual?')"); R("turno('eh','¿Prefiere el turno presencial o virtual?')");
R("C.c.sesion_ts=9; __hist=[];");
e=R("turno('Hola, quiero un turno de control','¿Prefiere el turno presencial o virtual?')");
eq(sinBot(e[0]),PAUSA,'en otra charla vuelve a ir la pregunta completa');
// 6) sin la pausa de presenciales: misma lógica, con la pregunta corta común
props.TURNOS_PRESENCIALES='si';
R('nuevo()'); e=R("turno('Quiero un turno de control','¿Prefiere el turno en el consultorio o virtual? El presencial hoy tiene más de un mes de demora.')");
eq(/más de un mes/.test(e[0]),true,'sin pausa, primera vez: la pregunta de la IA tal cual');
e=R("turno('mmm','¿Prefiere el turno en el consultorio o virtual? El presencial hoy tiene más de un mes de demora.')");
eq(sinBot(e[0]),R('TXT.modalidad_corta'),'sin pausa, segunda vez: la corta');
console.log('modalidad_repetida: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
