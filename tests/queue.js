const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const store={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='GEMINI_KEY'?'x':null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>{store[k]=v},remove:k=>{delete store[k]}})},
 Utilities:{formatDate:()=>'',sleep(){},base64Encode:()=>'b'},
 ContentService:{createTextOutput:t=>t},SpreadsheetApp:{flush(){}}};
vm.createContext(ctx);vm.runInContext(code,ctx);
vm.runInContext(`var __ev=[], __lock=true, __rows=[], __proc=[], __err=[];
LockService={getScriptLock:function(){return{tryLock:function(ms){__ev.push('tryLock '+ms);return __lock;},releaseLock:function(){__ev.push('release');}};}};
actualizarEstado_=function(s){__ev.push('estado '+s.status);}; logError_=function(w,o,c,d){__err.push(o+'/'+c);}; alerta_=function(){};
analizarFoto_=function(w,id){__ev.push('foto '+id);return {};}; consOk_=function(){return true;}; // 1.9.296: con permiso aceptado (sin permiso no se manda a Gemini: ver auditoria_run.js)
procesar_=function(b){__proc.push(JSON.stringify(b).length); return [];}; iaDiferida_=function(){}; iaTurno_=function(o){__proc.push('ia '+o.mid);};
hoja_=function(){return null;}; ss_=function(){return {getSheetByName:function(){return {appendRow:function(r){__rows.push(r);},getLastRow:function(){return __rows.length+1;},
 getRange:function(a,b,n,c){return {getValues:function(){return __rows.slice(0,n);}};},deleteRows:function(a,n){__rows.splice(0,n);}};}};};`,ctx);
const run=(body)=>vm.runInContext(`doPost({postData:{contents:${JSON.stringify(JSON.stringify(body))}}})`,ctx);
const get=n=>vm.runInContext(n,ctx);
const ev=()=>get('__ev').join(',');
const reset=()=>{vm.runInContext('__ev=[];__rows=[];__proc=[];__err=[];__lock=true;',ctx);for(const k in store)delete store[k];};
let ok=0,fa=0;const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
const msg=(id,type,extra)=>({entry:[{changes:[{value:{messages:[Object.assign({from:'549',id,type,text:{body:'hola'},timestamp:'1'},extra||{})]}}]}]});
const est={entry:[{changes:[{value:{statuses:[{id:'x',status:'read',recipient_id:'549'}]}}]}]};

reset(); run(est);
t('1) solo avisos de entrega: no toma el candado', ev()==='estado read');

reset(); run(msg('a','text'));
t('2) mensaje normal: toma el candado y procesa', /tryLock 25000/.test(ev()) && get('__proc').length===1 && /release/.test(ev()));

reset(); run(msg('b','text')); run(msg('b','text'));
t('3) reintento de Meta con el mismo id: no se procesa dos veces', get('__proc').length===1 || get('__ev').filter(x=>/tryLock/.test(x)).length===1);

reset(); vm.runInContext('__lock=false',ctx); run(msg('c','text'));
t('4) candado ocupado: va a la cola, no procesa, responde ok', get('__rows').length===1 && get('__rows')[0][1]==='wh' && get('__proc').length===0 && get('__err').indexOf('lock/en cola')>=0);
t('4b) deja marcada la cola', store['cola']==='1');

reset(); run(msg('d','image',{image:{id:'M1'}}));
t('5) foto: se analiza ANTES de tomar el candado', /^foto M1,tryLock/.test(ev()));

reset(); vm.runInContext('__lock=false',ctx); run(msg('e','text')); vm.runInContext('__lock=true;__ev=[]',ctx); run(est);
t('6) cola pendiente + aviso: el aviso drena la cola', get('__proc').length===1 && get('__rows').length===0 && !store['cola']);

reset(); vm.runInContext(`__rows.push([1,'ia',JSON.stringify({wa:'549',mid:'z'})]); __rows.push([2,'wh',JSON.stringify({entry:[]})]);`,ctx);
const pend=vm.runInContext('drenarCola_()',ctx);
t('7) drenarCola_ procesa los mensajes, deja los turnos de IA para después (candado por paciente) y vacía', get('__proc').length===1 && pend.length===1 && pend[0].ya===true && pend[0].wa==='549' && get('__rows').length===0);

reset(); vm.runInContext(`__rows.push([1,'wh',JSON.stringify({entry:[]})]);`,ctx); vm.runInContext('colaWebhook()',ctx);
t('8) disparador de cada minuto drena la cola', get('__rows').length===0 && get('__proc').length===1);

reset(); store['lockini']=String(Date.now()-200000); store['paso']=Date.now()+'|Anthropic haiku'; vm.runInContext('colaWebhook()',ctx);
t('9) vigilante: avisa si algo lleva >2 min con el candado', get('__err').indexOf('lock/colgado')>=0);

const f=s=>vm.runInContext(`fechaNorm_('${s}')`,ctx);
t('10) fecha 09041955 -> 09/04/1955', f('09041955')==='09/04/1955');
t('10b) 9/4/1955 sigue igual', f('9/4/1955')==='09/04/1955');
t('10c) 66661655 no es fecha', f('66661655')==='');
t('10d) 14113991 (año primero)', f('1955-12-25')==='25/12/1955');
console.log(`\n${ok} ok, ${fa} fallas`);
