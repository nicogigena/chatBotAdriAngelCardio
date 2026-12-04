// 1.9.396: Meta no deja verificar su firma desde Apps Script. Con CLAVE_WEBHOOK, el POST tiene que traer ?k=<clave> (datos inventados).
const fs=require('fs'),vm=require('vm'),path=require('path');
let props={}, logs=[], cache={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]==null?null:props[k],getProperties:()=>props,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v;},remove(){}})},
 ContentService:{createTextOutput:t=>({t})}, Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
ctx.__logs=logs; vm.runInContext("logError_=function(w,t,s,d){__logs.push(s);};",ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const chk=e=>{ctx.__e=e; return vm.runInContext('webhookClaveOk_(__e)',ctx);};
// camino de siempre: sin la propiedad, pasa todo (como antes)
eq(chk({parameter:{}}),true,'sin CLAVE_WEBHOOK no se comprueba');
props.CLAVE_WEBHOOK='clave-de-prueba-123';
eq(chk({parameter:{k:'clave-de-prueba-123'}}),true,'con la clave correcta pasa');
eq([chk({parameter:{}}),logs.length],[false,1],'sin clave se descarta y queda en Errores');
eq([chk({parameter:{k:'otra'}}),logs.length],[false,1],'clave equivocada: se descarta, sin repetir el aviso en 10 minutos');
// la clave en la hoja Config no vale: solo Propiedades
delete props.CLAVE_WEBHOOK; vm.runInContext("prop_=function(k){return k==='CLAVE_WEBHOOK'?'en-config':'';};",ctx);
eq(chk({parameter:{}}),true,'en Config no cuenta (la vería cualquiera)');
// el POST sin clave no llega a leerse
props.CLAVE_WEBHOOK='clave-de-prueba-123'; cache={};
eq(vm.runInContext("doPostAdentro_({parameter:{},postData:{contents:'{nada'}}).t",ctx),'ok','doPost responde ok y no sigue');
// el hub ya no se deja meter en otra página
eq(/XFrameOptionsMode\.ALLOWALL/.test(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8')),false,'sin ALLOWALL');
console.log(ok+' ok, '+fa+' fallas');
