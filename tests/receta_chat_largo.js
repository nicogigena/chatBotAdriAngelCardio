// 1.9.455, caso real (anonimizado, 10/12): una receta larga que salió mal por varios lados.
// 1) Escribió "Siagris" y mandó la caja de Siaglix Met 50/500: quedaron dos (el escrito, corregido a Siaglix, y la caja) y se le preguntaron los mg del que no existía.
// 2) Un audio contado ("Tengo bajada la receta del losartán... el Sertal lo pago yo") se releyó como lista y entraron 7 remedios que no pedía.
// 3) Dos audios y el botón "Sí, enviar" llegaron juntos: la charla dijo "Natalia le va a preparar las recetas" y la solicitud no salió.
// 4) "Ese Diagris no existe" no lo sacaba (la red que conserva lo olvidado lo volvía a poner) y la lista de 11 salió entera 3 veces.
// 5) Una pregunta suelta en la lista final ("¿Qué es el Glucemix?") se leía como una corrección.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'3':f==='dd/MM'?'09/12':'2026-12-09 10:00', base64Encode:()=>''}};
vm.createContext(ctx); ['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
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
chat({insumos:{}});
// 1) la marca escrita y la caja de esa marca
const W={droga:'Siaglix (sitagliptina)',principio:'sitagliptina',forma:'comprimidos'};
const B={droga:'Siaglix Met 50/500 (sitagliptina metformina)',principio:'sitagliptina + metformina',mg:'50/500 mg',x_caja:'30',forma:'comprimidos',foto:'si'};
ctx.__m=[W,B]; eq([R('rcMarcaYCaja_(__m)'),R('__m.map(rcNom_)')],[true,[R('rcNom_(__m[0])')]],'el escrito sin datos se une a la caja de la misma marca');
eq(R('__m[0].mg'),'50/500 mg','queda la caja');
ctx.__m=[{droga:'Paliax (valsartan)',mg:'160 mg'},A()]; function A(){return {droga:'Alpertan D (valsartán + hidroclorotiazida)',mg:'160/12,5 mg',foto:'si'};}
eq(R('rcMarcaYCaja_(__m)'),false,'otra marca: no se une (el Paliax del 1.9.453)');
ctx.__m=[{droga:'Losartan',mg:'50 mg'},{droga:'Losartan (losartán)',mg:'100 mg',foto:'si'}];
eq(R('rcMarcaYCaja_(__m)'),false,'misma marca con otros mg: no se une');
// 2) un audio contado no se relee como lista
ctx.__st=stCorto([{droga:'Duloxetin (duloxetina)',mg:'30 mg'}]); ctx.__ia.length=0; ctx.__roles.length=0;
eq(R("rcNombradoFaltante_(__C.c,__st,'Tengo bajada la receta del PAMI para la presión. También tengo bajada la aspirineta y el clonazepam. El Sertal lo pago yo por mi cuenta.')"),false,'audio contado: no se agrega nada');
eq(R('__roles.length'),0,'y no se llama a la IA');
ctx.__ia.push({items:[{droga:'Paliax',generico:'valsartan',mg:'160 mg',por_dia:'1'}]});
eq(R("rcNombradoFaltante_(__C.c,__st,'Duloxetin 1 por dia\\nPaliax valsartan 160 1 cada 24 hs')"),true,'una línea con forma de remedio sigue entrando (el caso del Paliax)');
eq(/compra por su cuenta|ya tiene la receta/.test(R("(function(){var s=''; iaLlamar_=function(wa,mod,sis){s=sis;return {items:[]};}; rcIA_(__C.c,'item','x',null); return s;})()")),true,'el lector de listas no toma lo que ya tiene recetado o compra por su cuenta');
R("iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol); return __ia.shift()||{}; };");
// 3) audios + "Sí, enviar" juntos: se manda
const L=[{droga:'Duloxetin (duloxetina)',mg:'30 mg',forma:'cápsulas',x_caja:'30',por_dia:'1',cajas:'1',indico:'otro médico'}];
const stF=()=>({lista:JSON.parse(JSON.stringify(L)),cola:[],actual:null,paso:'final',modo:'junto',adjs:[],dias:'30',fotos:[],analisis:'si'});
let envio=0; R("var __env0=rcEnviar_; rcEnviar_=function(ctx,st){ __envio=(st.notas||[]).join('#'); };"); ctx.__envio=null;
ctx.__st=stF(); R('rcGuardar_(__C.c,__st)');
let o=P('Me dio 137 de glucosa\n¿Qué es el glucomix?\nSí, enviar');
eq([o.r, /137 de glucosa/.test(ctx.__envio||'')],[true,true],'el botón al final manda la solicitud, con lo de antes como nota');
ctx.__envio=null; ctx.__st=stF(); R('rcGuardar_(__C.c,__st)');
o=P('Sí, enviar\nAgregue ibuprofeno');
eq(ctx.__envio,'','"Sí, enviar" al principio: como siempre (rcSi_)');
// 5) una pregunta suelta: la contesta la charla
ctx.__envio=null; ctx.__st=stF(); R('rcGuardar_(__C.c,__st)'); ctx.__roles.length=0;
o=P('¿Qué es el glucomix?');
eq([o.r,ctx.__roles.length,ctx.__envio],[false,0,null],'pregunta sin pedido de cambio: va a la charla, sin leerla como corrección');
// 4) "no existe": se saca
const L2=[{droga:'Diagris',forma:'',por_dia:'',cajas:''},{droga:'Siaglix Met 50/500',mg:'50/500 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',indico:'otro médico'}];
ctx.__st={lista:JSON.parse(JSON.stringify(L2)),cola:[],actual:null,paso:'final',modo:'junto',adjs:[],dias:'30',fotos:[],analisis:'si'}; R('rcGuardar_(__C.c,__st)');
ctx.__ia.push({items:[L2[1]]});
o=P('Ese Diagris no existe, es el número dos');
eq(/Diagris/.test(o.env.join(' ')),false,'"no existe" lo saca de la lista');
// la segunda vez sin poder cambiar no repite la lista entera
const L3=JSON.parse(JSON.stringify([L2[1],L[0]]));
ctx.__st={lista:L3,cola:[],actual:null,paso:'corregir_lista',dudaN:1,modo:'junto',adjs:[],dias:'30',fotos:[],analisis:'si'}; R('rcGuardar_(__C.c,__st)');
ctx.__ia.push({items:JSON.parse(JSON.stringify(L3))}); o=P('El otro es el de la doctora');
eq(/Esta es su solicitud/.test(o.env[0]),true,'la primera vez: la lista con el aviso');
R('__st=rcEstado_(__C.c); __st.paso="corregir_lista"; __st.dudaN=1; rcGuardar_(__C.c,__st)');
ctx.__ia.push({items:JSON.parse(JSON.stringify(L3))}); o=P('Le digo que el otro es de la doctora');
eq([/Esta es su solicitud/.test(o.env[0]), /Sí, enviar/.test(o.env[0])],[false,true],'la segunda: corto, con los botones, sin la lista otra vez');
eq(/Salbutamol/.test(R("TXT.x||''")+o.env.join(' ')),false,'sin el ejemplo del Salbutamol');
console.log('receta_chat_largo: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
