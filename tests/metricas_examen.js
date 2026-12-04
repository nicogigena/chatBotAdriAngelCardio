// 1.9.398: las llamadas de los exámenes y del propio informe se sumaban en Metricas como si fueran de pacientes (Nico, 4 de diciembre).
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); ['Code.gs','Metricas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const real=w=>vm.runInContext('metIaReal_('+JSON.stringify(w)+')',ctx);
eq(['examen','examen_rc','examen_rn','metricas','Examen'].map(real),[false,false,false,false,false],'exámenes e informe: afuera');
eq(['5491100000001','','hub'].map(real),[true,true,true],'pacientes y lo demás: adentro');
const src=fs.readFileSync(path.join(__dirname,'..','Metricas.gs'),'utf8');
eq((src.match(/metLeer_\(ss, 'IA'[^\n]*metIaReal_/g)||[]).length,2,'los dos informes que leen la hoja IA filtran');
console.log(ok+' ok, '+fa+' fallas');
