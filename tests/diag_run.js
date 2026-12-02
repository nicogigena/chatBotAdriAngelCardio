const fs=require('fs'),vm=require('vm');
function sh(rows){return{getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getDataRange:()=>({getValues:()=>rows}),getRange:(r,c,nr,nc)=>({getDisplayValues:()=>rows.slice(r-1,r-1+nr).map(x=>x.slice(c-1,c-1+nc)),getValues:()=>rows.slice(r-1,r-1+nr).map(x=>x.slice(c-1,c-1+nc))})};}
const ctx={console:{log:x=>out.push(x),error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:k=>({ANTHROPIC_KEY:'x',LIMITE_MSG_HORA:'40'})[k]||null})},CacheService:{getScriptCache:()=>({get:k=>k.startsWith('tasa_')?JSON.stringify({n:55,t:Date.now()}):null,put(){}})},ScriptApp:{getProjectTriggers:()=>[{getHandlerFunction:()=>'recordatorios'}]}};
const out=[];
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__S={Chats:sh([['wa_id','estado','tramite','nota','ia_turnos','consentimiento','datos','ultimo_in_ts'],['5491100000123','humano','receta','',3,'si','{}',5]]),Errores:sh([['fecha','wa','tipo','campo','detalle'],['hoy','549','x','','y']])};
vm.runInContext(`sheet_=function(n){return __S[n];}; catalogo_=function(){return {identificacion:{campos:[]},receta:{}};}; reglas_=function(){return 'a\\nb';}; conocimiento_=function(){return 'c';}; iaLimiteDia_=function(){return false;}; gastoMes_=function(){return 41;};`,ctx);
vm.runInContext('diagnostico()',ctx); console.log(out.join('\n'));
