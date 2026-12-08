// 1.9.427, caso real (datos inventados): a un paracetamol que toma "solo si tengo algún malestar" el bot le preguntó, solo a él, quién se lo
// indicó y cuántas cajas usa por mes. Regla: un remedio de venta libre NUNCA pregunta quién lo indicó; si se toma a demanda, tampoco las cajas.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>({GEMINI_KEY:'x'})[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'2026-12-04 10:00', base64Encode:()=>''}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Medicamentos.gs'),'utf8'),ctx);
ctx.__env=[]; ctx.__ia=[]; ctx.__foto=[]; ctx.__tabla=[];
vm.runInContext(`
 TEST_CHAT=true; logError_=function(){}; __mail=null;
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(){ return __ia.shift()||{}; }; txt_=function(k){return TXT[k]||k;};
 rcLeer_=function(){ var x=__foto.shift(); if(!x) return {tipo:'',medico:'',items:[]}; return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; };
 rcFotosSesion_=function(){return [];}; medTabla_=function(){return __tabla;}; medResolver_=function(){}; medAnotarIA_=function(){};
 cerrarTramite_=function(ctx,t,resp){ __mail={receta:datos_(ctx.c).receta,mail:ctx.c._mailReceta}; };
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
const R=(code)=>vm.runInContext(code,ctx);
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; R('recetaChatPaso_(__C,__t,__f)'); return ctx.__env.slice(); };
const ST=()=>R('rcEstado_(__C.c)');
const nuevo=()=>{ ctx.__C={c:{wa_id:'5491100000004',tramite:'receta',sesion_ts:1,datos:JSON.stringify({identificacion:{nombre_apellido:'Paciente De Prueba'},receta:{primera_consulta:'Si'}})}}; ctx.__env.length=0; R("recetaChatInicio_(__C,'','')"); };
const F=it=>{ ctx.__it=it; return R('rcFaltas_(__it)'); };

// ===== la regla, remedio por remedio =====
const base={forma:'comprimidos',mg:'500 mg',x_caja:'20',foto:'si',nuevo:true};
eq(F(Object.assign({droga:'Geniol (paracetamol)',por_dia:'solo si tengo algún malestar'},base)),[],'paracetamol a demanda: no falta nada (ni quién ni cajas)');
eq(F(Object.assign({droga:'Paracetamol',por_dia:'2'},base)),[],'paracetamol dos por día: no pregunta quién (las cajas se calculan)');
eq(F(Object.assign({droga:'Paracetamol'},base)),['por_dia'],'paracetamol sin dosis: solo cuántas toma, nunca quién');
eq(F(Object.assign({droga:'Tafirol',por_dia:'cuando me duele la cabeza'},base)),[],'por la marca (Tafirol) y "cuando me duele"');
eq(F(Object.assign({droga:'Ibuprofeno',por_dia:'si necesito'},base,{mg:'400 mg'})),[],'ibuprofeno "si necesito"');
eq(F(Object.assign({droga:'Losartán',por_dia:'1'},base,{mg:'50 mg',x_caja:'30'})),['indico'],'uno que no es de venta libre: sigue preguntando quién lo indicó');
eq(F(Object.assign({droga:'Losartán',por_dia:'solo si tengo la presión alta'},base,{mg:'50 mg',x_caja:'30'})),['cajas','indico'],'a demanda pero NO de venta libre: pregunta cajas y quién, como antes');
eq(F(Object.assign({droga:'Omeprazol',por_dia:'1'},base,{mg:'20 mg',x_caja:'28'})),['indico'],'omeprazol no va por defecto');
eq(R("rcPideInd_({droga:'Paracetamol',indico:'otro médico'})"),false,'de venta libre: tampoco se pide la foto de la indicación');
eq(R("rcTexto_({droga:'Geniol (paracetamol)',mg:'500 mg',forma:'comprimidos',x_caja:'20',por_dia:'solo si tengo algún malestar'})"),'Geniol (paracetamol) 500 mg comprimidos x20, a demanda (solo si tengo algún malestar)','en el mail va como "a demanda"');
eq(R("rcTexto_({droga:'Paracetamol',mg:'500 mg',forma:'comprimidos',x_caja:'20',por_dia:'2'})"),'Paracetamol 500 mg comprimidos x20, 60 comprimidos por mes (2 por día)','con dosis fija: igual que antes');

// ===== la columna venta_libre de la hoja Medicamentos =====
ctx.__tabla=[{_fila:2,marca:'Buscapina',droga:'hioscina',concentracion:'10 mg',forma:'comprimidos',x_caja:'20',venta_libre:'Sí'},{_fila:3,marca:'Lotrial',droga:'enalapril',concentracion:'10 mg',forma:'comprimidos',x_caja:'30'}];
R("var __b={droga:'Buscapina',mg:'10 mg',nuevo:true,foto:'si',por_dia:'cuando me duele'}; medCompletar_(__b); var __l={droga:'Lotrial',mg:'10 mg',nuevo:true,foto:'si',por_dia:'1'}; medCompletar_(__l);");
eq([R('__b.venta_libre'),R('rcFaltas_(__b)')],[true,[]],'venta_libre = Sí en la hoja: ni quién ni cajas');
eq([R('__l.venta_libre'),R('rcFaltas_(__l)')],[undefined,['indico']],'sin marca en la hoja: como siempre');
eq(R('H_MED.indexOf("venta_libre")>=0 && MED_CAMPOS.indexOf("venta_libre")>=0'),true,'la columna está en la hoja y en la búsqueda');
ctx.__tabla=[];

// ===== el caso entero: Losartán y Geniol por foto; contesta "el geniol solo si tengo algún malestar" =====
nuevo();
ctx.__foto.push([{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]); P('','f1');
ctx.__foto.push([{droga:'Geniol (paracetamol)',mg:'500 mg',forma:'comprimidos',x_caja:'20'}]); P('','f2');
let e=P('Listo, es todo');
eq(/• De cada uno: cuántas toma por día\.\n• De Losartán: quién se lo indicó/.test(e[0]),true,'el bloque pregunta quién lo indicó solo del Losartán');
eq(/Geniol[^\n]*quién/.test(e[0]),false,'al Geniol no se le pregunta quién lo indicó');
ctx.__ia.push({items:[{droga:'Losartán',mg:'50 mg',por_dia:'1',indico:'Dra. Angel'},{droga:'Geniol (paracetamol)',mg:'500 mg'}]}); // la IA no anotó la dosis del Geniol
e=P('el losartan uno por dia me lo dio la doctora, el geniol solo si tengo algún malestar');
eq(e.length,1,'una sola respuesta');
eq(/quién|cuántas cajas|me falta/i.test(e[0]),false,'no repregunta nada del Geniol (antes: quién lo indicó y cuántas cajas por mes)');
eq(/Geniol \(paracetamol\) 500 mg comprimidos x20, a demanda/.test(e[0]),true,'sigue adelante con el Geniol "a demanda"');
// hasta mandar: en el mail figura como de venta libre
let n=0; while(!R('__mail') && n++<6){ const st=ST(); e=P(st.paso==='fotos'||st.paso==='ind'?'no la tengo':st.paso==='final'?'Sí, enviar':'no'); }
eq(/2\. Geniol \(paracetamol\) 500 mg comprimidos x20, a demanda \(.*malestar.*\)/.test(R('__mail.receta.medicamentos')),true,'en la solicitud: "a demanda", con lo que dijo');
eq(/Geniol \(paracetamol\), de venta libre \(no se le preguntó quién lo indicó\)/.test(R('__mail.mail.alertas[0]')),true,'a la Dra. y a Natalia se les avisa que es de venta libre');
// 1.9.437: lista ampliada (Nico, 8/12): el diclofenac también en pastillas, y las marcas comunes. Omeprazol y aspirina siguen fuera (suelen ser indicados)
const VL=(d,p)=>R('rcVentaLibre_('+JSON.stringify({droga:d,principio:p||''})+')');
eq([VL('Diclofenac 50 mg comprimidos'),VL('Voltaren 75'),VL('Buscapina'),VL('Novalgina 500'),VL('Loratadina 10 mg'),VL('Mylanta'),VL('Imodium')],[true,true,true,true,true,true,true],'venta libre: diclofenac en pastillas y marcas comunes');
eq([VL('Omeprazol 20 mg'),VL('Aspirineta 100'),VL('Enalapril 10'),VL('Lotrial')],[false,false,false,false],'no son de venta libre: omeprazol, aspirina, los de la presión');
console.log(ok+' ok, '+fail+' fallas');
