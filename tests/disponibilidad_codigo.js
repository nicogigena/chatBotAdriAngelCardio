// 1.9.484, caso real anonimizado (15/12): "No tengo problemas con la disponibilidad horaria" y el bot insistió con "¿Me indica algunos días de la semana y si prefiere mañana o tarde?".
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const cat={control:{campos:[{campo:'modalidad'},{campo:'disponibilidad'}]}};
const PREG='Perfecto, le pido el turno virtual. Para darle el turno lo antes posible, ¿qué días y en qué horario puede? Por ejemplo: lunes y miércoles de 9 a 12. Cuantos más días me diga, antes le sale el turno.';
const D=(u,preg,prev)=>R(`(function(){ LOG=[]; var c={wa_id:'549',tramite:'control'}, d={control:${JSON.stringify(prev||{modalidad:'Virtual'})}};
  disponibilidadDeTexto_(c,d,${JSON.stringify(cat)},[{role:'assistant',content:${JSON.stringify(preg||PREG)}},{role:'user',content:${JSON.stringify(u)}}]);
  return [d.control.disponibilidad||'', !!(c._anotoCodigo&&c._anotoCodigo.disponibilidad)]; })()`);
eq(D('No tengo problemas con la disponibilidad horaria'),['No tengo problemas con la disponibilidad horaria',true],'caso real');
eq(D('cuando sea')[0],'cuando sea','cuando sea');
eq(D('El más rápido que tengas')[0],'El más rápido que tengas','el más rápido');
eq(D('Puede ser cualquier día menos mañana que tengo estudios')[0],'Puede ser cualquier día menos mañana que tengo estudios','con un día que no puede');
eq(D('martes y jueves a la tarde')[0],'martes y jueves a la tarde','días y horario');
eq(D('¿Los sábados atienden?'),['',false],'una pregunta no se anota');
eq(D('Ok gracias'),['',false],'sin días ni "cuando sea"');
eq(D('cuando sea','¿Lo prefiere virtual o presencial?'),['',false],'otra pregunta del bot');
eq(D('cuando sea',null,{modalidad:'Virtual',disponibilidad:'lunes a la mañana'})[0],'lunes a la mañana','ya anotada: no se pisa');
console.log('disponibilidad_codigo: '+ok+' ok, '+fail+' falla(s)');
