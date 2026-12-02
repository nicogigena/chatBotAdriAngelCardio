const fs=require('fs');
let src=fs.readFileSync(require('path').join(__dirname, 'opciones.js'),'utf8').split("console.log(ok+' ok'")[0];
src+=`
R(\`C.c.tramite='receta'; C.c.datos='{}'; derivar_=function(ctx,m,t,a){ __der={t:t,a:a}; };\`);
R(\`var __der=null; __resp.push({respuesta:'Entendido, le paso su pedido a Natalia.',listo:true,derivar:true,derivar_a:'Natalia',datos:{via_receta:'natalia'},tramite:'receta'}); pasoIA_(C)\`);
eq(R('__der.t'),'receta_natalia','receta a Natalia: texto fijo');
R(\`C.c.datos='{}'; __der=null; __resp.push({respuesta:'Listo, ya le aviso a Pablo.',listo:false,derivar:true,derivar_a:'Pablo',datos:{},tramite:'receta'}); pasoIA_(C)\`);
eq(R('__der.t'),'Listo, ya le aviso a Pablo.','otra derivación: texto del modelo');
console.log(ok+' ok, '+fail+' fallas');
`;
fs.writeFileSync(require('path').join(__dirname, 'natalia_run.js'),src);
