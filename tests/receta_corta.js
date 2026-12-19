// Recetas por chat, versión corta (RECETA_CORTA por defecto): lo que falta de todos los remedios en un mensaje, fotos por tanda, repetir sin resumen
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x',RECETA_DIAS:'si'}; // la pregunta de los días está apagada por defecto (1.9.360): acá se prueba prendida; apagada, en receta_sin_dias.js
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'5':f==='dd/MM'?'27/11':'2026-11-27 10:00', base64Encode:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx); // 1.9.487: la demora se prueba en receta_demora.js
ctx.__env=[]; ctx.__ia=[]; ctx.__foto=[]; ctx.__cerrado=null; ctx.__roles=[];
vm.runInContext(`
 TEST_CHAT=true; __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); };
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol+':'+(mod&&mod.id)); return __ia.shift()||{}; };
 txt_=function(k){return TXT[k]||k;};
 rcFoto_=function(){ return (__foto.shift()||[]).map(rcLimpio_); };
 rcLeer_=function(){ var x=__foto.shift(); if(!x) return {tipo:'',medico:'',items:[]}; if(Array.isArray(x)) return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; return {tipo:x.tipo,medico:x.medico||'',items:x.items.map(function(i){var l=rcLimpio_(i); if(i.suspender) l.suspender=true; if(i.por_dia) l.por_dia=i.por_dia; return l;})}; };
 cerrarTramite_=function(ctx,t,resp){ __cerrado={t:t,resp:resp,receta:datos_(ctx.c).receta,mail:ctx.c._mailReceta}; };
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
ctx.__C={c:{wa_id:'1',tramite:'receta',datos:JSON.stringify({identificacion:{nombre_apellido:'Ana'},receta:{primera_consulta:'Si'}})}};
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; const r=vm.runInContext('recetaChatPaso_(__C,__t,__f)',ctx); return {r:r, env:ctx.__env.slice()}; };
const R=(code)=>vm.runInContext(code,ctx);
const ST=()=>R('rcEstado_(__C.c)');
const nuevoChat=(extra)=>{ ctx.__C.c.datos=JSON.stringify(Object.assign({identificacion:{nombre_apellido:'Ana'},receta:{primera_consulta:'Si'}},extra||{})); delete ctx.__C.c._datos; ctx.__env.length=0; ctx.__cerrado=null; };
let total=0; const cuenta=x=>{ total+=x.env.length; return x; };

// ===== sin interruptor: desde 1.9.346 las recetas son siempre por chat (RECETA_CHAT ya no existe) =====
props.RECETA_CHAT='no'; R('TEST_CHAT=false; PUBLICAR_TEST_=false'); eq(R("typeof rcChatOn_"),'undefined','no queda el interruptor');
eq(R('recetaChatLista_(__C.c,catalogo_())'),true,'RECETA_CHAT=no ya no apaga las recetas por chat');
props.RECETA_CHAT=''; R('TEST_CHAT=true');
eq(R('recetaChatLista_(__C.c,catalogo_())'),true,'lista para arrancar');

// ===== 1) primera vez, con fotos: una sola pregunta con lo que falta (y los días) =====
nuevoChat(); R("recetaChatInicio_(__C,'Bien, Natalia le va a preparar las recetas.')"); total=ctx.__env.length;
eq(/mándeme todo junto/i.test(ctx.__env[0]),true,'arranca pidiendo todo junto');
ctx.__foto.push([{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]);
let x=cuenta(P('','m1')); eq(/^📦 Amlodipina, 10 mg, 30 comprimidos\./.test(x.env[0]),true,'caja leída');
ctx.__foto.push({tipo:'indicacion',medico:'Dr. A. Fernández',items:[{droga:'Lisinopril',mg:'10 mg',forma:'comprimidos',suspender:true},{droga:'Losartán',mg:'50 mg',forma:'comprimidos',por_dia:'1'}]});
x=cuenta(P('','m2'));
ctx.__foto.push([{droga:'Losacor 50 (losartán)',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]);
x=cuenta(P('','m3'));
total-=2; // en producción las tres fotos seguidas se contestan con un solo mensaje
x=cuenta(P('Listo, es todo'));
eq(x.env[0],'Revisé todo lo que mandó. La indicación dice que deja Lisinopril: ese no lo pido.\n\nMe faltan unos datos para mandarle la solicitud a Natalia (todavía no la mandé).\n\nTengo anotados estos 2 remedios:\n1. Losacor (losartán) 50 mg comprimidos x30, 1 caja por mes (1 por día)\n2. Amlodipina 10 mg comprimidos x30\n\nDígame en un solo mensaje, escrito o en audio:\n• De Amlodipina: cuántas toma por día y quién se lo indicó (la Dra. Angel, su médico de cabecera anterior u otro médico).\n• Para cuántos días le quedan remedios (fíjese en el que se le termina primero).','un mensaje con todo lo que falta');
eq(ST().paso,'corto','espera la respuesta con todo');
ctx.__ia.push({items:[{droga:'Losacor (losartán)',mg:'50 mg',por_dia:'1'},{droga:'Amlodipina',mg:'10 mg',por_dia:'una por día',indico:'la doctora'}],dias:'me quedan 10 días'});
x=cuenta(P('la amlodipina una por día, me la dio la doctora. Me quedan 10 días'));
eq(/^Esta es su solicitud de recetas:\n1\. Losacor \(losartán\) 50 mg comprimidos x30, 1 caja por mes \(1 por día\)\n2\. Amlodipina 10 mg comprimidos x30, 1 caja por mes \(una por día\)\n\n¿Está bien así\? \[Sí, enviar\|Corregir\]$/.test(x.env[0]),true,'con los días ya dichos: directo al resumen');
eq(ctx.__roles.slice(-1)[0],'receta_corta:'+R('IA_MODELOS.sonnet.id'),'la respuesta libre la lee el modelo mayor');
eq([ST().dias, ST().lista[1].indico],['10','Dra. Angel'],'días y quién lo indicó');
x=cuenta(P('Sí, enviar')); total++; // + el cierre
let cz=ctx.__cerrado; eq(cz&&cz.t,'receta','cerró receta');
eq(/primera vez que pide recetas por este chat/.test(cz.resp)&&!/remedios nuevos/.test(cz.resp),true,'primera receta por el chat: no le dice "remedios nuevos o cambios"');
eq(R('datos_(__C.c)._receta_ant.primera'),true,'queda anotado que fue la primera');
eq(cz.mail.alertas[0],'REVISAR EN EL SISTEMA antes de hacer la receta. Si no se puede, consultar a la Dra.\nMotivos:\n- Es su primera receta por el bot, así que todos los remedios cuentan como nuevos: Losacor (losartán), indicado por el Dr. A. Fernández; Amlodipina, indicado por la Dra. Angel.\n- La indicación del médico dice suspender: Lisinopril.','aprobación igual que antes');
eq(cz.mail.adjuntos.length,3,'las 3 fotos adjuntas');
eq(total,5,'primera vez con fotos: 5 mensajes (antes 9 con 2 remedios)');
console.log('  primera vez con fotos:',total,'mensajes');

// ===== 2) nombró el remedio en la charla, sin fotos: se anota, una pregunta, la foto completa, otra pregunta corta =====
nuevoChat(); ctx.__ia.push({items:[{droga:'Amlodipina',mg:'5'},{droga:'Recetas'}]});
R("recetaChatInicio_(__C,'Bien, Natalia le va a preparar las recetas.','Necesito la receta de la amlodipina de 5')");
eq(ctx.__env[0],'Bien, Natalia le va a preparar las recetas.\n\nAnoté: Amlodipina 5 mg.\n\nSi necesita otros remedios, mándeme las fotos de las cajas o escríbame los nombres. Cuando termine, toque *Listo*. [Listo, es todo]','lo que nombró queda anotado');
x=P('Listo');
eq(x.env[0],'Revisé todo lo que mandó.\n\nMe faltan unos datos para mandarle la solicitud a Natalia (todavía no la mandé).\n\nTengo anotado este remedio:\n1. Amlodipina 5 mg\n\nDígame en un solo mensaje, escrito o en audio:\n• Cuántas toma por día, quién se lo indicó (la Dra. Angel, su médico de cabecera anterior u otro médico), si son pastillas, gotas, jarabe u otra cosa y cuántas pastillas trae la caja (o mándeme una foto de la caja).\n• Para cuántos días le quedan remedios (fíjese en el que se le termina primero).','un remedio: todo lo que falta en una línea');
ctx.__foto.push([{droga:'Amlodipina',mg:'5 mg',forma:'comprimidos',x_caja:'30'}]);
x=P('','m5'); eq(x.env,['Recibí la foto de Amlodipina.\n\nCon eso, solo me falta cuántas toma por día y quién se lo indicó (la Dra. Angel, su médico de cabecera anterior u otro médico).'],'la foto completa lo de la caja: un mensaje corto con lo que sigue faltando, sin reenviar el bloque (1.9.423)');
eq(ST().cortoN,1,'la foto no cuenta como otra vuelta');
ctx.__ia.push({items:[{droga:'Amlodipina',mg:'5 mg',forma:'comprimidos',x_caja:'30',por_dia:'2',indico:'Dra. Angel'}]});
x=P('2 por día, de la Dra.'); eq(x.env[0],'¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.','no dijo los días: se preguntan aparte');
x=P('dos semanas'); eq(/^Esta es su solicitud de recetas:\n1\. Amlodipina 5 mg comprimidos x30, 2 cajas por mes \(2 por día\)/.test(x.env[0]),true,'resumen con las cajas calculadas');
x=P('Sí, enviar'); eq(ctx.__cerrado.t,'receta','cerró');

// ===== 3) repetir: "Sí, la misma" -> fotos -> días -> se manda directo, sin resumen =====
const ANT={_receta_ant:{ts:Date.now()-30*86400000,lista:[{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1'},{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'28',por_dia:'una a la mañana',cajas:'2'}]}};
nuevoChat(ANT); R("recetaChatInicio_(__C,'')"); total=ctx.__env.length;
eq(/^La última vez \(27\/11\) pidió:\n1\. Amlodipina 10 mg comprimidos x30, 1 caja por mes \(1 por día\)\n2\. Losartán 50 mg comprimidos x28, 2 cajas por mes \(una a la mañana\)\n\n¿Sigue con la misma medicación\? \[Sí, la misma\|Hubo cambios\]$/.test(ctx.__env[0]),true,'muestra la anterior');
x=cuenta(P('Sí, la misma')); eq(/^Bien, la misma medicación\.\n\nSi tiene a mano las cajas, mándeme una foto de cada una \(Amlodipina y Losartán\)/.test(x.env[0]),true,'pide las fotos');
ctx.__foto.push([{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]);
x=cuenta(P('','m6')); eq(/^Recibí la foto de Amlodipina\.\n\nSi tiene también la caja de Losartán, mándeme la foto\. Si no, seguimos así\. \[No la tengo\]$/.test(x.env[0]),true,'marca la foto y pide la que falta, una sola línea');
ctx.__foto.push([{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'28'}]);
x=cuenta(P('','m7')); eq(x.env[0],'Recibí la foto de Losartán.\n\n¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.','completas: los días en el mismo mensaje');
x=cuenta(P('una semana')); total++;
cz=ctx.__cerrado; eq(cz&&cz.t,'receta','repetir sin cambios: se manda sin resumen');
eq(x.env.length,0,'no hay resumen');
eq([cz.mail.aprobar, cz.resp],[false,'Listo, le pasé su solicitud a Natalia. Le escribimos por este chat cuando estén las recetas.'],'sin aprobación');
eq(total,5,'repetir con dos fotos: 5 mensajes');
console.log('  repetir con fotos:',total,'mensajes');

// ===== 4) repetir sin fotos (RECETA_FOTO_REPITE=no): 3 mensajes =====
props.RECETA_FOTO_REPITE='no';
nuevoChat(ANT); R("recetaChatInicio_(__C,'')"); total=ctx.__env.length;
x=cuenta(P('Sí, la misma')); eq(x.env[0],'Bien, la misma medicación.\n\n¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.','sin fotos: directo a los días');
x=cuenta(P('no me queda nada')); total++;
cz=ctx.__cerrado; eq(/^Le aviso a Natalia que ya no tiene\..*\n\nListo, le pasé su solicitud a Natalia\./s.test(cz.resp),true,'sin medicación: el aviso va en el cierre');
eq(cz.mail.urgente,true,'urgente');
eq(cz.mail.alertas.some(a=>/no mandó la foto/.test(a)),false,'no reclama fotos que no se pidieron');
eq(total,3,'repetir sin fotos: 3 mensajes');
console.log('  repetir sin fotos:',total,'mensajes');
props.RECETA_FOTO_REPITE='';

// ===== 5) mandó las fotos en vez de tocar "Sí, la misma": sigue con la anterior, pero muestra el resumen =====
nuevoChat(ANT); R("recetaChatInicio_(__C,'')");
ctx.__foto.push([{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30'},{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'28'}]);
x=P('','m8'); eq(x.env[0],'Recibí las fotos de Amlodipina y Losartán.\n\n¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.','fotos en lugar del botón: sigue');
x=P('10 días'); eq(/^Esta es su solicitud de recetas:/.test(x.env[0]),true,'como no lo confirmó, va el resumen');

// ===== 6) hubo cambios: otra dosis y uno que dejó =====
nuevoChat(ANT); R("recetaChatInicio_(__C,'')");
x=P('Hubo cambios'); eq(/^¿Qué cambió\?/.test(x.env[0]),true,'pregunta qué cambió');
ctx.__ia.push({items:[{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'28',por_dia:'2'}]});
x=P('ahora tomo 2 de losartán y dejé la amlodipina');
eq(/^Me faltan unos datos para mandarle la solicitud a Natalia \(todavía no la mandé\)\.\n\nTengo anotado este remedio:\n1\. Losartán 50 mg comprimidos x28, 3 cajas por mes \(2 por día\)\n\nDígame en un solo mensaje, escrito o en audio:\n• Quién se lo indicó/.test(x.env[0]),true,'otra dosis: solo quién lo indicó');
eq(ST().quitados,['Amlodipina'],'anota que dejó la amlodipina');
ctx.__ia.push({items:[{droga:'Losartán',indico:'cardiólogo'}]});
x=P('me lo cambió el cardiólogo'); eq(x.env[0],'Si tiene la receta o la hoja que le dio su cardiólogo donde figura Losartán, mándeme una foto así la Dra. la tiene a mano. Si no la tiene, toque *No la tengo*. [No la tengo]','indicación de otro médico, en un mensaje (se pide, no se exige)');
ctx.__foto.push({tipo:'indicacion',items:[{droga:'Losartán',mg:'50 mg',forma:'comprimidos'}]}); // 1.9.474: es la indicación (antes el simulador la daba como caja, y una caja ya no cuenta como indicación)
x=P('','m9'); eq(x.env[0],'Recibí la indicación de Losartán.\n\nSi tiene a mano la caja de Losartán, mándeme una foto, así Natalia ve la presentación. Si no la tiene, no hay problema. [No la tengo]','indicación recibida, pide la caja');
x=P('No las tengo'); eq(/^No hay problema, le aviso a Natalia que faltan las fotos\.\n\n¿Para cuántos días/.test(x.env[0]),true,'sin la caja: días');
x=P('20 días'); eq(/^Esta es su solicitud de recetas:\n1\. Losartán/.test(x.env[0]),true,'con cambios: resumen');
x=P('Sí, enviar'); cz=ctx.__cerrado;
eq(/remedios nuevos o cambios/.test(cz.resp),true,'con receta anterior y cambios: sí lo dice'); eq(R('datos_(__C.c)._receta_ant.primera'),false,'no es la primera');
eq(cz.mail.aprobar,true,'cambio: aprobación'); eq(/dejó de tomar: Amlodipina/.test(cz.mail.alertas[0]),true,'avisa lo que dejó'); eq(/indicado por cardiólogo/.test(cz.mail.alertas[0]),true,'quién lo indicó');

// ===== 7) tres remedios: "De cada uno" y el ejemplo. Contestó la dosis y no quién: no se repregunta, queda "no sabe" (1.9.383, cada dato una sola vez) =====
nuevoChat();
R(`rcGuardar_(__C.c,{lista:[],cola:[],actual:null,paso:'juntar',modo:'junto',adjs:[{m:'f1',tipo:'caja',medico:'',items:[{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si'},{droga:'Atorvastatina',mg:'20 mg',forma:'comprimidos',x_caja:'30',foto:'si'},{droga:'Omeprazol',mg:'20 mg',forma:'cápsulas',x_caja:'28',foto:'si'}]}],dias:'',diasTxt:'',repDias:0,fotos:['f1']})`);
x=P('listo');
eq(/• De cada uno: cuántas toma por día y quién se los indicó \(la Dra\. Angel, su médico de cabecera anterior u otro médico\)\.\n• Para cuántos días le quedan remedios.*\n\nPor ejemplo: "el 1 y el 2, uno por día, de la Dra\.; el 3, dos por día, del cardiólogo"\.$/s.test(x.env[0]),true,'agrupa lo que falta de todos, con un ejemplo');
ctx.__ia.push({items:[{droga:'Enalapril',por_dia:'1'},{droga:'Atorvastatina',por_dia:'1'},{droga:'Omeprazol',por_dia:'1'}]}); R('__errs.length=0');
x=P('uno por día cada uno'); eq(/^¿Para cuántos días/.test(x.env[0]),true,'contestó la dosis y no quién: no repregunta quién, sigue');
eq(ST().lista.map(i=>i.indico),['no sabe','no sabe','no sabe'],'queda no sabe');
eq(R('__errs.filter(function(e){return /^receta_no_dijo\|.*: indico$/.test(e);}).length'),3,'queda registrado en Errores (para las métricas)');
x=P('15 días'); x=P('Sí, enviar'); cz=ctx.__cerrado;
eq(cz.mail.filas.filter(f=>/no dijo quién lo indicó/.test(f[6])).length,3,'Natalia ve en la tabla que no dijo quién'); eq(cz.mail.alertas.filter(a=>/no dijo quién/.test(a)).length,0,'sin un aviso amarillo por remedio');
eq(/sin decir quién lo indicó/.test(cz.mail.alertas[0]),true,'motivo de aprobación sin "indicado por no sabe"');

// ===== 8) una pregunta en el medio: contesta la IA y la pregunta vuelve en el mismo mensaje, sin gastar una vuelta =====
nuevoChat();
R(`rcGuardar_(__C.c,{lista:[],cola:[{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true}],actual:null,paso:'corto',modo:'junto',cortoN:1,dias:'',fotos:[]})`);
ctx.__ia.push({items:[],otra_cosa:true}); x=P('¿cuánto tarda la receta?'); eq(x.r,false,'pregunta -> IA');
ctx.__env.length=0; R("rcSeguir_(__C, rcEstado_(__C.c), 'Natalia las hace en 48 a 72 horas.', true)");
eq(/^Natalia las hace en 48 a 72 horas\.\n\nMe faltan unos datos para mandarle la solicitud a Natalia \(todavía no la mandé\)\.\n\nTengo anotado este remedio:/.test(ctx.__env[0]) && ctx.__env.length===1,true,'respuesta y pregunta en un mensaje');
eq(ST().cortoN,1,'no cuenta como vuelta');
R(`rcGuardar_(__C.c,{lista:[{droga:'Enalapril',nuevo:true}],cola:[],actual:null,paso:'dias',modo:'junto',dias:'',fotos:[]})`);
ctx.__env.length=0; R("rcSeguir_(__C, rcEstado_(__C.c), 'Sí, puede ser una aproximación.', true)");
eq(ctx.__env,['Sí, puede ser una aproximación.'],'en los días: solo la respuesta (la pregunta ya está a la vista)');

// ===== 9) "el clonazepam ya no lo tomo": se saca; lo que la IA no devolvió sin decir nada, queda =====
nuevoChat();
R(`rcGuardar_(__C.c,{lista:[],cola:[{droga:'Clonazepam',mg:'0,5 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true},{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true}],actual:null,paso:'corto',modo:'junto',cortoN:1,dias:'',fotos:[]})`);
ctx.__ia.push({items:[{droga:'Enalapril',por_dia:'1',indico:'Dra. Angel'}]});
x=P('el enalapril uno por día de la dra, el clonazepam ya no lo tomo');
eq(ST().lista.map(i=>i.droga),['Enalapril'],'saca el que dijo que no toma');
R(`rcGuardar_(__C.c,{lista:[],cola:[{droga:'Clonazepam',mg:'0,5 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true},{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true}],actual:null,paso:'corto',modo:'junto',cortoN:1,dias:'',fotos:[]})`);
ctx.__ia.push({items:[{droga:'Enalapril',por_dia:'1',indico:'Dra. Angel'}]});
x=P('el enalapril uno por día de la dra');
eq(ST().cola.map(i=>i.droga),['Clonazepam','Enalapril'],'el que la IA no devolvió sigue en la lista');
eq(x.env[0],'Para mandarle la solicitud a Natalia me falta un poco más. Dígame:\n• De Clonazepam: cuántas toma por día y quién se lo indicó (la Dra. Angel, su médico de cabecera anterior u otro médico).','la segunda vuelta pregunta solo por el que falta');
// la IA le cambió el nombre: se toma por el lugar en la lista
R(`rcGuardar_(__C.c,{lista:[],cola:[{droga:'Ilduc (amlodipina)',mg:'5 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true}],actual:null,paso:'corto',modo:'junto',cortoN:1,dias:'',fotos:[]})`);
ctx.__ia.push({items:[{droga:'Amlodipina 5',por_dia:'1',indico:'Dra. Angel'}]});
x=P('uno por día, de la doctora'); eq(ST().lista.length===1 && ST().lista[0].por_dia==='1',true,'mismo lugar = mismo remedio');
// mg de la foto: no se pisa con lo que inventa la IA
R(`rcGuardar_(__C.c,{lista:[],cola:[{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true}],actual:null,paso:'corto',modo:'junto',cortoN:1,dias:'',fotos:[]})`);
ctx.__ia.push({items:[{droga:'Losartán',mg:'100 mg',por_dia:'1',indico:'Dra. Angel'}]});
x=P('uno por día de la doctora'); eq(ST().lista[0].mg,'50 mg','los mg de la foto quedan');

// ===== 10) foto antes del primer mensaje con lista anterior: lo que es igual no pregunta nada =====
nuevoChat(ANT);
R(`(function(){ var antF=datos_(__C.c)._receta_ant; rcGuardar_(__C.c,{lista:[],cola:[],actual:null,paso:'juntar',modo:'junto',adjs:[{m:'f1',tipo:'caja',medico:'',items:[{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si'}]}],dias:'',diasTxt:'',repDias:0,fotos:['f1'],ant:antF.lista,antTs:antF.ts}); })()`);
x=P('listo'); eq(x.env[0],'Revisé todo lo que mandó.\n\n¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.','igual que la vez anterior: no pregunta nada del remedio');
eq(ST().lista[0].nuevo,false,'no es nuevo');

// ===== 11) tanda de fotos: en producción, una sola respuesta =====
nuevoChat(ANT); R("recetaChatInicio_(__C,'')"); P('Sí, la misma');
ctx.__C.pendientes=[]; ctx.__C.mid='w1';
ctx.__foto.push([{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]); x=P('','m10');
ctx.__foto.push([{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'28'}]); let x2=P('','m11');
eq([x.env.length,x2.env.length,ctx.__C.pendientes.length],[0,0,2],'cada foto espera (no contesta)');
delete ctx.__C.pendientes; delete ctx.__C.mid;
ctx.__env.length=0; eq(R('rcFotosListas_(__C, rcEstado_(__C.c))'),true,'al terminar la tanda');
eq(ctx.__env,['Recibí las fotos de Amlodipina y Losartán.\n\n¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.'],'un solo mensaje por la tanda');

// ===== 12) una lista anterior larga no rompe el mensaje con botones =====
const larga={_receta_ant:{ts:Date.now()-30*86400000,lista:Array.from({length:16},(_, i)=>({droga:'Remedio número '+(i+1)+' con nombre largo',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1'}))}};
nuevoChat(larga); R("recetaChatInicio_(__C,'Muchas gracias, ya completamos su ficha.')");
eq([ctx.__env.length, ctx.__env[1]],[2,'¿Sigue con la misma medicación? [Sí, la misma|Hubo cambios]'],'la lista va aparte y los botones con la pregunta');

// ===== 13) el cierre de la ficha, el plazo y el pedido de fotos en un mensaje =====
nuevoChat({receta:{primera_consulta:'No'}}); ctx.__C.c.sesion_ts=123;
R("iaHistorial_=function(){return [];}");
const pz=R("recetaPlazoTxt_(__C, datos_(__C.c))"); eq(/tres meses/.test(pz),true,'el plazo, como texto');
eq(R("recetaPlazoTxt_(__C, datos_(__C.c))"),'','una vez por charla');

// ===== 14) regla de la Dra.: sin atención, hasta 5 remedios (que elija); con seguimiento, sin tope =====
const seis=[1,2,3,4,5,6].map(n=>({droga:'Remedio'+n,mg:n+' mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',foto:'si',nuevo:true,indico:'Dra. Angel'}));
nuevoChat({receta:{primera_consulta:'No'}});
R(`rcGuardar_(__C.c,{paso:'dias',modo:'junto',actual:null,cola:[],lista:${JSON.stringify(seis)},fotos:[],dias:''})`);
x=P('un mes'); eq(/^Como todavía no se atendió con la Dra\., por ahora puedo pedir hasta 5 remedios, salvo los que estén indicados en un informe, una epicrisis o una indicación médica: si la tiene, mándeme la foto o el PDF\.\n\nAnoté estos 6:\n1\. Remedio1/.test(x.env[0]) && /¿Cuáles 5 necesita\? Dígame cuáles saco\.$/.test(x.env[0]),true,'sin atención y 6: pide que elija (1.9.513: con lo de los informes)');
ctx.__ia.push({items:seis.slice(0,5)});
x=P('saque el 6'); eq(/^Esta es su solicitud de recetas:\n1\. Remedio1.*\n5\. Remedio5 /s.test(x.env[0]) && !/Remedio6/.test(x.env[0]),true,'con 5: resumen');
nuevoChat({receta:{primera_consulta:'Si'}});
R(`rcGuardar_(__C.c,{paso:'dias',modo:'junto',actual:null,cola:[],lista:${JSON.stringify(seis)},fotos:[],dias:''})`);
x=P('un mes'); eq(/^Esta es su solicitud/.test(x.env[0]),true,'con seguimiento: los 6, sin aviso');
// cambios: los revisa Natalia; el mail a la Dra. solo con RECETA_MAIL_DRA
x=P('Sí, enviar'); eq(/revisa cada remedio en el sistema antes de hacerlas/.test(ctx.__cerrado.resp),true,'el paciente sabe que Natalia lo revisa');
eq(/^REVISAR EN EL SISTEMA antes de hacer la receta\. Si no se puede, consultar a la Dra\./.test(ctx.__cerrado.mail.alertas[0]),true,'Natalia revisa en el sistema');
// psicotrópico nuevo: lo receta el psiquiatra
nuevoChat();
R(`rcGuardar_(__C.c,{paso:'final',modo:'junto',actual:null,cola:[],lista:[{droga:'Clonazepam',mg:'0,5 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',foto:'si',nuevo:true,indico:'psiquiatra',foto_ind:'si'}],fotos:[],dias:'10',diasTxt:'10'})`);
x=P('Sí, enviar'); eq(ctx.__cerrado.mail.alertas.some(a=>/psicotrópico.*lo receta el psiquiatra/.test(a)),true,'psicotrópico nuevo: aviso del psiquiatra');

console.log(ok+' ok, '+fail+' fallas');

// ===== indicaciones (1.9.275): cabecera anterior no se pide (está en PAMI); especialista se pide sin exigir; psicofármacos siempre, con aviso del psiquiatra =====
const FI=l=>R("rcFaltaInd_({lista:"+JSON.stringify(l)+"}).map(function(x){return x.droga;})");
eq(FI([{droga:'Pelmec',nuevo:true,indico:'médico de cabecera anterior'},{droga:'Presimax',nuevo:true,indico:'médico de cabecera anterior'}]),[],'cabecera anterior: no se pide');
eq(FI([{droga:'Neuryl (clonazepam)',nuevo:true,indico:'médico de cabecera anterior'}]),['Neuryl (clonazepam)'],'psicofármaco de cabecera anterior: se pide');
eq(FI([{droga:'Clonazepam',nuevo:true,indico:'no sabe'},{droga:'Alplax',nuevo:true,indico:'Dra. Angel'},{droga:'Rivotril',nuevo:false,indico:'psiquiatra'}]),['Clonazepam'],'psico sin saber quién sí; de la Dra. o ya validado no');
eq(FI([{droga:'Losartán',nuevo:true,indico:'cardiólogo'},{droga:'Amlodipina',nuevo:true,indico:'no sabe'}]),['Losartán'],'especialista sí; no sabe (no psico) no');
nuevoChat(); __env=ctx.__env; ctx.__env.length=0;
R("rcPedirInd_(__C,{lista:[{droga:'Neuryl (clonazepam)',mg:'2 mg',nuevo:true,indico:'médico de cabecera anterior'},{droga:'Pelmec',nuevo:true,indico:'médico de cabecera anterior'}]},'')");
eq(ctx.__env[0],'Neuryl (clonazepam) es un psicofármaco: para recetarlo, la Dra. necesita ver la receta o la hoja que le dio el médico que se lo indicó, donde figura el remedio (no alcanza con decirme quién fue). Si la tiene, mándeme una foto de esa hoja. Si no, toque *No la tengo* y se lo paso igual a la Dra. para que lo evalúe. Para mayor seguridad le recomiendo sacar turno con su psiquiatra para que se lo indique y se lo recete. [No la tengo]','el caso de la captura: solo el psicofármaco, con el aviso');
ctx.__env.length=0;
R("rcPedirInd_(__C,{lista:[{droga:'Losartán',nuevo:true,indico:'cardiólogo'},{droga:'Clonazepam',nuevo:true,indico:'psiquiatra'}]},'')");
eq(/^Si tiene la receta o la hoja que le dio su cardiólogo donde figura Losartán.*\n\nClonazepam es un psicofármaco.*\n\nSi están en la misma hoja, alcanza con una foto\. \[No la tengo\]$/s.test(ctx.__env[0]),true,'especialista y psicofármaco en un mensaje');
console.log('(indicaciones) '+ok+' ok, '+fail+' fallas');

// ===== 1.9.279: la receta electrónica vale como la caja; las fotos de las cajas se piden una sola vez =====
nuevoChat(); R("recetaChatInicio_(__C,'')");
ctx.__foto.push({tipo:'receta',medico:'Pablo Lagos',items:[{droga:'Levotiroxina',mg:'75 mcg',forma:'comp.x 50'}]});
P('','r1');
ctx.__foto.push({tipo:'receta',medico:'Dr. Pablo Lagos',items:[{droga:'Rivotril (clonazepam)',mg:'0,5 mg',forma:'comp.',x_caja:'30'}]});
P('','r2');
ctx.__foto.push([{droga:'Sinlip (rosuvastatina)',mg:'10 mg',forma:'comprimidos'}]);
P('','r3');
x=P('Listo, es todo');
const LV=ST().cola.concat(ST().lista).filter(z=>/levotirox/i.test(z.droga))[0], RV=ST().cola.concat(ST().lista).filter(z=>/rivotril/i.test(z.droga))[0];
eq([LV.forma,LV.x_caja,LV.foto,RV.x_caja,RV.foto,RV.foto_ind],['comprimidos','50','si','30','si','si'],'receta: presentación y vale como la caja');
eq([/Levotiroxina[^•]*(pastillas|trae la caja|quién)/i.test(x.env[0]), /Rivotril[^•]*trae la caja/i.test(x.env[0])],[false,false],'no pregunta lo que dice la receta');
ctx.__ia.push({items:[{droga:'Levotiroxina',por_dia:'1'},{droga:'Rivotril (clonazepam)',por_dia:'1'},{droga:'Sinlip (rosuvastatina)',por_dia:'1',x_caja:'30',indico:'Dr. Mario Molina'}],dias:'15 días'});
x=P('uno de cada uno por día, el sinlip trae 30 y me lo dio el Dr Molina, me quedan 15 días');
eq(ST().paso,'ind','Sinlip lo indicó otro especialista: pide esa indicación (sin exigirla)');
// las cajas se piden una sola vez
const armaF=n=>R("var sF=rcEstado_(__C.c); sF.paso='fotos'; sF.fotosN="+n+"; sF.lista=[{droga:'Sinlip',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',nuevo:true,indico:'Dra. Angel'}]; sF.cola=[]; delete sF.actual; rcGuardar_(__C.c,sF);");
armaF(0); ctx.__env.length=0; R("rcPedirFotos_(__C, rcEstado_(__C.c), '')");
eq([ctx.__env[0],ST().fotosN],['Si tiene a mano la caja de Sinlip, mándeme una foto, así Natalia ve la presentación. Si no la tiene, no hay problema. [No la tengo]',1],'la primera vez se pide');
armaF(1); ctx.__env.length=0; R("rcPedirFotos_(__C, rcEstado_(__C.c), 'Anotado.\\n\\n')");
eq([ST().lista[0].foto, ST().paso!=='fotos', /mándeme (una |la )?foto/.test(ctx.__env[0]||'')],['no sabe',true,false],'contestó otra cosa: no se vuelve a pedir y sigue');
armaF(1); ctx.__env.length=0; R("rcPedirFotos_(__C, rcEstado_(__C.c), 'Recibí la foto de X.\\n\\n', true)");
eq(ctx.__env[0],'Recibí la foto de X.\n\nSi tiene también la caja de Sinlip, mándeme la foto. Si no, seguimos así. [No la tengo]','mandó algunas: una línea por las que faltan');
armaF(2); ctx.__env.length=0; R("rcPedirFotos_(__C, rcEstado_(__C.c), '', true)");
eq([ST().lista[0].foto, /mándeme (una |la )?foto/.test(ctx.__env[0]||'')],['no sabe',false],'la tercera no: sigue sin ellas');
// el paso de las indicaciones: una receta completa la presentación y cuenta como la caja
nuevoChat(); R("recetaChatInicio_(__C,'')");
R("var stI=rcEstado_(__C.c); stI.paso='ind'; stI.modo='junto'; stI.lista=[{droga:'Levotiroxina',mg:'75 mcg',nuevo:true,indico:'cardiólogo',por_dia:'1'}]; rcGuardar_(__C.c,stI);");
ctx.__foto.push({tipo:'receta',medico:'Pablo Lagos',items:[{droga:'Levotiroxina',mg:'75 mcg',forma:'comp.',x_caja:'50'}]});
P('','r4'); const LI=ST().lista[0];
eq([LI.foto_ind,LI.foto,LI.forma,LI.x_caja],['si','si','comprimidos','50'],'receta en el paso de indicaciones: también es la caja');
console.log('(receta electrónica) '+ok+' ok, '+fail+' fallas');

// ===== 1.9.283: "las gotas del glaucoma se llaman Krytantek" le pone nombre al que ya escribió =====
nuevoChat(); R("recetaChatInicio_(__C,'')");
ctx.__ia.push({items:[{droga:'Gotas del glaucoma',forma:'gotas'}]});
x=P('En cuanto a las gotas del glaucoma no tengo la prescripción, pero las uso con regularidad');
eq(/^Anotado: Gotas del glaucoma/.test(x.env[0]),true,'anota las gotas');
ctx.__ia.push({items:[{droga:'Krytantek'}]});
x=P('Las gotas de glaucoma se llaman KRYTANTEK');
eq([/^Bien, cambié «Gotas del glaucoma» por Krytantek\./.test(x.env[0]), ST().adjs.length, ST().adjs[0].items[0].droga, ST().adjs[0].items[0].forma],[true,1,'Krytantek','gotas'],'no queda duplicado');
ctx.__ia.push({items:[{droga:'Amlodipina',mg:'5 mg'}]});
x=P('también tomo amlodipina 5');
eq([ST().adjs.length, /^Anotado: Amlodipina/.test(x.env[0])],[2,true],'otro remedio sí se agrega');
console.log('(nombre) '+ok+' ok, '+fail+' fallas');

// ===== 1.9.285: "Losarcor 50 mg" + "Listo" en la misma tanda: el remedio no se pierde =====
nuevoChat(); R("recetaChatInicio_(__C,'')");
ctx.__foto.push([{droga:'Rovartal (rosuvastatina)',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]); P('','q1');
ctx.__ia.push({items:[{droga:'Losarcor',mg:'50 mg'}]});
x=P('Losarcor 50 mg\nListo');
eq([/Tengo anotados estos 2 remedios/.test(x.env[0]), /Losarcor/.test(x.env[0])],[true,true],'el de la primera línea entra en la lista');
nuevoChat(); R("recetaChatInicio_(__C,'')");
ctx.__foto.push([{droga:'Rovartal (rosuvastatina)',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]); P('','q2');
ctx.__ia.push({items:[{droga:'Losarcor',mg:'50 mg'}],termino:true});
x=P('y el losarcor 50, eso es todo');
eq(/Losarcor/.test(x.env[0]),true,'"y el losarcor, eso es todo" en una línea: también entra');
console.log('(listo junto) '+ok+' ok, '+fail+' fallas');

// ===== 1.9.287: frascos y no cajas; la presentación la mira el modelo mayor una vez al cerrar =====
nuevoChat(); R("recetaChatInicio_(__C,'')"); ctx.__roles.length=0;
ctx.__foto.push([{droga:'Rovartal (rosuvastatina)',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]); P('','f1');
ctx.__foto.push([{droga:'Raquiferol D3 (colecalciferol)',mg:'2,5 mg',forma:'solución oral'}]); P('','f2');
ctx.__ia.push({items:[{droga:'Krytantek Ofteno',forma:'gotas'}]}); P('Krytantek ofteno gotas');
ctx.__ia.push({items:[{n:1,droga:'rosuvastatina',forma:'comprimidos'},{n:2,droga:'colecalciferol',forma:'ampollas',unidad:'ampolla',envase:false,presentacion:'ampolla bebible 100.000 UI'},{n:3,droga:'dorzolamida + timolol + brimonidina',forma:'gotas',unidad:'frasco',envase:false,presentacion:'frasco gotero de 5 ml'}]});
x=P('Listo, es todo');
eq(ctx.__roles.filter(r=>/receta_presentacion/.test(r)).length,1,'una sola consulta de presentaciones');
const RQ=ST().cola.filter(z=>/raquiferol/i.test(z.droga))[0], KR=ST().cola.filter(z=>/krytantek/i.test(z.droga))[0];
eq([RQ.forma,RQ.unidad,KR.unidad],['ampollas','ampolla','frasco'],'forma y unidad de la IA');
eq([/cuántos frascos usa por mes/i.test(x.env[0]), /cuántas ampollas usa por mes/i.test(x.env[0]), /Krytantek[^•]*(miligramos|envase|ml)/i.test(x.env[0]), /Raquiferol[^•]*(miligramos|envase|ml)/i.test(x.env[0])],[true,true,false,false],'pregunta frascos y ampollas, sin ml ni miligramos');
eq(R("rcTexto_({droga:'Krytantek',forma:'gotas',unidad:'frasco',cajas:'2'})"),'Krytantek gotas, 2 frascos por mes','resumen en frascos');
eq(R("rcTexto_({droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',cajas:'1'})"),'Losartán 50 mg comprimidos x30, 1 caja por mes','pastillas siguen en cajas');
// con todo pastillas no se llama
nuevoChat(); R("recetaChatInicio_(__C,'')"); ctx.__roles.length=0;
ctx.__foto.push([{droga:'Rovartal (rosuvastatina)',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]); P('','f3');
P('Listo, es todo'); eq(ctx.__roles.filter(r=>/receta_presentacion/.test(r)).length,0,'todo pastillas: no gasta');
console.log('(frascos) '+ok+' ok, '+fail+' fallas');

// ===== 1.9.289: unidades agrupadas sin "cajas" de más; "0.5 mg" con coma =====
R("var stU={cola:[{droga:'Krytantek',forma:'gotas',unidad:'frasco',nuevo:true},{droga:'Raquiferol',forma:'ampollas',unidad:'ampolla',nuevo:true}],cortoN:1,modo:'junto'};");
eq(/cuántos frascos o ampollas usa por mes/.test(R("rcPreguntaCorta_(stU, stU.cola.map(rcFaltasCorto_), false)")),true,'frascos o ampollas, sin cajas');
R("stU.cola.push({droga:'Sinlip',forma:'comprimidos',mg:'10 mg',x_caja:'30',nuevo:true});");
eq(R("rcLimpio_({droga:'Rivotril',mg:'0.5 mg'}).mg"),'0,5 mg','0.5 mg con coma');
console.log('(unidades) '+ok+' ok, '+fail+' fallas');

// ===== 1.9.299: las fotos que mandó antes de que arranque la lista se usan =====
nuevoChat(); R("rcFotosSesion_=function(){return ['p1','p2'];};");
ctx.__foto.push({tipo:'receta',medico:'Pablo Lagos',items:[{droga:'Clonazepam',mg:'0,5 mg',forma:'comprimidos',x_caja:'30'}]});
ctx.__foto.push({tipo:'receta',medico:'Mario Molina',items:[{droga:'Rosuvastatina',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]});
R("__C.c.datos=JSON.stringify(Object.assign(JSON.parse(__C.c.datos||'{}'),{receta:{primera_consulta:'Si'}})); delete __C.c._datos;");
ctx.__env.length=0; R("recetaChatInicio_(__C,'Bien, Natalia le va a preparar las recetas.')");
eq([ST().adjs.length, /Receta de Pablo Lagos: Clonazepam/.test(ctx.__env[0]), /Listo, es todo/.test(ctx.__env[0]), /mándeme las fotos|mande todo junto/i.test(ctx.__env[0])],[2,true,true,false],'usa las fotos que ya mandó y ofrece Listo');
eq(/Clonazepam\), 0,5 mg, caja de 30 comprimidos|Clonazepam, 0,5 mg, caja de 30 comprimidos/.test(ctx.__env[0]),true,'muestra la caja de 30 de la receta');
x=P('Listo, es todo'); eq(/cuánt[oa]s? (comprimidos|pastillas|unidades)|trae la caja|foto de la caja/i.test(x.env.join(' ')),false,'con la receta no pregunta unidades ni pide la caja');
// la lectura de una receta: el "1 (uno)" no son por día, el "comp.rec.x 30" es la caja
var lr=R("JSON.stringify(rcLeerTexto_('TIPO: receta\\nMEDICO: Molina\\nSinlip | Rosuvastatina | 10 mg | comp.rec. | 30 |  | tomar'))");
eq(/"x_caja":"30"/.test(lr),true,'comp.rec x 30 queda como caja de 30');
R("rcFotosSesion_=function(){return [];};");
console.log('(fotos previas) '+ok+' ok, '+fail+' fallas');

// ===== 1.9.300: contesta de a un remedio por mensaje (caso Touceda) =====
nuevoChat(); R("rcFotosSesion_=function(){return ['a','b','c'];};");
ctx.__foto.push({tipo:'receta',medico:'MOLINA, MARIO ALBERTO',items:[{droga:'LEVOTIROXINA',mg:'75 mcg',forma:'comprimidos',x_caja:'50'}]});
ctx.__foto.push({tipo:'receta',medico:'Pablo Lagos',items:[{droga:'Rivotril (clonazepam)',mg:'0,5 mg',forma:'comprimidos',x_caja:'30'}]});
ctx.__foto.push({tipo:'receta',medico:'MOLINA, MARIO ALBERTO',items:[{droga:'Sinlip (rosuvastatina)',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]});
R("recetaChatInicio_(__C,'')"); R("rcFotosSesion_=function(){return [];};");
P('Listo, es todo');
ctx.__ia.push({items:[{droga:'Levotiroxina',mg:'75 mg'}]}); x=P('Levotiroxina Sódica 75 mg'); eq(/me falta un poco más/.test(x.env[0]),true,'sin datos nuevos: repregunta');
ctx.__ia.length=0; x=P('Levotiroxina 1 vez por dia');
eq([/me falta un poco más/.test(x.env[0]), /Rivotril/.test(x.env[0]), /Para cuántos días le quedan pastillas\?/.test(x.env[0])],[true,true,false],'contestó uno: sigue preguntando los otros (antes pasaba a los días)');
ctx.__ia.length=0; ctx.__ia.push({items:[{droga:'Rivotril',por_dia:'1'}]}); x=P('Rivotril 1 por la noche');
ctx.__ia.push({items:[{droga:'Rosuvastatina',por_dia:'1'}]}); x=P('Rosuvastatina tomo 1 por la noche 10 mg');
eq(/Rivotril|Sinlip/.test(x.env[0]) && /cuántas toma por día/.test(x.env[0]),false,'ya no pregunta dosis de los que contestó');
// en "días", una dosis no se toma como días
R("var stD=rcEstado_(__C.c); stD.paso='dias'; stD.dias=''; stD.lista=[{droga:'Rivotril (clonazepam)',mg:'0,5 mg',forma:'comprimidos',x_caja:'30',foto:'si'},{droga:'Sinlip (rosuvastatina)',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',foto:'si'}]; rcGuardar_(__C.c,stD);");
eq([R("rcEsDosis_(rcEstado_(__C.c),'Rivotril 1 por la noche')"),R("rcEsDosis_(rcEstado_(__C.c),'para 10 días')"),R("rcEsDosis_(rcEstado_(__C.c),'me quedan una semana')"),R("rcEsDosis_(rcEstado_(__C.c),'5')"),R("rcEsDosis_(rcEstado_(__C.c),'tomo 1 a la mañana')")],[true,false,false,false,true],'detecta dosis');
ctx.__ia.length=0; ctx.__ia.push({items:[{droga:'Rivotril',por_dia:'1'}]}); x=P('Rivotril 1 por la noche');
eq([/^Anoté: Rivotril.*1 por día/.test(x.env[0]), /cuántos días/.test(x.env[0]), ST().paso, ST().lista[0].cajas],[true,true,'dias','1'],'dosis en días: la anota y repregunta los días');
// el texto copiado corrige las unidades por caja
eq(/"x_caja":"30"/.test(R("JSON.stringify(rcLeerTexto_('TIPO: receta\\nSinlip | Rosuvastatina | 10 mg | comprimidos | 3 |  | tomar | comp.rec.x 30 / (SUGERENCIA >> SINLIP 10 mg comp.rec.x 30 )'))")),true,'x3 corregido por el texto copiado');
// "rivotril 1 caja" sin IA; y si la IA falla, repregunta en vez de derivar
nuevoChat(); R("rcGuardar_(__C.c,{lista:[{droga:'LEVOTIROXINA',mg:'75 mcg',forma:'comprimidos',x_caja:'50',por_dia:'1',cajas:'1',foto:'si'}],cola:[{droga:'Rivotril (clonazepam)',mg:'0,5 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',foto:'si',indico:'Pablo Lagos'},{droga:'Krytantek Ofteno',forma:'gotas',unidad:'frasco',por_dia:'1',foto:'si',indico:'otro médico'}],actual:null,paso:'corto',modo:'junto',cortoN:1,dias:'10'});");
eq(R("JSON.stringify(rcCortoLocal_(rcEstado_(__C.c).cola,'rivotril 1 caja\\nLevotiroxina 1 caja\\nRosuvastatina 10 cajas'))"),'{"items":[{"droga":"Rivotril (clonazepam)","cajas":"1"}]}','lectura local');
var nIA=ctx.__roles.length; x=P('rivotril 1 caja\nLevotiroxina 1 caja\nRosuvastatina 10 cajas');
eq([ctx.__roles.slice(nIA), x.r, /Krytantek/.test(x.env[0])],[['receta_lista:claude-haiku-5-5'],true,true],'sin IA para leer la respuesta: anota y pregunta lo de Krytantek; la Rosuvastatina no estaba en la lista y se relee como lista (1.9.453: lo nombrado no se pierde)');
ctx.__ia.length=0; x=P('no se cuantos frascos, mas o menos'); // la IA no devuelve nada (falla)
eq([x.r, /no le entendí/i.test(x.env[0])],[true,true],'IA falla: repregunta, no deriva');
// T4 es levotiroxina: no queda duplicado
eq(R("rcMismo_({droga:'T4'},{droga:'Levotiroxina',mg:'75 mcg'})"),true,'T4 = levotiroxina');
eq(R("rcMismo_({droga:'Rivotril'},{droga:'Clonazepam',mg:'0,5 mg'})"),true,'Rivotril = clonazepam');
eq(R("rcMismo_({droga:'T4'},{droga:'Losartán',mg:'50 mg'})"),false,'T4 no es losartán');
nuevoChat(); R("rcFotosSesion_=function(){return ['a','b'];};");
ctx.__foto.push({tipo:'receta',medico:'Molina',items:[{droga:'Levotiroxina',mg:'75 mcg',forma:'comprimidos',x_caja:'50'}]});
ctx.__foto.push({tipo:'receta',medico:'Lagos',items:[{droga:'Rivotril (clonazepam)',mg:'0,5 mg',forma:'comprimidos',x_caja:'30'}]});
R("recetaChatInicio_(__C,'')"); R("rcFotosSesion_=function(){return [];};");
ctx.__ia.length=0; ctx.__ia.push({items:[{droga:'Clonazepam'},{droga:'T4'}]}); P('le envío las recetas, clonazepam y T4');
x=P('Listo, es todo'); eq([/T4/.test(x.env.join(' ')), (ST().cola||[]).length + (ST().lista||[]).length],[false,2],'después de Listo: 2 remedios, sin "T4" aparte');
// una foto que no cambia la pregunta: aviso corto
var largo=x.env.join(' ').length; R("var stA=rcEstado_(__C.c); stA.fotoAck={vistos:['Levotiroxina'],nuevos:[],ind:[]}; rcGuardar_(__C.c,stA);"); ctx.__env.length=0; R("rcFotosListas_(__C, rcEstado_(__C.c))");
eq([/Lo demás sigue igual/.test(ctx.__env[0]), ctx.__env[0].length < 150],[true,true],'foto repetida: aviso corto');
// marca comercial y droga: el modelo dice la droga y se unen (no hace falta que esté en la lista de alias)
nuevoChat(); R("rcFotosSesion_=function(){return ['a'];};");
ctx.__foto.push({tipo:'receta',medico:'Molina',items:[{droga:'Levotiroxina',mg:'75 mcg',forma:'comprimidos',x_caja:'50'}]});
R("recetaChatInicio_(__C,'')"); R("rcFotosSesion_=function(){return [];};"); ctx.__roles.length=0;
ctx.__foto.push([{droga:'Tiroxin Montpellier 75',mg:'75 mcg',forma:'comprimidos'}]); P('','fbl');
ctx.__foto.push([{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]); P('','fl1');
ctx.__foto.push([{droga:'Cozaarex',mg:'100 mg',forma:'comprimidos',x_caja:'30'}]); P('','fl2');
ctx.__ia.length=0; ctx.__ia.push({items:[{n:1,droga:'levotiroxina sódica'},{n:2,droga:'levotiroxina'},{n:3,droga:'losartán'},{n:4,droga:'losartán potásico'}]});
x=P('Listo, es todo');
var nm=ST().cola.map(z=>z.droga);
eq([ctx.__roles.filter(r=>/receta_presentacion/.test(r)).length, nm.length, nm.filter(n=>/levotiroxina/i.test(n)).length, nm.filter(n=>/losart|cozaarex/i.test(n)).length],[1,3,1,2],'marca y droga de levotiroxina se unen; losartán 50 y 100 quedan separados');
eq([/Tiroxin Montpellier 75 \(Levotiroxina\)/.test(nm.join('|')), ST().cola.filter(z=>/levotiroxina/i.test(z.droga))[0].x_caja],[true,'50'],'queda "marca (droga)" con la caja de la receta');
// días: "se termina en una semana" son 7
eq(['Se termina la levotiroxina en una semana exacta','se me terminó','se me termina','se termina mañana','no me queda nada','en 3 días se termina','ya no tengo'].map(t=>R("rcDias_("+JSON.stringify(t)+")")),[7,0,'',1,0,3,0],'días con "se termina"');
// corregir en el resumen: lo que ya era "no sabe" no se vuelve a preguntar
nuevoChat(); R("rcGuardar_(__C.c,{lista:[{droga:'T4 Montpellier (levotiroxina)',mg:'75 mcg',forma:'comprimidos',x_caja:'no sabe',por_dia:'1',cajas:'no sabe',foto:'si',nuevo:false},{droga:'Krytantek',forma:'gotas',unidad:'frasco',por_dia:'1',cajas:'no sabe',foto:'si',indico:'otro médico',foto_ind:'no sabe',nuevo:true}],cola:[],paso:'final',modo:'junto',dias:'7',diasTxt:'una semana'});");
ctx.__ia.length=0; ctx.__ia.push({items:[{droga:'T4 Montpellier (levotiroxina)',mg:'75 mcg',forma:'comprimidos',por_dia:'1'},{droga:'Krytantek',forma:'gotas',por_dia:'1',cajas:'2'}]});
x=P('2 frascos de krytantek');
eq([/Esta es su solicitud/.test(x.env[0]), /Krytantek gotas, 2 frascos/.test(x.env[0]), /trae la caja/.test(x.env[0])],[true,true,false],'corrige Krytantek y no repregunta la caja de T4');
// si la IA se olvida de uno al corregir, no se borra (salvo que pida sacarlo)
nuevoChat(); R("rcGuardar_(__C.c,{lista:[{droga:'Rivotril (clonazepam)',mg:'0,5 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',foto:'si',nuevo:false},{droga:'Krytantek',forma:'gotas',unidad:'frasco',por_dia:'1',cajas:'no sabe',foto:'si',indico:'otro médico',foto_ind:'no sabe',nuevo:true}],cola:[],paso:'final',modo:'junto',dias:'7',diasTxt:'una semana'});");
ctx.__ia.length=0; ctx.__ia.push({items:[{droga:'Krytantek',forma:'gotas',por_dia:'1',cajas:'2'}]});
x=P('2 frascos de krytantek'); eq([/Rivotril/.test(x.env[0]), /2 frascos/.test(x.env[0])],[true,true],'la IA se olvidó de Rivotril: sigue en la lista');
ctx.__ia.length=0; ctx.__ia.push({items:[{droga:'Krytantek',forma:'gotas',por_dia:'1',cajas:'2'}]});
x=P('saque el rivotril'); eq(/Rivotril/.test(x.env[0]),false,'pidió sacarlo: se saca');
// cuántas trae la caja: una sola vez; con la dosis, sale "N comprimidos por mes"
nuevoChat(); R("rcGuardar_(__C.c,{lista:[],cola:[{droga:'Pregabalina',mg:'75 mg',forma:'comprimidos',foto:'si',nuevo:false},{droga:'Nebivolol',mg:'5 mg',forma:'comprimidos',foto:'si',nuevo:false}],actual:null,paso:'item',modo:'junto',dias:'10',diasTxt:'10'});");
ctx.__env.length=0; R("rcSeguir_(__C, rcEstado_(__C.c), '')");
eq(/cuántas pastillas trae la caja/i.test(ctx.__env[0]),true,'la primera vez pregunta cuántas trae la caja');
ctx.__ia.length=0; ctx.__ia.push({items:[{droga:'Pregabalina',por_dia:'2'}]}); x=P('la pregabalina 2 por día');
eq(/trae la caja/i.test(x.env.join(' ')),false,'no vuelve a preguntar cuántas trae la caja');
eq(R("rcTexto_({droga:'Pregabalina',mg:'75 mg',forma:'comprimidos',x_caja:'no sabe',por_dia:'2',cajas:'no sabe'})"),'Pregabalina 75 mg comprimidos, 60 comprimidos por mes (2 por día)','sin la caja: comprimidos por mes');
// caso Elena: 14 remedios; "Calcimax y Letrozol han sido eliminados" los saca; lo que le falta a la mayoría va en una línea
nuevoChat();
var cat14=['Aspirina Prevent','Diurex','Rixatyl','Coroval','Diondel','Liponorm','Losacor','Filten','Levotiroxina GSK','Oravil CB','Bidecar','Calcimax D3','Letrozol','Metformina'].map(function(n,i){ return i<10?{droga:n,mg:'5 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true,indico:'Dra. Angel'}:{droga:n,forma:i<12&&i>10?'':'comprimidos',mg:'1 mg',foto:'si',nuevo:true,indico:'Dra. Angel',por_dia:'1'}; });
R("rcGuardar_(__C.c,{lista:[],cola:"+JSON.stringify(cat14)+",actual:null,paso:'item',modo:'junto',dias:'10',diasTxt:'10'});");
ctx.__env.length=0; R("rcSeguir_(__C, rcEstado_(__C.c), '')");
eq([/De cada uno: cuántas toma por día/.test(ctx.__env[0]), (ctx.__env[0].match(/cuántas toma por día/g)||[]).length],[true,1],'14 remedios: "cuántas toma por día" una sola vez');
ctx.__ia.length=0; ctx.__ia.push({items:cat14.filter(function(x){return !/Calcimax|Letrozol/.test(x.droga);}).map(function(x){return {droga:x.droga};})});
x=P('Calcimax y Letrozol han sido eliminados desde el 13 y 23 de noviembre. Metformina fue agregada a partir del 3 de noviembre');
eq([/Calcimax|Letrozol/.test(x.env.join(' ')), (ST().suspendidos||[]).join(',')],[false,'Calcimax D3,Letrozol'],'"eliminados": se sacan y quedan anotados para Natalia');
// caso Graciela: Prolia "una aplicación cada 6 meses" no es por mes; y la nota para Natalia
nuevoChat(); R("rcGuardar_(__C.c,{lista:[],cola:[{droga:'PROLIA (denosumab)',mg:'60 mg/ml',forma:'inyectable',unidad:'unidad',foto:'si',nuevo:false}],actual:null,paso:'item',modo:'junto',dias:'',diasTxt:''});");
ctx.__env.length=0; R("rcSeguir_(__C, rcEstado_(__C.c), '')");
eq(/Cuántas unidades usa por mes/.test(ctx.__env[0]),true,'"cuántas unidades" (no "cuántos")');
ctx.__ia.length=0; ctx.__ia.push({items:[{droga:'PROLIA (denosumab)',cajas:'6'}]});
x=P('es una aplicacion cada 6 meses ...y recuerde enviarlo con firma y sello electronico');
eq([/unidades usa por mes/.test(x.env.join(' ')), (ST().cola.concat(ST().lista))[0].cajas, (ST().notas||[]).length],[false,'1',1],'cada 6 meses: 1 por receta, no repregunta; nota guardada');
eq(R("rcTexto_({droga:'PROLIA (denosumab)',mg:'60 mg/ml',forma:'inyectable',cajas:'1',frecuencia:'una aplicacion cada 6 meses'})"),'PROLIA (denosumab) 60 mg/ml inyectable, 1 por receta (una aplicacion cada 6 meses)','texto con la frecuencia');
eq([R("JSON.stringify((function(){var c=[{droga:'Losartan',cajas:''}]; rcFrecuencia_(c,'una cada 8 horas'); return c[0].cajas;})())")],['""'],'"cada 8 horas" no es eso');
console.log('(de a uno) '+ok+' ok, '+fail+' fallas');
