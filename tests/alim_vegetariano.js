// 1.9.400, caso real (anonimizado): "Soy lacto, ovo, vegetariana" no anotaba carne roja ni pescado y el bot los preguntaba igual.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
ctx.__cat={primera_vez:{campos:[{campo:'alim_carne_roja'},{campo:'alim_pescado'},{campo:'alim_verdura'}]},receta:{campos:[{campo:'primera_consulta'}]}};
const V=(txt,dt,rd,t)=>{ctx.__a=[txt,dt||{},rd||{},t||'primera_vez']; return vm.runInContext("(function(){var d={}; d[__a[3]]=__a[1]; var r={datos:__a[2]}; var p=alimVegetariano_(__cat,d,__a[3],r,[{role:'assistant',content:'¿Con qué frecuencia come carne roja y pescado?'},{role:'user',content:__a[0]}]); return [p,r.datos];})()",ctx);};
eq(V('Soy lacto , ovo,  vegetariana'),[true,{alim_carne_roja:'NUNCA',alim_pescado:'NUNCA'}],'el caso real');
eq(V('Soy vegana'),[true,{alim_carne_roja:'NUNCA',alim_pescado:'NUNCA'}],'vegana');
eq(V('Soy pescetariano, pescado dos veces por semana',{}, {alim_pescado:'2 VECES POR SEMANA'}),[true,{alim_pescado:'2 VECES POR SEMANA',alim_carne_roja:'NUNCA'}],'pescetariano: solo la carne, no pisa el pescado');
eq(V('Soy vegetariana',{alim_pescado:'1 VEZ POR SEMANA'}),[true,{alim_carne_roja:'NUNCA'}],'no pisa lo que ya estaba');
eq(V('Antes era vegetariana, ahora como de todo'),[false,{}],'antes era: no');
eq(V('Carne una vez por semana'),[false,{}],'camino de siempre: no toca');
eq(V('Soy vegetariana',{},{},'receta'),[false,{}],'trámite sin alimentación: no toca');
console.log(ok+' ok, '+fa+' fallas');
