// 1.9.462, caso real (anonimizado): en una ficha, "¿Cuánto pesa y cuánto mide?" se preguntó 4 veces con la misma respuesta ("57 kilos y 1,70
// metros") y alergias, medicación y antecedentes familiares 2 veces. (1) Si la IA no anota el peso y la altura que contestó, los anota el código.
// (2) La red de "dato ya cargado" también mira esos datos de la ficha.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const R=s=>vm.runInContext(s,ctx); R("__errs=[]; logError_=function(w,o){__errs.push(o)}");
const cat={ficha_clinica:{campos:[{campo:'peso'},{campo:'altura'},{campo:'alergias'},{campo:'medicacion'}]}};
const PREG='¿Cuánto pesa y cuánto mide, aunque sea aproximado? Por ejemplo: 70 kilos y 1,60 metros.';
const PA=(t,dt,preg)=>{ ctx.__c={tramite:'ficha_clinica'}; ctx.__d={ficha_clinica:dt||{}}; R(`pesoAlturaDeTexto_(__c,__d,${JSON.stringify(cat)},[{role:'assistant',content:${JSON.stringify(preg||PREG)}},{role:'user',content:${JSON.stringify(t)}}])`); return ctx.__d.ficha_clinica; };
eq(PA('57 kilos y 1,70 metros'),{peso:'57 kg',altura:'1,70 m'},'el caso real');
eq(PA('1,55 m y 62 kg'),{peso:'62 kg',altura:'1,55 m'},'al revés');
eq(PA('pesa 80 kg, mide 175 cm'),{peso:'80 kg',altura:'1,75 m'},'en centímetros');
eq(PA('No sé'),{},'no sabe: nada');
eq(PA('57 kilos y 1,70 metros',{},'¿Cuál es su estado civil?'),{},'otra pregunta: nada');
eq(PA('60 kilos y 1,60',{peso:'58 kg'}),{peso:'58 kg',altura:'1,60 m'},'lo ya anotado no se pisa');
eq(R('__errs').indexOf('peso_codigo')>=0,true,'registro peso_codigo');
// la red de dato cargado mira la ficha
const PD=(t,dt)=>R(`pideDatoCargado_(${JSON.stringify(t)},{identificacion:{},ficha_clinica:${JSON.stringify(dt)}},{},{tramite:'ficha_clinica'})`);
eq(PD(PREG,{peso:'57 kg',altura:'1,70 m'}),'peso','peso y altura ya cargados');
eq(PD(PREG,{peso:'57 kg'}),false,'falta la altura: se puede preguntar');
eq(PD('¿Tiene alergia a algún medicamento o alimento?',{alergias:'No'}),'alergias','alergias ya cargadas');
eq(PD('¿Toma algún medicamento todos los días?',{medicacion:'Enalapril'}),'medicacion','medicación ya cargada');
eq(PD('¿Toma algún otro medicamento?',{medicacion:'Enalapril'}),false,'"¿algún otro?" sí se puede');
eq(PD('¿En su familia directa (padres, hermanos o hijos) hubo alguna de estas enfermedades?',{fam_cardiovascular:'No',fam_diabetes:'No',fam_cancer:'No',fam_demencia:'No'}),'antecedentes familiares','antecedentes familiares ya cargados');
console.log('peso_codigo: '+ok+' ok, '+fail+' falla(s)');
