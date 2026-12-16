// 1.9.492 (A38), caso inventado: a mitad de la ficha (contestó "Ocasional") llegó al tope de turnos de IA y salió "Pablo le responde de lunes a viernes...". Después "¿Terminamos?" quedó sin respuesta.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("var MANDA=[], DER=[]; derivar_=function(ctx,m,t,a){ DER.push([m,t,a]); }; reglas_=function(){return 'r';}; conocimiento_=function(){return 'c';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;}; sinLimite_=function(){return false;}; testActivo_=function(){return false;}; txt_=function(k){return TXT[k]||k;}; prop_=function(k){return k==='ANTHROPIC_KEY'?'x':'';};");
R("fichaSinObservaciones_=function(c,cat){return cat;}; catalogo_=function(){ var o={}; o[ID_TRAMITE]={}; return o; };");
const corre=(tram,turnos)=>{ R("DER=[]"); try{ R("pasoIA_({c:{wa_id:'5490000000001',tramite:'"+tram+"',ia_turnos:"+turnos+",datos:'{}'}})"); }catch(e){ if(process.env.DBG) console.error(String(e)); } return R("DER.slice()"); };
let d=corre('ficha_clinica',70); eq(d.length,0,"ficha con 70 turnos sigue");
d=corre('ficha_clinica',100); eq(d.length,1,"ficha con 100 turnos corta"); eq(d[0]&&/quedó guardado/.test(d[0][1]),true,"dice que quedó guardado"); eq(d[0]&&d[0][2],"Soporte","va a Soporte");
d=corre('control',60); eq(d.length,1,"control con 60 corta"); eq(d[0]&&/quedó guardado/.test(d[0][1]),true,"con pedido, el texto nuevo");
d=corre('',60); eq(d[0]&&/quedó guardado/.test(d[0][1]),false,"sin pedido, el texto de siempre");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
