// Hub: acciones de fondo (se ven al instante, el botón queda trabado hasta que el servidor responde, si falla se deshace)
// y el punto verde de no leídos. Caso real: se abría y cerraba un chat y el punto verde seguía, porque con el bot ocupado
// el servidor no marcaba leído y la lista siguiente lo volvía a pintar.
const {JSDOM}=require('jsdom'),fs=require('fs'),path=require('path');
const h=fs.readFileSync(path.join(__dirname,'..','Hub.html'),'utf8').replace(/<\?[\s\S]*?\?>/g,'');
const calls=[]; // { fn, args, ok(r), mal(e) }: el servidor responde cuando la prueba quiere
const auto={hubChats:()=>CHATS(),hubMessages:()=>({ok:true,msgs:[{id:'m1',dir:'in',ts:Date.now()-60000,texto:'hola'}]}),hubVersion:()=>'v1',hubVersiones:()=>({vieja:false}),hubEtiquetas:()=>['Pendiente Pablo','Listo'],hubQuick:()=>[],hubAvisoTxt:()=>({pedido:'Aviso {{1}} [Sí, continuar]',gen:'Aviso [Sí, continuar]',listo:'L {{1}} {{2}}',listos:{receta:'R {{1}} {{2}}',orden:'O {{1}} {{2}}'}}),hubProgramados:()=>({ok:true,items:[],aviso:'x',avisoGen:'g',listos:{}})};
let srv={no_leidos:3,estado:'bot',etiqueta:''}; const T0=Date.now()-60000;
const CHATS=()=>[{wa_id:'111',nombre:'Paciente Uno',estado:srv.estado,etiqueta:srv.etiqueta,no_leidos:srv.no_leidos,ultimo_ts:T0,ultimo_in_ts:T0,ultimo_texto:'hola',ventana_ms:3600000},
  {wa_id:'222',nombre:'Paciente Dos',estado:'bot',etiqueta:'',no_leidos:0,ultimo_ts:Date.now()-90000,ultimo_in_ts:Date.now()-30*3600000,ultimo_texto:'chau',ventana_ms:0}];
