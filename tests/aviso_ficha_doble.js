const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
// 1.9.514 (A46, caso real del 16/12, datos inventados): en un solo mensaje salieron el aviso fijo de la ficha ("Antes de empezar: … Ya tenemos parte…")
// y la frase de la IA "Como ya la completó antes, le pido solo unos pocos datos que faltan…". Con el aviso fijo, las frases de la IA sobre la ficha
// que no preguntan nada se sacan, y el aviso de "encontré su ficha" no se suma.
const F=t=>R(`sinFichaIA_(${JSON.stringify(t)})`);
const real='Perfecto, gracias por avisar. Como ya la completó antes, le pido solo unos pocos datos que faltan para poder armar las recetas de su papá. ¿En la familia directa del paciente (padres, hermanos o hijos) hubo alguna de estas enfermedades? Enfermedades del corazón, diabetes, cáncer o demencia. Puede contestarme escribiendo o con un audio.';
const f=F(real);
eq(/complet[oó] antes|pocos datos/i.test(f),false,'se saca "Como ya la completó antes…": '+f.slice(0,120));
eq(/¿En la familia directa/.test(f),true,'la pregunta queda');
eq(/Enfermedades del coraz[oó]n/.test(f),true,'las opciones de la pregunta quedan');
eq(F('Mientras tanto, las recetas las armamos cuando la ficha esté completa. || ¿Cuánto pesa y cuánto mide?'),'¿Cuánto pesa y cuánto mide?','otra frase sobre la ficha sin pregunta: se saca');
eq(F('¿Seguimos con la ficha?'),'¿Seguimos con la ficha?','una pregunta sobre la ficha queda');
eq(F('Gracias. ¿Cuál es su peso?'),'Gracias. ¿Cuál es su peso?','camino feliz: sin la ficha, igual');
eq(F('Ya tengo los datos de su ficha.'),'Ya tengo los datos de su ficha.','sin ninguna pregunta: no se deja vacío');
const src=R('pasoIA_.toString()');
eq(/sinFichaIA_\(respuesta\)/.test(src),true,'pasoIA_ la usa cuando va el aviso fijo');
eq(/fichaSinc\.aviso && !avisoFicha/.test(src),true,'"encontré su ficha" no va con el aviso fijo');
eq(/\u2014/.test(R('sinFichaIA_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
