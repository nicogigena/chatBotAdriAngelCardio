// 1.9.511 (Nico, 16/12, datos inventados): reclama una derivación pedida esa mañana, "estoy toda brotada", "me da vergüenza molestar". El equipo le dijo la demora, que no era molestia, y se la pasó a la Dra. La IA recibe esa instrucción, con cuántas horas hace que se pidió.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`try { catalogo_; } catch(e){}`);
const ctxTxt=(hs)=>R(`(function(){ var cat={derivacion_especialista:{destino:'Natalia',campos:[]}}; var c={wa_id:'1',tramite:'',datos:JSON.stringify({identificacion:{nombre_apellido:'Prueba Uno'},_pedidos:[{t:'derivacion_especialista',ts:Date.now()-${hs}*3600000,a:'Natalia',r:'especialidad: Dermatología'}]})};
  try { return contexto_(c, cat); } catch(e) { return 'ERROR '+e; } })()`);
const t=ctxTxt(6);
eq(/^ERROR/.test(t),false,'contexto_ arma el texto: '+t.slice(0,120));
eq(/derivacion_especialista el [^,]*, hace 6 horas/.test(t),true,'dice hace cuántas horas se pidió');
eq(/menos de 48 horas: en un solo mensaje cálido, decile que no es ninguna molestia/.test(t),true,'menos de 48 h: demora y que no es molestia, sin derivar');
eq(/sufriendo, que empeoró o que lo necesita con urgencia.*derivar_a=Adriana/.test(t),true,'si sufre o insiste: a la Dra.');
eq(/no le repitas lo de la guardia/.test(t),true,'no repetir la guardia');
eq(/\u2014/.test(t),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
