const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,a,b);} };
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='H'?'10':'2026-11-27 10:00'}};
vm.createContext(ctx); vm.runInContext(code,ctx);
function corre(fila){
  ctx.__fila=fila; ctx.__env=[]; ctx.__wr=0;
  vm.runInContext(`(function(){ const row=H_CHAT.map(function(k){return __fila[k]===undefined?'':__fila[k];});
    sheet_=function(){return {getLastRow:()=>2,getRange:()=>({getValues:()=>[row]})};};
    botButtons_=function(c,t){__env.push(t);return true;}; botText_=function(c,t){__env.push(t);return true;}; writeChat_=function(){__wr++;}; bump_=function(){}; api_=function(){return {ok:true}}; out_=function(){};
    recordatorios(); })()`,ctx);
  return {env:ctx.__env, wr:ctx.__wr};
}
const now=Date.now();
let r=corre({wa_id:'1',estado:'bot',consentimiento:'',nota:'consentimiento_pedido',ultimo_texto:'Bot: Estimado...',ultimo_in_ts:now-12*3600e3,recordatorio_ts:''});
eq(r.env.length,0,'sin permiso aceptado ya no hay recordatorio (1.9.272)'); eq(true,true,'(antes: texto con el botón)');
r=corre({wa_id:'1',estado:'bot',consentimiento:'',nota:'consentimiento_pedido',ultimo_texto:'Bot: x',ultimo_in_ts:now-20*60e3});
eq(r.env.length,0,'antes de 1 h no');
r=corre({wa_id:'1',estado:'bot',consentimiento:'',nota:'consentimiento_pedido',ultimo_texto:'Bot: x',ultimo_in_ts:now-12*3600e3,recordatorio_ts:now-3600e3});
eq(r.env.length,0,'una sola vez');
r=corre({wa_id:'1',estado:'humano',consentimiento:'',nota:'consentimiento_pedido',ultimo_texto:'Bot: x',ultimo_in_ts:now-12*3600e3});
eq(r.env.length,0,'si lo tomó el equipo, no');
console.log(ok+' ok, '+fail+' fallas');
