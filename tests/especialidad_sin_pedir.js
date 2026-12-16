// 1.9.498 (A32), caso inventado: el bot dijo que la Dra. atiende por PAMI como médica de cabecera y que la cardiología es particular sin que la paciente lo preguntara.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("txt_=function(k){return TXT[k]||k;};");
const corre=(u,resp)=>{ R("var RR={respuesta:"+JSON.stringify(resp)+"}"); R("especialidadSinPedir_({wa_id:'5490000000006',tramite:'derivacion_especialista'},RR,"+JSON.stringify([{role:'user',content:u}])+")"); return R("RR.respuesta"); };
const dicho='Le aclaro que la Dra. Angel atiende por PAMI como médica de cabecera, no como cardióloga, y la consulta de cardiología es particular. ¿Para qué necesita la derivación a dermatología?';
eq(corre('[compartió un contacto] Clínica Ejemplo - Cardiología',dicho),"¿Para qué necesita la derivación a dermatología?","sin preguntar se saca");
eq(corre('Quiero un turno con la cardióloga',dicho),dicho,"si pregunta por la cardióloga queda");
eq(corre('quiero una consulta particular',dicho),dicho,"si habla de particular queda");
eq(corre('necesito la derivación a dermatología','¿Para qué la necesita?'),"¿Para qué la necesita?","sin el tema no toca nada");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
