// 1.9.494 (A34), casos inventados: "¿Me cuenta un poco más de lo que necesita?" con el motivo ya contado (hongos del podólogo, ecografía pedida por el médico de cabecera).
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const cat=R("({derivacion_especialista:{campos:[{campo:'especialidad'},{campo:'motivo'},{campo:'indicado_por'},{campo:'fecha_limite'}]},estudios:{campos:[{campo:'tipo_estudio'},{campo:'indicado_por'},{campo:'fecha_limite'}]}})");
R("var CAT="+JSON.stringify(cat));
// el motivo contado después de "¿Me cuenta un poco más...?" lo anota el código
R("var D={derivacion_especialista:{especialidad:'Dermatología'}}; var C={wa_id:'5490000000003',tramite:'derivacion_especialista'};");
R("motivoDeTexto_(C,D,CAT,[{role:'assistant',content:'Gracias. ¿Me cuenta un poco más de lo que necesita?'},{role:'user',content:'es por hongos que me vio el podólogo'}])");
eq(R("D.derivacion_especialista.motivo"),"es por hongos que me vio el podólogo","motivo anotado");
// con el motivo cargado, la pregunta de reemplazo es la de lo que falta
eq(R("siguePregunta_(C,D,[{tramite:'derivacion_especialista',f:{campo:'fecha_limite'}}])"),"¿Ya tiene un turno o una fecha para la que lo necesita?","pregunta lo que falta");
eq(R("siguePregunta_(C,D,[{tramite:'ficha_clinica',f:{campo:'peso'}}])"),"¿Seguimos?","con la ficha pendiente, sin repreguntar");
eq(R("siguePregunta_(C,{derivacion_especialista:{}},[])"),"¿Me cuenta un poco más de lo que necesita?","sin motivo, la de siempre");
// "la ecografía la pidió el médico de cabecera" ya lo anota indicadoPorDeTexto_
R("var D2={estudios:{tipo_estudio:'Ecografía'}}; var C2={wa_id:'5490000000004',tramite:'estudios'};");
R("indicadoPorDeTexto_(C2,D2,CAT,[{role:'assistant',content:'¿Me cuenta un poco más de lo que necesita?'},{role:'user',content:'mi turno es el 18 y la ecografía la pidió el médico de cabecera'}])");
eq(R("D2.estudios.indicado_por"),"Otro médico (médico de cabecera)","quién lo pidió");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
