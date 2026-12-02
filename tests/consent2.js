const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const store={}; const sent=[]; let slept=0;
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},
 Utilities:{formatDate:()=> '2026-11-19 12:00:00',sleep:ms=>{slept=ms;}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},SpreadsheetApp:{flush(){}}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`api_=function(p){__s.push((p.interactive?p.interactive.body.text:p.text.body).slice(0,30)); return {ok:true};};
logMsg_=function(){}; logError_=function(){}; alerta_=function(){}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;}; met_=function(){}; bump_=function(){}; saveChat_=function(){};
upsertChat_=function(){return __C;};`,ctx);
ctx.__s=sent;
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const C={c:{wa_id:'549',estado:'bot',ultimo_ts:Date.now(),sesion_ts:1}}; ctx.__C=C;
let n=0; const pend=[];
const msg=(t,btn)=>{ const mid='m'+(++n); store['ult_549']=mid; C.mid=mid; C.pendientes=pend; vm.runInContext(`onInbound_(__C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'${mid}'},{tipo:'text',texto:${JSON.stringify(t)},btn:${JSON.stringify(btn||'')},media_id:''})`,ctx); };
const correr=()=>{ const ps=pend.splice(0); ps.forEach(pd=>vm.runInContext('iaDiferida_('+JSON.stringify(pd)+',{tryLock:function(){return true;},releaseLock:function(){}})',ctx)); };
// Paciente nuevo escribe en partes: una sola bienvenida, al final
msg('Hola'); msg('buenas tardes'); msg('doctora');
eq(sent,[],'nada mientras escribe'); correr(); eq(sent,['bienvenida'],'una sola bienvenida al final'); eq(slept,20000,'espera 20 s');
// Caso Nico: ya tiene la bienvenida y manda sus datos en dos mensajes
sent.length=0; msg('Buenas tardes\nPrueba Ruiz Hugo\nDNI 4197970\nNecesito derivación'); msg('Aguardo vtra. respuesta'); correr();
eq(sent,['consentimiento_pendiente'],'un solo recordatorio');
// Toca el botón mientras se espera: no se le recuerda nada
sent.length=0; msg('otra cosa más'); const p1=pend.splice(0); C.c.consentimiento='x'; store['ult_549']='m'+n; p1.forEach(pd=>vm.runInContext('iaDiferida_('+JSON.stringify(pd)+',{tryLock:function(){return true;},releaseLock:function(){}})',ctx));
eq(sent,[],'aceptó en el medio: nada');
console.log(ok+' ok, '+f+' fallas');
