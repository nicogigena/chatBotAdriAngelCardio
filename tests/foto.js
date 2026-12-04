const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='GEMINI_KEY'?'x':null})},
 Utilities:{formatDate:()=>'2026-11-19 15:20', base64Encode:()=>'b64'}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`var __s=[], __txt={}, __ia=0, __gem='', __ocr='';
bajarMedia_=function(){return {ok:true,bytes:[1,2],mime:'image/jpeg'};};
UrlFetchApp={fetch:function(){return {getContentText:function(){return JSON.stringify({candidates:[{content:{parts:[{text:__gem}]}}]});},getResponseCode:function(){return 200;}};}};
registrarGemini_=function(){}; guardarAdjunto_=function(){}; notify_=function(){}; logMsg_=function(){}; excedeMensajes_=function(){return false;};
actualizarTextoMsg_=function(id,t){__txt[id]=t;}; iaActiva_=function(){return true;}; pasoIA_=function(){__ia++;};
leerAfiliadoFoto_=function(){return __ocr;}; botText_=function(c,t){__s.push(t);return true;}; txt_=function(k){return k;};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',datos:JSON.stringify({identificacion:{nro_afiliado:'152047960421'}}),ultimo_ts:Date.now(),sesion_ts:1}};`,ctx);
const foto=(id)=>vm.runInContext(`onInbound_(C,{timestamp:'1',id:'${id}'},{tipo:'image',texto:'',btn:'',media_id:'m'})`,ctx);
for (const [gem,id] of [['medicamento','f1'],['captura_pantalla','f2'],['Orden médica','f3'],['algo raro','f4']]) {
  ctx.__gem=gem; vm.runInContext(`__gem=${JSON.stringify(gem)}`,ctx); foto(id);
  console.log(gem.padEnd(18), '->', vm.runInContext(`__txt['${id}']`,ctx));
}
console.log('la IA siguió en', vm.runInContext('__ia',ctx), 'de 4');
// sin afiliado y es medicamento: NO intenta leer la credencial
vm.runInContext(`C.c.datos='{}'; __gem='medicamento'; __s=[];`,ctx); foto('f5');
console.log('sin afiliado + remedio ->', vm.runInContext(`__txt['f5']`,ctx), '| pidió afiliado por foto:', vm.runInContext(`__s.indexOf('afiliado_foto_no')>=0`,ctx));
// credencial leída: la IA tiene que ver el número en el historial
vm.runInContext(`C.c.datos='{}'; delete C.c._datos; __gem='credencial'; __ocr='15262187112200'; __s=[]; C.pendientes=null;`,ctx); foto('f6');
console.log('credencial ->', vm.runInContext(`__txt['f6']`,ctx));
console.log('mensajes enviados ->', JSON.stringify(vm.runInContext('__s',ctx)));
console.log('datos guardados ->', vm.runInContext('C.c.datos',ctx));
