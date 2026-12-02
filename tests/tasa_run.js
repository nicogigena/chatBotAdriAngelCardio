// Freno por hora (1.9.281): cuentan las respuestas del bot; lo del paciente es antispam y sin fotos
const fs=require('fs'),vm=require('vm');
const store={}, props={}; const alertas=[];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__al=alertas; vm.runInContext("alerta_=function(k,a,c){__al.push(a+' | '+c);}; logMsg_=function(){}; logError_=function(){}; etapaMsg_=function(){return '';}; var C={c:{wa_id:'549',datos:''}};",ctx);
const R=c=>vm.runInContext(c,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
// 60 fotos y 100 textos del paciente: no corta (antes cortaba a los 40)
let corta=false; for(let i=0;i<60;i++) corta=corta||R("excedeMensajes_(C,{tipo:'image'})");
for(let i=0;i<100;i++) corta=corta||R("excedeMensajes_(C,{tipo:'text'})");
eq([corta, R("tasa_('tasa_549',false).n")],[false,100],'recetas con muchas fotos: no corta y las fotos no cuentan');
// el bot manda 60 en la hora: el próximo mensaje del paciente pasa al equipo
for(let i=0;i<59;i++) R("out_(C,'text','hola',{ok:true},'bot')");
eq(R("excedeMensajes_(C,{tipo:'text'})"),false,'59 del bot: sigue');
R("out_(C,'text','hola',{ok:true},'bot')"); R("out_(C,'text','x',{ok:false},'bot')"); R("out_(C,'text','x',{ok:true},'equipo')");
eq([R("tasa_('tasab_549',false).n"), R("excedeMensajes_(C,{tipo:'text'})")],[60,true],'60 del bot (los fallidos y los del equipo no cuentan): corta');
eq(alertas.some(a=>/El bot le mandó 60 mensajes en la última hora/.test(a)),true,'aviso con cuántos mandó el bot');
// antispam del paciente
for(let k in store) delete store[k];
for(let i=0;i<150;i++) R("excedeMensajes_(C,{tipo:'text'})");
eq(R("excedeMensajes_(C,{tipo:'text'})"),true,'151 textos del paciente: antispam');
console.log(ok+' ok, '+f+' fallas');
