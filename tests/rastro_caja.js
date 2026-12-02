// Seguimiento de errores. Caso real: un doPost estuvo 181 s con el candado y terminó en "Failed" sin dejar nada en Errores
// (la planilla estaba colgada y el panel Ejecuciones no muestra los registros de doPost). El aviso solo decía "Último paso: doPost procesar_".
const fs=require('fs'),vm=require('vm');
let cacheM={}, errores=[], mails=[], planillaCaida=false;
const hojaErr={appendRow:r=>{ if(planillaCaida) throw new Error('Service Spreadsheets timed out'); errores.push(r); },getLastRow:()=>errores.length+1,
  getRange:(r,c,n,m)=>({setValues:v=>{ if(planillaCaida) throw new Error('Service Spreadsheets timed out'); v.forEach(x=>errores.push(x)); }})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},
 CacheService:{getScriptCache:()=>({get:k=>cacheM[k]||null,put:(k,v)=>{cacheM[k]=v;},remove:k=>{delete cacheM[k];}})},
 LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}})},
 SpreadsheetApp:{flush(){}},Utilities:{formatDate:()=>'12',sleep(){}}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8'),ctx);
ctx.__h=hojaErr; ctx.__mails=mails;
vm.runInContext(`sheet_=function(){return __h;}; mail_=function(o){__mails.push(o);}; copiaTodo_=function(){}; notifyTo_=function(){return 'x@x';}; marcarVersion_=function(){}; enviarColaMails_=function(){}; enviarProgramados_=function(){}; hayQueMirar_=function(){return false;};`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const R=x=>vm.runInContext(x,ctx);
// rastro: pasos con segundo y paciente; el mismo paso seguido no se repite
R("rastroNuevo_(); paso_('mensaje text','5491100000000'); paso_('leer Chats'); paso_('leer Chats'); paso_('anotar en Mensajes')");
eq(R("RASTRO.map(function(p){return p.t})"),['mensaje text','leer Chats','anotar en Mensajes'],'rastro sin repetidos');
eq(R("RASTRO_WA"),'5491100000000','queda el paciente');
eq(/leer Chats \d+\.\ds › anotar en Mensajes/.test(R("rastroTxt_()")),true,'rastro legible');
eq(cacheM.paso,undefined,'sin el candado general no pisa el paso de la caché');
R("CON_CANDADO=true; paso_('guardar el chat')"); eq(/guardar el chat \(paciente \+5491100000000\)/.test(cacheM.paso),true,'con candado: paso con paciente en la caché');
eq(/^hace \d+ s: guardar el chat/.test(R("pasoLegible_("+JSON.stringify(cacheM.paso)+")")),true,'paso legible para el aviso');
R("CON_CANDADO=false");
// caja negra: con la planilla caída, el error no se pierde y colaWebhook lo pasa después
planillaCaida=true; R("logError_('5491100000000','doPost','error','x')"); eq([errores.length,JSON.parse(cacheM.caja).length],[0,1],'planilla caída: queda en la caja');
R("colaWebhook()"); eq(JSON.parse(cacheM.caja||'[]').length,1,'sigue caída: vuelve a la caja');
planillaCaida=false; R("colaWebhook()"); eq([errores.length,cacheM.caja,/anotado después/.test(errores[0][4])],[1,undefined,true],'vuelve la planilla: pasa a Errores');
// doPost que revienta: va a la caja con los pasos y el error se vuelve a tirar (Meta lo ve como antes)
R("doPostAdentro_=function(){ paso_('mensaje image','5491100000000'); paso_('anotar en Mensajes'); throw new Error('Service Spreadsheets timed out'); }");
let tiro=false; try { R("doPost({})"); } catch(e){ tiro=true; }
const caja=JSON.parse(cacheM.caja||'[]');
eq([tiro,caja.length,caja[0]&&caja[0][1],caja[0]&&caja[0][3],/anotar en Mensajes/.test(caja[0]&&caja[0][4])],[true,1,'5491100000000','falló',true],'doPost falla: caja con paciente y pasos, y se vuelve a tirar');
R("colaWebhook()"); eq([/Service Spreadsheets timed out/.test(errores[1][4]),mails.length,/5491100000000/.test(mails[0]&&mails[0].body)],[true,1,true],'colaWebhook lo anota y avisa por mail');
console.log(ok+' ok, '+f+' fallas');
