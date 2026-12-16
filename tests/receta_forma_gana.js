const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`txt_=function(k){return TXT[k]||k;}; botButtons_=function(){}; botText_=function(){}; rcGuardar_=function(){};`);
// 1.9.514 (A45, verificación del caso real del 16/12, datos inventados): "pantoprazol 40 mg por dia en capsula no inyectable" y "en comprimidos no
// ampollas". La forma que dice el paciente gana sobre la inferida y sobre lo que después proponga la IA del bloque o el catálogo.
const cola=()=>[{droga:'Pantoprazol',mg:'40 mg',forma:'inyectable',por_dia:'1',cajas:'30',cajas_auto:true},{droga:'Atorvastatina',mg:'80 mg',forma:'comprimidos',por_dia:'1'}];
const paso=(tx,iaForma)=>R(`(function(){ var st={cola:${JSON.stringify(cola())}}; LOG.length=0; var p=rcFormaBloque_({wa_id:'1'},st,${JSON.stringify(tx)});
  rcAplicarCorto_(st,{items:[{droga:'Pantoprazol',forma:'${iaForma}'}]},${JSON.stringify(tx)});
  medCompletar_=function(it){ if(/pantoprazol/i.test(it.droga) && !it.forma) it.forma='inyectable'; }; st.cola.forEach(function(it){ medCompletar_(it); });
  var f=rcFaltas_(st.cola[0]); return [p, st.cola[0].forma, JSON.stringify(f)]; })()`);
let a=paso('pantoprazol 40 mg por dia en capsula no inyectable','inyectable');
eq(a[1],'cápsulas','frase 1: queda en cápsulas aunque la IA del bloque diga inyectable');
eq(/ampoll/i.test(a[2]),false,'ya no se pregunta por ampollas: '+a[2]);
a=paso('pantoprazol en comprimidos no ampollas','ampollas');
eq(a[1],'comprimidos','frase 2: queda en comprimidos');
eq(/ampoll/i.test(a[0]+a[2]),false,'sin ampollas en lo que sigue');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
