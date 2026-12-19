// 1.9.482 (A26), caso real anonimizado: con el control en curso, "el martes 15 tengo turno en la agencia de PAMI" se tomó como turno con la Dra. y se dejó de gestionar.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const O=t=>R(`turnoDeOtro_(norm_(${JSON.stringify(t)}))`);
eq(O('El martes 15 tengo turno en la agencia de PAMI'),true,'agencia de PAMI');
eq(O('ese día tengo turno con el traumatólogo'),true,'especialista');
eq(O('el jueves tengo turno para la ecografía'),true,'estudio');
eq(O('Ya tengo turno con la Dra. el 18'),false,'con la Dra.');
eq(O('ya tengo turno el 18 de diciembre'),false,'sin decir con quién: como antes');
eq(O('tengo turno en pami el martes y ya tengo turno con la doctora el 20'),false,'una parte es con la Dra.');
// avisoTurnoEnCurso_: el control no se borra
R(`faltantes_=function(){ return [{tramite:'control',f:{campo:'disponibilidad',tramo:'1 Turno'}}]; }; pendientesList_=function(){return [];}; txt_=function(k){return k;}; botText_=function(){return true;}; botButtons_=function(){return true;};`);
const run=(u)=>R(`(function(){ LOG=[]; var c={wa_id:'5490000000000',tramite:'control',sesion_ts:'1',datos:JSON.stringify({control:{motivo_control:'control de rutina',modalidad:'Virtual'}})};
  var r=avisoTurnoEnCurso_({c:c},{},[{role:'assistant',content:'¿Qué días y en qué horario puede?'},{role:'user',content:${JSON.stringify(u)}}]);
  return [r, c.tramite, LOG.map(function(x){return x[0];}).join(',')]; })()`);
eq(run('El martes 15 tengo turno en la agencia de PAMI, otro día puedo'),[false,'control','turno_de_otro'],'el control sigue');
eq(run('Ya tengo turno con la Dra. el 18').slice(1),['','turno_ya_tiene'],'con la Dra.: sigue como antes');
// contexto para la IA
eq(R(`/otra entidad/.test(ctxCharla_({tramite:'control',datos:'{}'},{},[{role:'assistant',content:'¿Qué días puede?'},{role:'user',content:'El martes 15 tengo turno en la agencia de PAMI'}]).join('\\n'))`),true,'aviso a la IA');
// 1.9.546 (Examen.gs T3): turno con otro médico al que no puede ir: es un traslado, no un día que no puede
const CX=u=>R(`ctxCharla_({tramite:'control',datos:'{}'},{},[{role:'assistant',content:'¿Prefiere virtual o presencial?'},{role:'user',content:${JSON.stringify(u)}}]).join('\\n')`);
eq(/TRASLADO/.test(CX('Tengo turno con el traumatólogo el martes y no tengo cómo ir')),true,'T3: aviso de traslado');
eq(/día u horario en que no puede/.test(CX('Tengo turno con el traumatólogo el martes y no tengo cómo ir')),false,'T3: no lo manda a la disponibilidad');
eq(/TRASLADO/.test(CX('El jueves tengo turno para la ecografía y no tengo quien me lleve')),true,'sin quien la lleve: traslado');
eq(/TRASLADO/.test(CX('El martes 15 tengo turno en la agencia de PAMI')),false,'sin problema para ir: sigue siendo un día que no puede');
eq(/otra entidad/.test(CX('El martes 15 tengo turno en la agencia de PAMI')),true,'el aviso de siempre sigue');
// síntomas al mail
const S=(u,fa)=>R(`(function(){ LOG=[]; var d={control:{motivo_control:'control'}}; sintomasTurno_({wa_id:'549',tramite:'control'},d,[{role:'assistant',content:'¿Para qué es el control?'},{role:'user',content:${JSON.stringify(u)}}],${fa||'null'}); return d.control._sintomas||''; })()`);
eq(S('Para control. Hace una semana que estoy con mareos y me falta el aire al caminar.'),'Hace una semana que estoy con mareos y me falta el aire al caminar.','síntomas anotados');
eq(S('Control de rutina, vivo en Buenos Aires'),'','sin síntomas');
eq(S('Me duele la cabeza seguido',"{f:{campo:'antecedentes',tramo:'3 Salud'}}"),'','respuesta de la ficha: no');
console.log('turno_de_otro: '+ok+' ok, '+fail+' falla(s)');
