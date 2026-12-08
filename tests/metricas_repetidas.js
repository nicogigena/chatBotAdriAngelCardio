// 1.9.387: tabla de preguntas repetidas en las métricas (por dato y por remedio), causa con Haiku, y "abierta" ya no es un ajuste
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };
const props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}, Utilities:{formatDate:()=>'2026-12-04'}};
vm.createContext(ctx);
['Code.gs','Metricas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
R(`var __ia=[]; iaLlamar_=function(w,m,sis,t,ms,rol){ __ia.push({m:m.id,rol:rol,u:ms[0].content}); return {causa:'La guía no dice que ya está anotado.'}; };`);
const err=[
 [0,'5491100000001','pregunta_anotado','motivo = dolor de oído','¿Para qué necesita ver al otorrino?'],
 [0,'5491100000001','pregunta_anotado_frenada','motivo','¿Quién le indicó la derivación?'],
 [0,'5491100000002','pregunta_anotado','motivo = control','¿Para qué es la derivación?'],
 [0,'5491100000002','pregunta_anotado_salio','motivo','no se pudo rehacer'],
 [0,'5491100000003','pide_dato_cargado','dni','¿Me indica su DNI?'],
 [0,'5491100000003','receta_repregunta','Losartán: por_dia','se vuelve a preguntar (vez 2)'],
 [0,'5491100000004','receta_no_dijo','Losartán: indico','contestó otros datos'],
 [0,'5491100000004','receta_no_dijo','Enalapril: indico','contestó otros datos'],
 [0,'5491100000004','bloque_global','x','y'],
];
ctx.__err=err;
const t=JSON.parse(R('JSON.stringify(metRepetidas_(__err, true))'));
const fila=k=>t.find(r=>r[0]===k)||null;
eq(fila('ficha / trámite: motivo').slice(1,5),[2,1,1,2],'motivo: 2 veces, 1 frenada, 1 llegó, 2 pacientes');
eq(fila('receta: quién lo indicó').slice(1,6),[2,2,0,1,'Losartán, Enalapril'],'recetas: por dato, con los remedios');
eq(fila('receta: cuántas toma por día').slice(1,4),[1,0,1],'repreguntó la dosis: le llegó');
eq(fila('dato ya cargado: dni')[1],1,'pide_dato_cargado por campo');
// 1.9.432: sin registro de frenada ni de salida no se sabe si le llegó. Antes decía 0, que se leía como "ninguna le llegó"
eq(fila('dato ya cargado: dni').slice(1,5),[1,'sin dato','sin dato',1],'pide_dato_cargado: sin dato de si se frenó o le llegó');
ctx.__err2=[[0,'5491100000005','pregunta_anotado','peso = 70','¿Cuánto pesa?'],
 [0,'5491100000006','pregunta_anotado','altura = 160','¿Cuánto mide?'],[0,'5491100000006','pregunta_anotado_frenada','altura','¿Fuma?'],[0,'5491100000007','pregunta_anotado','altura = 170','¿Cuánto mide?'],
 [0,'5491100000008','pregunta_anotado','sexo = F','¿Sexo?'],[0,'5491100000008','pregunta_anotado_frenada','sexo','¿Fuma?'],
 [0,'5491100000008','receta_no_dijo','Enalapril: indico','contestó otros datos']];
const t2=JSON.parse(R('JSON.stringify(metRepetidas_(__err2, false))')), fila2=k=>t2.find(r=>r[0]===k)||null;
eq(fila2('ficha / trámite: peso').slice(1,4),[1,'sin dato','sin dato'],'pregunta de la ficha sin registro de frenada ni salida: sin dato');
eq(fila2('ficha / trámite: altura').slice(1,4),[2,1,'0 (y 1 sin dato)'],'con registro de una sola: dice de cuántas no se sabe');
eq(fila2('ficha / trámite: sexo').slice(1,4),[1,1,0],'con su registro: el número, como antes');
eq(fila2('receta: quién lo indicó').slice(1,4),[1,1,0],'recetas: siempre con número (el registro ya dice si llegó)');
eq(fila('ficha / trámite: motivo').slice(1,4),[2,1,1],'el caso de siempre no cambia');
eq(t.some(r=>/bloque/.test(r[0])),false,'los bloques no entran');
// 1.9.433: METRICAS_IA apagada por defecto. En lugar de la causa que suponía la IA, hasta 2 ejemplos reales de lo que dijo el bot
eq(R('__ia.length'),0,'sin METRICAS_IA no se llama a la IA');
eq(t[0].slice(5),['remedios','ejemplos de lo que dijo el bot (hasta 2)','en cuántos mensajes le llegó'],'sin la columna de la causa');
eq(fila('ficha / trámite: motivo')[6],'1) ¿Para qué necesita ver al otorrino?\n2) ¿Para qué es la derivación?','dos ejemplos reales');
eq(fila('dato ya cargado: dni').slice(5,7),['','¿Me indica su DNI?'],'un solo ejemplo: sin numerar');
eq(fila('receta: quién lo indicó')[6],'','receta_no_dijo: sin ejemplo');
ctx.__err3=[[0,'1','receta_repregunta','Losartán: por_dia','se vuelve a preguntar (vez 2): foto nueva'],[0,'2','receta_repregunta','Enalapril: por_dia','se vuelve a preguntar (vez 2): foto nueva'],
 [0,'3','receta_repregunta','Enalapril: por_dia','se vuelve a preguntar (vez 2): respuesta no entendida'],[0,'3','receta_repregunta','Enalapril: por_dia','se vuelve a preguntar (vez 3)'],
 [0,'4','pregunta_anotado','peso = 70','¿Cuánto pesa?'],[0,'5','pregunta_anotado','peso = 80','¿Cuánto   pesa?'],[0,'6','pregunta_anotado','peso = 80','¿Me dice su peso?'],[0,'7','pregunta_anotado','peso = 80','¿Y el peso?']];
const t3=JSON.parse(R('JSON.stringify(metRepetidas_(__err3, true))'));
eq(t3.find(r=>r[0]==='receta: cuántas toma por día')[6],'foto nueva (2), respuesta no entendida','recetas: por qué se repreguntó (lo anota el bot desde la 1.9.429)');
eq(t3.find(r=>r[0]==='ficha / trámite: peso')[6],'1) ¿Cuánto pesa?\n2) ¿Me dice su peso?','como mucho 2, sin repetir el mismo');
props.METRICAS_IA='si'; const tIA=JSON.parse(R('__ia.length=0; JSON.stringify(metRepetidas_(__err, true))'));
eq(R('__ia.length'),4,'METRICAS_IA=si: causa con IA para las 4 primeras'); eq(R('__ia.every(function(x){return /haiku/.test(x.m) && x.rol==="metricas";})'),true,'con Haiku');
eq([tIA[0][8],tIA.find(r=>r[0]==='ficha / trámite: motivo')[8]],['causa probable (IA)','La guía no dice que ya está anotado.'],'la causa va en una columna más, después de los ejemplos');
eq(R('__ia.length=0; metRepetidas_(__err, false); __ia.length'),0,'sin conIA no se llama aunque esté encendida');
props.METRICAS_IA='no'; R('__ia.length=0; metRepetidas_(__err, true)'); eq(R('__ia.length'),0,'METRICAS_IA=no la apaga');
eq(R('MET_TURNO.indexOf("abierta")>=0'),true,'"abierta" es turno, no ajuste');
eq([R('MET_NO_ERROR.test("pregunta_anotado_frenada")'),R('MET_NO_ERROR.test("receta_ia_falla")')],[true,false],'qué no cuenta como error');
// 1.9.440: por MENSAJE además de por dato. Un mensaje del bot que repregunta 2 datos de 2 remedios son 4 registros y un solo mensaje repetido
{
  const T=(h,m,s)=>new Date(Date.UTC(2026,11,4,h,m,s||0)), rr=(t,wa,cod)=>[t,wa,'receta_repregunta',cod,'se vuelve a preguntar (vez 2): foto nueva'];
  ctx.__err4=[rr(T(10,0,1),'5491100000001','Losartán: por_dia'),rr(T(10,0,1),'5491100000001','Losartán: cajas'),rr(T(10,0,2),'5491100000001','Enalapril: por_dia'),rr(T(10,0,2),'5491100000001','Enalapril: cajas'),
   rr(T(10,7),'5491100000001','Enalapril: cajas'),            // el mismo chat, otro mensaje 7 minutos después
   rr(T(10,0,30),'5491100000002','Losartán: cajas'),           // otro chat en el mismo minuto: otro mensaje
   [T(11,0),'5491100000003','pregunta_anotado','peso = 70','¿Cuánto pesa?'],[T(11,0),'5491100000003','pregunta_anotado_salio','peso','no se pudo rehacer'],
   [T(11,5),'5491100000003','pregunta_anotado','altura = 160','¿Cuánto mide?'],[T(11,5),'5491100000003','pregunta_anotado_frenada','altura','¿Fuma?'],
   [T(11,9),'5491100000004','receta_no_dijo','Losartán: indico','contestó otros datos'],[T(11,10),'5491100000005','pide_dato_cargado','dni','¿Me indica su DNI?']];
  const t4=JSON.parse(R('JSON.stringify(metRepetidas_(__err4, false))')), f4=k=>t4.find(r=>r[0]===k)||[];
  eq([f4('receta: cuántas cajas por mes')[1],f4('receta: cuántas cajas por mes')[7]],[4,3],'cajas: 4 registros (por remedio) en 3 mensajes');
  eq([f4('receta: cuántas toma por día')[1],f4('receta: cuántas toma por día')[7]],[2,1],'dosis: 2 remedios, un solo mensaje');
  eq([f4('ficha / trámite: peso')[7],f4('ficha / trámite: altura')[7],f4('receta: quién lo indicó')[7],f4('dato ya cargado: dni')[7]],[1,0,0,'sin dato'],'la ficha: cuenta la que salió; frenadas, 0; sin registro, sin dato');
  const tot=f4('TOTAL: mensajes repetidos que le llegaron');
  eq([tot[3],tot[4]],[4,3],'total: 4 mensajes repetidos le llegaron a 3 pacientes (los registros eran 7)');
  eq(R('metRepetidas_(__err4, false).nTabla'),t4.findIndex(r=>/^TOTAL/.test(r[0]))+1,'el total entra en el formato de número');
}
console.log(ok+' ok, '+fail+' fallas');
