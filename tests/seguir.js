const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const store={'afilfoto_549':'15262187112200'};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='ANTHROPIC_KEY'?'k':null})},
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put(){},remove:k=>{delete store[k];}})},
 Utilities:{formatDate:()=>'1'}};
vm.createContext(ctx);vm.runInContext(code,ctx);
vm.runInContext(`var __msgs=null;
iaActiva_=function(){return true}; iaLimiteDia_=function(){return false}; reglas_=function(){return 'r'}; conocimiento_=function(){return 'c'};
catalogo_=function(){var o={}; o[ID_TRAMITE]={campos:[]}; return o}; catalogoTexto_=function(){return ''}; contexto_=function(){return 'x'}; toolFicha_=function(){return {}};
iaHistorial_=function(){return [{role:'user',content:'[envió una foto de su credencial] Mi número es 15262187112200'},{role:'assistant',content:'Le dejo abajo...\\n152621871122/00'}]};
iaLlamar_=function(w,m,s,t,msgs){__msgs=msgs; return null}; iaModelo_=function(){return {id:'h'}}; iaRespaldo_=function(){return null}; derivar_=function(){}; txt_=function(k){return k};
pasoIA_({c:{wa_id:'549',ia_turnos:3}});`,ctx);
const m=vm.runInContext('__msgs',ctx);
console.log(m && m[m.length-1].role==='user' ? 'sigue: ok' : 'FALLA', JSON.stringify(m&&m[m.length-1]));
