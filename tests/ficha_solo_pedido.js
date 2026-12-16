// 1.9.497 (A35), casos inventados: "Solo la derivación gracias" y "me gustaría solo solicitar las órdenes y completar la ficha luego" a mitad de la ficha no se reconocían a la primera.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const f=t=>R('fichaPostergaPide_('+JSON.stringify(t)+')');
eq(f("Solo la derivación gracias"),true,"solo la derivación");
eq(f("me gustaría solo solicitar las órdenes y completar la ficha luego"),true,"la ficha luego");
eq(f("Solamente las órdenes"),true,"solamente las órdenes");
eq(f("completo la ficha en otro momento y envíenme las órdenes"),true,"el caso de la 1.9.488 sigue");
eq(f("Solo la derivación, ¿cuándo me la mandan?"),false,"una pregunta no");
eq(f("Ocasional"),false,"una respuesta de la ficha no");
eq(f("luego le mando la foto de la credencial"),false,"luego sin ficha ni pedido no");
eq(f("Después de la ficha quiero otra receta"),false,"después de la ficha no");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
