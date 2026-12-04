const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Importar.gs'),'utf8'),ctx);
const N=(k,v)=>vm.runInContext('(function(){var o={};o['+JSON.stringify(k)+']='+JSON.stringify(v)+';var r=[];impNormalizar_(o,r,{});return o['+JSON.stringify(k)+']+(r.length?"  [REVISAR]":"");})()',ctx);
const casos={alcohol:['Habitual','Habitual solo vino','ex-consumidor habitual','19 años sin tomar alcohol','Problema de alcoholismo en tratamiento, ','Dos copas de vino los fines de semana ca','Vino una copa con almuerzo y cena','un vaso de vino en comidas','Muy de vez en cuando.'],
tabaquismo:['ESPORÁDICO - DEJE EN 2003','5 cigarrillos x día','Hasta los 39años','Ocasionalmente fume hace 50 años','Hace 20 años no fumo','Poco 19 a','Apenas hace mucho tiempo','De los 18 a 20 años','Ninguno','Muy poco y hasta los 25 años','poco en adolecencia','Social'],
actividad_fisica:['Postrada con kinesiología a domicilio','KINESIOLOGIA - HIDROTERAPIA','Juego al tenis tres o cuatro veces por s','HACIA KINESIOLOGIA REHABILITACION PULMON','Comencé la rutina indicada por la Dra.An','Trabaja','En la actualidad','Bicicleta','Postrada - Con ayuda se levanta de la ca'],
escolaridad:['No me escolarice','Maestría','POSGRADO','Postgrado','posgrado. Maestría','Sin escolaridad','Pedicuría.','D técnico y arbitro deportes para person','Profesora de yoga','Profesora especializada en Informática e'],
sexo:['Gemenino']};
for (const k in casos) casos[k].forEach(v=>console.log(k.padEnd(17),JSON.stringify(v).padEnd(44),'->',N(k,v)));
const A=x=>{vm.runInContext('padron_=function(){return {};}',ctx); const r=vm.runInContext('normAfiliado_('+JSON.stringify(x)+')',ctx); return r.ok?r.afiliado+'/'+r.par:'REVISAR';};
['1400733550700','1508438426400','1006748370200','4501113310800','9708840708600','1408705054200','1507280910600','6581454750100','6502884870100','1505695757020','15204796042100'].forEach(x=>console.log('afiliado'.padEnd(17),x.padEnd(44),'->',A(x)));
