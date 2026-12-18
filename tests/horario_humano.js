// 1.9.538 (A70, caso real del 18/12): después de "le paso su consulta a una persona", "¿cuál es el horario de atención?" quedó sin respuesta.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const store={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put(k,v){store[k]=v;},remove(k){delete store[k];}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx);
R(`var __env=[]; botText_=function(c,t){ __env.push(t); return true; }; logError_=function(){}; txt_=function(k){ return TXT[k]||k; };`);
const H=(t,estado)=>R(`horarioHumano_({c:{wa_id:'5491100000055',estado:${JSON.stringify(estado||'humano')},consentimiento:'si'}},{texto:${JSON.stringify(t)}})`);
eq(H('¿Cuál es el horario de atención?'),true,'con el chat en el equipo, contesta el horario');
eq(/lunes a viernes de 9 a 13 y de 16 a 18/.test(R('__env[0]')),true,'con el horario');
eq(H('¿Cuál es el horario de atención?'),false,'una sola vez por día');
for (const k in store) delete store[k];
eq(H('¿Cuál es el horario de atención?','bot'),false,'con el bot, lo contesta la charla');
eq(H('Le mando el horario en que puedo: lunes a la mañana'),false,'decir su horario no es preguntar');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
