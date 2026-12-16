const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
// 1.9.514 (A44, caso real del 16/12, datos inventados): "1 Urólogo, 2 la médica clínica, 3 cardiólogo" con una lista de 10 remedios. La IA le puso
// casi todos al cardiólogo y ninguno a la médica clínica. Ahora a cada número va el médico que lo sigue, y a los que no nombró no se les pone ninguno.
const nombres=['Tamsulosina','Metformina','Atorvastatina','Enalapril','Clopidogrel','Furosemida','Espironolactona','Dapagliflozina','Omeprazol','Bisoprolol'];
const mk=()=>JSON.stringify({cola:nombres.map(n=>({droga:n,mg:'10 mg',forma:'comprimidos',por_dia:'1'}))});
const correr=(texto,iaInd)=>R(`(function(){ var st=${mk()}; var r={items:st.cola.map(function(it,i){ return {droga:it.droga,indico:(${JSON.stringify(iaInd)})[i]||''}; })}; rcAplicarCorto_(st,r,${JSON.stringify(texto)}); return {ind:st.cola.map(function(it){return it.indico||'';}), log:st._indNum||''}; })()`);
// 1) el caso real: la IA le pone cardiólogo a todos menos al 1
const ia1=['Urólogo','cardiólogo','cardiólogo','cardiólogo','cardiólogo','cardiólogo','cardiólogo','cardiólogo','cardiólogo','cardiólogo'];
const r1=correr('1 Urólogo, 2 la médica clínica, 3 cardiólogo',ia1);
eq(r1.ind[0],'Urólogo','el 1, urólogo');
eq(r1.ind[1],'la médica clínica','el 2, la médica clínica (no el cardiólogo)');
eq(r1.ind[2],'cardiólogo','el 3, cardiólogo');
eq(r1.ind.slice(3).every(x=>x===''),true,'del 4 al 10 no lo dijo: quedan sin médico para volver a preguntar: '+JSON.stringify(r1.ind.slice(3)));
eq(r1.log!=='',true,'queda el detalle para el registro');
// 2) "los demás" sí vale para el resto
const r2=correr('1 Urólogo, 2 la médica clínica, los demás el cardiólogo',ia1.map((x,i)=>i===1?'la médica clínica':x));
eq(r2.ind[9],'cardiólogo','con "los demás", queda lo de la IA');
// 3) el formato del ejemplo del bot: "el 1 y el 2, uno por día, de la Dra.; el 3, dos por día, del cardiólogo"
const r3=R(`rcIndicoNumerado_('el 1 y el 2, uno por día, de la Dra.; el 3, dos por día, del cardiólogo', 3)`);
eq(r3,{1:'la Dra',2:'la Dra',3:'cardiólogo'},'el ejemplo del bot se lee por número: '+JSON.stringify(r3));
// 4) números de dosis no cuentan
eq(R(`rcIndicoNumerado_('2 por día, 50 mg, de la Dra.', 10)`),null,'"2 por día" y "50 mg" no son números de la lista');
// 5) camino feliz: sin números, lo que anotó la IA queda
const r5=correr('Todos me los indicó la Dra. Angel',nombres.map(()=>'Dra. Angel'));
eq(r5.ind.every(x=>x==='Dra. Angel'),true,'sin números: queda lo de la IA');
eq(/\u2014/.test(R('rcIndicoNumerado_.toString()')),false,'sin la raya larga');
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
