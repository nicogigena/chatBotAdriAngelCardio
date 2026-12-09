// 1.9.451 (A15), caso real anonimizado: escribía un familiar, el nombre de la paciente ya estaba cargado y la IA lo volvió a pedir con otras palabras
// ("¿Cómo se llama su mamá?"); después dijo "Disculpe, ya lo tengo anotado". La red de pide_dato_cargado lo frena y el bot no se disculpa por tener un dato.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'2026-12-09'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=c=>vm.runInContext(c,ctx);
R("var __d={identificacion:{nombre_apellido:'Ana Prueba',quien_escribe:'familiar: hijo'}};");
const pide=t=>R("pideDatoCargado_("+JSON.stringify(t)+",__d,{},{})");
eq(pide('Mucho gusto. ¿Cómo se llama su mamá, con nombre y apellido?'),'nombre_apellido','la pregunta del caso');
eq(pide('¿Cómo se llama su mamá?'),'nombre_apellido','sin "nombre y apellido"');
eq(pide('¿Me indica el nombre de la paciente?'),'nombre_apellido','"el nombre de la paciente"');
eq(pide('Gracias. ¿Cómo se llama usted?'),false,'el nombre de quien escribe sí se pregunta');
eq(R("pideDatoCargado_('¿Cómo se llama su mamá?',{identificacion:{}},{},{})"),false,'sin el nombre cargado, se pregunta');
eq(pide('¿Su mamá ya se atendió con la Dra.?'),false,'otra pregunta sobre la mamá no cuenta');
const sd=t=>R("sinDisculpaYa_("+JSON.stringify(t)+")");
eq(sd('Disculpe, ya lo tengo anotado. Para el turno de su mamá, ¿me indica cuánto pesa?'),'Para el turno de su mamá, ¿me indica cuánto pesa?','se saca la disculpa, queda la pregunta');
eq(sd('Disculpe, ya lo tengo anotado, ¿me dice la fecha de nacimiento?'),'¿Me dice la fecha de nacimiento?','en la misma oración');
eq(sd('Disculpe la demora. ¿Me manda la foto?'),'Disculpe la demora. ¿Me manda la foto?','otra disculpa no se toca');
eq(sd('Disculpe, ya lo tengo anotado.'),'Disculpe, ya lo tengo anotado.','si no queda nada, no se deja el mensaje vacío');
console.log('familiar_nombre: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
