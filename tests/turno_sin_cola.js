// 1.9.499, caso inventado (16/12): "necesito una receta" y "necesito un turno con la dra" seguidos: la IA tomó la receta y el turno se perdió. Y "Rosustatin (rosuvastatina)" preguntaba "¿Es Rosuvastatina?". Con la presentación completa escrita igual pedía las fotos de las cajas.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("pendientesList_=function(c){ return c.pendientes ? JSON.parse(c.pendientes) : []; };");
const cat=R("({receta:{},primera_vez:{},control:{}})"); R("var CAT="+JSON.stringify(cat));
const M=JSON.stringify([{role:'assistant',content:'¿En qué le puedo ayudar con su mamá?'},{role:'user',content:'necesito una receta'},{role:'user',content:'necesito un turno con la dra'}]);
const corre=(d,r,c)=>{ R("var RR="+JSON.stringify(r)+"; var DD="+JSON.stringify(d)+"; var CC="+JSON.stringify(c||{wa_id:'5490000000007',tramite:''})); R("turnoSinCola_(CC,DD,CAT,RR,"+M+")"); return R("RR"); };
eq(corre({},{tramite:'receta'}).pedidos,['receta','primera_vez'],"suma el turno a la cola");
eq(corre({datos_identificacion:{}},{tramite:'receta'}).pedidos,['receta','primera_vez'],"sin saber, primera vez");
R("var IDK=ID_TRAMITE"); const k=R("IDK");
let d={}; d[k]={atendido_dra:'si (16/12/2026)'}; eq(corre(d,{tramite:'receta'}).pedidos,['receta','control'],"ya se atendió: control");
eq(corre({},{tramite:'receta',pedidos:['receta','primera_vez']}).pedidos,['receta','primera_vez'],"si la IA lo encoló, no toca");
eq(corre({},{tramite:'receta'},{wa_id:'5490000000007',tramite:'',pendientes:'["control"]'}).pedidos,undefined,"ya en la cola");
R("var M2="+JSON.stringify([{role:'assistant',content:'¿Qué días puede?'},{role:'user',content:'el martes tengo turno con el traumatólogo'}]));
R("var RR={tramite:'receta'}"); R("turnoSinCola_({wa_id:'1',tramite:'receta'},{},CAT,RR,M2)"); eq(R("RR.pedidos"),undefined,"turno con otro no");
eq(R("rcLimpio_({droga:'Rosustatin (rosuvastatina)',nombre_real:'Rosuvastatina'}).sugerido"),undefined,"con la droga escrita no pregunta");
eq(R("rcLimpio_({droga:'Basartan',nombre_real:'Valsartán'}).sugerido"),"Valsartán","mal escrito sigue preguntando");
R("rcFotoRepite_=function(){return false;};");
eq(R("rcPresDicha_(rcLimpio_({droga:'Sactan (telmisartan)',mg:'80',forma:'comp. x 28'})).presDicha"),1,"escrito con la presentación completa");
eq(R("rcFaltaFoto_({lista:[rcPresDicha_(rcLimpio_({droga:'Sactan (telmisartan)',mg:'80',forma:'comp. x 28'}))]}).length"),0,"presentación escrita: sin pedir foto");
eq(R("rcFaltaFoto_({lista:[{droga:'Sactan (telmisartan)',mg:'80 mg',forma:'comprimidos',x_caja:'28',nuevo:true}]}).length"),1,"completado después: pide la foto como siempre");
// 1.9.535 (A69, caso real del 18/12): "en cuanto tenga la orden pido el turno" (con el especialista) no encola un turno con la Dra.
const correM=(txt)=>{ R("var RR={tramite:'derivacion_especialista'}"); R("turnoSinCola_({wa_id:'1',tramite:'derivacion_especialista'},{},CAT,RR,"+JSON.stringify([{role:'assistant',content:'¿Ya tiene un turno con el especialista?'},{role:'user',content:txt}])+")"); return R("RR.pedidos"); };
eq(correM('No, en cuanto tenga la orden pido el turno'),undefined,"turno futuro con el especialista: no se encola");
eq(correM('cuando me llegue la derivación saco turno'),undefined,"cuando me llegue: no se encola");
eq(correM('después pido el turno'),undefined,"después pido: no se encola");
eq(correM('necesito un turno con la dra'),['derivacion_especialista','primera_vez'],"un turno con la Dra. sigue encolando");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
