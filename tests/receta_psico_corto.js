// 1.9.538 (A68, caso real del 18/12, datos inventados): el aviso del psicofármaco ("es un psicofármaco: para recetarlo, la Dra. necesita…") salió
// tres veces, la última pegada a "Que tenga buen día". Va una vez por remedio y por receta; después, la pregunta corta. Y sin despedida.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); ['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
R(`var __env=[]; botButtons_=function(c,t){ __env.push(t); return true; }; rcGuardar_=function(){}; logError_=function(){};
var ST={lista:[{droga:'Neuryl (clonazepam)',mg:'2 mg',indico:'otro médico',origen:'texto',nuevo:true},{droga:'Enalapril',mg:'10 mg',indico:'La Dra. Angel'}],cola:[],paso:'ind'};`);
R(`rcPedirInd_({c:{wa_id:'1'}},ST,''); rcPedirInd_({c:{wa_id:'1'}},ST,'');`);
const e=R('__env');
eq(e.length,2,'dos pedidos');
eq(/es un psicofármaco/.test(e[0]),true,'la primera vez, el aviso entero');
eq(/es un psicofármaco/.test(e[1]),false,'la segunda, sin el aviso largo: '+e[1]);
eq(/¿Tiene la foto de la receta o la hoja del médico de Neuryl/.test(e[1]),true,'la pregunta corta');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
