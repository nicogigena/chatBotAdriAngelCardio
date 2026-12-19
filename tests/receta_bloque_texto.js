// 1.9.508, caso real del 16/12 (datos inventados): una muestra de 7 comprimidos, "5 cajas por mes" que no se recalcularon al pasar a 30, el bloque contestado en un audio que además preguntaba algo (se perdió) y "¿Qué querés hacer…?".
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`var TXT_=TXT; txt_=function(k){return TXT[k]||k;}; botButtons_=function(){}; botText_=function(){}; rcGuardar_=function(){};`);
// 1.9.563, caso real (19/12, datos inventados): la IA del bloque no devolvió por día del Diapresan (escrito "Diapersan") ni quién los indicó
const correr=(texto,items,cola)=>R(`(function(){ var st={cola:${JSON.stringify(cola)}}; rcAplicarCorto_(st,{items:${JSON.stringify(items)}},${JSON.stringify(texto)});
  return {cola:st.cola.map(function(x){return {d:x.droga,pd:x.por_dia||'',ind:x.indico||''};}), log:st._bloqueTexto||''}; })()`);
const dos=[{droga:'Diapresan A (valsartan-amlodipina)',mg:'160/10',forma:'comprimidos',x_caja:'30'},{droga:'Dexopral (dexlansoprazol)',mg:'30',forma:'cápsulas',x_caja:'30'}];
const T='Diapersan A tomo 1 por día   ,dexopral 1 por día en ayunas , recetados por la dra Angel Adriana ,';
const r1=correr(T,[{droga:'Dexopral',por_dia:'1'}],dos);
eq(r1.cola[0].pd,'1','Diapresan: por día del tramo, aunque esté mal escrito');
eq(r1.cola[1].pd,'1','Dexopral: lo de la IA queda');
eq(/Angel/.test(r1.cola[0].ind)&&/Angel/.test(r1.cola[1].ind),true,'"recetados por la dra Angel" vale para los dos: '+JSON.stringify(r1.cola));
eq(/Diapresan.*por d[ií]a 1/.test(r1.log),true,'registro: '+r1.log);
// No pisa lo que anotó la IA
const r2=correr(T,[{droga:'Diapresan A',por_dia:'2',indico:'Otro médico'},{droga:'Dexopral',por_dia:'1',indico:'La Dra. Angel'}],dos);
eq(r2.cola[0].pd,'2','no pisa el por día de la IA'); eq(r2.cola[0].ind.indexOf('Angel'),-1,'no pisa quién lo indicó');
// Un tramo que nombra a los dos: no adivina
const r3=correr('Diapresan y Dexopral 1 por día',[],dos.map(x=>Object.assign({},x)));
eq(r3.cola.map(x=>x.pd),['',''],'un tramo con los dos remedios: no adivina');
// "la Dra. Angel" en singular con dos remedios: no se reparte; con otro médico nombrado, tampoco
const r4=correr('el Diapresan me lo dio la Dra. Angel',[],dos.map(x=>Object.assign({},x)));
eq(r4.cola.map(x=>x.ind),['',''],'singular con dos remedios: no reparte');
const r5=correr('Diapresan 1 por día, dexopral 1 por día, recetados por la Dra. Angel y el cardiólogo',[],dos.map(x=>Object.assign({},x)));
eq(r5.cola.map(x=>x.ind),['',''],'con otro médico nombrado: no reparte');
eq(r5.cola.map(x=>x.pd),['1','1'],'pero el por día de cada tramo sí');
// Con un solo remedio, "la Dra. Angel" en singular alcanza; y un nombre que no es de ningún remedio no se toma
const r6=correr('lo tomo 1 por día, me lo recetó la Dra. Angel',[],[Object.assign({},dos[0])]);
eq(/Angel/.test(r6.cola[0].ind),true,'un solo remedio: la Dra. Angel');
eq(r6.cola[0].pd,'','sin nombrar el remedio en el tramo, el por día no se adivina');
const r7=correr('Enalapril 1 por día',[],[Object.assign({},dos[0])]);
eq(r7.cola[0].pd,'','otro nombre: no se toma');
// 1.9.564: el remedio agregado va con su presentación; si las unidades por caja salieron de la hoja Medicamentos (xCat), puerta abierta en la misma frase
const ag=(xCat)=>R(`rcPreguntaAgregado_({cola:[{droga:'Diapresan A (valsartan-amlodipina)',mg:'160/10',forma:'comprimidos',x_caja:'30',por_dia:'1',indico:'La Dra. Angel'},{droga:'Dexopral (dexlansoprazol)',mg:'30',forma:'cápsulas',x_caja:'30'${xCat?",xCat:true":""}}]},[[],['por_dia','indico']],[false,true])`);
const a1=ag(true), a2=ag(false);
eq(/^Agregué Dexopral \(dexlansoprazol\) 30 c[aá]psulas x30, el 2 de la lista\. Si la caja trae otra cantidad, d[ií]gamelo\./.test(a1),true,'con la presentación y la puerta abierta: '+a1);
eq(/Si la caja trae otra cantidad/.test(a2),false,'si la cantidad no salió de la hoja, sin la frase: '+a2);
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
