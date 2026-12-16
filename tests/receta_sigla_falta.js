// 1.9.496 (A36), caso inventado: "D.b.I. 2 por dia" no se reconocía como la línea del DBI (marca de 3 letras con puntos) y el resumen salió sin la cantidad, sin avisar.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const cola=[{droga:'DBI (metformina)'},{droga:'Losartán'}];
R("var COLA="+JSON.stringify(cola));
eq(R("rcTramoDe_('Losartán 1 por día\\nD.b.I. 2 por dia', COLA[0], COLA)").trim(),"DbI 2 por dia","la línea del DBI");
eq(R("rcTramoDe_('Losartán 1 por día\\nD.b.I. 2 por dia', COLA[1], COLA)").trim(),"Losartán 1 por día","la del losartán no se lleva la del DBI");
eq(R("rcTramoDe_('Ezetimibe 10mg\\nmedico anterior', {droga:'Ezetimibe'}, [{droga:'Ezetimibe'}])").trim(),"Ezetimibe 10mg\nmedico anterior","nombre largo igual que antes");
eq(R("rcFaltaTxt_({droga:'DBI',forma:'comprimidos'})")," (falta cuántas toma por día)","avisa lo que falta");
eq(R("rcFaltaTxt_({droga:'DBI',forma:'comprimidos',por_dia:'2'})"),"","con la dosis no avisa");
eq(R("rcFaltaTxt_({droga:'Losartán',forma:'comprimidos',cajas:'1'})"),"","con cajas no avisa");
eq(R("rcFaltaTxt_({droga:'Quidex',forma:'crema'})")," (falta cuántas usa por mes)","crema");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
