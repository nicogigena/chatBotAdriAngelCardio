const fs=require('fs'),vm=require('vm');
const store={}; let props={GEMINI_KEY:'x'}; let gem=0, logs=[];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},Utilities:{formatDate:()=>'2026-11-19 15:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__g=()=>{gem++; return {ok:true,texto:'necesito la receta del losartán'};}; ctx.__l=logs;
vm.runInContext(`var __s=[]; botText_=function(c,t){__s.push(t); return true;}; logMsg_=function(){}; logError_=function(w,o,c){__l.push(o+'|'+c);}; excedeMensajes_=function(){return false;}; actualizarTextoMsg_=function(){};
 txt_=function(k){return k;}; derivar_=function(c,m){__s.push('DERIVA');}; quienHoy_=function(){return false;}; pasoIA_=function(){};
 bajarMedia_=function(id){return {ok:true,mime:'audio/ogg',bytes:{length: /^largo/.test(id)? 2000*1024 : 300*1024}};}; transcribirBytes_=function(){return __g();};
 var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',ultimo_ts:Date.now(),sesion_ts:1}};`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const audio=(id)=>vm.runInContext(`onInbound_(C,{timestamp:'${Math.floor(Date.now()/1000)}',id:'a'+Math.random()},{tipo:'audio',texto:'',btn:'',media_id:'${id}'})`,ctx);
// antes del candado se transcribe; al procesar, sale de la caché y no repite el "escuchando"
vm.runInContext("transcribirAudio_('549','m1')",ctx); eq(gem,1,'transcribe antes del candado');
audio('m1'); eq([gem, vm.runInContext('__s.slice()',ctx)],[1,[]],'segunda vez: de la caché, sin "escuchando"');
// audio largo (2 MB): pide audios más cortos, sin derivar ni gastar
vm.runInContext('__s.length=0',ctx); audio('largo'); eq([gem, vm.runInContext('__s.slice()',ctx), logs.indexOf('audio|largo')>=0],[1,['escuchando','audio_largo'],true],'largo: pide más cortos');
vm.runInContext('__s.length=0',ctx); audio('largo'); eq(vm.runInContext('__s.slice()',ctx),['audio_largo'],'otro largo: no deriva');
// tope configurable
props.AUDIO_MAX_KB='3000'; vm.runInContext('__s.length=0',ctx); delete store['aud_largo2']; audio('largo2'); eq([gem, vm.runInContext('__s.length',ctx)>0],[2,true],'con AUDIO_MAX_KB=3000 el de 2 MB se transcribe');
console.log(ok+' ok, '+f+' fallas');
