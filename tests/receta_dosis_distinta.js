// 1.9.469: la misma droga en otra dosis no se pierde al juntar la lista; un número que no está en la lista lo contesta el código.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'3':f==='dd/MM'?'09/12':'2026-12-09 10:00', base64Encode:()=>''}};
vm.createContext(ctx); ['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx)); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx); // 1.9.487: la demora se prueba en receta_demora.js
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
const stCorto=(cola)=>({lista:[],cola:cola,actual:null,paso:'corto',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[],preguntaSig:'x'});
const it=(d,o)=>Object.assign({droga:d,mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',indico:'Dra. Angel'},o||{});
const stFinal=(lista,o)=>Object.assign({lista:lista,cola:[],actual:null,paso:'corregir_lista',adjs:[],dias:'no sabe',diasTxt:'',repDias:0,fotos:[]},o||{});
const st=()=>R('rcEstado_(__C.c)');
// (1) "El 3 y el 5 se repiten": queda uno solo, sin IA, con los datos del otro
chat({insumos:{}});
// 1.9.469, examen de charlas (E12, 8 de 8 corridas), datos inventados: "Necesito recetas de enalapril 10 mg, atorvastatina 20 mg, omeprazol 20 mg,
// losartán 50 mg y omeprazol 40 mg". "Anoté:" decía los 5; el resumen siguiente, "Tengo anotados estos 4 remedios", sin el Omeprazol 40 y sin ningún
// registro. Se perdía en rcConsolidar_: la comparación miraba solo el nombre de la droga. La misma droga en otra dosis son dos (1.9.402).
R('medResolver_=function(){}; medCompletar_=function(){}; rcPresentaciones_=function(){}; rcRevisarRepetidos_=function(){return [];}');
const lista=()=>st().cola.concat(st().lista).concat(st().actual?[st().actual]:[]).map(x=>x.droga+' '+x.mg);
const errs=()=>R('__errs').filter(e=>/^receta_unido\|/.test(e));
chat({insumos:{}});
ctx.__ia.push({items:[{droga:'Enalapril',mg:'10 mg'},{droga:'Atorvastatina',mg:'20 mg'},{droga:'Omeprazol',mg:'20 mg'},{droga:'Losartán',mg:'50 mg'},{droga:'Omeprazol',mg:'40 mg'}],excluidos:[]});
R("recetaChatInicio_(__C,'', 'Necesito recetas de enalapril 10 mg, atorvastatina 20 mg, omeprazol 20 mg, losartán 50 mg y omeprazol 40 mg')");
eq(/^Anoté: Enalapril 10 mg, Atorvastatina 20 mg, Omeprazol 20 mg, Losartán 50 mg, Omeprazol 40 mg\./.test(ctx.__env[0]),true,'Anoté: los 5');
let o=P('Listo, es todo');
eq(lista(),['Enalapril 10 mg','Atorvastatina 20 mg','Omeprazol 20 mg','Losartán 50 mg','Omeprazol 40 mg'],'después de Listo siguen los 5');
eq(/Tengo anotados estos 5 remedios:[\s\S]*5\. Omeprazol 40 mg/.test(o.env.join('\n')),true,'el resumen dice 5 y nombra el Omeprazol 40');
eq(errs(),[],'nada se juntó: sin registro');
// Camino feliz: lo escrito sin mg y la caja del mismo remedio siguen siendo uno (la caja completa), sin registro
const stJ=(adjs)=>({lista:[],cola:[],actual:null,paso:'juntar',modo:'junto',adjs:adjs,dias:'',diasTxt:'',repDias:0,fotos:[],nuevas:[]});
chat({insumos:{}}); ctx.__st=stJ([{m:'',tipo:'texto',medico:'',items:[{droga:'Losartán',mg:''}]},{m:'f1',tipo:'caja',medico:'',items:[{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]}]); R('rcGuardar_(__C.c,__st)');
R('__errs.length=0; rcConsolidar_(__C,rcEstado_(__C.c))');
eq([lista(),st().cola.concat(st().actual?[st().actual]:[])[0].foto,errs()],[['Losartán 50 mg'],'si',[]],'lo escrito sin mg y la caja: uno solo, con la foto, sin registro');
// Escrito con una dosis y la caja con otra: son dos (los dos de la casa, no se sabe cuál toma)
chat({insumos:{}}); ctx.__st=stJ([{m:'',tipo:'texto',medico:'',items:[{droga:'Omeprazol',mg:'20 mg'}]},{m:'f1',tipo:'caja',medico:'',items:[{droga:'Omeprazol',mg:'40 mg',forma:'cápsulas',x_caja:'28'}]}]); R('rcGuardar_(__C.c,__st)');
R('__errs.length=0; rcConsolidar_(__C,rcEstado_(__C.c))');
eq(lista(),['Omeprazol 20 mg','Omeprazol 40 mg'],'escrito 20 y caja 40: dos');
// Una indicación con una dosis y la caja con otra: se juntan (como antes), y queda el registro si el nombre es otro
chat({insumos:{}}); ctx.__st=stJ([{m:'f0',tipo:'indicacion',medico:'Dr. Inventado',items:[{droga:'Omeprazol',mg:'20 mg'}]},{m:'f1',tipo:'caja',medico:'',items:[{droga:'Omeprazol',mg:'40 mg',forma:'cápsulas',x_caja:'28'}]}]); R('rcGuardar_(__C.c,__st)');
R('__errs.length=0; rcConsolidar_(__C,rcEstado_(__C.c))');
eq(lista().length,1,'indicación y caja con otra dosis: uno (como antes)');
chat({insumos:{}}); ctx.__st=stJ([{m:'f0',tipo:'indicacion',medico:'Dr. Inventado',items:[{droga:'Losartán',mg:'50 mg'}]},{m:'f1',tipo:'caja',medico:'',items:[{droga:'Lotrial (losartan)',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]}]); R('rcGuardar_(__C.c,__st)');
R('__errs.length=0; rcConsolidar_(__C,rcEstado_(__C.c))');
eq([lista().length,errs().length],[1,1],'se juntaron dos con otro nombre: queda el registro receta_unido');
// Si un paso de después saca uno (por ejemplo la revisión), también queda el registro
chat({insumos:{}}); R('rcRevisarRepetidos_=function(c,m){ m.splice(1,1); return []; }');
ctx.__st=stJ([{m:'',tipo:'texto',medico:'',items:[{droga:'Sarvalde',mg:'160/12,5 mg'},{droga:'Atorvastatina',mg:'20 mg'}]}]); R('rcGuardar_(__C.c,__st)');
R('__errs.length=0; rcConsolidar_(__C,rcEstado_(__C.c))');
eq(errs().map(e=>e.split('|')[1]),['2 a 1'],'un paso de después sacó uno: registro con cuántos');
// "el 3 y el 5 se repiten" con 4 en la lista: el código muestra la lista numerada, sin IA y sin cambiarla
chat({insumos:{}}); ctx.__st=stFinal([it('Enalapril',{mg:'10 mg'}),it('Atorvastatina',{mg:'20 mg'}),it('Omeprazol',{mg:'20 mg'}),it('Losartan')]); R('rcGuardar_(__C.c,__st)');
o=P('el 3 y el 5 se repiten');
eq([ctx.__roles.length,st().lista.length,o.env.length],[0,4,1],'sin IA, la lista igual, un mensaje');
eq(/^En la lista tengo 4 remedios, no hay un 5:\n1\. Enalapril[\s\S]*4\. Losartan[\s\S]*Dígame con los números cuáles se repiten\.$/.test(o.env[0]),true,'dice cuáles son');
// 1.9.470 (examen de charlas, E12, 3 de 3): "el 3 y el 5 se repiten" mientras el bot pedía las fotos de las cajas. Lo contestaba la charla y la lista
// seguía igual. Ahora lo resuelve el código y repite la pregunta del paso
const cinco=()=>[it('Enalapril',{mg:'10 mg',foto:''}),it('Atorvastatina',{mg:'20 mg',foto:''}),it('Omeprazol',{mg:'20 mg',forma:'cápsulas',foto:''}),it('Losartan',{foto:''}),it('Omeprazol',{mg:'40 mg',forma:'cápsulas',foto:''})];
chat({insumos:{}}); ctx.__st=stFinal(cinco(),{paso:'fotos',fotosN:1}); R('rcGuardar_(__C.c,__st)');
o=P('el 3 y el 5 se repiten');
eq([ctx.__roles.length,st().lista.length,o.env.length],[0,4,1],'en las fotos: sin IA, quedan 4, un mensaje');
eq(/^Listo, dejé uno solo\.\n\nSi tiene también las cajas de /.test(o.env[0]),true,'repite el pedido de las fotos ('+String(o.env[0]).slice(0,60)+')');
chat({insumos:{}}); ctx.__st=stFinal(cinco().map(x=>Object.assign(x,{nuevo:true,indico:'otro médico',foto:'si'})),{paso:'ind'}); R('rcGuardar_(__C.c,__st)');
o=P('el 3 y el 5 son el mismo');
eq([ctx.__roles.length,st().lista.length,/^Listo, dejé uno solo\./.test(o.env[0])],[0,4,true],'pidiendo la indicación: igual');
chat({insumos:{}}); ctx.__st=stFinal(cinco(),{paso:'fotos',fotosN:1}); R('rcGuardar_(__C.c,__st)');
o=P('el 3 y el 7 se repiten');
eq([st().lista.length,/no hay un 7/.test(o.env[0]),st().paso],[5,true,'fotos'],'número fuera de la lista en las fotos: muestra la lista, sigue en el paso');
// camino feliz: "No las tengo" en las fotos sigue como siempre
chat({insumos:{}}); ctx.__st=stFinal(cinco(),{paso:'fotos',fotosN:1}); R('rcGuardar_(__C.c,__st)');
o=P('No las tengo'); eq([st().lista.length,/^No hay problema/.test(o.env[0])],[5,true],'"No las tengo" sigue igual');
// 1.9.471 (examen de charlas, E12, vuelta 3): la lectura del bloque dejó un dato sin completar y la receta seguía en el bloque; "el 3 y el 5 se repiten"
// se leía como "otra cosa" y la lista no cambiaba. La numeración del bloque es la de st.cola
chat({insumos:{}}); ctx.__st=stCorto(cinco().map((x,i)=>i===4?Object.assign(x,{x_caja:''}):x)); R('rcGuardar_(__C.c,__st)');
o=P('el 3 y el 5 se repiten');
eq([ctx.__roles.length,o.r,o.env.length,/^Listo, dejé uno solo\./.test(o.env[0])],[0,true,1,true],'en el bloque: sin IA, un mensaje');
eq(st().cola.concat(st().lista).filter(x=>/Omeprazol/.test(x.droga)).length,1,'en el bloque: un solo Omeprazol');
// si todavía falta algo de otro remedio, vuelve a preguntar lo que falta (con la lista nueva)
chat({insumos:{}}); ctx.__st=stCorto(cinco().map((x,i)=>i===0?Object.assign(x,{indico:''}):x)); R('rcGuardar_(__C.c,__st)');
o=P('el 3 y el 5 son el mismo');
eq([ctx.__roles.length,/^Listo, dejé uno solo\.[\s\S]*Enalapril/.test(o.env[0]),st().paso],[0,true,'corto'],'falta otro dato: lo vuelve a preguntar');
// camino feliz del bloque: una respuesta normal la sigue leyendo la IA
chat({insumos:{}}); ctx.__st=stCorto(cinco().map((x,i)=>i===0?Object.assign(x,{por_dia:''}):x)); R('rcGuardar_(__C.c,__st)');
ctx.__ia.push({items:[{n:1,por_dia:'1'}]}); o=P('el 1 uno por día');
eq(ctx.__roles,['receta_corta'],'una respuesta al bloque la lee la IA como siempre');
console.log('receta_dosis_distinta: '+ok+' ok, '+fail+' falla(s)');
