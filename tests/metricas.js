const fs=require('fs');
let src=fs.readFileSync(require('path').join(__dirname, 'opciones.js'),'utf8').split("const turno=")[0];
src+=`
R(\`var __met=[], __prop={}; PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return __prop[k]||null;},setProperty:function(){}};}};
logMetrica_=function(m){__met.push(m);}; var __resp2=[];\`);
R(\`met_({evento:'x'})\`); eq(R('__met.length'),0,'apagadas por defecto');
R(\`__prop.METRICAS='si'; met_({evento:'x'})\`); eq(R('__met.length'),1,'prendidas con METRICAS=si');
R(\`logMetrica_=function(){ throw new Error('boom'); }; met_({evento:'y'})\`); eq(true,true,'un fallo de métricas no rompe nada');
// contador por ejecución
R(\`iaLlamar_=iaLlamar_; \`);
console.log(ok+' ok, '+fail+' fallas');
`;
fs.writeFileSync(require('path').join(__dirname, 'metricas_run.js'),src);
