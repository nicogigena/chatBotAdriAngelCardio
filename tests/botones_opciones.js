// 1.9.490 (A37), caso inventado: "¿Cuál es su sexo? [Femenino Masculino Otro]" salía con las opciones en el texto y además en los botones.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const B='[{title:"Femenino"},{title:"Masculino"},{title:"Otro"}]';
const f=t=>R('sinOpcionesBotones_('+JSON.stringify(t)+','+B+')');
eq(f("¿Cuál es su sexo? [Femenino Masculino Otro]"),"¿Cuál es su sexo?","corchetes");
eq(f("¿Cuál es su sexo? (Femenino, masculino u otro)"),"¿Cuál es su sexo?","paréntesis");
eq(f("¿Cuál es su sexo?\n- Femenino\n- Masculino\n- Otro"),"¿Cuál es su sexo?","lista");
eq(f("¿Cuál es su sexo?"),"¿Cuál es su sexo?","sin opciones queda igual");
eq(f("Anoté su ficha (Femenino, 70 kilos)"),"Anoté su ficha (Femenino, 70 kilos)","paréntesis con otra cosa queda");
eq(R('sinOpcionesBotones_("¿Quién se lo indicó? [La Dra. Angel | Otro médico]",[{title:"La Dra. Angel"},{title:"Otro médico"}])'),"¿Quién se lo indicó?","otros botones");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
