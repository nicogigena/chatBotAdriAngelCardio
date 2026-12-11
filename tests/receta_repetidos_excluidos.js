// 1.9.458, casos reales (anonimizados): (1) "El 3 y el 5 se repiten" con la lista final: la IA cambió el 5 en vez de sacarlo y la paciente lo tuvo que pedir
// dos veces más. (2) "Antes tomaba Bisoprolol" se sacaba en silencio: ahora la lista dice qué no se anotó y por qué, y el mail a Natalia también.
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
const it=(d,o)=>Object.assign({droga:d,mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',indico:'Dra. Angel'},o||{});
const stFinal=(lista,o)=>Object.assign({lista:lista,cola:[],actual:null,paso:'corregir_lista',adjs:[],dias:'no sabe',diasTxt:'',repDias:0,fotos:[]},o||{});
const st=()=>R('rcEstado_(__C.c)');
// (1) "El 3 y el 5 se repiten": queda uno solo, sin IA, con los datos del otro
chat({insumos:{}});
ctx.__st=stFinal([it('Losartan'),it('Amlodipina',{mg:'5 mg'}),it('Vitaminol D3 (vitamina d3)',{mg:'2,5 mg',forma:'ampollas',x_caja:'',por_dia:'',cajas:'1'}),it('Atorvastatina',{mg:'10 mg'}),it('Vitaminol D3 (colecalciferol)',{mg:'2 ml',forma:'solución oral',x_caja:'1',por_dia:'1 por mes',cajas:'1'})]);
R('rcGuardar_(__C.c,__st)');
let o=P('El 3 y el 5 se repiten');
eq(o.r,true,'lo atiende el código');
eq(ctx.__roles,[],'sin llamar a la IA');
eq(st().lista.length,4,'quedan 4');
eq(st().lista.filter(x=>/Vitaminol/.test(x.droga)).length,1,'un solo Vitaminol');
eq(/^Listo, dejé uno solo\./.test(o.env[0]),true,'avisa que dejó uno');
eq(R('__errs').some(e=>/^receta_repetido\|/.test(e)),true,'registro receta_repetido');
// el que queda es el más completo (el 5) y conserva sus datos
eq(st().lista.filter(x=>/Vitaminol/.test(x.droga))[0].forma,'solución oral','queda el más completo');
// "se repiten el 1 y el 2" (al revés) también; con otros cambios (mg, cajas) lo lee la IA
chat({insumos:{}}); ctx.__st=stFinal([it('Losartan'),it('Losartan potásico'),it('Atorvastatina')]); R('rcGuardar_(__C.c,__st)');
o=P('se repiten el 1 y el 2'); eq([o.r,st().lista.length,ctx.__roles.length],[true,2,0],'orden al revés');
chat({insumos:{}}); ctx.__st=stFinal([it('Losartan'),it('Losartan potásico'),it('Atorvastatina')]); R('rcGuardar_(__C.c,__st)');
ctx.__ia.push({items:[it('Losartan'),it('Atorvastatina',{cajas:'2'})]});
o=P('el 1 y el 2 son el mismo y del 3 son 2 cajas'); eq(ctx.__roles,['receta_lista'],'con otro cambio lo lee la IA');
// un número fuera de la lista: no se toca
chat({insumos:{}}); ctx.__st=stFinal([it('Losartan'),it('Atorvastatina')]); R('rcGuardar_(__C.c,__st)');
o=P('el 2 y el 7 se repiten'); eq([ctx.__roles.length,st().lista.length,/no hay un 7:\n1\. /.test(o.env[0])],[0,2,true],'número fuera de la lista: el código muestra la lista (1.9.469)');
// (2) Lo que quedó afuera: la IA lo lista en excluidos y rcYaNoToma_ suma el "antes tomaba"
chat({insumos:{}});
ctx.__st={lista:[],cola:[],actual:null,paso:'juntar',adjs:[{m:'',tipo:'texto',medico:'',items:[it('Enalapril')]}],dias:'no sabe',diasTxt:'',repDias:0,fotos:[]}; R('rcGuardar_(__C.c,__st)');
ctx.__ia.push({items:[{droga:'Coroval',mg:'5'},{droga:'Bisoprolol',mg:'5'}],excluidos:[{droga:'Omeprazol',motivo:'compra'}]});
P('Antes tomaba Bisoprolol 5, ahora Coroval 5. El omeprazol lo compro yo');
eq((st().excl||[]).map(e=>e.droga+'/'+e.motivo),['Omeprazol/compra','Bisoprolol/antes'],'quedan anotados los excluidos');
// el resumen los nombra una vez, en el mismo mensaje
chat({insumos:{}}); ctx.__st=stFinal([it('Coroval (amlodipina)',{mg:'5 mg'})],{excl:[{droga:'Bisoprolol',motivo:'antes'},{droga:'Omeprazol',motivo:'compra'}]}); R('rcGuardar_(__C.c,__st)');
ctx.__env.length=0; R('rcResumen_(__C,rcEstado_(__C.c))');
eq(ctx.__env.length,1,'un solo mensaje');
eq(/No anoté Bisoprolol \(me dijo que lo tomaba antes\); Omeprazol \(me dijo que lo compra por su cuenta\)\. Si también necesita la receta, dígamelo\.\n\n¿Está bien así\?/.test(ctx.__env[0]),true,'línea de excluidos antes de la pregunta');
ctx.__env.length=0; R('rcResumen_(__C,rcEstado_(__C.c))');
eq(/No anoté/.test(ctx.__env[0]),false,'la segunda vez no se repite');
// si después lo pidió, ya no cuenta como excluido
chat({insumos:{}}); ctx.__st=stFinal([it('Bisoprolol',{mg:'5 mg'})],{excl:[{droga:'Bisoprolol',motivo:'antes'}]}); R('rcGuardar_(__C.c,__st)');
ctx.__env.length=0; R('rcResumen_(__C,rcEstado_(__C.c))');
eq(/No anoté/.test(ctx.__env[0]),false,'lo pidió después: no se nombra');
// sin ningún remedio: pregunta derecho
chat({insumos:{}}); ctx.__st={lista:[],cola:[],actual:null,paso:'juntar',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[],excl:[{droga:'Bisoprolol',motivo:'antes'}]}; R('rcGuardar_(__C.c,__st)');
ctx.__env.length=0; R('rcConsolidar_(__C,rcEstado_(__C.c))');
eq(ctx.__env,['No anoté Bisoprolol (me dijo que lo tomaba antes).\n\n¿Para qué medicamentos necesita recetas?'],'lista vacía: pregunta para cuáles');
// el mail a Natalia
chat({insumos:{}}); ctx.__st=stFinal([it('Coroval (amlodipina)',{mg:'5 mg'})],{paso:'final',excl:[{droga:'Bisoprolol',motivo:'antes'}]}); R('rcGuardar_(__C.c,__st)');
try { R('rcEnviar_(__C,rcEstado_(__C.c))'); } catch(e) {}
eq(((ctx.__C.c._mailReceta||{}).alertas||[]).filter(a=>/^Nombró y no se pidió: Bisoprolol \(lo tomaba antes\)/.test(a)).length,1,'aviso en el mail');
// el esquema del lector pide excluidos (obligatorio: Haiku omite los opcionales)
let herrS=null; R('iaLlamar_=function(wa,mod,sis,herr){ __h=herr; __s=sis; return {items:[]}; }'); R("rcIA_(__C.c,'item','Losartan 50',null)");
eq([R('__h[0].input_schema.required'),/En excluidos/.test(R('__s'))],[['items','excluidos'],true],'excluidos obligatorio en modo item');
console.log('receta_repetidos_excluidos: '+ok+' ok, '+fail+' falla(s)');
