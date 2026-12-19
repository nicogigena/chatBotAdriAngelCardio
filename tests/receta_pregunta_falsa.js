// 1.9.559, examen de recetas J1 y J6 (datos inventados): "Lo que me preguntó se lo paso a Natalia" sin que el paciente preguntara nada ("2", "una por día, la
// Dra. Angel, no sé los mg, la de siempre"), y el "2" solo que a veces no se anotaba y el bloque salía entero otra vez.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`var TXT_=TXT; txt_=function(k){return TXT[k]||k;}; botButtons_=function(){}; botText_=function(){}; rcGuardar_=function(){};`);
const blo=(texto,ia,cola)=>R(`(function(){ rcCorto_=function(){return true;}; rcCortoLocal_=function(){return null;}; var __pre=null, __av=null; rcSeguir_=function(ctx,st,pre,av){ __pre=pre; __av=av; };
  rcIA_=function(){ return ${JSON.stringify(ia)}; };
  var st={paso:'corto',modo:'junto',dias:'no sabe',lista:[],cola:${JSON.stringify(cola)},adjs:[]};
  rcEstado_=function(){return st;}; LOG.length=0;
  recetaChatPaso_({c:{wa_id:'1',datos:'{}'}},${JSON.stringify(texto)},'');
  return {pd:st.cola.map(function(x){return x.por_dia||'';}), notas:(st.notas||[]).join('|'), pre:__pre||'', av:__av, log:LOG.map(function(x){return x[0];})}; })()`);
const ILDUC=[{droga:'Ilduc (amlodipina)',mg:'5 mg',forma:'comprimidos',x_caja:'30',nuevo:true}];
// 1) J1: "2" y el lector llena pregunta igual: no hay aviso ni nota
let b=blo('2',{items:[{droga:'Ilduc',por_dia:'2'}],otra_cosa:false,pregunta:'2'},ILDUC);
eq([b.pd[0],/se lo paso a Natalia/.test(b.pre),b.notas,b.log.indexOf('receta_pregunta_nota')],['2',false,'',-1],'J1: "2" sin aviso de pregunta: '+JSON.stringify(b));
// 2) J6: "no sé los mg, la de siempre" no es una pregunta
b=blo('una por día, la Dra. Angel, no sé los mg, la de siempre',{items:[{droga:'Aspirina',por_dia:'1',indico:'La Dra. Angel'}],otra_cosa:false,pregunta:'no sabe los mg'},[{droga:'Aspirina',forma:'comprimidos',nuevo:true}]);
eq([/se lo paso a Natalia/.test(b.pre),b.log.indexOf('receta_pregunta_nota')],[false,-1],'J6: "no sé" no es una pregunta');
// 3) camino feliz: una pregunta de verdad sigue yendo a Natalia
b=blo('Tomo uno por día, me lo dio la Dra. Angel. ¿Cómo hago para que PAMI me lo cubra?',{items:[{droga:'Ilduc',por_dia:'1',indico:'La Dra. Angel'}],otra_cosa:false,pregunta:'cómo hacer para que PAMI lo cubra'},ILDUC);
eq([/se lo paso a Natalia/.test(b.pre),/Preguntó:/.test(b.notas)],[true,true],'una pregunta de verdad va como nota');
b=blo('uno por día, de la Dra. Angel, y qué pasa si se me termina antes',{items:[{droga:'Ilduc',por_dia:'1',indico:'La Dra. Angel'}],otra_cosa:false,pregunta:'qué pasa si se le termina antes'},ILDUC);
eq(/Preguntó:/.test(b.notas),true,'sin signo pero con "qué": cuenta como pregunta');
// 4) J1, la vuelta mala: el lector no devolvió por_dia. Con un solo remedio, el "2" va a por día
b=blo('2',{items:[{droga:'Ilduc'}],otra_cosa:false,pregunta:''},ILDUC);
eq([b.pd[0],b.log.indexOf('receta_numero_por_dia')>=0,b.av],['2',true,'avance'],'un remedio y "2": por día = 2 y avanza');
b=blo('2',{items:[],otra_cosa:true,pregunta:''},ILDUC);
eq([b.pd[0],b.av],['2','avance'],'tampoco se pierde si el lector lo tomó como otra cosa');
// 5) con dos remedios no se adivina
b=blo('2',{items:[],otra_cosa:false,pregunta:''},ILDUC.concat([{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',nuevo:true}]));
eq([b.pd,b.log.indexOf('receta_numero_por_dia')],[['',''],-1],'dos remedios: no se adivina');
// 6) si falta también otro número (los mg), tampoco
b=blo('2',{items:[],otra_cosa:false,pregunta:''},[{droga:'Enalapril',forma:'comprimidos',x_caja:'30',nuevo:true}]);
eq(b.pd[0],'','faltan los mg también: no se adivina');
const P=t=>R(`RC_PREGUNTA_RE.test(${JSON.stringify(t)})`);
eq([P('2'),P('no sé los mg, la de siempre'),P('una por día'),P('¿Cuánto tarda?'),P('cómo hago para retirarla'),P('una por día, que la tomo a la noche')],[false,false,false,true,true,false],'qué cuenta como pregunta');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
