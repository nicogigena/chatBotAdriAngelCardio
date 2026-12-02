const fs=require('fs'),vm=require('vm');
let props={}, user='consultorio2@x.com', sent=[], rows=[['ts','mail']], cupo=2, logs=[];
const sheet={appendRow:r=>rows.push(r),getLastRow:()=>rows.length,getRange:(r,c,n,m)=>({getValue:()=>rows[r-1][c-1],getValues:()=>rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m)),setValues(){return this;},setFontWeight(){return this;}}),deleteRows:(a,n)=>rows.splice(a-1,n)};
const store={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v;}})},CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>{store[k]=v;}})},
 Session:{getEffectiveUser:()=>({getEmail:()=>user})},MailApp:{getRemainingDailyQuota:()=>cupo,sendEmail:o=>{ if(cupo<=0) throw new Error('Service invoked too many times for one day: email.'); cupo--; sent.push(o);} },LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
 Utilities:{newBlob:(b,m,n)=>({n})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__sh=sheet; ctx.__logs=logs; vm.runInContext('logError_=function(w,o,c,d){__logs.push(o+'+"'|'"+'+c);}; bajarMedia_=function(){return {ok:true,bytes:[1],mime:"image/jpeg"};}; ss_=function(){return {getSheetByName:function(){return __sh;}, insertSheet:function(){return __sh;}};};',ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
vm.runInContext("mail_('a@x.com','1','b')",ctx); eq([sent.length,logs],[1,['mail_cupo|bajo']],'manda y avisa que queda poco');
vm.runInContext("mail_('a@x.com','2','b')",ctx); eq(sent.length,2,'segundo');
vm.runInContext("mail_({to:'a@x.com',subject:'3',body:'b',_adj:[{m:'m1',n:'caja'}]})",ctx); eq([sent.length,rows.length,JSON.parse(rows[1][1])._adj.length],[2,2,1],'sin cupo: a la cola con sus adjuntos');
eq(logs.indexOf('mail_cupo|agotado')>=0,true,'aviso de cupo agotado');
vm.runInContext("mail_('a@x.com','4','b')",ctx); eq(rows.length,3,'otro más a la cola');
vm.runInContext("enviarColaMails_()",ctx); eq([sent.length,rows.length],[2,3],'sin cupo, la cola espera');
cupo=1; vm.runInContext("enviarColaMails_()",ctx); eq([sent.length,sent[2].subject,sent[2].attachments.length,rows.length,JSON.parse(rows[1][1]).subject],[3,'3',1,2,'4'],'vuelve el cupo: salen en orden, lo que no entra espera');
cupo=10; vm.runInContext("enviarColaMails_()",ctx); eq([sent.length,rows.length],[4,1],'sale el resto');
console.log(ok+' ok, '+f+' fallas');
