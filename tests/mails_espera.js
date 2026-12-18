// 1.9.536 (A73, idea de Nico 18/12): los mails de "Mandó algo más" esperan ALGO_MAS_ESPERA_MIN minutos y lo que se sigue mandando se suma al mismo
// mail. Con 0 salen ya; vencido el plazo salen aunque no llegue nada más. La espera vive en la hoja MailsEspera (la caché se borra).
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
let T=Date.UTC(2026,11,18,15,0,0); class D extends Date { constructor(...a){ if(a.length) super(...a); else super(T); } static now(){ return T; } }
const props={}, cache={};
const ctx={console:{log(){},error(){}},JSON,Date:D,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]===undefined?null:props[k],getProperties:()=>props,setProperty(k,v){props[k]=String(v);}})},
 CacheService:{getScriptCache:()=>({get:k=>cache[k]===undefined?null:cache[k],put(k,v){cache[k]=String(v);},remove(k){delete cache[k];}})},
 LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}})},
 Utilities:{formatDate:(d)=>{const x=new Date(d.getTime()-3*3600000); return String(x.getUTCHours()).padStart(2,'0')+':'+String(x.getUTCMinutes()).padStart(2,'0');}}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx);
R(`var __rows=[]; var __sh={getLastRow:function(){return __rows.length+1;},
  getRange:function(r,c,n,m){ return {getValues:function(){ return __rows.slice(r-2,r-2+(n||1)).map(function(x){return x.slice(c-1,c-1+(m||1));}); }, setValue:function(v){ __rows[r-2][c-1]=v; }}; },
  appendRow:function(a){ __rows.push(a.slice()); }, deleteRows:function(r,n){ __rows.splice(r-2,n); }};
ss_=function(){ return {getSheetByName:function(){ return __sh; }}; }; hoja_=function(){ return __sh; };
var __mails=[]; notify_=function(ctx,a,d,x){ __mails.push({a:a,d:d,x:x}); }; chatRow_=function(){ return null; }; logError_=function(){};
prop_=function(k,d){ var v=PropertiesService.getScriptProperties().getProperty(k); return v===null?(d||''):v; };`);
const ctxP=`{c:{wa_id:'5491100000033',datos:'{}'}}`;
const manda=(t)=>R(`notifyEspera_(${ctxP},'Mandó algo más','Natalia',${JSON.stringify(t)})`);
// 1) dos mensajes en 5 minutos: un solo mail con los dos
eq(manda('Escribió después de la solicitud: "mando la foto del análisis"'),'nuevo','el primero abre la espera');
T+=5*60000; eq(manda('Escribió después de la solicitud: "y el de orina también"'),'sumado','el segundo se suma');
R('mailsEsperaVaciar_()'); eq(R('__mails.length'),0,'antes de los 10 minutos no sale');
T+=6*60000; R('mailsEsperaVaciar_()');
eq(R('__mails.length'),1,'vencido: sale un solo mail');
eq(/Mandó 2 mensajes/.test(R('__mails[0].x')) && /12:00/.test(R('__mails[0].x')) && /12:05/.test(R('__mails[0].x')),true,'con los dos y cada uno con su hora');
eq(R('__mails[0].d'),'Natalia','a la misma persona');
R('mailsEsperaVaciar_()'); eq(R('__mails.length'),1,'no sale dos veces');
// 2) uno solo: sale al vencer aunque no llegue nada más
R('__mails.length=0'); manda('otro mensaje suelto'); T+=11*60000; R('mailsEsperaVaciar_()');
eq(R('__mails.length'),1,'vencido sin nada más: sale igual');
eq(/Mandó \d+ mensajes/.test(R('__mails[0].x')),false,'uno solo sin el encabezado de varios');
// 3) con 0 sale ya
props.ALGO_MAS_ESPERA_MIN='0'; R('__mails.length=0'); eq(manda('sale ya'),'ya','con 0 sale en el momento'); eq(R('__mails.length'),1,'mail enviado');
delete props.ALGO_MAS_ESPERA_MIN;
// 4) en un examen no escribe la hoja
const filas=R('__rows.length'); R('EX_SIN_ESCRIBIR=true; __mails.length=0'); eq(manda('examen'),'ya','examen: sale como antes'); eq(R('__rows.length'),filas,'examen: no escribe la hoja'); R('EX_SIN_ESCRIBIR=false');
// 5) limpieza: todo mandado y viejo se borra
T+=3*86400000; cache.mailesp='1'; R('mailsEsperaVaciar_()'); eq(R('__rows.length'),0,'filas viejas ya mandadas: se borran');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
