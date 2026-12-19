// ExamenRevision.gs: que el examen corra de punta a punta con una IA simulada (la real se prueba dentro de Apps Script), en lotes, y que deje las dos hojas:
// Examen_revision (una fila por vuelta) y Examen_revision_resumen (una fila por escenario, con juntó de más, no juntó y las llamadas). Datos inventados.
const fs=require('fs'),vm=require('vm'),path=require('path');
// hojas en memoria
const hojas={}; const mkHoja=()=>{ const filas=[]; return { filas, clear(){filas.length=0;}, appendRow(r){filas.push(r.slice());}, getLastRow(){return filas.length;}, setFrozenRows(){},
  getRange(r,c,n,m){ return { setValues(v){ v.forEach((f,i)=>{ filas[r-1+i]=f.slice(); }); return this; }, getValues(){ const out=[]; for(let i=0;i<(n||1);i++) out.push((filas[r-1+i]||[]).slice(0,m||undefined)); return out; }, setFontWeight(){return this;}, setWrap(){return this;}, setVerticalAlignment(){return this;}, setNumberFormat(){return this;} }; }, setColumnWidth(){} }; };
const props={}; const triggers=[];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]===undefined?null:props[k],setProperty:(k,v)=>{props[k]=String(v);},deleteProperty:k=>{delete props[k];},getProperties:()=>Object.assign({},props)})},
  CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}, Utilities:{formatDate:()=>'x'},
  ScriptApp:{getProjectTriggers:()=>triggers.slice(),deleteTrigger:t=>{const i=triggers.indexOf(t); if(i>=0) triggers.splice(i,1);},newTrigger:fn=>({timeBased:()=>({after:()=>({create:()=>{triggers.push({getHandlerFunction:()=>fn});}})})})},
  Logger:{log(){}}};
vm.createContext(ctx); ['Code.gs','ExamenRevision.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
ctx.__hojas=hojas; ctx.__mk=mkHoja; ctx.__props=props;
vm.runInContext(`prop_=function(k){ if(k==='ANTHROPIC_KEY') return 'x'; return __props['T_'+k]||''; }; gastoMes_=function(){return 0;}; topeMes_=function(){return 40;};
ss_=function(){return {getSheetByName:function(n){return __hojas[n]||null;},insertSheet:function(n){return __hojas[n]=__mk();},deleteSheet:function(h){ Object.keys(__hojas).forEach(function(k){ if(__hojas[k]===h) delete __hojas[k]; }); }};};
var __modo='bien';
iaLlamar_=function(w,mod,sis,herr,msgs){ var l=msgs[0].content; if(__modo==='nada') return {grupos:[]}; if(__modo==='todo') return {grupos:[{nros:l.split('\\n').map(function(x,i){return i+1;}),motivo:'x'}]}; return {grupos:[]}; };`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const R=s=>vm.runInContext(s,ctx);
const limpiar=()=>{ Object.keys(hojas).forEach(k=>delete hojas[k]); Object.keys(props).filter(k=>!/^T_/.test(k)).forEach(k=>delete props[k]); triggers.length=0; };
// la lista de escenarios es válida
const esc=R('exRevEscenarios_()'); eq(esc.length,17,'17 escenarios'); eq(new Set(esc.map(e=>e.id)).size,17,'ids únicos');
eq(esc.every(e=>e.meds.length>=2&&e.meds.every(m=>m.droga)),true,'cada uno con 2 o más remedios con nombre');
props.T_EX_REPETICIONES='1';
// una IA que no junta nada: no hay "juntó de más"; falla solo lo que debía juntarse
limpiar(); R(`__modo='nada'`); R('examenRevision()');
let h=hojas['Examen_revision'], rs=hojas['Examen_revision_resumen'];
eq(!!h&&!!rs,true,'deja las dos hojas');
eq(h.filas[0].length,14,'encabezado de 14 columnas'); eq(h.filas.length,1+17,'una fila por vuelta (17 escenarios x 1 vuelta) más el encabezado');
const res=rs.filas[1]; eq([res[1],res[3]],[0,10],'sin juntar: 0 de más y 10 que debían juntarse');
eq(R('EX_SIN_ESCRIBIR'),false,'deja EX_SIN_ESCRIBIR como estaba');
eq(R('typeof EX_MODELO_FORZADO==="undefined"||EX_MODELO_FORZADO===null'),true,'no deja modelo forzado');
eq(props.EXREV_ESTADO,undefined,'borra el estado del lote al terminar');
// una fila del resumen por escenario, con "aprobó X de N"
const f=id=>rs.filas.find(r=>r[0]===id&&r[1]!==undefined&&/de 1|no cuenta/.test(String(r[3])));
eq(f('P1')[3],'0 de 1','P1 no juntó: 0 de 1'); eq(f('N1')[3],'1 de 1','N1 bien'); eq(f('G1')[3],'(no cuenta)','el gris no cuenta');
// los dos escenarios sin llamada no llaman a la IA
const v=id=>h.filas.find(r=>r[0]===id); eq([v('N5')[10],v('N6')[10]],[0,0],'una sola fuente: no se llama a la IA'); eq(v('N5')[13],'(sin llamadas)','sin llamadas');
eq(v('P1')[3],'debe juntar','tipo en la hoja de vueltas'); eq(v('P1')[4],'NO','P1 con la IA que no junta falla');
// una IA que junta todo: las reglas de dosis frenan lo que pueden; lo demás cuenta como juntó de más
limpiar(); R(`__modo='todo'`); R('examenRevision()'); h=hojas['Examen_revision']; rs=hojas['Examen_revision_resumen'];
eq(rs.filas[1][1]>0,true,'juntar todo da errores graves');
eq(rs.filas.some(r=>r[0]==='VUELTAS QUE JUNTARON DE MÁS'),true,'el resumen lista las vueltas graves');
eq(h.filas.some(r=>r[9]==='lo frenó una regla del código'),true,'se distingue lo que frenó una regla');
// el lote se corta y se relanza solo cuando se pasa del tiempo, y sigue donde quedó
limpiar(); R(`__modo='nada'`); R('EXREV_MIN_POR_LOTE=-1'); R('examenRevision()');
eq(triggers.length,1,'se relanzó con un disparador'); eq(hojas['Examen_revision'].filas.length<2||!!hojas['Examen_revision_resumen'],true,'el resumen se actualiza en cada pausa (se ve el avance en vivo)'); eq(!!props.EXREV_ESTADO,true,'dejó el estado');
const hechas=hojas['Examen_revision'].filas.length-1; eq(hechas<17,true,'cortó antes de terminar ('+hechas+')');
R('EXREV_MIN_POR_LOTE=3.8'); R('exRevLote()'); eq(hojas['Examen_revision'].filas.length-1,17,'el segundo lote termina los 17'); eq(props.EXREV_ESTADO,undefined,'y borra el estado');
// EX_FILTRO_REV y examenRevisionFrenar
limpiar(); props.T_EX_FILTRO_REV='P1,N2'; R('examenRevision()'); eq(hojas['Examen_revision'].filas.length-1,2,'EX_FILTRO_REV corre solo P1 y N2'); delete props.T_EX_FILTRO_REV;
triggers.push({getHandlerFunction:()=>'exRevLote'}); R('examenRevisionFrenar()'); eq(triggers.length,0,'Frenar saca el disparador');
console.log(ok+' ok, '+fa+' fallas'); if(fa) process.exitCode=1;
