// 1.9.456, caso real (anonimizado, 10/12): con la lista de recetas mandada 6 veces y dos cambios que no se pudieron hacer, la paciente preguntó
// "¿Estoy hablando con una máquina o con una persona? Porque yo no termino de entender" y el bot siguió igual. Ahora pasa a Natalia en un solo mensaje.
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
const L=[{droga:'Duloxetin (duloxetina)',mg:'30 mg',forma:'cápsulas',x_caja:'30',por_dia:'1',cajas:'1',indico:'otro médico'},{droga:'Siaglix Met 50/500',mg:'50/500 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',indico:'otro médico'}];
R("var __mail=null; rcEnviar0=rcEnviar_; cerrarTramite_=function(ctx,t,txt){ __env.push(txt); __mail=t; ctx.c.tramite=''; }; etiquetaBot_=function(w,e){ __et=e; }; var __et=''; notify_=function(){}; pruebaAviso_=function(){}; mailReceta_=function(){};");
const nuevo=(extra)=>{ chat({insumos:{}}); ctx.__st=Object.assign({lista:JSON.parse(JSON.stringify(L)),cola:[],actual:null,paso:'final',modo:'junto',adjs:[],dias:'30',fotos:[],analisis:'si'},extra||{}); R('rcGuardar_(__C.c,__st); __mail=null; __et=""; __errs.length=0;'); };
// 1) la frase del caso
nuevo();
let o=P('¿Estoy hablando con una máquina o estoy hablando con una persona? Porque yo no termino de entender.');
eq([o.r,o.env.length],[true,1],'un solo mensaje');
eq([/asistente automático/.test(o.env[0]),/Disculpe las vueltas/.test(o.env[0]),/Natalia/.test(o.env[0])],[true,true,true],'dice la verdad y que sigue Natalia');
eq([R('__mail'),R('__C.c.estado'),R('__et')],['receta','humano','Revisar: paciente confundida'],'la receta va a Natalia, el chat pasa a una persona, con la etiqueta');
eq(R('__errs').some(x=>/^frustracion_derivada/.test(x)),true,'queda el registro');
// 2) "me está entendiendo mal"
nuevo(); o=P('Usted está entendiendo mal el medicamento');
eq([R('__mail'),R('__C.c.estado')],['receta','humano'],'"está entendiendo mal": también');
// 3) la charla trabada: la lista ya salió 3 veces y es el segundo cambio que no se puede hacer
nuevo({paso:'corregir_lista',dudaN:1,resN:3,noPudoN:1,notas:['x'],notaCorta:true});
ctx.__ia.push({items:JSON.parse(JSON.stringify(L))});
o=P('El otro es el de la doctora');
eq([R('__mail'),R('__C.c.estado'),o.env.length],['receta','humano',1],'trabada: pasa a Natalia en vez de insistir');
// 4) lo que no cuenta: "no entiendo" solo, una pregunta común, la primera vez que no se puede cambiar
nuevo(); o=P('No entiendo, ¿la caja de cuál?');
eq(R('__C.c.estado')==='humano',false,'"no entiendo" solo no deriva');
nuevo({paso:'corregir_lista',dudaN:1,resN:1}); ctx.__ia.push({items:JSON.parse(JSON.stringify(L))}); o=P('El otro es el de la doctora');
eq([R('__C.c.estado')==='humano',/Esta es su solicitud/.test(o.env[0])],[false,true],'la primera vez que no se puede: la lista con el aviso, como antes');
// 5) las frases
const F=s=>R('CONFUSA_RE.test('+JSON.stringify(s)+')');
eq([F('¿Es una persona de verdad?'),F('Ya le dije que es el número dos'),F('¿Cuántas veces le tengo que decir?'),F('No entiendo la pregunta'),F('¿Me hablás con robot?'),F('Estoy bien, gracias')],[true,true,true,false,false,false],'qué frases cuentan');
console.log('frustracion: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
