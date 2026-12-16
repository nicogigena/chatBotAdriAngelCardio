// 1.9.507, caso real del 16/12: dos fotos de la misma caja leídas un poco distinto salían como dos líneas ("Racorval A 160/5 (valsartán + amlodipina)" y "Racorval A (valsartán + amlodipina)") en el aviso de las fotos.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const T=(fotos)=>R(`(function(){ var st={}; ${JSON.stringify(fotos)}.forEach(function(r){ rcNuevaLinea_(st, r); }); return rcFotosTxt_(st); })()`);
const a={tipo:'caja',items:[{droga:'Racorval A 160/5 (valsartán + amlodipina)',mg:'160/5 mg',forma:'comprimidos',x_caja:'7'}]};
const b={tipo:'caja',items:[{droga:'Racorval A (valsartán + amlodipina)',mg:'160/5 mg',forma:'comprimidos',x_caja:'7'}]};
let t=T([a,b]);
eq(t.split('\n').length,1,'el caso real: una sola línea: '+t);
eq(/me llegó 2 veces/.test(t),true,'dice que llegó 2 veces');
eq(/Racorval A 160\/5/.test(t),true,'queda la línea más completa');
t=T([a,{tipo:'caja',items:[{droga:'Racorval A (valsartán + amlodipina)',mg:'320/10 mg',forma:'comprimidos',x_caja:'7'}]}]);
eq(t.split('\n').length,2,'otra dosis: dos líneas');
t=T([a,{tipo:'caja',items:[{droga:'Racorval A (valsartán + amlodipina)',mg:'160/5 mg',forma:'comprimidos',x_caja:'28'}]}]);
eq(t.split('\n').length,2,'otra caja (x28): dos líneas');
t=T([a,{tipo:'caja',items:[{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30'}]}]);
eq(t.split('\n').length,2,'camino feliz: dos remedios distintos, dos líneas');
t=T([a,a]);
eq([t.split('\n').length,/me llegó 2 veces/.test(t)],[1,true],'la misma foto dos veces: como antes');
eq(/\u2014/.test(R('rcNuevaLinea_.toString()+rcFotosTxt_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
