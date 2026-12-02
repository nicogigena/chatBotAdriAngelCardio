const fs=require('fs'),vm=require('vm');
const store={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Error,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 Utilities:{formatDate:()=>'x',sleep(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
vm.runInContext(`var __env=[]; api_=function(p){ __env.push(p.interactive?p.interactive.body.text:p.text.body); return {ok:true,id:'w'}; }; logMsg_=function(){}; logError_=function(){}; txt_=function(k){return TXT[k]||k;}; saveChat_=function(){}; bump_=function(){};
 var LEE={f1:{tipo:'caja',items:[{droga:'Losacor (losartán)',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]},f2:{tipo:'caja',items:[{droga:'Losacor (losartán)',mg:'50 mg',forma:'comprimidos',x_caja:'30'}]},f3:{tipo:'indicacion',medico:'Dr. A. Fernández',items:[{droga:'Lisinopril',suspender:true}]}};
 rcLeer_=function(w,m){return LEE[m];}; guardarAdjunto_=function(){}; actualizarTextoMsg_=function(){};
 var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'receta',datos:'{}',sesion_ts:1}}; upsertChat_=function(){return C;};
 rcGuardar_(C.c,{lista:[],cola:[],actual:null,paso:'juntar',modo:'junto',adjs:[],fotos:[]});`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,'\n',JSON.stringify(a),'\n',JSON.stringify(b));} };
const P=[];
['f1','f2','f3'].forEach((id,i)=>{ store['ult_549']='m'+i; vm.runInContext(`C.pendientes=__P; C.mid='m${i}'; recetaChatPaso_(C,'','${id}')`,Object.assign(ctx,{__P:P})); });
eq(vm.runInContext('__env.length',ctx),0,'mientras manda fotos, nada');
P.forEach(pd=>vm.runInContext('iaDiferida_('+JSON.stringify(pd)+',{tryLock:function(){return true;},releaseLock:function(){}})',ctx));
const env=vm.runInContext('__env.slice()',ctx);
eq(env.length,1,'una sola respuesta');
console.log(env[0]);
eq(/me llegó 2 veces/.test(env[0])&&/Fernández/.test(env[0]),true,'junta y avisa la repetida');
eq(JSON.parse(vm.runInContext('JSON.stringify(rcEstado_(C.c).adjs.length)',ctx)),3,'las tres guardadas');
// después escribe un remedio: si quedara algo sin contestar va junto
vm.runInContext(`__env.length=0; var st=rcEstado_(C.c); st.nuevas=['📦 Amlodipina, 5 mg.']; rcGuardar_(C.c,st); rcIA_=function(){return {items:[{droga:'Atorvastatina',mg:'10 mg'}]};}; recetaChatPaso_(C,'también tomo atorvastatina 10','')`,ctx);
const e2=vm.runInContext('__env.slice()',ctx); eq(e2.length===1&&/^📦 Amlodipina/.test(e2[0])&&/Anotado: Atorvastatina/.test(e2[0]),true,'lo pendiente va con el anotado');
console.log(ok+' ok, '+f+' fallas');
