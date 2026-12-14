// 1.9.482 (A27), caso real anonimizado (11/12 10:26): sin que nadie escribiera salió "Entiendo que sean muchas preguntas... Ya tomé los datos hasta ahora", sin datos y sin queja.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:(k)=>k==="textos"?"{}":null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`var ENV=[]; catalogo_=function(){ return {primera_vez:{campos:[{campo:'peso',tramo:'2 Datos de salud'},{campo:'modalidad',tramo:'5 Turno'}]}}; };
  faltantes_=function(cat,d){ return [{tramite:'primera_vez',f:{campo:(d.primera_vez||{}).peso?'altura':'peso',tramo:'2 Datos de salud'}}]; };
  botText_=function(ctx,t){ ENV.push(t); return true; }; writeChat_=function(){};`);
const now=Date.now();
const P=(pv)=>R(`(function(){ ENV=[]; var c={estado:'bot',consentimiento:'si',tramite:'primera_vez',ultimo_texto:'Bot: ¿Cuánto pesa?',ultimo_in_ts:${now-3600000},recordatorio_ts:0,datos:JSON.stringify({primera_vez:${JSON.stringify(pv)}})};
  datos_=function(x){ return JSON.parse(x.datos); }; var r=pausaChat_(c,2,{},${now},false); return [r, ENV.join('|')]; })()`);
const sinDatos=P({}), conDatos=P({peso:'70 kg'});
eq(sinDatos,[true,'pausa_ficha_recordatorio_vacia'].map((x,i)=>i?R(`txt_('pausa_ficha_recordatorio_vacia')`):x),'sin datos: no dice que quedaron guardados');
eq(conDatos[1],R(`txt_('pausa_ficha_recordatorio')`),'con datos: lo dice');
eq([/muchas preguntas/.test(sinDatos[1]+conDatos[1]), /guardado/.test(sinDatos[1]), /guardado/.test(conDatos[1])],[false,false,true],'sin suponer una queja');
// la respuesta a la queja de verdad sigue igual
eq(/muchas preguntas/.test(R(`txt_('pausa_ficha')`)),true,'pausa_ficha sigue para la queja');
console.log('pausa_ficha_recordatorio: '+ok+' ok, '+fail+' falla(s)');
