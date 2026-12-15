// 1.9.422, caso real (datos inventados): la paciente escribió sus 3 remedios al pedir la receta, la receta pasó por la ficha clínica y, al terminar,
// el bot le mandó "mándeme todo junto: fotos de las cajas o escríbame los nombres", como si no hubiera nombrado ninguno. Después, la foto de una
// caja que ya había escrito salió como "que no estaba en la lista: lo agrego". Ahora lo que nombró se guarda al pasar a la ficha (_receta_pedida).
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'5':f==='dd/MM'?'04/12':'2026-12-04 10:00', base64Encode:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx); // 1.9.487: la demora se prueba en receta_demora.js
ctx.__env=[]; ctx.__ia=[]; ctx.__foto=[]; ctx.__cerrado=null; ctx.__roles=[];
vm.runInContext(`
 TEST_CHAT=true; __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); };
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol); return __ia.shift()||{}; };
 txt_=function(k){return TXT[k]||k;};
 rcLeer_=function(){ var x=__foto.shift(); if(!x) return {tipo:'',medico:'',items:[]}; return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; };
 rcFotosSesion_=function(){return [];}; guardarSolicitud_=function(){}; guardarPaciente_=function(){}; iaHistorial_=function(){return [];};
 cerrarTramite_=function(ctx,t,resp){ __cerrado={t:t,resp:resp}; };
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}, ficha_clinica:{ficha:true,campos:[]}};};
`,ctx);
const R=(code)=>vm.runInContext(code,ctx);
const CASO='Recetas de medicamentos: Losartan 50mg / Artrodar Diacereína 50mg x 30 cápsulas / DBI AP FORTE Metformina clorhidrato 1g x 60 comprimidos';
const IA_CASO={items:[{droga:'Losartán',mg:'50 mg'},{droga:'Artrodar',generico:'diacereína',mg:'50 mg',forma:'cápsulas',x_caja:'30'},{droga:'D.B.I. AP Forte',generico:'metformina',mg:'1 g',forma:'comprimidos',x_caja:'60'},{droga:'Recetas'}]};
const chat=(extra)=>{ ctx.__C={c:{wa_id:'5491100000001',tramite:'ficha_clinica',sesion_ts:1,datos:JSON.stringify(Object.assign({identificacion:{nombre_apellido:'Paciente De Prueba',atendido_dra:'si'},receta:{primera_consulta:'Si'},ficha_clinica:{peso:'60'},_espera:'receta'},extra||{}))}}; ctx.__env.length=0; ctx.__roles.length=0; ctx.__cerrado=null; };
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; const r=R('recetaChatPaso_(__C,__t,__f)'); return {r:r, env:ctx.__env.slice()}; };

// ===== 1) al pasar a la ficha: los remedios del mensaje quedan guardados, sin mandar nada =====
chat(); ctx.__ia.push(IA_CASO); ctx.__caso=CASO;
R("var __d=datos_(__C.c); recetaPedidaGuardar_(__C.c, __d, __caso+'\\n[envió una foto o archivo]\\nSi'); __C.c.datos=JSON.stringify(__d); delete __C.c._datos;");
eq(ctx.__roles,['receta_lista'],'una sola lectura con la IA de la lista');
eq(R('datos_(__C.c)._receta_pedida.items.map(function(x){return x.droga+"|"+x.mg;})'),['Losartán|50 mg','Artrodar (diacereina)|50 mg','D.B.I. AP Forte (metformina)|1 g'],'guarda los 3 remedios, sin la palabra "Recetas"');
eq(ctx.__env.length,0,'guardar no manda ningún mensaje');
// sin nombres de remedios no se llama a la IA ni se guarda nada
chat(); R("var __d=datos_(__C.c); recetaPedidaGuardar_(__C.c, __d, 'Si\\n[envió una foto o archivo]');");
eq([ctx.__roles.length,R('__d._receta_pedida')],[0,undefined],'"Si" solo: ni IA ni guardado');
chat(); ctx.__ia.push({items:[{droga:'Recetas'}]}); R("var __d=datos_(__C.c); recetaPedidaGuardar_(__C.c, __d, 'Necesito recetas por favor');");
eq(R('__d._receta_pedida'),undefined,'"necesito recetas" sin nombres: no guarda');

