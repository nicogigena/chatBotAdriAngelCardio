// 1.9.360: ya no se pregunta para cuántos días le quedan remedios (Nico: las recetas salen en 24 h y alcanza). Con RECETA_DIAS = si vuelve.
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x'};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'5':f==='dd/MM'?'27/11':'2026-11-27 10:00', base64Encode:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__env=[]; ctx.__ia=[]; ctx.__foto=[]; ctx.__cerrado=null; ctx.__roles=[];
vm.runInContext(`
 TEST_CHAT=true;
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol+':'+(mod&&mod.id)); return __ia.shift()||{}; };
 txt_=function(k){return TXT[k]||k;};
 rcFoto_=function(){ return (__foto.shift()||[]).map(rcLimpio_); };
 rcLeer_=function(){ var x=__foto.shift(); if(!x) return {tipo:'',medico:'',items:[]}; if(Array.isArray(x)) return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; return {tipo:x.tipo,medico:x.medico||'',items:x.items.map(function(i){var l=rcLimpio_(i); if(i.suspender) l.suspender=true; if(i.por_dia) l.por_dia=i.por_dia; return l;})}; };
 cerrarTramite_=function(ctx,t,resp){ __cerrado={t:t,resp:resp,receta:datos_(ctx.c).receta,mail:ctx.c._mailReceta}; };
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
ctx.__C={c:{wa_id:'1',tramite:'receta',datos:JSON.stringify({identificacion:{nombre_apellido:'Ana'},receta:{primera_consulta:'Si'}})}};
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; const r=vm.runInContext('recetaChatPaso_(__C,__t,__f)',ctx); return {r:r, env:ctx.__env.slice()}; };
const R=(code)=>vm.runInContext(code,ctx);
const ST=()=>R('rcEstado_(__C.c)');
const nuevoChat=(extra)=>{ ctx.__C.c.datos=JSON.stringify(Object.assign({identificacion:{nombre_apellido:'Ana'},receta:{primera_consulta:'Si'}},extra||{})); delete ctx.__C.c._datos; ctx.__env.length=0; ctx.__cerrado=null; };
let total=0; const cuenta=x=>{ total+=x.env.length; return x; };
const recetaLista=(dias)=>{ nuevoChat(); R(`rcGuardar_(__C.c,{lista:[{droga:'Amlodipina',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',indico:'Dra. Angel',origen:'texto'}],cola:[],actual:null,paso:'item',modo:'junto',dias:${JSON.stringify(dias)},diasTxt:'',repDias:0,fotos:[]})`); };
eq(R('rcPideDias_()'),false,'por defecto no se pregunta');
recetaLista(''); R("rcPedirDias_(__C,rcEstado_(__C.c),'')");
eq([ST().paso,ctx.__env.some(t=>/cu[aá]ntos d[ií]as/i.test(t)),ctx.__env.some(t=>/Esta es su solicitud de recetas/.test(t))],['final',false,true],'con la lista completa va directo al resumen, sin la pregunta de los días');
const st=ST(); const preg=R(`rcPreguntaCorta_(${JSON.stringify(st)},[['cajas']],rcPideDias_() && true)`);
eq(/cu[aá]ntos d[ií]as/i.test(preg),false,'la pregunta de lo que falta no suma los días');
recetaLista(''); R("rcEnviar_(__C,rcEstado_(__C.c))");
eq([ctx.__cerrado&&ctx.__cerrado.receta.dias_restantes, ctx.__cerrado&&ctx.__cerrado.receta.prioridad],[undefined,''],'en el mail no va "null días"');
recetaLista('3'); R("var s=rcEstado_(__C.c); s.diasTxt='me quedan 3'; rcEnviar_(__C,s)");
eq(ctx.__cerrado.receta.dias_restantes,'3 días (dijo: "me quedan 3")','si lo dijo solo, se anota igual');
props.RECETA_DIAS='si'; recetaLista(''); R("rcPedirDias_(__C,rcEstado_(__C.c),'')");
eq(ctx.__env.some(t=>/cu[aá]ntos d[ií]as/i.test(t)),true,'con RECETA_DIAS = si vuelve la pregunta');
console.log(ok+' ok, '+fail+' fallas');
