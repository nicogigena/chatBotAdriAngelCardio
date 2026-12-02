const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,JSON.stringify(a),JSON.stringify(b));} };
const props={RECETA_CHAT:'no',CLAVE_TEST:'Recetas1234',CLAVE_TEST_FIN:'Terminar1234',MAIL_SOPORTE:'sop@x',NOTIFY_EMAIL:'nico@x',MAIL_NATALIA:'nat@x'};
const cache={};
const tram=[['receta','Natalia','1','formulario_enviado','form','Si|No','no','publico'],['receta','Natalia','1','medicamentos','cuáles','','si','test'],['receta','Natalia','1','primera_consulta','pc','Si|No','si','si'],['receta','Natalia','1','viejo','x','','no','no']];
const regl=[['si','A'],['publico','RECETAS form'],['test','RECETAS chat'],['no','Z']];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v},remove:k=>{delete cache[k]}})},
 Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__tram=tram; ctx.__regl=regl; ctx.__env=[];
vm.runInContext(`sheet_=function(n){ var d = n==='Tramites'?__tram:__regl; return {getLastRow:function(){return d.length+1;},getRange:function(){return {getValues:function(){return d;}};}}; }; botText_=function(c,t){__env.push(t);return true;};`,ctx);
const camposRec=()=>vm.runInContext("catalogo_().receta.campos.map(function(f){return f.campo})",ctx);
// desde 1.9.346 no hay formulario: las filas de recetas valen en versión chat siempre, con o sin modo test
eq(camposRec(),['medicamentos','primera_consulta'],'publicado: recetas en versión chat');
eq(vm.runInContext("reglas_()",ctx),'A\nRECETAS chat','reglas publicadas: versión chat');
eq(vm.runInContext("mailDestino_('Natalia')",ctx),'nat@x','mail normal');
ctx.__c={wa_id:'1',datos:''};
eq(vm.runInContext("claveTest_({c:__c},'recetas1234')",ctx),true,'clave detectada (sin mayúsculas)');
eq(vm.runInContext("TEST_CHAT && testActivo_(__c)",ctx),true,'modo test prendido');
props.RECETA_CHAT='si'; Object.keys(cache).forEach(k=>delete cache[k]); // desde 1.9.315 el modo test ya no cambia recetas: las cambia RECETA_CHAT
eq(camposRec(),['medicamentos','primera_consulta'],'test: filas test y no publico');
eq(vm.runInContext("reglas_()",ctx),'A\nRECETAS chat','reglas test');
eq(vm.runInContext("mailDestino_('Natalia')",ctx),'nico@x','mail a soporte');
eq(vm.runInContext("claveTest_({c:__c},'Terminar1234.')",ctx),true,'clave fin');
eq(vm.runInContext("TEST_CHAT || testActivo_(__c)",ctx),false,'apagado');
eq(vm.runInContext("claveTest_({c:__c},'hola')",ctx),false,'otro texto no');
eq(ctx.__env.length,2,'dos respuestas');
console.log(ok+' ok, '+fail+' fallas');
