const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Error,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
let ok=0,f=0;
const casos=[
 ['¿Cuánto pesa?','70 kilos',false],['¿Cuánto mide?','1,65',false],['¿Tuvo alguna enfermedad?','No, nada',false],
 ['¿Tuvo alguna enfermedad?','No tuve ninguna enfermedad',false],['¿Cuál es su dirección?','Arribeños 2490 4 B CABA',false],
 ['¿Quién es su familiar de referencia?','Gonzalo Prueba, hijo',false],['¿Un teléfono de contacto?','Su cel.1183182494',false],
 ['¿Cuál es su estado civil?','Viudo',false],
 ['¿Tuvo alguna enfermedad?','Noster D, Colmibe 20/10',true],['¿Tuvo alguna enfermedad?','presión alta y diabetes',true],
 ['¿Cuáles de estas vacunas tiene? Antigripal, neumococo, COVID','Para la gripe, comida, neumococo.',true],
 ['¿Tuvo alguna operación?','me operaron de la vesícula hace 10 años más o menos',true],
 ['¿Tuvo alguna operación?','De la rodilla\nY de cataratas',true],
 ['No entendí bien lo que escribió. ¿Me puede indicar qué enfermedades tuvo?','No, nada',true],
 ['¿Tuvo alguna enfermedad?','[escrito antes de leer tu último mensaje: probablemente sigue respondiendo lo que preguntaste antes] Losartan',true],
];
casos.forEach(([q,a,esp])=>{ ctx.__m=[{role:'assistant',content:q},{role:'user',content:a}]; const r=vm.runInContext('respuestaAbierta_(__m)',ctx); const got=r&&r.dificil; if(got===esp) ok++; else {f++; console.log('FALLA',a,'->',got,'esperado',esp);} });
console.log(ok+' ok, '+f+' fallas');
