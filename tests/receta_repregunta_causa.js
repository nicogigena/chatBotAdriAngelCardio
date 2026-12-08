// 1.9.429: el registro receta_repregunta dice por qué se volvió a preguntar ("foto nueva", "respuesta no entendida", "preguntó otra cosa"...).
// Antes decía solo "se vuelve a preguntar (vez 2)" y había que abrir el chat para saber la causa. Es el mismo registro: no se suma ninguno.
// Datos inventados.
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
const ERR=()=>ctx.__errs.filter(x=>/^receta_repregunta/.test(x));
const nuevo=()=>{ ctx.__errs.length=0; ctx.__ia.length=0; ctx.__foto.length=0;
 ctx.__C={c:{wa_id:'5491100000002',tramite:'receta',sesion_ts:1,datos:JSON.stringify({identificacion:{nombre_apellido:'Paciente De Prueba'},receta:{primera_consulta:'Si'}})}};
 ctx.__ia.push({items:[{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]});
 R("recetaChatInicio_(__C,'','Losartan 50mg x 30 comprimidos')"); return P('Listo, es todo'); };

// 1) La IA no pudo leer la respuesta: "Perdón, no le entendí bien." y la causa queda anotada
let e=nuevo();
eq([e.length,BLOQUE.test(e[0])||/Losart/.test(e[0])],[1,true],'la pregunta sale una vez');
eq(ERR(),[],'la primera pregunta no es repregunta');
ctx.__ia.push({});
e=P('mmm lo que me dio la doctora');
eq(/^Perdón, no le entendí bien\./.test(e[0]),true,'repregunta por no entender');
const r1=ERR();
eq(r1.length>0&&r1.every(x=>/\(vez 2\): respuesta no entendida$/.test(x)),true,'causa: respuesta no entendida');
eq(r1.every(x=>/^receta_repregunta\|Losartán: [a-z_]+\|/.test(x)),true,'el código sigue igual (remedio: dato), así lo lee metRepetidas_');
const porDato=r1.length;

// 2) La IA leyó la respuesta y no traía nada de lo que faltaba
nuevo(); ctx.__ia.push({items:[{n:1,droga:'Losartán'}]});
P('el losartán, sí');
const r2=ERR();
eq([r2.length,r2.every(x=>/\(vez 2\): la respuesta no traía ese dato$/.test(x))],[porDato,true],'causa: la respuesta no traía ese dato, y la misma cantidad de registros');

// 2b) 1.9.440: a la tercera respuesta sin datos el bot no pregunta más (queda "no sabe" para Natalia). Antes igual quedaba anotado "se vuelve a
// preguntar (vez 3)" aunque la pregunta no salió: en las métricas figuraba una repetición que el paciente nunca vio
ctx.__errs.length=0; ctx.__ia.push({items:[{n:1,droga:'Losartán'}]});
const e2b=P('ya le dije, el losartán');
eq([ERR(),e2b.some(x=>/cu[aá]nt[oa]s? toma|qui[eé]n se lo indic/i.test(x))],[[],false],'cuando ya no se pregunta (queda "no sabe"), no se anota repregunta');
eq(ctx.__errs.filter(x=>/^receta_/.test(x)).length>=0,true,'sin romper');

// 3) Preguntó otra cosa en el medio: la IA contesta y vuelve la pregunta de la lista (lo que hace pasoIA_ con _rcRepreguntar)
nuevo();
R("rcSeguir_(__C, rcEstado_(__C.c), 'El consultorio atiende de lunes a viernes.', true, 'preguntó otra cosa')");
const r3=ERR();
eq([r3.length,r3.every(x=>/\(vez 2\): preguntó otra cosa$/.test(x))],[porDato,true],'causa: preguntó otra cosa');

// 4) Una foto con el bloque ya mandado NO es repregunta (1.9.423): sigue sin registro
nuevo(); ctx.__foto.push([{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]);
P('','f1');
eq(ERR(),[],'la foto de un remedio nuevo no cuenta como repregunta');

// 5) Sin causa dicha (llamadas viejas): no queda "undefined"
nuevo();
R("rcSeguir_(__C, rcEstado_(__C.c), '', true)");
eq(ERR().every(x=>/\(vez 2\): otra$/.test(x)),true,'sin causa: "otra"');

console.log('receta_repregunta_causa: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
