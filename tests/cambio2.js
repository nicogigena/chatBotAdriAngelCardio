const fs=require('fs');
let src=fs.readFileSync(require('path').join(__dirname, 'opciones.js'),'utf8').split("const turno=")[0];
src+=`
R(\`PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return null;},setProperty:function(){}};}}; var __cc={}; CacheService={getScriptCache:function(){return {get:function(k){return __cc[k]||null;},put:function(k,v){__cc[k]=v;},remove:function(k){delete __cc[k];}};}};\`);
const mod=(tr,txt,campo,extra)=>R(\`__cc={}; \${campo?"__cc['opc_549']=JSON.stringify({campo:'"+campo+"'});":''} C.c.wa_id='549'; C.c.tramite='\${tr}'; C.c.ia_turnos=3; C.c.datos=JSON.stringify(\${JSON.stringify(extra||{})}); iaModeloTurno_(C.c,__cat,[{role:'user',content:\${JSON.stringify(txt)}}]).id\`);
eq(/haiku/.test(mod('primera_vez','Tomo y tengo recetas','medicacion')),true,'botón de medicación: Haiku');
eq(/haiku/.test(mod('primera_vez','Necesito recetas','medicacion')),true,'"Necesito recetas" como respuesta a medicación: Haiku');
eq(/sonnet/.test(mod('primera_vez','Necesito recetas','peso')),true,'pide recetas en otra pregunta: Sonnet');
eq(/sonnet/.test(mod('primera_vez','Necesito recetas','')),true,'pide recetas sin botones: Sonnet');
eq(/haiku/.test(mod('insumos','Necesito pañales y apósitos','')),true,'mismo trámite: Haiku');
// audio vacío: no deriva
R(\`var __s2=[]; botText_=function(x,t){__s2.push(t);}; derivar_=function(x,m){__s2.push('DERIVA');}; transcribirAudio_=function(){return {ok:false,vacio:true};}; logMsg_=function(){}; logError_=function(){};
 C.c.estado='bot'; C.c.consentimiento='si'; PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return k==='GEMINI_KEY'?'x':null;},setProperty:function(){}};}};\`);
R(\`onInbound_(C,{timestamp:'1',id:'a1'},{tipo:'audio',texto:'',media_id:'m1',btn:''}); onInbound_(C,{timestamp:'2',id:'a2'},{tipo:'audio',texto:'',media_id:'m2',btn:''}); onInbound_(C,{timestamp:'3',id:'a3'},{tipo:'audio',texto:'',media_id:'m3',btn:''})\`);
eq(R('__s2.indexOf("DERIVA")'),-1,'tres audios vacíos: no deriva');
eq(R('__s2.filter(function(x){return x==="audio_no"}).length'),3,'pide repetir cada vez');
console.log(ok+' ok, '+fail+' fallas');
`;
fs.writeFileSync(require('path').join(__dirname, 'cambio2_run.js'),src);
