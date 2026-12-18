// 1.9.536 (A71): dos botones con el mismo id hacían que WhatsApp rechazara el mensaje (131009, caso real del 18/12). El segundo lleva un sufijo
// (~2), que se saca al recibir el toque, y queda boton_id_repetido en Errores.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx);
R(`var __env=[], __err=[]; api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; out_=function(){}; logError_=function(w,c,a){ __err.push(c+':'+a); };`);
R(`botButtons_({c:{wa_id:'5491100000044'}},'¿Por quién nos escribe hoy?',[{id:'quien:150000000001',title:'Ana Pérez'},{id:'quien:150000000001',title:'Juan Pérez'}])`);
const ids=R('__env[0].interactive.action.buttons.map(function(b){return b.reply.id;})');
eq(ids,['quien:150000000001','quien:150000000001~2'],'el segundo id lleva sufijo');
eq(R('__err'),['boton_id_repetido:quien:150000000001'],'queda el registro');
R(`__env=[]; __err=[]; botButtons_({c:{wa_id:'5491100000044'}},'¿Está bien?',[{id:'rc_env',title:'Sí, enviar'},{id:'rc_corrl',title:'Corregir'}])`);
eq(R('__env[0].interactive.action.buttons.map(function(b){return b.reply.id;})'),['rc_env','rc_corrl'],'sin repetidos no cambia nada');
eq(R('__err.length'),0,'sin registro');
R(`__env=[]; botLista_({c:{wa_id:'5491100000044'}},'Elija',[{id:'op:x:0',title:'A'},{id:'op:x:0',title:'B'},{id:'op:x:0',title:'C'}])`);
eq(R('__env[0].interactive.action.sections[0].rows.map(function(f){return f.id;})'),['op:x:0','op:x:0~2','op:x:0~3'],'en la lista también');
eq(R(`parseMsg_({type:'interactive',interactive:{button_reply:{id:'quien:150000000001~2',title:'Juan Pérez'}}}).btn`),'quien:150000000001','al recibir el toque se saca el sufijo');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
