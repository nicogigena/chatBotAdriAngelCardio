// 1.9.493 (A31), caso inventado: "me quedo sin medicación" con una foto, chat en manos del equipo: el bot no contestó y nadie se enteró hasta 3 h después.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("var MAILS=[], ENV=[], CA={}; notify_=function(ctx,a,d,x){ MAILS.push([a,d,x]); }; botText_=function(ctx,t){ ENV.push(t); return true; }; txt_=function(k){return TXT[k]||k;}; CacheService={getScriptCache:function(){return {get:function(k){return CA[k]||null;},put:function(k,v){CA[k]=v;},remove:function(){}};}};");
const corre=(estado,tram,texto)=>{ R("MAILS=[];ENV=[]"); return R("sinMedicacion_({c:{wa_id:'5490000000002',estado:'"+estado+"',tramite:'"+tram+"',consentimiento:'si',datos:'{}'}},{texto:"+JSON.stringify(texto)+"})"); };
eq(corre('humano','','Doctora me quedo sin medicación, le mando la foto'),true,"humano avisa");
eq(R("MAILS.length"),1,"un mail"); eq(R("MAILS[0][1]"),"Natalia","a Natalia"); eq(R("/me quedo sin medicación/.test(MAILS[0][2])"),true,"con la frase");
eq(R("ENV.length"),1,"una frase al paciente");
eq(corre('humano','','me quedo sin medicación'),false,"una vez cada 6 h"); R("CA={}");
eq(corre('bot','','se me están terminando las pastillas de la presión'),true,"bot sin pedido avisa"); eq(R("ENV.length"),0,"con el bot no manda texto aparte");
R("CA={}"); eq(corre('bot','receta','me quedo sin pastillas'),false,"receta en curso no avisa");
R("CA={}"); eq(corre('humano','','me quedo sin palabras, gracias'),false,"otra cosa no");
eq(R("SIN_MED_RE.test('estoy sin insulina')"),true,"sin insulina");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