const dom=new JSDOM(h,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/',beforeParse(w){
  w.alert=()=>{}; w.confirm=()=>true; w.scrollTo=()=>{}; w.Element.prototype.scrollIntoView=function(){};
  const mk=()=>{const o={};const p=new Proxy({}, {get:(t,k)=>k==='withSuccessHandler'?(f=>{o.s=f;return p;}):k==='withFailureHandler'?(f=>{o.f=f;return p;}):k==='withUserObject'?(()=>p):((...a)=>{ if(auto[k]){const r=auto[k](...a); setTimeout(()=>o.s&&o.s(r),0); return;} calls.push({fn:k,args:a,ok:r=>o.s&&o.s(r),mal:e=>o.f&&o.f(e||{message:'red'})}); })});return p;};
  w.google={script:{run:new Proxy({}, {get:(t,k)=>mk()[k]}),url:{getLocation:()=>{}}}};
  w.onerror=(m)=>{console.log('ERROR JS',m);};
}});
const w=dom.window,d=w.document,$=id=>d.getElementById(id);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const espera=ms=>new Promise(r=>setTimeout(r,ms));
const ult=fn=>calls.filter(c=>c.fn===fn).pop();
const badge=()=>{const el=d.querySelector('.chat[data-wa="111"] .badge'); return el?el.textContent:'';};
(async()=>{
  await espera(200);
  eq(badge(),'3','arranca con 3 sin leer');
  // 1) abrir: el punto se va al instante, aunque el servidor no haya respondido
  w.eval("abrir('111')"); await espera(50);
  eq(badge(),'','al abrir, el punto verde se va ya');
  const l1=ult('hubMarcarLeido'); eq(!!l1,true,'pide marcar leído');
  // el bot está ocupado: el servidor pide reintentar; mientras, una lista vieja trae 3 sin leer y no debe volver el punto
  w.eval("cargarChats()"); await espera(50); eq(badge(),'','lista vieja con el pedido en curso: sigue sin punto');
  l1.ok({ok:false,reintentar:true}); await espera(1700);
  const l2=ult('hubMarcarLeido'); eq(l2!==l1,true,'bot ocupado: reintenta solo');
  srv.no_leidos=0; l2.ok({ok:true}); await espera(20);
  w.eval("volver && $('volver').click()"); w.eval("cargarChats()"); await espera(50);
  eq(badge(),'','abrir y cerrar: no vuelve el punto');
  // si el paciente escribe de nuevo, el punto vuelve
  srv.no_leidos=1; const viejo=CHATS; auto.hubChats=()=>{const c=viejo(); c[0].ultimo_in_ts=Date.now(); return c;};
  w.eval("cargarChats()"); await espera(50); eq(badge(),'1','mensaje nuevo: el punto vuelve'); auto.hubChats=()=>CHATS();
  // 2) tomar el chat: se ve ya, el botón queda trabado hasta que responde
  w.eval("abrir('111')"); await espera(50); const l3=ult('hubMarcarLeido'); srv.no_leidos=0; l3.ok({ok:true});
  $('btnEstado').click(); await espera(20);
  eq([$('btnEstado').textContent,$('btnEstado').disabled,$('btnEstado').classList.contains('fondo')],['Devolver al bot',true,true],'tomar: se ve ya y queda trabado');
  eq($('fondoInd').hidden,false,'arriba dice Guardando');
  w.eval("cargarChats()"); await espera(50); eq($('btnEstado').textContent,'Devolver al bot','lista vieja no deshace el estado');
  $('btnEstado').click(); eq(calls.filter(c=>c.fn==='hubSetEstado').length,1,'trabado: un segundo clic no manda nada');
  srv.estado='humano'; ult('hubSetEstado').ok({ok:true}); await espera(20);
  eq([$('btnEstado').disabled,$('fondoInd').hidden],[false,true],'responde: se destraba');
  // falla: vuelve como estaba y avisa
  $('btnEstado').click(); await espera(20); eq($('btnEstado').textContent,'Tomar el chat','devolver: se ve ya');
  ult('hubSetEstado').ok({ok:false,error:'Se cayó la planilla'}); await espera(20);
  eq([$('btnEstado').textContent,$('err').hidden,/Se cayó la planilla/.test($('err').textContent)],['Devolver al bot',false,true],'falla: se deshace y avisa');
  // 3) etiqueta: se ve ya y el botón queda trabado
  d.querySelector('#dropEt button[data-et="Listo"]').click(); await espera(20);
  eq([/Listo/.test($('btnEt').textContent),$('btnEt').disabled],[true,true],'etiqueta: se ve ya y queda trabada');
  srv.etiqueta='Listo'; ult('hubSetEtiqueta').ok({ok:true}); await espera(20); eq($('btnEt').disabled,false,'etiqueta: se destraba');
  // 4) programar: aparece en la lista ya, la caja queda libre, el botón trabado
  w.eval("abrirProg()"); await espera(50);
  $('progTxt').value='Recuerde traer los estudios'; $('progGuardar').click(); await espera(20);
  eq([/guardando/.test($('progLista').textContent),$('progTxt').value,$('progGuardar').disabled],[true,'',true],'programar: en la lista ya, caja vacía, botón trabado');
  ult('hubProgramar').ok({ok:false,error:'Elegí una hora futura.'}); await espera(20);
  eq([/guardando/.test($('progLista').textContent),$('progTxt').value,$('progErr').textContent],[false,'Recuerde traer los estudios','Elegí una hora futura.'],'programar falla: vuelve el texto y el error');
  $('progBox').hidden=true;
  // 5) generar solicitud: se cierra ya; si falla vuelve a abrirse con lo escrito
  w.eval("abrirGenSol()"); await espera(50);
  const fi=ult('hubFicha'); fi.ok({ok:true,catalogo:{identificacion:{campos:[]},estudios:{campos:[],destino:'Natalia'}},datos:{},tramite:'estudios'}); 
  const bo=ult('hubBorradorSolicitud'); bo.ok({ok:true,texto:'Pide estudios de sangre',tramite:'estudios'}); await espera(20);
  $('gsTexto').value='Pide estudios de sangre y orina'; $('gsTexto').dispatchEvent(new w.Event('input'));
  $('gsEnviar').click(); await espera(20);
  eq([$('gsBox').hidden,/Mandando/.test($('toast').textContent)],[true,true],'solicitud: la ventana se cierra ya');
  ult('hubEnviarSolicitud').ok({ok:false,error:'Brevo no respondió'}); await espera(20);
  eq([$('gsBox').hidden,$('gsTexto').value],[false,'Pide estudios de sangre y orina'],'solicitud falla: vuelve a abrirse con lo escrito');
  ult('hubFicha').ok({ok:true,catalogo:{identificacion:{campos:[]},estudios:{campos:[],destino:'Natalia'}},datos:{},tramite:''});
  ult('hubBorradorSolicitud').ok({ok:true,texto:'otro',tramite:'otra_orden'}); await espera(20);
  eq([$('gsTipo').value,$('gsTexto').value,/Brevo no respondió/.test($('gsEstado').textContent)],['estudios','Pide estudios de sangre y orina',true],'restaura tipo, texto y muestra el error');
  w.eval("cerrarGenSol()");
  // 6) aviso de 24 h: la caja se cierra, aparece la burbuja "enviando" y Enviar queda trabado
  w.eval("abrir('222')"); await espera(80);
  $('aviso24msg').checked=true; $('aviso24msg').dispatchEvent(new w.Event('change'));
  $('aviso24txt').value='Ya tiene la orden lista'; $('aviso24txt').dispatchEvent(new w.Event('input')); w.eval("enviar()"); await espera(20);
  eq([$('aviso24').hidden,/enviando/.test($('msgs').textContent),$('btnEnviar').disabled],[true,true,true],'aviso 24 h: burbuja ya, botón trabado');
  ult('hubSendPlantilla').ok({ok:false,error:'Plantilla no aprobada'}); await espera(20);
  eq([$('aviso24').hidden,$('aviso24txt').value,/enviando/.test($('msgs').textContent)],[false,'Ya tiene la orden lista',false],'aviso falla: vuelve la caja con lo escrito');
  // 7) que responda el bot: pasa al bot ya, trabado; si falla vuelve al equipo
  w.eval("abrir('111')"); await espera(80); srv.estado='humano'; w.eval("cargarChats()"); await espera(50);
  w.eval("S.ultimoEsPaciente=true; pintarCabecera()"); $('btnResponder').click(); await espera(20);
  eq([$('btnEstado').textContent,$('btnResponder').disabled],['Tomar el chat',true],'responder: pasa al bot ya y se traba');
  ult('hubDevolverResponder').ok({ok:false,error:'Pasaron 24 h'}); await espera(20);
  eq([$('btnEstado').textContent,$('err').textContent.indexOf('Pasaron 24 h')>=0],['Devolver al bot',true],'responder falla: vuelve al equipo y avisa');
  // 8) instrucción: se cierra ya; si falla vuelve con lo escrito
  w.eval("abrirInstr()"); await espera(20);
  ult('hubInstruccionVer').ok({ok:true,tipos:[{k:'estudios',t:'Estudios'}],consentimiento:true,ventana:true}); await espera(20);
  $('insTram').value='estudios'; $('insTxt').value='Pedile la orden'; $('insMsg').value='Hola, ¿nos manda la orden?'; $('insMsgBox').hidden=false; w.eval("insListo()");
  $('insEnviar').click(); await espera(20); eq($('insBox').hidden,true,'instrucción: se cierra ya');
  ult('hubInstruccionEnviar').ok({ok:false,error:'La IA no respondió'}); await espera(20);
  ult('hubInstruccionVer').ok({ok:true,tipos:[{k:'estudios',t:'Estudios'}],consentimiento:true,ventana:true}); await espera(20);
  eq([$('insBox').hidden,$('insMsg').value,$('insTram').value,/La IA no respondió/.test($('insEstado').textContent)],[false,'Hola, ¿nos manda la orden?','estudios',true],'instrucción falla: vuelve con lo escrito');
  w.eval("cerrarInstr()");
  // 9) guardar datos: trabado mientras guarda; no pisa lo que se escribió en el medio
  w.eval("abrirPanel()"); await espera(20);
  const FI={ok:true,catalogo:{identificacion:{campos:[{campo:'nombre_apellido',tramo:'',guia:'',opciones:'',obl:false}]},estudios:{campos:[{campo:'estudio',tramo:'',guia:'',opciones:'',obl:true}]}},datos:{},tramite:'estudios'};
  ult('hubFicha').ok(FI); await espera(20);
  $('f_estudio').value='Hemograma'; $('btnGuardar').click(); await espera(20);
  eq($('btnGuardar').disabled,true,'guardar: trabado');
  $('f_estudio').value='Hemograma y glucemia';
  ult('hubGuardarDatos').ok({ok:true,ficha:Object.assign({},FI,{datos:{estudios:{estudio:'Hemograma'}}})}); await espera(20);
  eq([$('btnGuardar').disabled,$('f_estudio').value,/sin guardar/.test($('estadoPanel').textContent)],[false,'Hemograma y glucemia',true],'guardar: no pisa lo nuevo y avisa');
  // 9b) el panel ya no cierra solicitudes: "📝 Generar solicitud" abre el popup con el trámite del panel
  eq(!!$('btnCerrarSol'),false,'no está más "Cerrar y mandar a"');
  w.eval('S.gsGuardado=null'); $('btnSolPanel').click(); await espera(20);
  eq([$('gsBox').hidden, ult('hubBorradorSolicitud').args[1]],[false,'estudios'],'abre el popup armando el texto para ese trámite');
  w.eval("cerrarGenSol()");
  // 10) eliminar solicitud: se atenúa ya y se traban las demás
  w.eval("abrirSolic()"); await espera(20);
  ult('hubSolicitudes').ok({items:[{etiqueta:'estudios',id:'1',fecha:'02/12',hoja:'S_estudios',fila:2,destino:'Natalia'},{etiqueta:'receta',id:'2',fecha:'02/12',hoja:'S_receta',fila:3,destino:'Natalia'}]}); await espera(20);
  d.querySelector('.it2 .del2').click(); await espera(20);
  eq([d.querySelector('.it2').classList.contains('borrando'),d.querySelectorAll('.del2')[1].disabled],[true,true],'eliminar: se atenúa ya y traba las demás');
  ult('hubEliminarSolicitud').ok({ok:false,error:'No la encontré'}); await espera(20);
  eq([d.querySelector('.it2').classList.contains('borrando'),d.querySelectorAll('.del2')[1].disabled],[false,false],'eliminar falla: vuelve');
  console.log(ok+' ok, '+f+' fallas'); process.exit(0);
})().catch(e=>{console.log('EXC',e.stack);process.exit(1);});
