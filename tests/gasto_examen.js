// 1.9.536 (A75, decidido con Nico 18/12): el análisis de chats, las métricas y los exámenes no suman al gasto del mes del bot (IA_GASTO_<mes>).
// Caso real: el contador llegó a US$ 40 con US$ 30,40 de chats y la IA se apagó a las 14:16.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const props={ANTHROPIC_KEY:'k',IA_TOPE_USD:'1000'};
const body={content:[{type:'tool_use',name:'ficha',input:{respuesta:'ok'}}],usage:{input_tokens:100000,output_tokens:10000},stop_reason:'tool_use',model:'m'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]===undefined?null:props[k],getProperties:()=>props,setProperty(k,v){props[k]=String(v);},deleteProperty(k){delete props[k];}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}})},
 Utilities:{formatDate:()=>'202612',sleep(){}},
 UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(body)})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx);
R(`sheet_=function(){return {appendRow(){}};}; prop_=function(k,d){ var v=PropertiesService.getScriptProperties().getProperty(k); return v===null?(d||''):v; }; chequearTope_=function(){};`);
const g=()=>Number(R('gastoMes_()'));
const llama=(wa)=>R(`iaLlamar_(${JSON.stringify(wa)}, IA_MODELOS.sonnet, 'S', [{name:'ficha',input_schema:{type:'object'}}], [{role:'user',content:'hola'}], 'abierta')`);
const g0=g(); llama('metricas_analisis'); eq(g(),g0,'el análisis de chats no suma');
llama('metricas'); eq(g(),g0,'las métricas no suman');
llama('examen_ch_e12_1_123'); eq(g(),g0,'el examen de charlas no suma');
R('EX_SIN_ESCRIBIR=true'); llama('5491100000099'); eq(g(),g0,'con EX_SIN_ESCRIBIR no suma'); R('EX_SIN_ESCRIBIR=false');
const usd0=Number(R('IA_USD')); eq(usd0>0,true,'igual queda en IA_USD');
llama('5491100000099'); eq(g()>g0,true,'un chat de paciente sí suma');
eq(/gastoKey_\(\), String\(gastoMes_\(\) \+ gasto\)/.test(fs.readFileSync(path.join(__dirname,'..','Examen.gs'),'utf8')),false,'Examen.gs ya no suma su gasto');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
