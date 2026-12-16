const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
// 1.9.514 (A49, casos reales del 16/12, datos inventados): "Disculpe, Marta. No tengo el horario de Natalia para darle." y "Disculpe, no le entendí
// bien" cuando el mensaje era claro. La disculpa al empezar se saca si no hubo queja de un error del bot; "no le entendí", si anotó lo que dijo o no
// le pide que lo repita.
const F=(t,u,a)=>R(`sinDisculpaSinMotivo_(${JSON.stringify(t)},${JSON.stringify(u)},${a?'true':'false'})`);
eq(F('Disculpe, Marta. No tengo el horario de Natalia para darle.','¿A qué hora viene Natalia?',false),'No tengo el horario de Natalia para darle.','caso real 1: sin el "Disculpe, Marta."');
eq(F('Disculpe, no le entendí bien. ¿El turno es para usted o para su mamá?','Necesito un turno para mi mamá, por favor',true),'¿El turno es para usted o para su mamá?','caso real 2: anotó lo que dijo, entendió');
eq(F('Disculpe, no le entendí bien. ¿Me lo puede escribir de nuevo?','asdf qwe',false),'Disculpe, no le entendí bien. ¿Me lo puede escribir de nuevo?','si de verdad no entendió y pide repetir, queda');
eq(F('Disculpe, tiene razón. ¿Cuál es su peso?','Ya le dije el peso',false),'Disculpe, tiene razón. ¿Cuál es su peso?','con queja del paciente, la disculpa queda');
eq(F('Disculpe la molestia. ¿Cuál es su peso?','ya le dije que pesa 60',false),'Disculpe la molestia. ¿Cuál es su peso?','con queja, nada se toca');
eq(F('Gracias. ¿Cuál es su peso?','60 kilos',true),'Gracias. ¿Cuál es su peso?','camino feliz: sin disculpas, igual');
eq(F('Perdón, Ana María, ¿me repite el número?','150000',false),'¿Me repite el número?','"Perdón" con nombre compuesto');
eq(/sinDisculpaSinMotivo_\(respuesta/.test(R('pasoIA_.toString()')),true,'pasoIA_ la usa');
eq(/\u2014/.test(R('sinDisculpaSinMotivo_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
