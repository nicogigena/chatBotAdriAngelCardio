// 1.9.570: "tengo la de la gripe y la del covid las otras no" (audio sin puntos) dejaba el covid en No. Hallado por el examen BotHaiku10 (EX-RT2: 0 de 2 con Sonnet y 3 de 10 con Haiku, porque es del código y no del modelo).
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),JSON.stringify(b));} };
const P=['vac_antigripal','vac_neumococo','vac_covid','vac_herpes','vac_doble_adulto'];
const V=(t,fam)=>vm.runInContext('bloqueValores_('+JSON.stringify(fam?['fam_cardiovascular','fam_diabetes','fam_cancer','fam_demencia']:P)+','+JSON.stringify(t)+','+(fam?'true':'false')+')',ctx);
const r1=V('bueno a ver vacunas tengo la de la gripe y la del covid las otras no ninguna nunca fume alcohol alguna copita en un cumpleanos camino un poquito no mucho');
eq([r1.val.vac_antigripal,r1.val.vac_covid,r1.duda],['Si','Si',false],'el audio sin puntos: gripe y covid en Si');
const r2=V('tengo la de la gripe y la del covid las otras no ninguna');
eq([r2.val.vac_antigripal,r2.val.vac_covid,r2.resto],['Si','Si','No'],'sin coma: las otras no son No');
const r3=V('tengo la de la gripe y la del covid, las otras no');
eq([r3.val.vac_antigripal,r3.val.vac_covid],['Si','Si'],'con coma sigue igual');
// lo que ya andaba
const r4=V('me di la antigripal no la de covid');
eq([r4.val.vac_antigripal,r4.val.vac_covid],['Si','No'],'"me di la antigripal no la de covid" sigue: covid No');
const r5=V('antigripal y covid las otras no me acuerdo');
eq([r5.val.vac_antigripal,r5.val.vac_covid,r5.resto],['Si','Si','No recuerdo'],'sin coma: las otras no me acuerdo es el resto, no las nombradas');
const r6=V('covid no');
eq(r6.val.vac_covid,'No','"covid no" sigue en No');
const r7=V('las demas si',false);
eq([r7.resto],['Si'],'"las demás sí" sigue: el resto en Sí');
const r8=V('mi papa corazon y mi mama diabetes los otros no',true);
eq([r8.val.fam_cardiovascular,r8.val.fam_diabetes],['Si','Si'],'antecedentes familiares: lo nombrado en Sí');
console.log(ok+' ok, '+f+' fallas');
