// 1.9.423, caso real (datos inventados): con el bloque de preguntas ya mandado ("cuántas toma por día y quién se los indicó"), llegó la foto de un
// remedio más y el bloque largo entero salió de nuevo a los 2 minutos. Ahora sale una sola vez: la foto se contesta con un mensaje corto que dice
// qué se agregó y pregunta solo lo de ese remedio; lo ya preguntado queda pendiente arriba y lo ya contestado no se vuelve a pedir.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>({GEMINI_KEY:'x'})[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'5':f==='dd/MM'?'04/12':'2026-12-04 10:00', base64Encode:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
ctx.__env=[]; ctx.__ia=[]; ctx.__foto=[];
vm.runInContext(`
 TEST_CHAT=true; __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c+'|'+d); };
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(){ return __ia.shift()||{}; }; txt_=function(k){return TXT[k]||k;};
 rcLeer_=function(){ var x=__foto.shift(); if(!x) return {tipo:'',medico:'',items:[]}; return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; };
 rcFotosSesion_=function(){return [];}; cerrarTramite_=function(){};
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
const R=(code)=>vm.runInContext(code,ctx);
const todos=[]; const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; R('recetaChatPaso_(__C,__t,__f)'); const e=ctx.__env.slice(); e.forEach(x=>todos.push(x)); return e; };
const ST=()=>R('rcEstado_(__C.c)');
const BLOQUE=/Tengo anotados? est/;
ctx.__C={c:{wa_id:'5491100000002',tramite:'receta',sesion_ts:1,datos:JSON.stringify({identificacion:{nombre_apellido:'Paciente De Prueba'},receta:{primera_consulta:'Si'}})}};

// Tres remedios escritos y "Listo": el bloque sale una vez
ctx.__ia.push({items:[{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30'},{droga:'Artrodar',mg:'50 mg',forma:'cápsulas',x_caja:'30'},{droga:'D.B.I. AP Forte',mg:'1 g',forma:'comprimidos',x_caja:'60'}]});
R("recetaChatInicio_(__C,'','Losartan 50mg x 30 comprimidos / Artrodar 50mg x 30 cápsulas / DBI AP FORTE 1g x 60 comprimidos')"); todos.push(ctx.__env[0]);
let e=P('Listo, es todo');
eq([e.length,BLOQUE.test(e[0])],[1,true],'el bloque de preguntas, una vez');
eq(ST().paso,'corto','queda esperando la respuesta');

// 1) Foto de un remedio que ya estaba y que no cambia lo que se preguntó: aviso corto (como antes)
ctx.__foto.push([{droga:'Artrodar',mg:'50 mg',forma:'cápsulas',x_caja:'30'}]);
e=P('','f1');
eq(e,['Recibí la foto de Artrodar. Lo demás sigue igual: cuando pueda, contésteme lo que le pregunté arriba.'],'foto de uno que ya estaba: aviso corto');

// 2) Foto de un remedio NUEVO: antes reenviaba el bloque entero. Ahora, lo agregado y solo lo de ese
ctx.__foto.push([{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]);
e=P('','f2');
eq(e,['Agregué Enalapril 10 mg comprimidos x30, el 4 de la lista. De ese, dígame cuántas toma por día y quién se lo indicó (la Dra. Angel, su médico de cabecera anterior u otro médico). Lo demás sigue igual: contésteme lo que le pregunté arriba.'],'remedio nuevo por foto: mensaje corto, con su número en la lista');
eq(BLOQUE.test(e[0]),false,'no reenvía el bloque');
eq([ST().paso,ST().cola.length],['corto',4],'sigue pendiente lo que ya se preguntó, con 4 remedios');

// 3) Otra foto más, de otro remedio nuevo: lo mismo
ctx.__foto.push([{droga:'Atorvastatina',mg:'20 mg',forma:'comprimidos',x_caja:'30'}]);
e=P('','f3');
eq(e,['Agregué Atorvastatina 20 mg comprimidos x30, el 5 de la lista. De ese, dígame cuántas toma por día y quién se lo indicó (la Dra. Angel, su médico de cabecera anterior u otro médico). Lo demás sigue igual: contésteme lo que le pregunté arriba.'],'segunda foto nueva: otra vez corto');
eq(todos.filter(x=>BLOQUE.test(x)).length,1,'con 2 fotos nuevas después, el bloque salió UNA sola vez');
eq(ctx.__errs.filter(x=>/^receta_repregunta/.test(x)),[],'las fotos no cuentan como repregunta');

// 4) Una foto que no se lee, con el bloque mandado: una línea, sin bloque
e=P('','f4');
eq(e,['Una foto no la pude leer bien.\n\nLo demás sigue igual: cuando pueda, contésteme lo que le pregunté arriba.'],'foto ilegible: una línea y nada más');

// 5) Contesta una parte y llega otra foto nueva: lo ya contestado no se vuelve a pedir
ctx.__ia.push({items:[{droga:'Losartán',mg:'50 mg',por_dia:'1',indico:'Dra. Angel'},{droga:'Artrodar',mg:'50 mg'},{droga:'D.B.I. AP Forte',mg:'1 g'},{droga:'Enalapril',mg:'10 mg'},{droga:'Atorvastatina',mg:'20 mg'}]});
e=P('el losartan uno por dia, me lo dio la doctora');
ctx.__foto.push([{droga:'Bisoprolol',mg:'5 mg',forma:'comprimidos',x_caja:'30'}]);
e=P('','f5');
eq(/Losart/.test(e[0]),false,'lo que ya contestó (Losartán) no aparece');
eq(/^Agregué Bisoprolol[^,]*, el 6 de la lista\. De ese, dígame cuántas toma por día y quién se lo indicó/.test(e[0]),true,'solo lo del remedio nuevo');
eq([ST().cola[0].por_dia,ST().cola[0].indico],['1','Dra. Angel'],'los datos contestados siguen guardados');

// 6) Dos remedios nuevos en una misma foto: una lista corta
ctx.__foto.push([{droga:'Furosemida',mg:'40 mg',forma:'comprimidos',x_caja:'30'},{droga:'Carvedilol',mg:'6,25 mg',forma:'comprimidos',x_caja:'28'}]);
e=P('','f6');
eq(/^Agregué Furosemida 40 mg comprimidos x30 y Carvedilol 6,25 mg comprimidos x28, el 7 y el 8 de la lista\. Dígame:\n• De cada uno: cuántas toma por día y quién se los indicó[^\n]*\n\nLo demás sigue igual: contésteme lo que le pregunté arriba\.$/.test(e[0]),true,'dos nuevos: se piden juntos');

// 7) Camino de siempre: con todo contestado sigue al resumen, y una foto ANTES del bloque no cambia nada
ctx.__ia.push({items:['Losartán','Artrodar','D.B.I. AP Forte','Enalapril','Atorvastatina','Bisoprolol','Furosemida','Carvedilol'].map(n=>({droga:n,por_dia:'1',indico:'Dra. Angel'}))});
e=P('de todos uno por día, me los dio la doctora');
eq(/Lo demás sigue igual|Agregué/.test(e.join(' ')),false,'contestó todo: sigue adelante, sin avisos cortos');
eq(ST().paso!=='corto',true,'sale del bloque');
// Cuenta del caso: 1 (anoté) + 1 (bloque) + 6 respuestas a fotos; antes, cada foto nueva (4) reenviaba el bloque entero
console.log('  mensajes del bot hasta acá: '+todos.length+', con el bloque una sola vez');
console.log(ok+' ok, '+fail+' fallas');
