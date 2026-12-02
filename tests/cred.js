const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
let resp='', sentCfg=null;
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='GEMINI_KEY'?'x':null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},Utilities:{formatDate:()=>'',base64Encode:()=>'b'},
 UrlFetchApp:{fetch:(u,o)=>{sentCfg=JSON.parse(o.payload).generationConfig;return{getResponseCode:()=>200,getContentText:()=>JSON.stringify({candidates:[{content:{parts:[{text:resp}]}}]})}}}};
vm.createContext(ctx);vm.runInContext(code,ctx);
vm.runInContext(`bajarMedia_=function(){return{ok:true,bytes:[1],mime:'image/jpeg'}};registrarGemini_=function(){};`,ctx);
const L=t=>{resp=t;return vm.runInContext(`leerAfiliadoFoto_('1','m')`,ctx);};
const r=[L('credencial\n15797132117700\n15781051267300'),L('credencial\n157971321177 00'),L('credencial\nNADA'),L('credencial\n500807671392760115020517550000'),L('medicamento\nNADA'),L('15797132117700')];
console.log(JSON.stringify(r), JSON.stringify(sentCfg));
