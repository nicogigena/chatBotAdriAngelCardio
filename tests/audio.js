const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const store={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='GEMINI_KEY'?'x':null})},
 Utilities:{formatDate:()=>'2026-11-19 15:00'}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`var __s=[]; botText_=function(c,t){__s.push(t); return true;}; logMsg_=function(){}; logError_=function(){}; excedeMensajes_=function(){return false;};
transcribirAudio_=function(){return {ok:false};}; txt_=function(k){return k;}; derivar_=function(c,m,t){__s.push('DERIVA: '+m);};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',ultimo_ts:Date.now(),sesion_ts:1}};`,ctx);
const audio=()=>vm.runInContext(`onInbound_(C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'a'+Math.random()},{tipo:'audio',texto:'',btn:'',media_id:'m'})`,ctx);
audio(); console.log('1er audio vacío:', vm.runInContext('__s.slice(-1)',ctx));
audio(); console.log('2do audio vacío:', vm.runInContext('__s.slice(-1)',ctx));
