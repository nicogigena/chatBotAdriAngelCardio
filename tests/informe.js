const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
let html='';
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},
 Utilities:{formatDate:()=>'21/11/2026 20:50',base64Encode:b=>'B64',newBlob:(h)=>{html=h;return {getAs:()=>({getBytes:()=>[1,2]})};}}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`
assertOwner_=function(){}; chatRow_=function(){return {sh:{},row:2};};
readChat_=function(){return {wa_id:'5491177981497',datos:JSON.stringify({identificacion:{nombre_apellido:'Elsa Quiroga',nro_afiliado:'152047960421',par:'00',mail:'e@x.com'},primera_vez:{peso:'70'}})};};
ss_=function(){return {getSheetByName:function(){return null;}};}; logError_=function(){};
`,ctx);
const r=vm.runInContext(`hubInforme('5491177981497',{tramite:'primera_vez',tramiteEtiqueta:'Turno de primera vez',secciones:[{titulo:'Identificación',grupos:[{titulo:'',filas:[{campo:'nombre_apellido',etiqueta:'Nombre y apellido',valor:''},{campo:'nro_afiliado',etiqueta:'Beneficio',valor:''},{campo:'dni',etiqueta:'DNI',valor:''}]}]},{titulo:'Turno de primera vez',grupos:[{titulo:'Datos personales',filas:[{campo:'peso',etiqueta:'Peso',valor:'72 <kg>'},{campo:'altura',etiqueta:'Altura',valor:''},{campo:'referente_tel',etiqueta:'Tel ref',valor:'este mismo número'},{campo:'telefono',etiqueta:'Tel',valor:''}]}]}]})`,ctx);
console.log(r.ok, r.nombre, r.b64);
console.log(/\+54 9 11 7798-1497 \(WhatsApp de este chat\)/.test(html), html.split('WhatsApp de este chat').length-1);console.log(/Elsa Quiroga/.test(html), /150862478605 \(par 00\)/.test(html), /72 &lt;kg&gt;/.test(html), /Sin dato/.test(html), /Datos personales/.test(html), html.includes('—'));
