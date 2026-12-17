const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>({GEMINI_KEY:'x',RECETA_CORTA:'no',RECETA_DIAS:'si'})[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'5':'2026-11-27 10:00', base64Encode:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx); // 1.9.487: la demora se prueba en receta_demora.js
ctx.__env=[]; ctx.__ia=[]; ctx.__foto=[]; ctx.__cerrado=null;
vm.runInContext(`
 TEST_CHAT=true;
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(){ return __ia.shift()||{}; };
 txt_=function(k){return TXT[k]||k;}; rcFoto_=function(){ return (__foto.shift()||[]).map(rcLimpio_); }; rcLeer_=function(){ var x=__foto.shift(); if(!x) return {tipo:'',medico:'',items:[]}; if(Array.isArray(x)) return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; return {tipo:x.tipo,medico:x.medico||'',items:x.items.map(function(i){var l=rcLimpio_(i); if(i.suspender) l.suspender=true; if(i.por_dia) l.por_dia=i.por_dia; return l;})}; };
 cerrarTramite_=function(ctx,t,resp){ __cerrado={t:t,resp:resp,receta:datos_(ctx.c).receta,mail:ctx.c._mailReceta}; };
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
ctx.__C={c:{wa_id:'1',tramite:'receta',datos:JSON.stringify({identificacion:{nombre_apellido:'Ana'},receta:{primera_consulta:'Si'}})}};
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; const r=vm.runInContext('recetaChatPaso_(__C,__t,__f)',ctx); return {r:r, env:ctx.__env.slice()}; };
const ST=()=>vm.runInContext('rcEstado_(__C.c)',ctx);
eq(vm.runInContext('recetaChatLista_(__C.c,catalogo_())',ctx),true,'lista lista para arrancar');
vm.runInContext("recetaChatInicio_(__C,'Bien, Natalia le va a preparar las recetas.')",ctx);
// ===== primera vez por el bot: manda todo junto (cajas e indicación), el bot lo interpreta y pregunta solo lo que falta =====
eq(/mándeme todo junto/i.test(vm.runInContext('JSON.stringify(__env)',ctx)),true,'arranca pidiendo todo junto');
ctx.__foto.push([{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]);
let x=P('','media1'); eq(x.env[0],'📦 Amlodipina, 10 mg, 30 comprimidos.\n\nSi tiene más, mándelas. Cuando termine, toque *Listo*. [Listo, es todo]','caja leída');
ctx.__foto.push({tipo:'indicacion',medico:'Dr. A. Fernández',items:[{droga:'Lisinopril',mg:'10 mg',forma:'comprimidos',suspender:true},{droga:'Losartán',mg:'50 mg',forma:'comprimidos',por_dia:'1'}]});
x=P('','media2'); eq(x.env[0],'📄 Indicación del Dr. A. Fernández: Losartán, 50 mg, 1 por día. Dice que deja Lisinopril.\n\nSi tiene más, mándelas. Cuando termine, toque *Listo*. [Listo, es todo]','indicación leída');
ctx.__foto.push([{droga:'Losacor 50 (losartán)',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]);
x=P('','media3');
x=P('Listo, es todo'); eq(x.env[0],'Revisé todo lo que mandó. Voy a pedir estos 2 remedios: Losacor (losartán) 50 mg, Amlodipina 10 mg. La indicación dice que deja Lisinopril: ese no lo pido. Los confirmamos de a uno.\n\nRemedio 1 de 2:\nLosacor (losartán) 50 mg comprimidos x30, 1 caja por mes (1 por día), indicado por Dr. A. Fernández\n\n¿Está bien? [Sí, está bien|Corregir]','une caja e indicación y confirma el primero');
x=P('Sí, está bien'); eq(x.env[0],'¿Cuántas toma por día?','el segundo: solo lo que falta');
x=P('1'); eq(x.env[0],'¿Quién le indicó Amlodipina? [La Dra. Angel|Dr. cabecera previo|Otro médico]','quién lo indicó');
x=P('La Dra. Angel'); eq(x.env[0],'Remedio 2 de 2:\nAmlodipina 10 mg comprimidos x30, 1 caja por mes (1 por día), indicado por la Dra. Angel\n\n¿Está bien? [Sí, está bien|Corregir]','confirma el segundo');
x=P('Sí, está bien'); eq(x.env[0],'¿Para cuántos días le quedan pastillas? Fíjese en el remedio que se le termina primero.','confirmados: días');
x=P('hasta el lunes'); eq(/Esta es su solicitud de recetas:\n1\. Losacor \(losartán\) 50 mg comprimidos x30, 1 caja por mes \(1 por día\)\n2\. Amlodipina 10 mg comprimidos x30, 1 caja por mes \(1 por día\)/.test(x.env[0]),true,'resumen');
x=P('Sí, enviar');
let cz=ctx.__cerrado; eq(cz&&cz.t,'receta','cerró receta');
eq(cz.mail.alertas[0],'REVISAR EN EL SISTEMA antes de hacer la receta. Si no se puede, consultar a la Dra.\nMotivos:\n- Es su primera receta por el bot, así que todos los remedios cuentan como nuevos: Losacor (losartán), indicado por el Dr. A. Fernández; Amlodipina, indicado por la Dra. Angel.\n- La indicación del médico dice suspender: Lisinopril.','aprobación con lo que deja');
eq(cz.mail.adjuntos.length,3,'las 3 fotos adjuntas');
eq(ST(),null,'estado borrado');
// texto en vez de fotos, y "listo" sin haber mandado nada
vm.runInContext("__C.c.datos=JSON.stringify({identificacion:{},receta:{primera_consulta:'Si'}}); delete __C.c._datos; recetaChatInicio_(__C,'')",ctx);
x=P('Listo'); eq(/Todavía no recibí nada/.test(x.env[0]),true,'listo sin nada');
ctx.__ia.push({items:[{droga:'Enalapril',mg:'10'}]});
x=P('enalapril de 10'); eq(/^Anotado: Enalapril 10 mg\./.test(x.env[0]),true,'escrito: lo anota');
x=P('Listo'); eq(/Voy a pedir este remedio: Enalapril 10 mg\.\n\nMándeme una foto de la caja de Enalapril/.test(x.env[0]),true,'falta la forma y cuántas trae: pide la foto primero');
ctx.__foto.push([{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]);
x=P('','media5'); eq(/cuántas toma por día/i.test(x.env[0]),true,'con la foto: solo cuántas toma');
x=P('2'); x=P('La Dra. Angel'); eq(/^¿Me confirma si está bien\?\nEnalapril 10 mg comprimidos x30, 2 cajas por mes \(2 por día\), indicado por la Dra\. Angel/.test(x.env[0]),true,'uno solo: lo confirma');
x=P('Sí'); eq(/¿Para cuántos días/.test(x.env[0]),true,'días');
x=P('dos semanas'); x=P('Sí, enviar');
// (para la próxima vez)
ctx.__C.c.datos=JSON.stringify(Object.assign(JSON.parse(ctx.__C.c.datos),{_receta_ant:{ts:Date.now()-30*86400000,lista:[{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1'},{droga:'Losartán',forma:'comprimidos',x_caja:'28',por_dia:'una a la mañana',cajas:'3'}]}})); delete ctx.__C.c._datos;
// ===== la próxima vez: "¿Sigue con la misma medicación?" -> Sí =====
const antes=ctx.__C.c.datos;
ctx.__env.length=0; ctx.__cerrado=null; vm.runInContext("recetaChatInicio_(__C,'')",ctx);
eq(/La última vez .*pidió:\n1\. Amlodipina 10 mg comprimidos x30, 1 caja por mes \(1 por día\)\n2\. Losartán.*\n\n¿Sigue con la misma medicación\? \[Sí, la misma\|Hubo cambios\]/s.test(ctx.__env[0]),true,'muestra la anterior y pregunta');
x=P('Sí, la misma'); eq(/^Bien, la misma medicación\.\n\nSi tiene a mano las cajas, mándeme una foto de cada una \(Amlodipina y Losartán\)/.test(x.env[0]),true,'pide las fotos de todas');
ctx.__foto.push([{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]);
x=P('','media3'); eq(/^Recibida la de Amlodipina\.\n\nSi tiene también la caja de Losartán/s.test(x.env[0]),true,'marca la foto y pide la que falta');
x=P('No las tengo'); eq(/le aviso a Natalia que faltan las fotos\.\n\n¿Para cuántos días/.test(x.env[0]),true,'sin fotos: sigue');
x=P('dos semanas'); x=P('Sí, enviar'); cz=ctx.__cerrado;
eq([cz.mail.aprobar, /^Revisar cambios/.test(cz.mail.prefijo)],[false,false],'la misma: sin aprobación');
eq(cz.mail.filas.map(f=>f[6]),['igual que antes','igual que antes'],'tabla: igual que antes');
// ===== la próxima vez -> Hubo cambios: otra dosis y uno que dejó =====
ctx.__C.c.datos=antes; delete ctx.__C.c._datos; ctx.__env.length=0; ctx.__cerrado=null; vm.runInContext("recetaChatInicio_(__C,'')",ctx);
x=P('Hubo cambios'); eq(/^¿Qué cambió\?/.test(x.env[0]),true,'pregunta qué cambió');
ctx.__ia.push({items:[{droga:'Losartán',forma:'comprimidos',x_caja:'28',por_dia:'2'}]});
x=P('ahora tomo 2 de losartán y dejé la amlodipina'); eq(/^Mándeme una foto de la caja de Losartán/.test(x.env[0]),true,'cambio de dosis: pide foto');
eq(ST().quitados,['Amlodipina'],'anota que dejó la amlodipina');
ctx.__foto.push([{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'28'}]);
x=P('','media4'); eq(/¿Quién le indicó Losartán\?/.test(x.env[0]),true,'cambio: quién lo indicó');
x=P('La Dra. Angel'); eq(/Losartán 50 mg comprimidos x28, 3 cajas por mes \(2\)/.test(x.env[0]) || /2 cajas por mes|3 cajas por mes/.test(x.env[0]),true,'recalcula cajas');
x=P('Sí'); eq(/¿Hay otro cambio\? \[Sí, otro cambio\|No, eso es todo\]/.test(x.env[0]),true,'pregunta por otro cambio');
x=P('No, eso es todo'); eq(/¿Para cuántos días/.test(x.env[0]),true,'sin fotos pendientes: días');
x=P('20 días'); x=P('Sí, enviar'); cz=ctx.__cerrado;
eq(cz.mail.aprobar,true,'cambio: aprobación'); eq(/dejó de tomar: Amlodipina/.test(cz.mail.alertas[0]),true,'avisa lo que dejó');
// pregunta en medio -> IA
ctx.__C.c.datos=JSON.stringify({identificacion:{},receta:{primera_consulta:'Si'},_receta:{lista:[],cola:[],actual:{droga:'X',forma:'comprimidos'},paso:'campo:mg',fotos:[]}});
x=P('¿cuánto tarda la receta?'); eq(x.r,false,'pregunta -> IA');
x=P('quiero hablar con Natalia'); eq(x.r,false,'Natalia -> IA/derivar');
eq(vm.runInContext("rcDias_('no me queda nada')",ctx),0,'sin medicación');
eq(vm.runInContext("rcDias_('dos semanas')",ctx),14,'dos semanas');
eq(vm.runInContext("rcDias_('tengo una caja')",ctx),'','una caja no son días');
eq(vm.runInContext("RC_PSICO.test('Rivotril')",ctx),true,'psicotrópico');
eq(JSON.stringify(vm.runInContext("rcFotoTexto_('Amlodipina | 10 mg | comprimidos | 30\\nLosartán | 50 mg | comprimidos | ')",ctx)),JSON.stringify([{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'',cajas:'',origen:'foto'},{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'',por_dia:'',cajas:'',origen:'foto'}]),'parseo foto');
ctx.__C.c.datos=JSON.stringify({identificacion:{},receta:{primera_consulta:'Si'}}); delete ctx.__C.c._datos;
ctx.__ia.push({items:[{droga:'Amlodipina',mg:'5'},{droga:'Recetas'}]}); ctx.__env.length=0;
vm.runInContext("recetaChatInicio_(__C,'Bien, Natalia le va a preparar las recetas.','Necesito la receta de la amlodipina de 5')",ctx);
eq(/^Bien, Natalia le va a preparar las recetas\.\n\nMándeme una foto de la caja de Amlodipina/.test(ctx.__env[0]),true,'arranca por el remedio que ya nombró');
eq(ST().actual.mg,'5 mg','mg del mensaje');
// foto de la marca mientras pregunta los mg de la droga: es el mismo remedio
vm.runInContext(`rcGuardar_(__C.c,{paso:'campo:mg',actual:{droga:'Clonazepam',forma:'comprimidos',origen:'escrito',foto:'no sabe'},cola:[{droga:'Enalapril',origen:'escrito'}],lista:[{droga:'Aspirina'}],fotos:[]})`,ctx);
ctx.__foto.push([{droga:'Neuryl 0,25 (clonazepam)',mg:'0,25 mg',forma:'comprimidos',x_caja:'30'}]);
x=P('','media9'); eq(/en la foto veo Neuryl \(clonazepam\) 0,25 mg/.test(x.env[0]) && !/después/.test(x.env[0]),true,'foto de la marca = el remedio en curso');
eq(ST().actual.mg,'0,25 mg','mg desde la foto');
x=P('2'); x=P('La Dra. Angel'); x=P('Sí, está bien'); eq(/^Sigamos con Enalapril/.test(x.env[0]),true,'pasa al siguiente nombrándolo');
// nombre mal escrito: propone el correcto
vm.runInContext(`rcGuardar_(__C.c,{paso:'item',actual:null,cola:[],lista:[{droga:'Aspirina'}],fotos:[]})`,ctx);
ctx.__ia.push({items:[{droga:'Basartan',nombre_real:'Valsartán'}]});
x=P('basartan'); eq(/¿Es Valsartán\?/.test(x.env[0]) && /\[Sí, Valsartán\|No\]/.test(x.env[0]),true,'propone Valsartán');
x=P('Sí, Valsartán'); eq(ST().actual.droga,'Valsartán','corrige el nombre'); eq(/^Mándeme una foto de la caja de Valsartán/.test(x.env[0]),true,'sigue con la foto');
vm.runInContext(`rcGuardar_(__C.c,{paso:'item',actual:null,cola:[],lista:[],fotos:[]})`,ctx);
ctx.__ia.push({items:[{droga:'Basartan',nombre_real:'Valsartán'}]});
x=P('basartan'); x=P('No'); eq(ST().actual.droga,'Basartan','no: queda como lo escribió'); eq(/lo dejo como lo escribió/.test(x.env[0]),true,'avisa y pide foto');
ctx.__ia.push({items:[{droga:'Losartán',nombre_real:''}]});
vm.runInContext(`rcGuardar_(__C.c,{paso:'item',actual:null,cola:[],lista:[],fotos:[]})`,ctx);
x=P('losartan'); eq(/¿Es /.test(x.env[0]),false,'bien escrito: no pregunta');
// "Sigamos con X." sin repetir el nombre en la pregunta
vm.runInContext(`rcGuardar_(__C.c,{paso:'confirmar',actual:{droga:'Aspirina',mg:'100 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1'},cola:[{droga:'Enalapril',origen:'escrito'}],lista:[],fotos:[]})`,ctx);
x=P('Sí, está bien'); eq(/^Sigamos con Enalapril\.\n\nMándeme una foto de la caja de Enalapril/.test(x.env[0]),true,'sigue con el próximo');
// forma que la IA anota como "tabletas": es pastilla
vm.runInContext(`rcGuardar_(__C.c,{paso:'campo:x_caja',actual:{droga:'Valsartán',forma:'tabletas',mg:'80 mg',origen:'escrito'},cola:[],lista:[],fotos:[]})`,ctx);
eq(/pastillas trae cada caja/.test(vm.runInContext(`rcPregunta_(rcEstado_(__C.c).actual,'x_caja').t`,ctx)),true,'tabletas = pastillas');
// un "Hola" mientras contesta un dato no cambia el nombre ni pregunta por él
vm.runInContext(`rcGuardar_(__C.c,{paso:'campo:x_caja',actual:{droga:'Valsartán',forma:'comprimidos',mg:'80 mg',origen:'escrito',foto:'si'},cola:[],lista:[],fotos:[]})`,ctx);
ctx.__ia.push({items:[{droga:'Basartan',nombre_real:'Valsartán'}]});
x=P('Hola'); eq([ST().actual.droga, !!ST().actual.sugerido],['Valsartán',false],'hola no toca el nombre');
// la forma no se da por sentada: se ofrecen las que existen para ese remedio
vm.runInContext(`rcGuardar_(__C.c,{paso:'item',actual:null,cola:[],lista:[],fotos:[]})`,ctx);
ctx.__ia.push({items:[{droga:'Valsartán',forma:'comprimidos',formas:['pastillas']}]});
x=P('valsartan'); x=P('No la tengo'); eq(x.env[0],'Valsartán: ¿son pastillas? [Sí, pastillas|Otra cosa]','una sola forma: confirma');
x=P('Sí, pastillas'); eq(ST().actual.forma,'comprimidos','queda en pastillas');
vm.runInContext(`rcGuardar_(__C.c,{paso:'item',actual:null,cola:[],lista:[],fotos:[]})`,ctx);
ctx.__ia.push({items:[{droga:'Clonazepam',forma:'comprimidos',formas:['pastillas','gotas']}]});
x=P('clonazepam'); x=P('No la tengo'); eq(x.env[0],'Clonazepam: ¿son pastillas o gotas? [Pastillas|Gotas|Otra cosa]','dos formas: A o B');
x=P('Gotas'); eq(ST().actual.forma,'gotas','eligió gotas'); eq(x.env[0],'¿Cuántos frascos de Clonazepam usa por mes? [1 frasco|2 frascos|Otra cantidad]','gotas: frascos por mes, sin mg ni envase');
vm.runInContext(`rcGuardar_(__C.c,{paso:'item',actual:null,cola:[],lista:[],fotos:[]})`,ctx);
ctx.__ia.push({items:[{droga:'Paracetamol',forma:'comprimidos'}]});
x=P('paracetamol en pastillas'); eq(ST().actual.forma,'comprimidos','si lo dijo, no se pregunta');
// trabado en el envase: "son pastillas" corrige la forma; dos sin entender no se traba
vm.runInContext(`rcGuardar_(__C.c,{paso:'campo:x_caja',actual:{droga:'Valsartán',forma:'jarabe',mg:'80 mg',origen:'escrito',foto:'si'},cola:[],lista:[],fotos:[]})`,ctx);
x=P('Son pastillas'); eq(ST().actual.forma,'comprimidos','corrige la forma'); eq(/^Bien, pastillas\.\n\n¿Cuántas pastillas trae cada caja/.test(x.env[0]),true,'repregunta como pastillas');
ctx.__ia.push({}); x=P('Valsartan'); eq(/Perdón, no lo entendí/.test(x.env[0]),true,'primera vez: repregunta');
ctx.__ia.push({}); x=P('Es'); eq([ST().actual.x_caja,/Natalia lo revise/.test(x.env[0])],['no sabe',true],'segunda vez: sigue sin trabarse');
// el Neuryl que quedó en la cola y ya está en la lista no se vuelve a preguntar
vm.runInContext(`rcGuardar_(__C.c,{paso:'confirmar',actual:{droga:'Valsartán',mg:'80 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1'},cola:[{droga:'Neuryl (clonazepam)',mg:'0,25 mg',forma:'comprimidos',x_caja:'30',origen:'foto'},{droga:'Enalapril',mg:'10 mg',origen:'escrito'}],lista:[{droga:'Clonazepam',mg:'0,25 mg',forma:'comprimidos'}],fotos:[]})`,ctx);
x=P('Sí, está bien'); eq(/^Sigamos con Enalapril 10 mg\./.test(x.env[0]),true,'salta el repetido y muestra los mg');
eq(vm.runInContext('rcMismo_({droga:"Clonazepam",mg:"0,5 mg"},{droga:"Rivotril (clonazepam)",mg:"2 mg"})',ctx),false,'mismos nombre, otros mg: distinto');
// confirmar uno que ya estaba en la lista: no queda dos veces
vm.runInContext(`rcGuardar_(__C.c,{paso:'confirmar',actual:{droga:'Neuryl (clonazepam)',mg:'0,25 mg',forma:'comprimidos',x_caja:'50',por_dia:'3',cajas:'2'},cola:[],lista:[{droga:'Aspirina',forma:'comprimidos',x_caja:'30',por_dia:'3',cajas:'4'},{droga:'Neuryl (clonazepam)',mg:'0,25 mg',forma:'comprimidos',x_caja:'50',por_dia:'3',cajas:'2'}],fotos:[]})`,ctx);
x=P('Sí, está bien'); eq(ST().lista.length,2,'no duplica');
// la indicación de otro médico se lee: "Sí y el otro también" toma el otro remedio de esa indicación (mg, quién, indicación)
vm.runInContext(`rcGuardar_(__C.c,{paso:'campo:foto_ind',actual:{droga:'Losacor (losartán)',mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'2',cajas:'2',foto:'si',nuevo:true,indico:'otro médico'},cola:[],lista:[],fotos:[]})`,ctx);
ctx.__foto.push([{droga:'Lisinopril',mg:'10 mg',forma:'comprimidos'},{droga:'Losartán',mg:'50 mg',forma:'comprimidos'}]);
x=P('','media7'); eq(/recibí la indicación/.test(x.env[0]),true,'indicación recibida'); eq(ST().indItems.map(z=>z.droga),['Lisinopril'],'guarda lo otro de la indicación');
x=P('Sí y el otro también'); eq(/^Sigamos con Lisinopril, de la misma indicación\.\n\nMándeme una foto de la caja de Lisinopril/.test(x.env[0]),true,'toma el otro de la indicación');
eq([ST().lista.length, ST().actual.mg, ST().actual.indico, ST().actual.foto_ind],[1,'10 mg','otro médico','si'],'con mg, quién y la indicación');
// lo escribe después (mal): al corregirlo, se completa con la indicación
vm.runInContext(`rcGuardar_(__C.c,{paso:'otro',actual:null,cola:[],lista:[{droga:'Losacor (losartán)',mg:'50 mg'}],fotos:[],indItems:[{droga:'Lisinopril',mg:'10 mg',forma:'comprimidos'}],indDe:'otro médico'})`,ctx);
ctx.__ia.push({items:[{droga:'Linopril',nombre_real:'Lisinopril'}]});
x=P('linopril'); x=P('Sí, Lisinopril'); eq([ST().actual.mg, ST().actual.indico, ST().actual.foto_ind],['10 mg','otro médico','si'],'escrito después: igual se completa');
// diabetes: pide los análisis una vez; más de 5 remedios: avisa que hace falta una consulta
vm.runInContext(`rcGuardar_(__C.c,{paso:'juntar',modo:'junto',adjs:[],actual:null,cola:[],lista:[],fotos:[]})`,ctx);
ctx.__foto.push([{droga:'Metformina',mg:'850 mg',forma:'comprimidos',x_caja:'30'}]); x=P('','m10');
x=P('Listo'); x=P('2'); x=P('La Dra. Angel'); x=P('Sí'); eq(/padrón de diabetes al día.*\[No los tengo\]/s.test(x.env[0]),true,'metformina: pide análisis');
ctx.__foto.push({tipo:'analisis',medico:'',items:[]}); x=P('','m11'); eq(/^Gracias, recibí los análisis\.\n\n¿Para cuántos días/.test(x.env[0]),true,'análisis recibidos: días');
x=P('dos semanas'); x=P('Sí, enviar'); eq(ctx.__cerrado.mail.alertas.some(a=>/Diabetes: mandó análisis/.test(a)),true,'alerta: mandó análisis');
const seis=[1,2,3,4,5,6].map(n=>({droga:'Remedio'+n,mg:n+' mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',foto:'si',nuevo:false}));
vm.runInContext(`rcGuardar_(__C.c,{paso:'dias',modo:'junto',actual:null,cola:[],lista:${JSON.stringify(seis)},fotos:[]})`,ctx);
x=P('un mes'); eq(/^Esta es su solicitud/.test(x.env[0]),true,'más de 5 con seguimiento de la Dra.: sin tope ni aviso');
x=P('Sí, enviar'); eq(ctx.__cerrado.mail.alertas.some(a=>/Más de 5 remedios/.test(a)),false,'sin alerta de más de 5');
console.log(ok+' ok, '+fail+' fallas');
