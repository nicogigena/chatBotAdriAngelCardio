// 1.9.500, caso inventado (16/12): la hija escribió los 12 números de la mamá sin parentesco y quedó 00, porque la IA lo anotó con /00 y eso contaba como escrito.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("var PAD={}; padron_=function(){return PAD;};");
const M=(t)=>JSON.stringify([{role:'assistant',content:'¿Me indica el número de afiliado?'},{role:'user',content:t}]);
const corre=(id,t)=>{ R("var ID="+JSON.stringify(id)); const x=R("parInventado_({wa_id:'5490000000008'},ID,"+M(t)+")"); return [x,R("ID")]; };
let [x,id]=corre({nro_afiliado:'100000000008/00',_parDicho:{a:'100000000008',p:'00'},par:'00'},'100000000008');
eq(x,true,"la IA agregó el 00"); eq(id.nro_afiliado,'100000000008',"queda solo el número"); eq(id._parDicho,undefined,"no cuenta como escrito"); eq(id.par,undefined,"sin el 00 inventado");
[x,id]=corre({nro_afiliado:'100000000008/01'},'100000000008/01'); eq(x,false,"lo escribió con 01: queda");
[x,id]=corre({nro_afiliado:'100000000008'},'100000000008'); eq(x,false,"sin parentesco anotado: nada");
R("PAD['100000000008']=[{par:'01',nombre:'EJEMPLO ANA'}]");
[x,id]=corre({nro_afiliado:'10000000000801',par:'01'},'100000000008'); eq(id.par,'01',"el par del padrón se conserva");
// con el número de 12 y el padrón con la mamá en 01, validarAfiliado_ toma el 01
R("var ID2={nro_afiliado:'100000000008',nombre_apellido:'Ejemplo Ana'}; validarAfiliado_(ID2);"); eq(R("ID2.par"),'01',"decide el padrón");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
