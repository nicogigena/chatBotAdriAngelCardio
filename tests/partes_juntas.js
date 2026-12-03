// Caso real (anonimizado): al derivar a Pablo, la respuesta de la IA traía "||" entre dos partes cortas. botText_ las juntaba en un mensaje
// pero mandaba el texto original, y el paciente vio "...No es en esa dirección.||Si su turno sigue vigente...".
const fs=require('fs'),vm=require('vm');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fa=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
R(`var __env=[]; api_=function(p){__env.push(p.text.body);return {ok:true,id:'w'};}; out_=function(){}; prop_=function(){return '';}; var C={c:{wa_id:'549'}};`);
R(`botText_(C,'El consultorio está en Calle Falsa 123.||Si su turno sigue vigente se lo confirma Pablo.')`);
t('1) dos partes cortas: un solo mensaje y sin "||"', R('__env.length')===1 && !/\|/.test(R('__env[0]')) && /123\.\n\nSi su turno/.test(R('__env[0]')));
R(`__env=[]; botText_(C,'Hola, ¿cómo está?')`);
t('2) un texto sin partes sale igual', R('__env[0]')==='Hola, ¿cómo está?');
R(`__env=[]; botText_(C,'${'a'.repeat(350)}||${'b'.repeat(350)}')`);
t('3) partes largas: dos mensajes, como antes', R('__env.length')===2);
console.log(`${ok} ok, ${fa} fallas`);
