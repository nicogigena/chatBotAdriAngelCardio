// 1.9.487. Nico: avisar la demora de las recetas (hasta 48 horas) apenas pide la receta, antes de la ficha, para que no llene la ficha por algo urgente.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("var __p={}; prop_=function(k){ return __p[k]||''; }; txt_=function(k){ return ({receta_demora:'DEMORA48',ficha_previa_receta:'FICHA_REC',ficha_previa_parcial:'FICHA_PARC {PEDIDO}',ficha_previa:'FICHA {PEDIDO}'})[k]||k; };");
R("var C={wa_id:'5490000000000',sesion_ts:'111',tramite:'receta',datos:'{}'};");
eq(R("recetaDemoraTxt_(C,{})"), 'DEMORA48', 'sale la primera vez');
R("var D={}; recetaDemoraTxt_(C,D);");
eq(R("recetaDemoraTxt_(C,D)"), '', 'una vez por charla');
R("C.sesion_ts='222';");
eq(R("recetaDemoraTxt_(C,D)"), 'DEMORA48', 'en otra charla vuelve a salir');
R("__p.RECETA_DEMORA='no';");
eq(R("recetaDemoraTxt_(C,{})"), '', 'RECETA_DEMORA = no la apaga');
R("__p.RECETA_DEMORA='';");
// Con ficha pendiente: la demora va antes del aviso de la ficha, en el mismo mensaje
R("fichaPendiente_=function(){ return {planilla:false}; }; var CAT={}; CAT[FICHA_T]={campos:[]}; var ID={nro_afiliado:'123456789012',nombre_apellido:'Persona Inventada'};");
R("C.sesion_ts='333'; var D2={};");
eq(R("fichaAvisoPrevio_(C,CAT,D2,ID)"), 'DEMORA48\n\nFICHA_REC', 'receta sin ficha: demora y ficha juntas');
eq(R("D2._demoraRc"), '333', 'queda marcada');
// Otro pedido: sin demora
R("C.tramite='estudios'; C.sesion_ts='444';");
eq(/DEMORA48/.test(R("fichaAvisoPrevio_(C,CAT,{},ID)")), false, 'estudios no lleva la demora');
// Con la ficha completa: va en el primer mensaje de la receta, después de "Bien, Natalia..."
R("C.tramite='receta'; C.sesion_ts='555'; C.datos='{}'; var __msg=''; botText_=function(c,t){ __msg+=t; return true; }; botButtons_=function(c,t){ __msg+=t; return true; }; rcIA_=function(){ return {items:[]}; }; rcGuardar_=function(){}; iaHistorial_=function(){ return []; }; rcFotosDeLaCharla_=function(){ return []; };");
try { R("recetaChatInicio_({c:C},'Bien, Natalia le va a preparar las recetas.','')"); } catch(e) { console.log('inicio: '+e.message); }
eq(/^Bien, Natalia le va a preparar las recetas\.\n\nDEMORA48/.test(R("__msg")), true, 'inicio de receta: demora después de la primera frase');
eq(JSON.parse(R("C.datos"))._demoraRc, '555', 'marcada en los datos');
// Después de la ficha (ya se dijo): no se repite
R("__msg=''; var dd=JSON.parse(C.datos); C.datos=JSON.stringify(dd);");
try { R("recetaChatInicio_({c:C},'Muchas gracias, ya completamos su ficha.','')"); } catch(e) { console.log('inicio2: '+e.message); }
eq(/DEMORA48/.test(R("__msg")), false, 'al terminar la ficha no se repite');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
