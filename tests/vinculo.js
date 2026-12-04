const fs=require('fs');let src=fs.readFileSync('test.js','utf8');
src=src.slice(0,src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src+=`
let okk=0,ff=0;const eq2=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))okk++;else{ff++;console.log('FALLA',m,JSON.stringify(a));}};
vm.runInContext(\`
var __idx=[['152047960421', norm_('FERREYRA OLGA BEATRIZ')], ['140007600208', norm_('Perez Juan Carlos')]];
fichasIndice_=function(){return __idx;};
function V(afil, nom, extra){ var id=Object.assign({nro_afiliado:afil,nombre_apellido:nom}, extra||{}); var r=fichaVincular_({}, id); return [r, id.ficha_clinica||'', !!id.ficha_preg]; }
\`, ctxObj);
const V=(a,n,e)=>vm.runInContext('V('+JSON.stringify(a)+','+JSON.stringify(n)+','+JSON.stringify(e||{})+')',ctxObj);
eq2(V('152047960421','Olga Ferreyra'), ['','si (planilla)',false], 'afiliado y nombre coinciden (sin tilde, orden distinto)');
eq2(V('152047960421','Olga Albarez'), ['','si (planilla)',false], 'una letra de diferencia');
eq2(V('152047960421','Juana Gomez'), ['preguntar','',true], 'afiliado con ficha de otra persona: pregunta');
eq2(V('152047960421','Juana Gomez',{ficha_preg:'si'}), ['soporte','',true], 'sigue sin coincidir: soporte');
eq2(V('152047960421','Juana Gomez',{ficha_preg:'si'}).length, 3, '');
eq2(V('999999999999','Olga Ferreyra'), ['','',false], 'mismo nombre con otro afiliado: sigue sin preguntar (queda aviso para el equipo)');
eq2(V('999999999999','Rosa Diaz'), ['','',false], 'no tiene ficha: la completa el bot');
eq2(V('152047960421','Olga'), ['','si (planilla)',false], 'solo el nombre de pila y el afiliado coincide');
eq2(V('152047960421','Olga Gomez'), ['preguntar','',true], 'apellido distinto: pregunta');

vm.runInContext(\`var __id2={nro_afiliado:'152047960421',nombre_apellido:'Juana Gomez',ficha_preg:'si'}; var __r1=fichaVincular_({}, __id2); var __r2=fichaVincular_({}, __id2); __idx.push(['152047960421', norm_('Gomez Juana')]); var __r3=fichaVincular_({}, __id2); var __res=[__r1,__r2,__r3,__id2.ficha_clinica||''];\`, ctxObj);
eq2(vm.runInContext('__res',ctxObj), ['soporte','','','si (planilla)'], 'ya derivada: no deriva de nuevo y vincula sola si se corrige la planilla');
console.log(okk+' ok, '+ff+' fallas');
`;fs.writeFileSync('/tmp/vinculo_run.js',src);
