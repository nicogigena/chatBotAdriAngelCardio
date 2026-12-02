// Primera consulta virtual: se acepta sin comentar la consulta siguiente (1.9.284)
const fs=require('fs');let src=fs.readFileSync(__dirname+'/test.js','utf8');
src=src.slice(0,src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src+=`
let okk=0,ff=0;const eq2=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))okk++;else{ff++;console.log('FALLA',m,JSON.stringify(a));}};
vm.runInContext(\`
var __s=[]; botText_=function(x,t){__s.push(t);}; botButtons_=function(x,t){__s.push(t);}; botLista_=function(x,t){__s.push(t);}; guardarSolicitud_=function(){}; guardarPaciente_=function(){}; saveChat_=function(){}; logError_=function(){};
iaHistorial_=function(){return [{role:'assistant',content:'¿Puede venir, o la prefiere virtual?'},{role:'user',content:'Virtual'}];};
fichasIndice_=function(){return [];}; fichaFila_=function(){return null;}; fichaSync_=function(){};
var __cola=[], __roles=[]; iaLlamar_=function(wa,m,sys,t,msgs,rol){ __roles.push(rol); if(rol==='resumen') return {resumen:'R'}; return __cola.shift()||null; };
var C={c:{wa_id:'5491183198480',estado:'bot',tramite:'primera_vez',datos:JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Sara T',nro_afiliado:'147470802076',par:'00',ficha_clinica:'si (planilla)'},primera_vez:{sexo:'Femenino'}}),pendientes:'',ia_turnos:3,sesion_ts:1,consentimiento:'si'},row:2,sh:null};
\`, ctxObj);
vm.runInContext("__cola=[{respuesta:'Entiendo, por ser virtual la doctora le pide que la consulta siguiente sea en el consultorio. Ahora, ¿qué días y horarios le quedan más cómodos en general?',listo:false,derivar:false,tramite:'primera_vez',datos:{modalidad:'Virtual'}}]; pasoIA_(C);", ctxObj);
eq2(vm.runInContext("__s.join(' / ')",ctxObj),'¿Qué días y horarios le quedan más cómodos en general?','saca lo de la consulta siguiente');
eq2(vm.runInContext("/siguiente consulta|consulta siguiente/.test(contexto_({tramite:'control',datos:JSON.stringify({identificacion:{modalidad_primera:'virtual'}})}, __cat))",ctxObj),false,'en control no empuja a presencial');
console.log(okk+' ok, '+ff+' fallas');
`;fs.writeFileSync('/tmp/virt_gen.js',src); require('/tmp/virt_gen.js');
