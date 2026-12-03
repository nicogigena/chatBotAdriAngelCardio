// Caso real (anonimizado): el paciente mandó las fotos de las cajas al pedir la receta, tocó "Sí, la misma"
// y el bot le volvió a pedir las fotos de esas mismas cajas. Ahora las fotos de la charla valen.
const fs=require('fs'),vm=require('vm');
const store={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Error,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 Utilities:{formatDate:()=>'x',sleep(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
vm.runInContext(`var __env=[], __fotos=[]; api_=function(p){ __env.push(p.interactive?p.interactive.body.text:p.text.body); return {ok:true,id:'w'}; };
 logMsg_=function(){}; logError_=function(){}; guardarAdjunto_=function(){}; actualizarTextoMsg_=function(){};
 var LEE={fA:{tipo:'caja',items:[{droga:'Amlodipina',mg:'5 mg',forma:'comprimidos',x_caja:'30'}]},
          fI:{tipo:'indicacion',items:[{droga:'Atorvastatina',mg:'10 mg'}]}};
 rcLeer_=function(w,m){return LEE[m]||{tipo:'',items:[]};}; rcFotosSesion_=function(){return __fotos;};
 var ANT=[{droga:'Amlodipina',mg:'5 mg',forma:'comprimidos',x_caja:'30',foto:'si'},{droga:'Atorvastatina',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si'}];
 var C; upsertChat_=function(){return C;};
 function nuevo(fotos){ __env=[]; __fotos=fotos; C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'receta',datos:'{}',sesion_ts:1}};
   rcGuardar_(C.c,{lista:[],cola:[],actual:null,paso:'repetir',ant:ANT,fotos:[]}); }
 function misma(){ recetaChatPaso_(C,'Sí, la misma',''); return rcEstado_(C.c); }`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fa=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
R(`nuevo(['fA']); var s1=misma();`);
t('1) mandó la caja de la amlodipina antes: queda Envió foto = si', R(`s1.lista[0].foto`)==='si');
t('2) solo le pide la foto que falta (atorvastatina), no la amlodipina', R(`__env.join(' ')`).indexOf('Atorvastatina')>=0 && !/Amlodipina/.test(R(`__env.join(' ')`)));
t('3) la foto queda adjunta para Natalia', R(`s1.fotos.indexOf('fA')`)>=0 && /Caja Amlodipina/.test(R(`s1.fotosNom.fA`)));
R(`nuevo(['fA','fI']); var s2=misma();`);
t('4) una indicación del médico no cuenta como foto de la caja', !R(`s2.lista[1].foto`));
R(`nuevo([]); var s3=misma();`);
t('5) sin fotos en la charla: las pide como antes', /cajas/.test(R(`__env.join(' ')`)) && !R(`s3.lista[0].foto`));
console.log(`${ok} ok, ${fa} fallas`);
