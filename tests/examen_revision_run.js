// ExamenRevision.gs: que el examen corra de punta a punta con una IA simulada (la real se prueba dentro de Apps Script) y que cuente bien
// juntó de más, no juntó y las llamadas. Escenarios con datos inventados.
const fs=require('fs'),vm=require('vm'),path=require('path');
const celdas=[]; const hoja={clear(){},getRange(){return {setValues(v){celdas.push(...v);},setFontWeight(){},setWrap(){return this;},setVerticalAlignment(){}};},setColumnWidth(){}};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); ['Code.gs','ExamenRevision.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
vm.runInContext(`prop_=function(k){return ({EX_REPETICIONES:'1'})[k]||'';}; gastoMes_=function(){return 0;}; topeMes_=function(){return 40;}; ss_=function(){return {getSheetByName:function(){return __hoja;},insertSheet:function(){return __hoja;}};};
var __modo='bien';
iaLlamar_=function(w,mod,sis,herr,msgs){ var l=msgs[0].content; if(__modo==='nada') return {grupos:[]}; if(__modo==='todo') return {grupos:[{nros:l.split('\\n').map(function(x,i){return i+1;}),motivo:'x'}]};
  // "bien": junta el par que más se parece por la droga (solo para probar el conteo)
  return {grupos:[]}; };`,ctx);
ctx.__hoja=hoja;
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const R=s=>vm.runInContext(s,ctx);
// la lista de escenarios es válida
const esc=R('exRevEscenarios_()'); eq(esc.length,17,'17 escenarios'); eq(new Set(esc.map(e=>e.id)).size,17,'ids únicos');
eq(esc.every(e=>e.meds.length>=2&&e.meds.every(m=>m.droga)),true,'cada uno con 2 o más remedios con nombre');
// una IA que no junta nada: no hay "juntó de más"; falla solo lo que debía juntarse
R(`__modo='nada'`); R('examenRevision()');
const resumen=celdas.find(r=>/JUNTÓ DE MÁS/.test(r[0]));
eq([resumen[1],resumen[3]],[0,10],'sin juntar: 0 de más y 10 que debían juntarse');
eq(R('EX_SIN_ESCRIBIR'),false,'deja EX_SIN_ESCRIBIR como estaba');
eq(R('typeof EX_MODELO_FORZADO==="undefined"||EX_MODELO_FORZADO===null'),true,'no deja modelo forzado');
// una IA que junta todo: las reglas de dosis frenan lo que pueden; lo demás cuenta como juntó de más
celdas.length=0; R(`__modo='todo'`); R('examenRevision()');
const r2=celdas.find(r=>/JUNTÓ DE MÁS/.test(r[0]));
eq(r2[1]>0,true,'juntar todo da errores graves');
// con la IA que junta todo se ve lo que propuso y la regla que lo frenó en alguna vuelta
eq(celdas.some(r=>r[6]==='lo frenó una regla del código'),true,'se distingue lo que frenó una regla');
// los dos escenarios sin llamada no llaman a la IA aunque la IA diga que junte
const fila=id=>celdas.find(r=>r[0]===id&&r[3]!==undefined&&/llamadas/.test(String(r[6])));
eq([fila('N5')[6],fila('N6')[6]].map(x=>x.slice(0,10)),['0 llamadas','0 llamadas'],'una sola fuente: no se llama a la IA');
console.log(ok+' ok, '+fa+' fallas');
