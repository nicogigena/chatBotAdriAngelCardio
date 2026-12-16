// 1.9.504, caso real del 16/12 (datos inventados): "¿Cuál es su estado civil? Ya tengo anotado que es separada, así que ¿puedo confirmar su nivel de estudios?". La red de dato ya cargado no miraba estado civil, estudios ni sexo.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`var __cat=catalogo_ ? (function(){ try { return catalogo_(); } catch(e){ return {}; } })() : {};`);
const P=(txt,dt,tr)=>R(`pideDatoCargado_(${JSON.stringify(txt)}, {identificacion:{}, ${JSON.stringify(tr||'ficha_clinica')}:${JSON.stringify(dt)}}, {}, {tramite:${JSON.stringify(tr||'ficha_clinica')}})`);
const real='Ya tengo su solicitud anotada. Para completarla me faltan unos pocos datos de su ficha. ¿Cuál es su estado civil? Ya tengo anotado que es separada, así que ¿puedo confirmar su nivel de estudios?';
eq(P(real,{estado_civil:'Separada'}),'estado_civil','el caso real: pregunta el estado civil ya anotado');
eq(P(real,{estado_civil:'Separada'},'primera_vez'),'estado_civil','también en la ficha del turno de primera vez');
// lo que queda al sacar las oraciones que piden un dato cargado (el camino de la red cuando no se rehace)
const ora=R(`(function(){ var d={identificacion:{},ficha_clinica:{estado_civil:'Separada'}}; return ${JSON.stringify(real)}.split(/(?<=[.?!])\\s+/).filter(function(x){ return !pideDatoCargado_(x,d,{},{tramite:'ficha_clinica'}); }).join(' '); })()`);
eq(/estado civil|separada/i.test(ora),false,'al recortar no queda ni la pregunta ni el "ya tengo anotado que es separada": '+ora);
eq(P('¿Cuál es su nivel de estudios?',{estado_civil:'Separada'}),false,'camino feliz: los estudios, que faltan, se preguntan');
eq(P('¿Cuál es su estado civil?',{}),false,'camino feliz: el estado civil sin anotar se pregunta');
eq(P('¿Hasta qué grado estudió?',{escolaridad:'Secundario'}),'escolaridad','estudios ya anotados');
eq(P('¿Cuál es su sexo?',{sexo:'Femenino'}),'sexo','sexo ya anotado');
eq(P('¿Su tía está casada, soltera, viuda o separada?',{estado_civil:'Viuda'}),'estado_civil','sin decir "estado civil"');
eq(P('Anoté que está separada. ¿Cuánto pesa y cuánto mide?',{estado_civil:'Separada'}),false,'nombrar lo anotado sin preguntarlo no cuenta');
eq(P('¿Cuál es su estado civil?',{estado_civil:'Separada'},'control'),false,'fuera de la ficha no cambia');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
