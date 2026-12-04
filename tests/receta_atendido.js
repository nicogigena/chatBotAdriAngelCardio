// 1.9.399: en una receta, "¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?" sonaba a que le ofrecían una consulta (caso real, anonimizado).
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const P=t=>vm.runInContext('recetaPreguntaAtendido_('+JSON.stringify(t)+')',ctx);
eq(P('Bien, seguimos. ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?'),'Bien, seguimos. ¿Ya se atendió alguna vez con la Dra. Angel por PAMI?','el caso real');
eq(P('¿Se atendió con la doctora por PAMI o es su primera vez?'),'¿Ya se atendió alguna vez con la Dra. Angel por PAMI?','otra redacción');
eq(P('¿Ya se atendió alguna vez con la Dra. Angel por PAMI?'),'¿Ya se atendió alguna vez con la Dra. Angel por PAMI?','la buena queda igual');
eq(P('¿Qué remedios necesita?'),'¿Qué remedios necesita?','otra pregunta no se toca');
const src=fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8');
eq(/c\.tramite === 'receta' && respuesta\) respuesta = recetaPreguntaAtendido_/.test(src),true,'solo en la receta (en el turno la pregunta sigue igual)');
console.log(ok+' ok, '+fa+' fallas');