// ===== 2) termina la ficha: NO manda receta_juntar, manda "Anoté: ..." con el botón Listo, en un solo mensaje =====
const pedida=()=>({ts:Date.now(),items:IA_CASO.items.slice(0,3).map(x=>R('rcConGenerico_(rcLimpio_('+JSON.stringify(x)+'),'+JSON.stringify(x.generico||'')+','+JSON.stringify(CASO)+')'))});
chat({_receta_pedida:pedida()});
R("cerrarFicha_(__C,'')");
eq(ctx.__env.length,1,'al terminar la ficha: un solo mensaje');
eq(ctx.__env[0],'Muchas gracias, ya completamos su ficha.\n\nAnoté: Losartán 50 mg, Artrodar (diacereina) 50 mg, D.B.I. AP Forte (metformina) 1 g.\n\nSi necesita otros remedios, mándeme las fotos de las cajas o escríbame los nombres. Cuando termine, toque *Listo*. [Listo, es todo]','anota lo que había escrito antes de la ficha');
eq(/mándeme todo junto/i.test(ctx.__env.join(' ')),false,'no vuelve a pedir los nombres (receta_juntar)');
eq([R('__C.c.tramite'),R('rcEstado_(__C.c).paso'),R('rcEstado_(__C.c).adjs[0].items.length')],['receta','juntar',3],'la lista arranca con los 3');
eq(R('datos_(__C.c)._receta_pedida'),undefined,'ya están en la lista: lo guardado se borra');
eq(ctx.__roles.length,0,'al arrancar no hace falta otra llamada a la IA');

// ===== 3) "Listo" y después la foto de Artrodar: se une al que ya estaba, sin "que no estaba en la lista" =====
let x=P('Listo, es todo');
eq(/Tengo anotados estos 3 remedios:\n1\. Losartán 50 mg\n2\. Artrodar \(diacereina\) 50 mg cápsulas x30\n3\. D\.B\.I\. AP Forte \(metformina\) 1 g comprimidos x60/.test(x.env[0]),true,'el bloque de preguntas trae los 3 escritos');
ctx.__foto.push([{droga:'Artrodar (diacereína)',mg:'50 mg',forma:'cápsulas',x_caja:'30'}]);
x=P('','foto1');
eq(x.env.length,1,'la foto se contesta con un mensaje');
eq(/no estaba en la lista/.test(x.env[0]),false,'la foto de Artrodar NO sale como remedio nuevo');
eq(/^Recibí la foto de Artrodar \(diacereina\)\. Lo demás sigue igual/.test(x.env[0]),true,'aviso corto: recibida, sin repetir el bloque');
eq(R('rcEstado_(__C.c).cola.length'),3,'siguen siendo 3 remedios');

// ===== 4) vencido (más de 48 h): no se usa y se borra =====
const vieja=pedida(); vieja.ts=Date.now()-49*3600*1000;
chat({_receta_pedida:vieja}); R("cerrarFicha_(__C,'')");
eq(/mándeme todo junto/i.test(ctx.__env[0]),true,'vencido: pide los remedios como antes');
eq(R('datos_(__C.c)._receta_pedida'),undefined,'vencido: se borra');

// ===== 5) camino de siempre =====
chat(); R("cerrarFicha_(__C,'')");
eq(ctx.__env[0],'Muchas gracias, ya completamos su ficha.\n\n'+R("TXT.receta_juntar"),'sin remedios nombrados: receta_juntar, igual que antes');
chat(); R("__C.c.tramite='receta'"); ctx.__ia.push({items:[{droga:'Amlodipina',mg:'5'},{droga:'Recetas'}]});
R("recetaChatInicio_(__C,'Bien, Natalia le va a preparar las recetas.','Necesito la receta de la amlodipina de 5')");
eq(ctx.__env[0],'Bien, Natalia le va a preparar las recetas.\n\nAnoté: Amlodipina 5 mg.\n\nSi necesita otros remedios, mándeme las fotos de las cajas o escríbame los nombres. Cuando termine, toque *Listo*. [Listo, es todo]','sin pasar por la ficha: igual que antes');
// lo guardado y lo de la charla reciente: sin repetir
chat({_receta_pedida:pedida()}); R("__C.c.tramite='receta'"); ctx.__ia.push({items:[{droga:'Losartán',mg:'50'},{droga:'Enalapril',mg:'10'}]});
R("recetaChatInicio_(__C,'','Losartán 50 y enalapril 10')");
eq(R('rcEstado_(__C.c).adjs[0].items.map(function(x){return x.droga;})'),['Losartán','Artrodar (diacereina)','D.B.I. AP Forte (metformina)','Enalapril'],'lo guardado primero; lo de la charla, sin repetir el Losartán');

