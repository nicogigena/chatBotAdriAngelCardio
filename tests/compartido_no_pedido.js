// 1.9.495 (A33), casos inventados: el contacto compartido "Clínica Ejemplo - Cardiología" se tomó como un segundo pedido; un mensaje para otra persona y un texto reenviado de PAMI se contestaban como si fueran para el bot.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("txt_=function(k){return TXT[k]||k;}; pendientesList_=function(c){return [];};");
const corre=(tram,u,r)=>{ R("var RR="+JSON.stringify(r)); R("compartidoSinPedido_({wa_id:'5490000000005',tramite:'"+tram+"'},RR,"+JSON.stringify([{role:'assistant',content:'¿Para qué necesita la derivación a dermatología?'},{role:'user',content:u}])+")"); return R("RR"); };
let r=corre('derivacion_especialista','[compartió un contacto] Clínica Ejemplo - Cardiología 5491100000000',{tramite:'derivacion_especialista',pedidos:['derivacion_especialista','derivacion_cardio'],respuesta:'Anoto también cardiología. ¿Para qué necesita cada derivación?'});
eq(r.pedidos,['derivacion_especialista'],"no encola un pedido por el contacto"); eq(r.respuesta,"Gracias, lo recibí.","saca las frases del contacto");
r=corre('','[compartió un contacto] Clínica Ejemplo - Cardiología',{tramite:'derivacion_especialista',respuesta:'Bien, Natalia le va a gestionar la derivación a cardiología. ¿Para qué la necesita?'});
eq(r.tramite,'',"sin pedido no abre trámite"); eq(r.respuesta,"Gracias, lo recibí. ¿En qué le puedo ayudar?","pregunta en qué ayudar");
r=corre('','[compartió un contacto] Clínica Ejemplo - Cardiología\nnecesito la derivación a cardiología para esa clínica',{tramite:'derivacion_especialista',respuesta:'Bien.'});
eq(r.tramite,'derivacion_especialista',"si además lo pide, se abre");
eq(R("parseMsg_({type:'location',location:{name:'Hospital Ejemplo',latitude:1,longitude:2}}).texto.indexOf('[compartió una ubicación]')"),0,"ubicación marcada");
eq(R("parseMsg_({type:'text',text:{body:'Estimado afiliado'},context:{forwarded:true}}).texto"),"[reenviado] Estimado afiliado","reenviado marcado");
eq(R("MSG_AJENO_RE.test('No mi amor, eso lo dejo para mañana')"),true,"para otra persona");
eq(R("MSG_AJENO_RE.test('Gracias mi amor')"),false,"gracias mi amor no");
eq(R("MSG_AJENO_RE.test('No, no tomo nada más')"),false,"una respuesta no");
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
