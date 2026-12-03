// 1.9.370: la plantilla receta_emitida ya no dice "sus recetas de …" (a veces son 10 remedios y nadie los va a enumerar): solo {{1}} = quién firma.
const fs=require('fs'),vm=require('vm'),path=require('path');
const store={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 Session:{getActiveUser:()=>({getEmail:()=>''})},Utilities:{formatDate:()=>'03/12/2026 09:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,f=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{f++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
R(`prop_=function(){return '';}; var __env=[], __out=[], __filas=[]; api_=function(p){__env.push(p);return {ok:true,id:'w'};}; out_=function(ctx,t,txt){__out.push(txt);}; saveChat_=function(){}; bump_=function(){};
 chatRow_=function(){return {sh:{},row:2};}; readChat_=function(){return {wa_id:'5491100000007'};}; progHoja_=function(){return {appendRow:function(r){__filas.push(r);}};}; assertOwner_=function(){};`);
eq(R(`enviarListo_('5491100000007','receta','','','*Natalia:*\\n\\n','Natalia').ok`),true,'recetas: sale sin completar de qué son');
eq(R(`__env[0].template.components[0].parameters`),[{type:'text',text:'Natalia'}],'un solo parámetro: Meta rechaza si se mandan de más');
eq(R(`__out[0]`),'Hola, le escribe Natalia del consultorio de la Dra. Angel. Ya se emitieron sus recetas. Las puede retirar en cualquier farmacia de la red PAMI. Si tiene alguna duda, puede responder este mensaje.','el registro con el texto tal cual le llega');
R(`__env.length=0;`);
eq(R(`enviarListo_('5491100000007','orden','','','Natalia','').ok`),false,'la orden sigue pidiendo de qué es');
eq(R(`enviarListo_('5491100000007','orden','oftalmología','','Natalia','');__env[0].template.components[0].parameters.length`),2,'la orden sigue con sus dos parámetros');
eq(R(`hubProgramar('5491100000007','','Natalia',Date.now()+3600000,'receta').ok`),true,'programar recetas emitidas sin texto');
eq(R(`hubProgramar('5491100000007','','',Date.now()+3600000,'').ok`),false,'un mensaje común vacío sigue sin poder programarse');
// si en Config queda el texto viejo con {{2}} (plantilla vieja aprobada así), se sigue mandando con dos
R(`prop_=function(k){return k==='PLANTILLA_RECETA_TXT'?'Hola, le escribe {{1}}. Ya se emitieron sus recetas de {{2}}.':'';}; __env.length=0;`);
eq(R(`enviarListo_('5491100000007','receta','','','Natalia','').ok`),false,'plantilla vieja con {{2}}: pide de qué son');
console.log(ok+' ok, '+f+' fallas');
