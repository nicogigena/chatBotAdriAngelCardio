// 1.9.447, caso real (datos inventados): pidió una cama ortopédica y recetas, y mandó las fotos de dos remedios. A "¿En qué domicilio habría que
// entregar la cama?" contestó "Calle Falsa 742". Al cerrar la cama, la receta arrancó sola con "Anoté: Calle Falsa 742" (la dirección como remedio),
// las dos fotos se perdieron y, cuando avisó dos veces "eso no es un remedio, es la dirección", la charla le contestó "ya lo saqué de la lista" y
// abajo volvió a salir la lista con "1. Calle Falsa 742", cuatro veces.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'3':f==='dd/MM'?'09/12':'2026-12-09 10:00', base64Encode:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
ctx.__env=[]; ctx.__ia=[]; ctx.__fotos={}; ctx.__sesion=[]; ctx.__roles=[];
vm.runInContext(`
 TEST_CHAT=true; __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); };
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol); return __ia.shift()||{}; };
 txt_=function(k){return TXT[k]||k;};
 rcLeer_=function(w,mid){ var x=__fotos[mid]; if(!x) return {tipo:'',medico:'',items:[]}; return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; };
 rcFotosSesion_=function(){return __sesion.slice();}; guardarSolicitud_=function(){}; guardarPaciente_=function(){}; iaHistorial_=function(){return [];};
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
const R=(code)=>vm.runInContext(code,ctx);
const DIR='Calle Falsa 742';
const chat=(extra)=>{ ctx.__C={c:{wa_id:'5491100000012',tramite:'receta',sesion_ts:1,datos:JSON.stringify(Object.assign({identificacion:{nombre_apellido:'Paciente De Prueba',atendido_dra:'si',quien_escribe:'hija'},receta:{primera_consulta:'Si'},insumos:{que_necesita:'cama ortopédica',domicilio_entrega:DIR}},extra||{}))}}; ctx.__env.length=0; ctx.__roles.length=0; ctx.__ia.length=0; R('__errs.length=0'); };
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; const r=R('recetaChatPaso_(__C,__t,__f)'); return {r:r, env:ctx.__env.slice()}; };
const CHARLA=DIR+'\nMuchas gracias\nSería sobre los medicamentos q tengo q realizar el reintegro\nSi me avisan a este chat cuando la entreguen';
ctx.__fotos={f1:[{droga:'Daflon',mg:'500 mg',forma:'comprimidos',x_caja:'30'}],f2:[{droga:'Ampliar',mg:'40 mg',forma:'comprimidos',x_caja:'30'}]};

// ===== 1) el caso: la receta arranca sola después de cerrar la cama =====
chat(); ctx.__sesion=['f1','f2']; ctx.__charla=CHARLA; ctx.__ia.push({items:[{droga:'Calle Falsa',mg:'742'}]});
R("__C.c._sigueAuto='receta'; recetaChatInicio_(__C,'Bien, Natalia le va a preparar las recetas.',__charla); delete __C.c._sigueAuto;");
eq(ctx.__roles.length,0,'después de otro pedido, los últimos mensajes (las respuestas de la cama) no se leen como remedios');
eq(ctx.__env.length,1,'un solo mensaje');
eq([/Calle Falsa/.test(ctx.__env[0]),/Daflon/.test(ctx.__env[0]),/Ampliar/.test(ctx.__env[0])],[false,true,true],'no anota la dirección, y sí los dos remedios de las fotos que ya había mandado (antes se perdían)');
eq(R('rcEstado_(__C.c).adjs.map(function(a){return a.items[0].droga;})'),['Daflon','Ampliar'],'la lista tiene los dos remedios');

// ===== 2) arranque común (no viene de otro pedido): la dirección ya cargada no entra aunque la IA la devuelva =====
chat(); ctx.__sesion=[]; ctx.__ia.push({items:[{droga:'Calle Falsa',mg:'742'},{droga:'Enalapril',mg:'10 mg'}]}); ctx.__charla=DIR+'\nNecesito enalapril 10';
R("recetaChatInicio_(__C,'',__charla)");
eq([/Calle Falsa/.test(ctx.__env[0]),/Anoté: Enalapril 10 mg\./.test(ctx.__env[0])],[false,true],'la IA devolvió la dirección como remedio: el código la descarta y deja el remedio de verdad');
eq(R("__errs.some(function(x){return /^receta_no_remedio\\|Calle Falsa/.test(x);})"),true,'queda el registro');
// lo mismo al guardar lo pedido antes de la ficha
chat(); ctx.__ia.push({items:[{droga:'Calle Falsa',mg:'742'},{droga:'Losartán',mg:'50 mg'}]});
R("var dG=datos_(__C.c); recetaPedidaGuardar_(__C.c,dG,'Calle Falsa 742, necesito losartan 50'); __p=dG._receta_pedida.items.map(function(x){return x.droga;});");
eq(R('__p'),['Losartán'],'tampoco queda guardada en lo pedido antes de la ficha');
// con remedios nombrados Y fotos: van los dos (antes las fotos se perdían en este camino)
chat(); ctx.__sesion=['f1']; ctx.__ia.push({items:[{droga:'Enalapril',mg:'10 mg'}]});
R("recetaChatInicio_(__C,'','Necesito enalapril 10')");
eq([/Anoté: Enalapril 10 mg\./.test(ctx.__env[0]),/Daflon/.test(ctx.__env[0]),ctx.__env.length],[true,true,1],'nombró uno y había mandado una foto: los dos en el mismo mensaje');

// ===== 3) no confunde remedios de verdad con datos =====
eq([R("rcEsDatoDelChat_({droga:'Enalapril',mg:'10 mg'}, datos_(__C.c))"),R("rcEsDatoDelChat_({droga:'Calle Falsa',mg:'742'}, datos_(__C.c))"),R("rcEsDatoDelChat_({droga:'Falsa'}, datos_(__C.c))")],[false,true,true],'solo lo que está en un dato de domicilio o nombre');
eq(R("rcEsDatoDelChat_({droga:'Losartán',mg:'50 mg'}, {ficha_clinica:{medicacion:'losartán 50 mg y enalapril'},identificacion:{nombre_apellido:'Paciente De Prueba'}})"),false,'la medicación de la ficha no cuenta como "dato": un remedio que ya toma no se descarta');

// ===== 4) "eso no es un remedio, es la dirección": se saca de verdad =====
const stCorto=(cola)=>({lista:[],cola:cola,actual:null,paso:'corto',modo:'junto',adjs:[{m:'',tipo:'texto',medico:'',items:JSON.parse(JSON.stringify(cola))}],dias:'',diasTxt:'',repDias:0,fotos:[],preguntaSig:'x'});
chat(); ctx.__st=stCorto([{droga:'Calle Falsa',mg:'742'}]); R('rcGuardar_(__C.c,__st)');
let o=P('Esa es la dirección de entrega de la cama ortopédica');
eq([o.r,ctx.__roles.length,o.env.length],[true,0,1],'lo atiende el código, sin IA, en un mensaje');
eq([/ya lo saqué de la lista/.test(o.env[0]),/Calle Falsa/.test(o.env[0]),/fotos de las cajas o escríbame los nombres/.test(o.env[0])],[true,false,true],'dice que lo sacó, no lo vuelve a listar y pide los remedios (antes: "ya lo saqué" y abajo "1. Calle Falsa 742")');
eq([R('rcEstado_(__C.c).paso'),R('rcEstado_(__C.c).cola.length'),R('rcEstado_(__C.c).adjs.length')],['juntar',0,0],'la lista quedó vacía y vuelve a juntar');
// lo que manda después entra a la lista
ctx.__ia.push({items:[{droga:'Daflon',por_dia:'un comprimido diario'},{droga:'Ampliar',mg:'40',por_dia:'un comprimido diario'}]});
o=P('Los remedios son:\nDaflon: un comprimido diario\nAmpliar 40: un comprimido diario');
eq(R('rcEstado_(__C.c).adjs.map(function(a){return a.items.map(function(x){return x.droga;});})'),[['Daflon','Ampliar']],'los remedios que escribe después quedan en la lista');
// "X no es un remedio" con más de uno en la lista: saca solo ese y sigue con los demás
chat(); ctx.__st=stCorto([{droga:'Calle Falsa',mg:'742'},{droga:'Enalapril',mg:'10 mg'}]); R('rcGuardar_(__C.c,__st)');
o=P('Calle Falsa 742 no es un remedio, sino la dirección donde tienen que entregar la cama');
eq([o.r,R('rcEstado_(__C.c).cola.map(function(x){return x.droga;})'),/Calle Falsa/.test(o.env.join(' ')),/Enalapril/.test(o.env.join(' '))],[true,['Enalapril'],false,true],'saca la dirección y sigue preguntando por el remedio que queda');
// sin nombrarlo, con varios: saca el que coincide con la dirección cargada
chat(); ctx.__st=stCorto([{droga:'Enalapril',mg:'10 mg'},{droga:'Calle Falsa',mg:'742'}]); R('rcGuardar_(__C.c,__st)');
o=P('El segundo no es un remedio');
eq(R('rcEstado_(__C.c).cola.map(function(x){return x.droga;})'),['Enalapril'],'sin nombrarlo: saca el que es un dato del chat');
// no se sabe cuál: no adivina, sigue el camino de siempre
chat({insumos:{}}); ctx.__st=stCorto([{droga:'Enalapril',mg:'10 mg'},{droga:'Losartán',mg:'50 mg'}]); R('rcGuardar_(__C.c,__st)'); ctx.__ia.push({otra_cosa:true,items:[]});
o=P('Uno de esos no es un remedio');
eq([o.r,R('rcEstado_(__C.c).cola.length')],[false,2],'si no se sabe cuál, no se saca nada y contesta la IA');
// una respuesta común no se toma como "no es remedio"
eq([R("RC_NO_REMEDIO_RE.test('uno por día, me lo indicó la Dra.')"),R("RC_NO_REMEDIO_RE.test('no es un medicamento nuevo, lo tomo hace años')")],[false,false],'"no es un medicamento nuevo, lo tomo hace años" no saca nada de la lista');
// ===== 5) el lector de respuestas dice "otra cosa" pero el mensaje nombra remedios: se agregan (antes la charla decía "Anoto..." y no quedaban) =====
chat({insumos:{}}); ctx.__st=stCorto([{droga:'Enalapril',mg:'10 mg'}]); R('rcGuardar_(__C.c,__st)');
ctx.__ia.push({otra_cosa:true,items:[]}); ctx.__ia.push({items:[{droga:'Daflon',por_dia:'un comprimido diario'},{droga:'Ampliar',mg:'40',por_dia:'un comprimido diario'},{droga:'Enalapril'}]});
o=P('Los remedios son:\nDaflon: un comprimido diario\nAmpliar 40: un comprimido diario\nTienen que estar hechos en recetas separadas');
eq([o.r,ctx.__roles,R('rcEstado_(__C.c).cola.map(function(x){return x.droga;})')],[true,['receta_corta','receta_lista'],['Enalapril','Daflon','Ampliar']],'se vuelve a leer como lista y se agregan los que no estaban (sin duplicar el que ya estaba)');
eq([o.env.length,/^Agregué Daflon y Ampliar a la lista\./.test(o.env[0]),/Daflon/.test(o.env[0].slice(30))],[1,true,true],'un mensaje: avisa que los agregó y pregunta lo que falta de ellos');
// una pregunta de verdad no gasta la segunda lectura
chat({insumos:{}}); ctx.__st=stCorto([{droga:'Enalapril',mg:'10 mg'}]); R('rcGuardar_(__C.c,__st)'); ctx.__ia.push({otra_cosa:true,items:[]});
o=P('¿Cuándo van a estar listas?');
eq([o.r,ctx.__roles],[false,['receta_corta']],'una pregunta sin remedios: una sola lectura y contesta la charla');
// ===== 6) "otra cosa" dos veces seguidas (1.9.452): la segunda pasa a una pregunta por mensaje, con botones =====
chat({insumos:{}}); ctx.__st=stCorto([{droga:'Enalapril',mg:'10 mg'}]); R('rcGuardar_(__C.c,__st)');
ctx.__env.length=0; R("rcTrasOtraCosa_(__C,'Las recetas tardan unos días.')");
eq([ctx.__env.length,/^Las recetas tardan unos días\./.test(ctx.__env[0]),/Enalapril/.test(ctx.__env[0])],[1,true,true],'primera vez: la respuesta y el bloque con la lista (como siempre)');
ctx.__env.length=0; R("rcTrasOtraCosa_(__C,'Sí, se las mandamos por acá.')");
eq([ctx.__env.length,/^Sí, se las mandamos por acá\.\n\n/.test(ctx.__env[0]),/Dígame en un solo mensaje/.test(ctx.__env[0]),/\[.+\|.+\]$/.test(ctx.__env[0]),R('rcEstado_(__C.c).uno'),/^campo:/.test(R('rcEstado_(__C.c).paso'))],[1,true,false,true,true,true],'segunda vez: la respuesta y una sola pregunta con botones (antes el bloque entero otra vez)');
const k1=R('rcEstado_(__C.c).paso');
o=P('Pastillas'); 
eq([o.env.length,R('rcEstado_(__C.c).paso')!==k1,R('rcEstado_(__C.c).otraN')],[1,true,1],'contesta con el botón: sigue con la próxima pregunta, de a una, y la cuenta vuelve a empezar');
// ===== 7) A12, caso real (anonimizado): remedio dudoso que no está en el catálogo y el paciente contesta otra cosa. Antes, el bloque con forma,
// tomas por día y quién lo indicó salía una vez por cada mensaje (vez 2, 3 y 4, "preguntó otra cosa") y el equipo terminó cargando la receta =====
chat({insumos:{}}); ctx.__st=stCorto([{droga:'Xilotrex'}]); ctx.__st.paso='juntar'; R('rcGuardar_(__C.c,__st)');
R("var __etq=[], __cierre=null; etiquetaBot_=function(w,e){__etq.push(e);}; var __cerrarT=cerrarTramite_; cerrarTramite_=function(ctx,t,r){__cierre=r;};");
ctx.__env.length=0; R("var __s=rcEstado_(__C.c); rcSeguir_(__C,__s,'',false)");
const bloque=t=>/Dígame en un solo mensaje/.test(t);
let bloques=ctx.__env.filter(bloque).length, envios=[];
['Es para mi mamá, la de siempre','Ya se lo mandé a la farmacia','Gracias, mi hija se lo lleva'].forEach(function(t){ ctx.__ia.push({otra_cosa:true,items:[]}); ctx.__env.length=0; const r=R("recetaChatPaso_(__C,"+JSON.stringify(t)+",'')"); if(!r) R("rcTrasOtraCosa_(__C,'Entiendo.')"); bloques+=ctx.__env.filter(bloque).length; envios.push(ctx.__env.length); });
eq(bloques,2,'el bloque sale dos veces (al principio y en la primera "otra cosa"); antes salía 4 veces');
eq(envios,[1,1,0],'una respuesta por mensaje: el bloque, una pregunta corta y, a la tercera, el cierre');
eq([R('__etq'),/le va a escribir/.test(R('__cierre'))],[['Receta incompleta'],true],'a la tercera: etiqueta "Receta incompleta" y se le avisa que Natalia le escribe');
const al=R('__C.c._mailReceta.alertas').join(' | ');
eq([/^Receta incompleta - /.test(R('__C.c._mailReceta.prefijo')),/Xilotrex: no contestó .*Completar con el paciente/.test(al),/Xilotrex: no sabe/.test(al)],[true,true,false],'el mail dice "no contestó" (no "no sabe") y va marcado como incompleta');
R('cerrarTramite_=__cerrarT;');
console.log('receta_no_remedio: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
