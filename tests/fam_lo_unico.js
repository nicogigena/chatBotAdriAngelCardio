// 1.9.505, caso real del 16/12 (datos inventados): contestó los antecedentes familiares con "Lo único que sé es que..." y el bot volvió a preguntar diabetes, cáncer y demencia.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const Q='¿En la familia directa (padres, hermanos o hijos) hubo alguna de estas enfermedades? Enfermedades del corazón, diabetes, cáncer o demencia.';
const run=(u,dt,q)=>R(`(function(){ var cat={ficha_clinica:{campos:[{campo:'fam_cardiovascular'},{campo:'fam_diabetes'},{campo:'fam_cancer'},{campo:'fam_demencia'}]}};
  var d={ficha_clinica:${JSON.stringify(dt)}}, c={wa_id:'1',tramite:'ficha_clinica'}; LOG.length=0;
  famLoUnico_(c,d,cat,[{role:'assistant',content:${JSON.stringify(q||Q)}},{role:'user',content:${JSON.stringify(u)}}]);
  return [d.ficha_clinica, LOG.map(function(x){return x[0];})]; })()`);
const real='🎤 Lo único que sé es que mi abuela materna tuvo diabetes. Mi mamá y mi papá fallecieron del corazón de un infarto. En la familia tuve un hermano que tuvo un ACV, y yo que tengo diabetes.';
let r=run(real,{fam_cardiovascular:'Si'});
eq(r[0],{fam_cardiovascular:'Si',fam_diabetes:'No recuerdo',fam_cancer:'No recuerdo',fam_demencia:'No recuerdo'},'el caso real: lo que no nombró queda "No recuerdo"');
eq(r[1],['fam_lo_unico'],'registro fam_lo_unico');
r=run('Mi papá tuvo un infarto',{fam_cardiovascular:'Si'});
eq(r[0],{fam_cardiovascular:'Si'},'camino feliz: sin "lo único", la segunda pregunta sigue');
r=run(real,{});
eq(r[0],{},'si la IA no anotó ninguno, no se completa nada');
r=run('Mi mamá tuvo cáncer, eso es todo',{fam_cancer:'Si'},'¿Cuánto pesa y cuánto mide?');
eq(r[0],{fam_cancer:'Si'},'si el bot no preguntaba por la familia, no cuenta');
r=run('Mi mamá tuvo cáncer, nada más',{fam_cancer:'Si'});
eq(r[0].fam_demencia,'No recuerdo','"nada más" también cierra');
R(`var __d={identificacion:{},ficha_clinica:{fam_cardiovascular:'Si',fam_diabetes:'No recuerdo',fam_cancer:'No recuerdo',fam_demencia:'No recuerdo'}};`);
eq(R(`pideDatoCargado_('Gracias. ¿Y en la familia directa hubo diabetes, cáncer o demencia?', __d, {}, {tramite:'ficha_clinica'})`),'antecedentes familiares','la red frena la repregunta si la IA igual la hace');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
