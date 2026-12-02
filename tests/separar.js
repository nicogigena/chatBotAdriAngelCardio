const fs=require('fs');
let src=fs.readFileSync('opciones.js','utf8');
src=src.split("console.log(ok+' ok'")[0];
src+=`
R(\`C.c.datos='{}'; C.c.tramite='primera_vez'\`);
R(\`__env.length=0; __resp.push({respuesta:'Pablo le asigna el turno.|Las recetas en el formulario.||¿Cuánto pesa?',listo:false,derivar:false,pregunta_campo:'peso'}); pasoIA_(C)\`);
let env=R('__env.map(function(x){return x.type==="text"?x.text.body:x.type})');
eq(env,['Pablo le asigna el turno.','Las recetas en el formulario.','¿Cuánto pesa?'],'tres mensajes separados');
R(\`__env.length=0; __resp.push({respuesta:'Pablo le asigna el turno.||¿Me indica su sexo?',listo:false,derivar:false,pregunta_campo:'sexo'}); pasoIA_(C)\`);
env=R('__env.map(function(x){return x.type==="text"?x.text.body:x.interactive.body.text+"|"+x.interactive.action.buttons.length})');
eq(env,['Pablo le asigna el turno.','¿Me indica su sexo?|3'],'el último lleva los botones');
R(\`__env.length=0; __resp.push({respuesta:'Un solo mensaje.',listo:false,derivar:false}); pasoIA_(C)\`);
eq(R('__env.length'),1,'sin || sale uno solo');
console.log(ok+' ok, '+fail+' fallas');
`;
fs.writeFileSync('separar_run.js',src);
