const fs=require('fs'),vm=require('vm');
const store={}; let opened=0, notifs=[], props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty(){} })},
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>{store[k]=v;},remove:k=>{delete store[k];}})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},SpreadsheetApp:{flush(){}},
 Session:{getEffectiveUser:()=>({getEmail:()=>'a@x.com'})},MailApp:{getRemainingDailyQuota:()=>50,sendEmail(){}}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__o=()=>opened++; ctx.__n=notifs;
vm.runInContext(`ss_=function(){__o(); return {getSheetByName:function(){return null;}};}; colaHoja_=function(){__o(); return {getLastRow:function(){return 1;}};};
 logError_=function(){}; notify_=function(ctx,a){__n.push(a); ctx.c.ultima_notif_ts=Date.now();}; writeChat_=function(){}; destinoActual_=function(){return 'Pablo';};`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
vm.runInContext("colaWebhook()",ctx); const o1=opened;
opened=0; vm.runInContext("colaWebhook()",ctx); eq(opened,0,'segundo minuto sin trabajo: no abre la planilla');
store['colamail']='1'; opened=0; vm.runInContext("colaWebhook()",ctx); eq(opened>=1,true,'con mail en cola, mira');
eq(store['colamail'],undefined,'hoja vacía: borra la marca');
opened=0; store['prog_prox']=String(Date.now()-1000); vm.runInContext("colaWebhook()",ctx); eq(opened,1,'programado vencido: mira');
eq(Number(store['prog_prox'])>Date.now()+14*60000,true,'sin pendientes: próxima mirada en 15 min');
// sin respuesta
const now=Date.now(), H=3600000;
const chat=(o)=>Object.assign({wa_id:'549',estado:'humano',no_leidos:1,ultimo_in_ts:now-4*H,ultima_notif_ts:0,ultimo_texto:'hola',datos:''},o);
const sr=(c)=>{ctx.__c=c; return vm.runInContext("sinRespuesta_(__c,2,{},"+now+")",ctx);};
eq(sr(chat({})),true,'4 h sin leer: avisa'); eq(notifs[0],'Sin respuesta hace 4 h','asunto');
const c2=chat({}); sr(c2); notifs.length=0; eq(sr(c2),false,'una sola vez por mensaje');
eq(sr(chat({ultimo_in_ts:now-2*H})),false,'2 h: todavía no'); eq(sr(chat({no_leidos:0})),false,'ya lo leyeron'); eq(sr(chat({estado:'bot'})),false,'lo tiene el bot');
eq(sr(chat({ultima_notif_ts:now-3.5*H})),false,'ya se avisó después de ese mensaje (derivación)');
console.log(ok+' ok, '+f+' fallas');
