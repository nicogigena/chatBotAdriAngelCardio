// 1.9.485, caso real anonimizado (15/12): la especialidad quedó "pendiente" ("¿Para qué necesita la derivación a pendiente?") y el motivo, ya contado, se preguntó dos veces más.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const cat={derivacion_especialista:{campos:[{campo:'especialidad'},{campo:'motivo'}]},otra_orden:{campos:[{campo:'que_necesita'},{campo:'para_que'}]}};
// (1) "pendiente" no se guarda; "no sabe" sí
eq(R(`(function(){ var d={derivacion_especialista:{especialidad:'Dermatología'}}; mergeDatos_(${JSON.stringify(cat)},d,'derivacion_especialista',{especialidad:'pendiente',motivo:'a definir'}); return d.derivacion_especialista; })()`),{especialidad:'Dermatología'},'relleno no pisa ni se guarda');
eq(R(`VALOR_RELLENO_RE.test('no sabe')`),false,'"no sabe" vale');
// (2) el motivo contado se anota
const M=(u,preg,t,prev)=>R(`(function(){ LOG=[]; var c={wa_id:'549',tramite:${JSON.stringify(t||'derivacion_especialista')}}, d={}; d[c.tramite]=${JSON.stringify(prev||{especialidad:'Dermatología'})};
  motivoDeTexto_(c,d,${JSON.stringify(cat)},[{role:'assistant',content:${JSON.stringify(preg||'¿Para qué necesita ver al dermatólogo su mamá? Si le resulta más cómodo, puede contármelo en un audio.')}},{role:'user',content:${JSON.stringify(u)}}]);
  var k=c.tramite==='otra_orden'?'para_que':'motivo'; return [d[c.tramite][k]||'', !!(c._anotoCodigo&&c._anotoCodigo[k])]; })()`);
const real='Fue al podólogo y le dijeron que tiene hongos y también quiere ir a aquagym y la rebotaron';
eq(M(real),[real,true],'caso real');
eq(M('dermatologia'),['',false],'una palabra: no');
eq(M('¿Hace falta que vaya con la orden del podólogo?'),['',false],'una pregunta: no');
eq(M(real,'¿Quién le indicó la derivación?'),['',false],'otra pregunta del bot: no');
eq(M(real,null,null,{especialidad:'Dermatología',motivo:'hongos'})[0],'hongos','ya anotado: no se pisa');
eq(M('me operaron de la cadera y no puedo caminar bien','¿Para qué lo necesita?','otra_orden',{que_necesita:'andador'})[0],'me operaron de la cadera y no puedo caminar bien','otra orden: para qué');
console.log('motivo_codigo: '+ok+' ok, '+fail+' falla(s)');
