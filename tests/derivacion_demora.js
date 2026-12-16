// 1.9.503 (Nico, 16/12): las derivaciones tardan hasta 48 horas. El cierre fijo lo dice, Conocimiento lo tiene y la regla ya no prohíbe decir la demora.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const cfg=f=>fs.readFileSync(path.join(__dirname,'..','config',f),'utf8');
eq(/48 horas/.test(R('TXT.cierre_derivacion')),true,'el cierre de la derivación dice la demora');
eq(/cuando est[eé] lista/.test(R('TXT.cierre_derivacion')),true,'y que le escribimos cuando esté lista');
eq(/Demora de recetas y órdenes,.*estudios.*48 horas/.test(cfg('conocimiento.csv')),true,'Conocimiento tiene la demora de todo');
eq(/48 horas/.test(R('TXT.cierre_natalia')),true,'el cierre de estudios, insumos y otras órdenes dice la demora');
eq(/ni prometer plazos/.test(cfg('reglas.csv')),false,'la regla ya no prohíbe decir la demora');
eq(/demora que figura en CONOCIMIENTO/.test(cfg('reglas.csv')),true,'la regla dice que use la de Conocimiento');
eq(/no hace falta mandar nada|No prometer plazos/.test(cfg('reglas.csv')),false,'RECETAS POR CHAT ya no dice que no hace falta mandar nada ni prohíbe la demora');
eq(/\u2014/.test(R('TXT.cierre_derivacion')),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
