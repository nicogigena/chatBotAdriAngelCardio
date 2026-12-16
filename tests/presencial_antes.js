// 1.9.491 (A39), caso inventado: con los presenciales en pausa, "Antes no hay?" se contestaba con "Perfecto. Escríbanos la última semana de diciembre..." como si hubiera confirmado.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const f=t=>R('presencialPreguntaAntes_('+JSON.stringify(t)+')');
eq(f("Antes no hay?"),true,"antes no hay");
eq(f("¿Y para enero?"),true,"pregunta con signo");
eq(f("no hay nada antes"),true,"sin signo");
eq(f("Presencial"),false,"elige presencial");
eq(f("Bueno, espero a fin de mes"),false,"acepta esperar");
R("textosHoja_=function(){return {};}; sheet_=function(){return null;};"); const t=R("TXT.turnos_pausa_antes||''"); eq(/^Perfecto/.test(t),false,"no arranca con Perfecto"); eq(/virtual/.test(t)&&/2027/.test(t),true,"dice virtual y 2027");
const src=require("fs").readFileSync(require("path").join(__dirname,"..","Code.gs"),"utf8");
eq(/presencialPreguntaAntes_\(uP\) && d\._antesQ/.test(src),true,"el cierre mira la pregunta");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
