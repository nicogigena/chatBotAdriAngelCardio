// 1.9.538 (A67, casos reales del 18/12, datos inventados): "Gracias, Segundo" a "Segunda Yolanda Solano" y "¿En qué puedo ayudarlo?" a Susana.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx);
const G=(t,id)=>R(`(function(){ var d={}; d[ID_TRAMITE]=${JSON.stringify(id)}; return sinGeneroNombre_(${JSON.stringify(t)}, d); })()`);
eq(G('Gracias, Segundo. ¿Me indica su fecha de nacimiento?',{nombre_apellido:'Segunda Yolanda Solano'}),'Gracias, Segunda. ¿Me indica su fecha de nacimiento?','vuelve a ser Segunda');
eq(G('Bien, Susana. ¿En qué puedo ayudarlo?',{nombre_apellido:'Susana Gómez'}),'Bien, Susana. ¿En qué puedo ayudarle?','ayudarlo pasa a ayudarle');
eq(G('Pablo va a llamarla y atenderla',{}),'Pablo va a llamarle y atenderle','llamarla y atenderla también');
eq(G('Gracias, Mario. ¿Qué necesita María?',{nombre_apellido:'Maria Perez',quien_escribe:'familiar: Mario'}),'Gracias, Mario. ¿Qué necesita María?','con los dos nombres en la charla no se toca');
eq(G('Le pido la foto de la receta para mandarla a Natalia',{nombre_apellido:'Ana Diaz'}),'Le pido la foto de la receta para mandarla a Natalia','mandarla (la receta) no se toca');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
