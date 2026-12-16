// 1.9.490 (A40), casos inventados: "Lo siento, con gusto lo anoto" ante una operación y "Disculpe la demora" cuando el paciente había escrito recién.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const f=(t,s)=>R('sinDisculpaVacia_('+JSON.stringify(t)+','+JSON.stringify(s)+')');
eq(f("Lo siento, con gusto lo anoto. ¿La operaron de algo más?",30),"Con gusto lo anoto. ¿La operaron de algo más?","lo siento con gusto");
eq(f("Disculpe la demora. ¿Cuánto pesa?",40),"¿Cuánto pesa?","demora sin demora");
eq(f("Gracias. Disculpe la demora en responderle, ¿cuánto pesa?",40),"Gracias. ¿cuánto pesa?".replace("¿c","¿c"),"demora a mitad");
eq(f("Disculpe la demora. ¿Cuánto pesa?",1200),"Disculpe la demora. ¿Cuánto pesa?","demora real queda");
eq(f("Lamento mucho lo de su hermana. ¿Vive sola?",30),"Lamento mucho lo de su hermana. ¿Vive sola?","pésame queda");
eq(f("¿Cuánto pesa?",30),"¿Cuánto pesa?","nada que sacar");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
