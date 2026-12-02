const fs=require('fs'),vm=require('vm');
let props={MAIL_CUENTA:'consultorio2@x.com'}, user='cuenta@x.com', sent=[], rows=[['ts','mail']];
const sheet={appendRow:r=>rows.push(r),getLastRow:()=>rows.length,getRange:(r,c,n,m)=>({getValue:()=>rows[r-1][c-1],getValues:()=>rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m)),setValues(){return this;},setFontWeight(){return this;}}),deleteRows:(a,n)=>rows.splice(a-1,n)};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v;}})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},
 Session:{getEffectiveUser:()=>({getEmail:()=>user})},MailApp:{sendEmail:o=>sent.push(o)},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__sh=sheet; vm.runInContext('logError_=function(){}; ss_=function(){return {getSheetByName:function(){return __sh;}, insertSheet:function(){return __sh;}};};',ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
// Nadie de la cuenta del consultorio vacía la cola: el mail igual va a la cola (no sale desde LubriMóvil) y llega un aviso técnico, directo
vm.runInContext("mail_('natalia@x.com','A','b')",ctx); eq([sent.length,rows.length],[1,2],'sin la cuenta del consultorio activa: a la cola + aviso');
eq([sent[0].to, /no salen desde la cuenta del consultorio/.test(sent[0].subject)],[ 'cuenta@x.com'.replace(/.*/, vm.runInContext('notifyTo_()',ctx)), true],'el aviso dice qué arreglar');
// Lo que quedó trabado de antes sale en el próximo minuto, aunque no hayan pasado 10 (desde la cuenta que corra, con registro)
rows.push([Date.now(),JSON.stringify({to:'x@x.com',subject:'viejo'})]); vm.runInContext("enviarColaMails_()",ctx); eq([sent.length,rows.length],[3,1],'cola trabada: sale ya');
// La cuenta del consultorio corre el disparador: queda viva
user='consultorio2@x.com'; vm.runInContext("enviarColaMails_()",ctx); eq(!!props.COLA_VISTA_TS,true,'marca de cola viva');
user='cuenta@x.com'; vm.runInContext("mail_('n@x.com','B','b')",ctx); eq([sent.length,rows.length],[3,2],'con la cola viva: espera');
vm.runInContext("enviarColaMails_()",ctx); eq(sent.length,3,'otra cuenta no la manda');
user='consultorio2@x.com'; vm.runInContext("enviarColaMails_()",ctx); eq([sent.length,rows.length],[4,1],'la del consultorio la manda');
// Manual
user='cuenta@x.com'; vm.runInContext("mail_('n@x.com','C','b')",ctx); vm.runInContext("mandarColaMails()",ctx); eq([sent.length,rows.length],[5,1],'mandarColaMails manda ya');
console.log(ok+' ok, '+f+' fallas');
props={MAIL_CUENTA:'Adri Angel Cardio'}; user='cuenta@x.com'; const s0=sent.length; vm.runInContext("mail_('n@x.com','D','b')",ctx); eq([sent.length-s0,rows.length],[1,1],'MAIL_CUENTA con un nombre: se ignora, directo');
console.log(ok+' ok, '+f+' fallas (nombre)');
