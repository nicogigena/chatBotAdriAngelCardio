// 1.9.482 (A29), caso real anonimizado (14/12): contestó "Divorciado" al estado civil, la IA no lo anotó y se lo volvió a preguntar.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const cat={primera_vez:{campos:[{campo:'estado_civil',tramo:'1 Datos personales'},{campo:'escolaridad',tramo:'1 Datos personales'}]}};
const E=(preg,resp,prev)=>R(`(function(){ LOG=[]; var c={wa_id:'549',tramite:'primera_vez'}, d={primera_vez:${JSON.stringify(prev||{})}};
  estadoCivilDeTexto_(c,d,${JSON.stringify(cat)},[{role:'assistant',content:${JSON.stringify(preg)}},{role:'user',content:${JSON.stringify(resp)}}]);
  return [d.primera_vez.estado_civil||'', !!(c._anotoCodigo&&c._anotoCodigo.estado_civil)]; })()`);
eq(E('Gracias. ¿Cuál es el estado civil de su tía? Puede decirme si está casada, soltera, viuda o separada.','Divorciado'),['Divorciado',true],'divorciado');
eq(E('¿Su tía está casada, soltera, viuda o separada?','Está separado'),['Separado',true],'separado sin decir estado civil');
eq(E('¿Cuál es su estado civil?','vivimos en pareja hace años'),['En pareja',true],'en pareja');
eq(E('¿Cuál es su estado civil?','no estoy casada, soy viuda'),['',false],'negación: lo lee la IA');
eq(E('¿Cuál es su estado civil?','casada pero separada de hecho'),['',false],'dos estados: lo lee la IA');
eq(E('¿Cuál es el nivel de estudios?','Secundario'),['',false],'otra pregunta');
eq(E('¿Cuál es su estado civil?','Viuda',{estado_civil:'Casada'}),['Casada',false],'ya anotado: no se pisa');
console.log('estado_civil_codigo: '+ok+' ok, '+fail+' falla(s)');