// ===== 6) al mandar la receta, lo guardado se borra =====
chat({_receta_pedida:pedida()}); R("__C.c.tramite='receta'");
R("var st={lista:[{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',foto:'si',nuevo:false}],cola:[],paso:'final',dias:'',diasTxt:'',fotos:[],modo:'junto'}; rcGuardar_(__C.c,st); try{ rcEnviar_(__C,st,''); }catch(e){}");
eq([R('datos_(__C.c)._receta_pedida'),R('datos_(__C.c)._receta')],[undefined,undefined],'receta mandada: no queda nada guardado');

// ===== 7) el turno entero: contesta lo de la primera consulta, la receta pasa a la ficha y los remedios quedan guardados (pasoIA_) =====
const ctx2={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty(){}})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'x')}};
vm.createContext(ctx2); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx2); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx2); // 1.9.487: la demora se prueba en receta_demora.js
ctx2.__caso=CASO; ctx2.__iaCaso=IA_CASO;
vm.runInContext(`var __s=[], __resp=[], __roles=[];
var __cat={identificacion:{destino:'todos',campos:[{campo:'nombre_apellido',obl:true,tramo:'1',guia:'',opciones:''}]}, receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true,tramo:'1',guia:'',opciones:''}]},
 ficha_clinica:{ficha:true,destino:'',campos:['peso','talla','fam_cardio','alimentacion','actividad'].map(function(k){return {campo:k,obl:true,tramo:'1',guia:'',opciones:''};})}};
catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:__caso},{role:'assistant',content:'¿Ya se atendió alguna vez con la Dra. Angel por PAMI?'},{role:'user',content:'Si'}];};
iaLlamar_=function(w,m,sis,h,msgs,rol){ __roles.push(rol); if (rol==='receta_lista') return __iaCaso; return __resp.shift(); };
botText_=function(c,t){__s.push(t);return true;}; botButtons_=function(c,t,b){__s.push(t);return true;}; notify_=function(){}; guardarSolicitud_=function(){}; guardarPaciente_=function(){}; pruebaAviso_=function(){}; logError_=function(){};
txt_=function(k){return '['+k+']';}; fichaPendiente_=function(){return {pre:{},planilla:false};}; fichaDePedido_=function(){}; linkEnviado_=function(){return false;};
var C={c:{wa_id:'5491100000001',estado:'bot',tramite:'receta',datos:JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'150000000000',par:'00',atendido_dra:'si'},receta:{},_ficha_aviso:'7'}),pendientes:'',ia_turnos:1,sesion_ts:7}};
__resp.push({respuesta:'Perfecto.',listo:false,derivar:false,datos:{primera_consulta:'Si'}}); __resp.push({respuesta:'Ya tengo su solicitud. ¿Cuánto pesa?',listo:false});
pasoIA_(C);`,ctx2);
const R2=s=>vm.runInContext(s,ctx2);
eq(R2('C.c.tramite'),'ficha_clinica','pasa a la ficha');
eq(R2('(datos_(C.c)._receta_pedida||{items:[]}).items.length'),3,'los 3 remedios del primer mensaje quedan guardados al pasar a la ficha');
eq(R2('__roles.filter(function(r){return r==="receta_lista";}).length'),1,'una sola lectura de remedios');
eq(R2('__s.length'),1,'el paso a la ficha sigue siendo un solo mensaje');
console.log(ok+' ok, '+fail+' fallas');
