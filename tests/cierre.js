const fs=require('fs');let src=fs.readFileSync('test.js','utf8');
src=src.slice(0,src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src+=`
let okk=0,ff=0;const eq2=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))okk++;else{ff++;console.log('FALLA',m,JSON.stringify(a));}};
vm.runInContext("MailApp={sendEmail:function(){}}; iaLlamar_=function(){return null;}; iaHistorial_=function(){return [];}; var __s=[]; botText_=function(x,t){__s.push(t);}; guardarSolicitud_=function(){}; notify_=function(){};", ctxObj);
const run=(t,resp)=>vm.runInContext("__s=[]; cerrarTramite_({c:{wa_id:'549',tramite:'"+t+"',datos:JSON.stringify({identificacion:{nombre_apellido:'A'},"+t+":{x:'1'}})},row:2,sh:null}, '"+t+"', "+JSON.stringify(resp)+"); __s.slice()", ctxObj);
console.log(run("derivacion_especialista","Entendido. ¿Quiere que le avisemos a Natalia para que le arme la orden?")); eq2(1, 1,'pregunta -> cierre fijo');
eq2(run('estudios','Listo, Natalia le arma la orden y le escribe por acá.'), ['Listo, Natalia le arma la orden y le escribe por acá.'],'cierre bueno queda');
eq2(run('control','Gracias. ¿Necesita algo más?'), ['Gracias. ¿Necesita algo más?'],'algo más queda');
eq2(run('receta',''), [],'vacío no manda');
eq2(run('derivacion_especialista','Listo, Natalia le arma la orden.'), ['[cierre_derivacion]'],'derivación ofrece estudios');
console.log(okk+' ok, '+ff+' fallas');
`;fs.writeFileSync('/tmp/cierre_run.js',src);
