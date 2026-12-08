// 1.9.445: informe de pedidos de turno sin cerrar del día (metricasSinCerrar), con una planilla en memoria. Datos inventados.
// Entran los chats con un turno (primera vez o control) en curso, o la ficha que se llena para ese turno, que se movieron en el día.
// La lista va a la hoja Metricas_sin_cerrar y, solo con METRICAS_SIN_CERRAR_MAIL = si, a Pablo por mail. Nunca por WhatsApp.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };
const props={METRICAS_FECHA:'2026-12-04',METRICAS_EXCLUIR_WA:'5491100000099',MAIL_PABLO:'pablo@ejemplo.test',HUB_URL:'https://hub.ejemplo.test/exec'};
const H=3600000;
const loc=d=>new Date(d.getTime()-3*H); // hora de Buenos Aires
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Logger:{log(x){ctx.__log=x;}},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>{ const iso=loc(d).toISOString(); return f==='yyyy-MM-dd'?iso.slice(0,10):iso.slice(0,16).replace('T',' '); },
  parseDate:s=>new Date(Date.parse(s.replace(' ','T')+':00Z')+3*H)}};
vm.createContext(ctx);
['Code.gs','Metricas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
const T=(h,m,d)=>Date.UTC(2026,11,d||4,h+3,m); // las h:m de Buenos Aires del 4 de diciembre
const HC=R('H_CHAT'), col=k=>HC.indexOf(k);
const chat=(wa,nom,tram,est,ts,datos)=>{ const r=new Array(HC.length).fill(''); r[0]=wa; r[col('estado')]=est; r[col('tramite')]=tram; r[col('ultimo_ts')]=ts; r[col('ultimo_in_ts')]=ts; r[col('ultimo_texto')]='x';
  r[col('datos')]=JSON.stringify(Object.assign({identificacion:nom?{nombre_apellido:nom}:{}},datos||{})); return r; };
const msg=(ts,wa,dir,autor,texto,extra)=>{ const r=[ts,wa,dir,autor,'text',texto,'id','', '', '', '', '', '', '', '']; Object.assign(r,extra||{}); return r; };
const hojas={
 Chats:[HC].concat([
  chat('5491100000001','Ana Prueba','control','bot',T(10,30)),                         // el bot preguntó la modalidad y no contestó
  chat('5491100000002','Bruno Ejemplo','primera_vez','humano',T(11,0)),                // el paciente habló último, lo tiene el equipo
  chat('5491100000003','Carla Modelo','ficha_clinica','bot',T(12,0),{_espera:'control'}), // llenando la ficha para el turno
  chat('5491100000004','Dora Cerrada','','bot',T(12,30)),                              // ya cerró: no entra
  chat('5491100000005','Elsa Receta','receta','bot',T(13,0)),                          // otro trámite: no entra
  chat('5491100000006','Fabio Ayer','control','bot',T(18,0,3)),                        // se movió ayer: no entra
  chat('5491100000099','Número De Prueba','control','bot',T(9,0)),                     // número de prueba excluido
  chat('5491100000007','','control','bot',T(14,0)),                                    // sin nombre todavía
  chat('5491100000008','Gino Ficha','ficha_clinica','bot',T(14,30),{_espera:'receta'}) // ficha por una receta: no entra
 ]),
 Mensajes:[R('H_MSG')].concat([
  msg(T(18,0,3),'5491100000006','in','paciente','quiero turno'),
  msg(T(9,0),'5491100000099','in','paciente','prueba'),
  msg(T(10,20),'5491100000001','in','paciente','Quiero un turno de control'),
  msg(T(10,30),'5491100000001','out','bot','¿Le sirve un turno virtual en diciembre?'),
  msg(T(10,50),'5491100000002','out','Pablo','Hola, ¿me dice su nombre completo?'),
  msg(T(11,0),'5491100000002','in','paciente','=HYPERLINK("http://x")'),
  msg(T(11,50),'5491100000003','in','paciente','Tomo enalapril y vivo con mi hija'),
  msg(T(12,0),'5491100000003','out','bot','¿Tiene alguna alergia?'),
  msg(T(12,1),'5491100000003','out','bot','(en cola)',{11:'en_espera'}),
  msg(T(14,0),'5491100000007','in','paciente','',{4:'image'}),
 ])};
ctx.__escrito={}; ctx.__mails=[]; ctx.__wa=0;
const sh=n=>({getName:()=>n,getLastRow:()=>hojas[n].length,getLastColumn:()=>hojas[n][0].length,clear(){},setFrozenRows(){},autoResizeColumns(){},
 getRange:(r,c,nr,nc)=>({getValues:()=>hojas[n].slice(r-1,r-1+(nr||1)).map(x=>{ const y=x.slice(c-1,c-1+(nc||1)); while(y.length<(nc||1)) y.push(''); return y; }),
  setValues(v){ ctx.__escrito[n]=v; hojas[n]=v; }, setFontWeight(){}, setNumberFormat(){}})});
ctx.__ss={getSheetByName:n=>hojas[n]?sh(n):null,insertSheet:n=>{ hojas[n]=[['']]; return sh(n); }};
R("ss_=function(){return __ss;}; mail_=function(to,a,c,h){ __mails.push({to:to,asunto:a,cuerpo:c,html:h}); }; api_=function(){ __wa++; return {ok:true}; };");
const RealNow=Date.now; ctx.Date.now=()=>T(15,0); // el informe se arma a las 15:00 del mismo día

R('metricasSinCerrar()');
let v=ctx.__escrito.Metricas_sin_cerrar||[];
eq(v[0][0],'Pedidos de turno sin cerrar del 2026-12-04','título con el día');
eq(v[2].slice(0,7),['Paciente','Teléfono','Trámite','Lo tiene','Última frase del paciente','Quién habló último','Hace cuánto'],'las columnas pedidas');
const fil=v.slice(3);
eq(fil.map(r=>r[1]),["'+5491100000002","'+5491100000007","'+5491100000001","'+5491100000003"],'entran los 4 con turno en curso y movimiento en el día; primero los que esperan respuesta nuestra');
eq(fil[2],['Ana Prueba',"'+5491100000001",R("etiquetaTramite_('control')"),'el bot','Quiero un turno de control','el bot','4 h 30 min'],'el caso: pidió turno, el bot preguntó y no contestó más');
eq([fil[0][3],fil[0][5],fil[0][6]],['el equipo','el paciente','4 h'],'lo tiene el equipo y habló último el paciente');
eq(fil[0][4],"'=HYPERLINK(\"http://x\")",'lo que escribió el paciente no queda como fórmula');
eq([fil[1][0],fil[1][4]],['(sin nombre)','[image]'],'sin nombre y con una foto como último mensaje');
eq([/llenando la ficha/.test(fil[3][2]),fil[3][4],fil[3][5]],[true,'Tomo enalapril y vivo con mi hija','el bot'],'la ficha para el turno cuenta; lo que quedó en cola no es "lo último"');
eq(fil.some(r=>/Dora|Elsa|Fabio|Prueba$|Gino/.test(r[0])&&r[0]!=='Ana Prueba'),false,'no entran: cerrado, otro trámite, de ayer, número de prueba, ficha por receta');
eq([ctx.__mails.length,ctx.__wa],[0,0],'por defecto (METRICAS_SIN_CERRAR_MAIL = no) no sale mail, y nunca WhatsApp');
// con el mail prendido
props.METRICAS_SIN_CERRAR_MAIL='si';
R('metricasSinCerrar()');
eq([ctx.__mails.length,ctx.__wa],[1,0],'con METRICAS_SIN_CERRAR_MAIL = si: un mail, ningún WhatsApp');
const m=ctx.__mails[0];
eq([m.to,m.asunto],['pablo@ejemplo.test','Pedidos de turno sin cerrar (4) - 2026-12-04'],'a Pablo, con la cantidad y el día');
eq([/Ana Prueba \(\+5491100000001\)/.test(m.cuerpo),/Habló último el bot, hace 4 h 30 min/.test(m.cuerpo),/chat=5491100000001&firma=Pablo/.test(m.cuerpo)],[true,true,true],'el texto trae paciente, teléfono, quién habló último, hace cuánto y el link al chat');
eq([/<table/.test(m.html),/=HYPERLINK\(&quot;/.test(m.html),/<a href="https:\/\/hub\.ejemplo\.test\/exec\?chat=5491100000002&amp;firma=Pablo"/.test(m.html)],[true,true,true],'el HTML va escapado y con el link al hub');
// un día sin pedidos a medias: hoja con "Ninguno" y sin mail
ctx.__mails=[]; props.METRICAS_FECHA='2026-12-05';
R('metricasSinCerrar()');
v=ctx.__escrito.Metricas_sin_cerrar;
eq([/^Ninguno/.test(v[3][0]),ctx.__mails.length],[true,0],'sin pedidos a medias: no se manda mail vacío');
// durante los exámenes no escribe ni manda nada
props.METRICAS_FECHA='2026-12-04'; ctx.__escrito={}; R('var EX_SIN_ESCRIBIR=true; metricasSinCerrar(); EX_SIN_ESCRIBIR=false;');
eq([Object.keys(ctx.__escrito).length,ctx.__mails.length],[0,0],'con EX_SIN_ESCRIBIR no hace nada');
eq([R('metHace_(35*60000)'),R('metHace_(120*60000)'),R('metHace_(27*3600000)'),R('metHace_(49*3600000)')],['35 min','2 h','1 día 3 h','2 días 1 h'],'hace cuánto, en palabras');
eq([/METRICAS_SIN_CERRAR_MAIL/.test(R('LISTA_PROPS_')),/METRICAS_SIN_CERRAR_MAIL,no,/.test(fs.readFileSync(path.join(__dirname,'..','config','config.csv'),'utf8'))],[true,true],'la propiedad está en LISTA_PROPS_ y en config.csv, apagada');
console.log('metricas_sin_cerrar: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
