// 1.9.508, caso real del 16/12 (datos inventados): una muestra de 7 comprimidos, "5 cajas por mes" que no se recalcularon al pasar a 30, el bloque contestado en un audio que además preguntaba algo (se perdió) y "¿Qué querés hacer…?".
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`var TXT_=TXT; txt_=function(k){return TXT[k]||k;}; botButtons_=function(){}; botText_=function(){}; rcGuardar_=function(){};`);
// 1) las cajas calculadas se recalculan con la caja de ahora
const st1=R(`(function(){ var st={lista:[{droga:'Racorval A (valsartán + amlodipina)',mg:'160/5 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'5',cajas_auto:true}],cola:[]}; LOG.length=0; rcResumen_({c:{wa_id:'1',datos:'{}'}},st,''); return [st.lista[0].cajas, LOG.map(function(x){return x[0];})]; })()`);
eq(st1,['1',['receta_cajas_recalc']],'x30 y uno por día: 1 caja, no 5');
eq(R(`(function(){ var st={lista:[{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'3'}],cola:[]}; rcResumen_({c:{wa_id:'1',datos:'{}'}},st,''); return st.lista[0].cajas; })()`),'3','camino feliz: las cajas que dijo el paciente no se tocan');
// 1b) 1.9.560 (examen de recetas J8): un remedio sin cajas pero con dosis y unidades por caja las calcula el resumen; con frecuencia o a demanda no
const cj=(it)=>R(`(function(){ var st={lista:[${it}],cola:[]}; rcResumen_({c:{wa_id:'1',datos:'{}'}},st,''); return [st.lista[0].cajas||'', !!st.lista[0].cajas_auto]; })()`);
eq(cj("{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1'}"),['1',true],'sin cajas, x30 y uno por día: 1 caja');
eq(cj("{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'2'}"),['2',true],'dos por día: 2 cajas');
eq(cj("{droga:'Losartán',mg:'50 mg',forma:'comprimidos',por_dia:'1'}"),['',false],'sin unidades por caja no se inventa');
eq(cj("{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',frecuencia:'cada 3 meses'}"),['',false],'con frecuencia no se calcula');
eq(cj("{droga:'Tafirol',mg:'1 g',forma:'comprimidos',x_caja:'30',por_dia:'solo si tengo dolor'}"),['',false],'a demanda no se calcula');
eq(cj("{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'3'}"),['3',false],'lo que dijo el paciente no se pisa');
// 2) "eso es una muestra, es de 30": lo escrito manda sobre las unidades de la foto
R(`medResolver_=function(){}; medCompletar_=function(){}; rcPresentaciones_=function(){}; rcRevisarRepetidos_=function(){}; var __st=null; rcSeguir_=function(ctx,st){ __st=st; };`);
const cons=(tx)=>R(`(function(){ var st={adjs:[{tipo:'caja',m:'f1',items:[{droga:'Racorval A (valsartán + amlodipina)',mg:'160/5 mg',forma:'comprimidos',x_caja:'7'}]},{tipo:'texto',m:'',items:[{droga:'Racorval A (valsartán + amlodipina)',mg:'160/5 mg',forma:'comprimidos',x_caja:'30'${tx}}]}],lista:[],cola:[],paso:'juntar'}; __st=null; rcConsolidar_({c:{wa_id:'1',datos:'{}'}},st); var s=__st||st; return (s.cola||[]).concat(s.lista||[]).map(function(x){return x.x_caja;}); })()`);
eq(cons(",xMuestra:1"),['30'],'la muestra: queda x30');
eq(cons(""),['7'],'camino feliz: sin decir "muestra", manda la caja de la foto');
// 3) el voseo
eq(R(`sinVoseo_('¿Qué querés hacer con el remedio? ¿Cómo lo querés dejar? Decime cuál.')`),'¿Qué quiere hacer con el remedio? ¿Cómo lo quiere dejar? Dígame cuál.','sin voseo');
eq(R(`sinVoseo_('¿Tiene la caja a mano?')`),'¿Tiene la caja a mano?','de usted queda igual');
// 4) contesta el bloque y además pregunta: se anota lo contestado y la pregunta va a Natalia
const blo=(preg)=>R(`(function(){ rcCorto_=function(){return true;}; rcCortoLocal_=function(){return null;}; var __pre=null; rcSeguir_=function(ctx,st,pre){ __pre=pre; };
  rcIA_=function(){ return {items:[{droga:'Racorval A',por_dia:'1',indico:'La Dra. Angel'}],otra_cosa:false,pregunta:${JSON.stringify(preg)}}; };
  var st={paso:'corto',modo:'junto',dias:'no sabe',lista:[],cola:[{droga:'Racorval A (valsartán + amlodipina)',mg:'160/5 mg',forma:'comprimidos',x_caja:'30',nuevo:true}],adjs:[]};
  rcEstado_=function(){return st;}; LOG.length=0;
  recetaChatPaso_({c:{wa_id:'1',datos:'{}'}},'Tomo un comprimido por día, me lo cambió la Dra. Angel. ¿Cómo hago para que PAMI me dé el 100%?','');
  return [st.cola[0].por_dia, st.cola[0].indico, (st.notas||[]).join('|'), __pre]; })()`);
let b=blo('cómo hacer para que PAMI cubra el 100%');
eq([b[0],/Angel/.test(b[1]||'')],['1',true],'lo contestado queda anotado: '+JSON.stringify(b));
eq(/Preguntó: cómo hacer para que PAMI/.test(b[2]),true,'la pregunta va como nota a Natalia');
eq(/se lo paso a Natalia/.test(b[3]),true,'y se le dice en el mismo mensaje');
b=blo('');
eq([b[2],b[3]],['',''],'camino feliz: sin pregunta, sin nota');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
